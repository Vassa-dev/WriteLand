import { EditorState } from "@tiptap/pm/state";
import { DOMParser as PMDOMParser } from "@tiptap/pm/model";
import { editor } from "./editor.js";
import { setDeskMode } from "./desk.js";
import {
  DEFAULT_PAGE,
  applyPage,
  parseDocument,
  serializeDocument,
} from "./pages.js";
import { refreshStatus, setStatusActive, setSaveStatus } from "./statusbar.js";
import { settleWrites } from "./pending.js";
import { setBaseline, clearBaseline } from "./goal.js";

const deskEl = document.getElementById("desk");

let currentFile = null;
let currentPage = DEFAULT_PAGE;
let currentSummary = "";
let saveTimer = null;
let suppressSave = false;

// where the cursor and scroll position were in each file the last time you left it
const viewState = new Map();

// other parts of the app (the Summary tab) listen for the open file changing
const fileListeners = [];

export function onFileChange(fn) {
  fileListeners.push(fn);
}

function notifyFileChange() {
  fileListeners.forEach((fn) => fn());
}

export function getCurrentFile() {
  return currentFile;
}

export function getSummary() {
  return currentSummary;
}

function showEditor(show) {
  setDeskMode(show ? "editor" : "none");
}

function isInside(child, parent) {
  return child.startsWith(parent + "\\") || child.startsWith(parent + "/");
}

// swap in a new document. Building a fresh editor state also wipes the undo
// history, so undo can never pull in another file's text.
function loadIntoEditor(html) {
  const holder = document.createElement("div");
  holder.innerHTML = html && html.trim() ? html : "<p></p>";
  const doc = PMDOMParser.fromSchema(editor.schema).parse(holder);

  suppressSave = true;
  editor.view.updateState(
    EditorState.create({ doc, plugins: editor.state.plugins }),
  );
  editor.view.dispatch(editor.state.tr); // refreshes the toolbar
  suppressSave = false;
}

// ----- saving -----
export async function saveNow() {
  clearTimeout(saveTimer);
  saveTimer = null;
  if (!currentFile) return;
  try {
    await window.api.writeFile(
      currentFile,
      serializeDocument(editor.getHTML(), currentPage, currentSummary),
    );
    setSaveStatus("saved");
  } catch (err) {
    console.error(err);
    setSaveStatus("error");
  }
}

export async function flushSave() {
  if (saveTimer) await saveNow();
}

// change the open page's summary and save it with the file
export async function setSummary(text) {
  currentSummary = text;
  notifyFileChange();
  await saveNow();
}

// save half a second after the last change
editor.on("update", () => {
  if (suppressSave || !currentFile) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 500);
});

document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === "s") {
    e.preventDefault();
    saveNow();
  }
});

// ----- remembering the cursor in each file -----
function rememberView() {
  if (!currentFile) return;
  const { anchor, head } = editor.state.selection;
  viewState.set(currentFile, { anchor, head, scroll: deskEl.scrollTop });
}

function restoreView(filePath) {
  const saved = viewState.get(filePath);
  const end = editor.state.doc.content.size;
  editor.commands.setTextSelection(
    saved ? { from: saved.anchor, to: saved.head } : end,
  );
  editor.commands.focus(null, { scrollIntoView: !saved });
  if (saved) deskEl.scrollTop = saved.scroll;
}

// ----- opening and closing -----
export async function openFile(filePath) {
  rememberView();
  await flushSave();
  await settleWrites();
  const raw = await window.api.readFile(filePath);
  const { page, summary, html } = parseDocument(raw);
  currentFile = filePath;
  currentPage = page;
  currentSummary = summary;
  applyPage(page);
  loadIntoEditor(html);
  setBaseline();
  showEditor(true);
  setStatusActive(true);
  restoreView(filePath);
  notifyFileChange();
}

export function closeFile() {
  clearTimeout(saveTimer);
  saveTimer = null;
  currentFile = null;
  clearBaseline();
  showEditor(false);
  setStatusActive(false);
  setSaveStatus("");
  notifyFileChange();
}

// stop editing the current file (saving it first) without changing what the desk shows
export async function leaveFile() {
  rememberView();
  await flushSave();
  clearTimeout(saveTimer);
  saveTimer = null;
  currentFile = null;
  clearBaseline();
  notifyFileChange();
}

// ----- the sidebar tells us when files change -----
export function fileRenamed(oldPath, newPath) {
  if (currentFile) {
    if (currentFile === oldPath) currentFile = newPath;
    else if (isInside(currentFile, oldPath)) {
      currentFile = newPath + currentFile.slice(oldPath.length);
    }
  }
  for (const key of [...viewState.keys()]) {
    if (key === oldPath || isInside(key, oldPath)) {
      viewState.set(newPath + key.slice(oldPath.length), viewState.get(key));
      viewState.delete(key);
    }
  }
}

export function fileDeleted(targetPath) {
  for (const key of [...viewState.keys()]) {
    if (key === targetPath || isInside(key, targetPath)) viewState.delete(key);
  }
  if (
    currentFile &&
    (currentFile === targetPath || isInside(currentFile, targetPath))
  ) {
    closeFile();
  }
}

// if the file whose page size changed is the open one, update the paper
export function setPageIfOpen(filePath, page) {
  if (filePath !== currentFile) return;
  currentPage = page;
  applyPage(page);
  refreshStatus();
}

// if the open file's summary was edited from elsewhere, keep autosave in step
export function setSummaryIfOpen(filePath, summary) {
  if (filePath !== currentFile) return;
  currentSummary = summary;
  notifyFileChange();
}

applyPage(currentPage);
showEditor(false);

// on close: save, then tell the main process it may close
window.api.onBeforeClose(async () => {
  try {
    await saveNow();
    await settleWrites();
  } finally {
    window.api.closeReady();
  }
});
