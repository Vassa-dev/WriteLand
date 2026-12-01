import { editor } from "./editor.js";
import { getPageInfo } from "./extensions/pagination.js";

const saveEl = document.getElementById("save-status");
const wordsEl = document.getElementById("status-words");
const pagesEl = document.getElementById("status-pages");
const paperEl = document.getElementById("editor");

let lastDoc = null;
let words = 0;
let scheduled = false;

function countWords(text) {
  const t = text.trim();
  return t ? t.split(/\s+/).length : 0;
}

function render() {
  scheduled = false;

  // no file open: nothing to count
  if (paperEl.hidden) {
    wordsEl.textContent = "";
    pagesEl.textContent = "";
    return;
  }

  const { state } = editor;

  // only recount when the text actually changed
  if (state.doc !== lastDoc) {
    lastDoc = state.doc;
    words = countWords(editor.getText());
  }

  let label = `${words.toLocaleString()} ${words === 1 ? "word" : "words"}`;
  const { from, to } = state.selection;
  if (from !== to) {
    const selected = countWords(state.doc.textBetween(from, to, "\n\n"));
    if (selected > 0) label = `${selected.toLocaleString()} of ${label}`;
  }
  wordsEl.textContent = label;

  const { page, total } = getPageInfo(state);
  pagesEl.textContent = `Page ${page} of ${total}`;
}

export function refreshStatus() {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(render);
}

// kept so files.js keeps working; the bar now notices on its own
export function setStatusActive() {
  refreshStatus();
}

// shows something only when a save fails
export function setSaveStatus(state) {
  const failed = state === "error";
  saveEl.classList.toggle("error", failed);
  saveEl.textContent = failed
    ? "Save failed — your latest changes are not on disk"
    : "";
}

editor.on("transaction", refreshStatus); // typing, cursor moves, page breaks
new MutationObserver(refreshStatus).observe(paperEl, {
  attributes: true,
  attributeFilter: ["hidden"],
}); // a file opened or closed

let noticeTimer = null;

export function showNotice(text) {
  clearTimeout(noticeTimer);
  saveEl.classList.add("error");
  saveEl.textContent = text;
  noticeTimer = setTimeout(() => {
    saveEl.classList.remove("error");
    saveEl.textContent = "";
  }, 5000);
}
