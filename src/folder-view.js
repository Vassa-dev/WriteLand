import { setDeskMode, getDeskMode } from "./desk.js";
import { leaveFile, openFile } from "./files.js";
import {
  FOLDER_CLOSED_SVG,
  pageIcon,
  EDIT_SVG,
  CLOSE_SVG,
  svgElement,
} from "./icons.js";
import { parseDocument, serializeDocument } from "./pages.js";
import { queueWrite, settleWrites } from "./pending.js";
import { editInline } from "./inline-edit.js";
import { createSummaryField } from "./summary-field.js";
import { showNotice } from "./statusbar.js";
import { state, setActive, onTreeChange } from "./sidebar/state.js";
import {
  drag,
  canDropInto,
  dropItem,
  reorderDir,
  moveEntry,
} from "./sidebar/move.js";
import { displayName, isDocumentName, isInside } from "./sidebar/helpers.js";

const deskEl = document.getElementById("desk");
const viewEl = document.getElementById("folder-view");
const titleEl = document.getElementById("folder-title");
const titleEditEl = document.getElementById("folder-title-edit");
const metaEl = document.getElementById("folder-meta");
const addGroupButton = document.getElementById("add-group");
const sectionsEl = document.getElementById("sections");
const backdropButton = document.getElementById("backdrop-button");
const backdropPopover = document.getElementById("backdrop-popover");
const backdropSwatches = document.getElementById("backdrop-swatches");

// the folder on show: { path, name, backdrop, entries, groups }
let shown = null;

function plural(n, word) {
  return `${n.toLocaleString()} ${word}${n === 1 ? "" : "s"}`;
}

// ----- backdrop colors: each has a soft version for light and a deep one for night,
// so the text on top is always easy to read -----
const BACKDROPS = [
  { key: "", label: "Default" },
  { key: "paper", label: "Paper", light: "#e3d5bd", night: "#3d3427" },
  { key: "rose", label: "Rose", light: "#efc4d0", night: "#46303a" },
  { key: "peach", label: "Peach", light: "#f5cfae", night: "#4a3526" },
  { key: "butter", label: "Butter", light: "#efdf94", night: "#454022" },
  { key: "mint", label: "Mint", light: "#bfe3cc", night: "#2a4636" },
  { key: "sky", label: "Sky", light: "#bcd7f0", night: "#2b4258" },
  { key: "lavender", label: "Lavender", light: "#d3c8ef", night: "#3d3556" },
];

function isNight() {
  return document.documentElement.dataset.theme === "night";
}

function colorOf(choice) {
  if (!choice.key) return "";
  return isNight() ? choice.night : choice.light;
}

function applyBackdrop(key) {
  const choice = BACKDROPS.find((b) => b.key === key) || BACKDROPS[0];
  if (getDeskMode() === "folder") deskEl.style.background = colorOf(choice);
  backdropSwatches.querySelectorAll(".backdrop-swatch").forEach((swatch) => {
    swatch.classList.toggle("selected", swatch.dataset.key === choice.key);
  });
}

function closeBackdropPopover() {
  backdropPopover.hidden = true;
}

async function setBackdrop(key) {
  if (!shown) return;
  shown.backdrop = key;
  applyBackdrop(key);
  closeBackdropPopover();
  try {
    await window.api.setFolderBackdrop(shown.path, key);
  } catch (err) {
    console.error(err);
  }
}

function buildSwatches() {
  backdropSwatches.replaceChildren(
    ...BACKDROPS.map((choice) => {
      const swatch = document.createElement("button");
      swatch.className = "backdrop-swatch" + (choice.key ? "" : " default");
      swatch.dataset.key = choice.key;
      swatch.title = choice.label;
      if (choice.key) swatch.style.background = colorOf(choice);
      swatch.addEventListener("click", () => setBackdrop(choice.key));
      return swatch;
    }),
  );
  applyBackdrop(shown ? shown.backdrop : "");
}

backdropButton.addEventListener("click", (e) => {
  e.stopPropagation();
  backdropPopover.hidden = !backdropPopover.hidden;
});
document.addEventListener("click", (e) => {
  if (!backdropPopover.hidden && !backdropPopover.contains(e.target)) {
    closeBackdropPopover();
  }
});

// the swatches change shade when you switch between light and night
new MutationObserver(buildSwatches).observe(document.documentElement, {
  attributes: true,
  attributeFilter: ["data-theme"],
});
buildSwatches();

// ----- the pen next to the folder's title -----
titleEditEl.append(svgElement(EDIT_SVG));
titleEditEl.addEventListener("click", () => {
  if (!shown) return;
  const handle = state.registry.get(shown.path);
  if (handle && handle.rename) handle.rename(titleEl);
});

// ----- loading and showing a folder -----
async function loadFolder(path) {
  const [entries, groups] = await Promise.all([
    window.api.folderSummary(path),
    window.api.getGroups(path),
  ]);
  // forget pages that are no longer in the folder
  const names = new Set(entries.map((e) => e.name));
  for (const g of groups) g.items = g.items.filter((n) => names.has(n));
  return { entries, groups };
}

export async function showFolder(path, name) {
  try {
    await leaveFile(); // saves the open file first, so its word count is current
    await settleWrites(); // and any summary still being saved
    setActive(null);
    const [data, backdrop] = await Promise.all([
      loadFolder(path),
      window.api.getFolderBackdrop(path),
    ]);
    shown = { path, name, backdrop, ...data };
    closeBackdropPopover();
    paint();
    setDeskMode("folder");
    applyBackdrop(backdrop);
  } catch (err) {
    console.error(err);
  }
}

// if the folder on show is renamed, keep following it
export function folderRenamed(oldPath, newPath) {
  if (!shown) return;
  if (shown.path === oldPath) {
    shown.path = newPath;
    shown.name = newPath.split(/[\\/]/).pop();
  } else if (isInside(shown.path, oldPath)) {
    shown.path = newPath + shown.path.slice(oldPath.length);
  }
}

async function refresh() {
  if (!shown || getDeskMode() !== "folder") return;
  try {
    await settleWrites();
    Object.assign(shown, await loadFolder(shown.path));
    paint();
  } catch {
    shown = null; // the folder is gone
    setDeskMode("none");
  }
}

onTreeChange(refresh);

// ----- painting -----
function paint() {
  const items = shown.entries.filter(
    (e) => e.isDirectory || isDocumentName(e.name),
  );
  const total = items.reduce((sum, e) => sum + (e.words || 0), 0);
  const groups = shown.groups;

  titleEl.textContent = shown.name;
  // the workspace folder itself can't be renamed from here
  titleEditEl.hidden = shown.path === state.workspacePath;
  metaEl.textContent = `${plural(items.length, "item")} · ${plural(total, "word")}`;

  if (!items.length && !groups.length) {
    const empty = document.createElement("p");
    empty.className = "folder-empty";
    empty.textContent =
      "Nothing in this folder yet. Use the new file button in the sidebar to add a page, or start a new section above.";
    sectionsEl.replaceChildren(empty);
    return;
  }

  const grouped = new Set(groups.flatMap((g) => g.items));
  const sections = [
    makeSection(null, items.filter((e) => !grouped.has(e.name))),
  ];
  for (const g of groups) {
    sections.push(makeSection(g, items.filter((e) => g.items.includes(e.name))));
  }
  sectionsEl.replaceChildren(...sections);
}

// ----- groups (acts) -----
function groupOf(name) {
  const g = shown.groups.find((group) => group.items.includes(name));
  return g ? g.id : null;
}

async function saveGroups() {
  await window.api.setGroups(shown.path, shown.groups);
}

function renameGroup(group, titleSpan) {
  editInline(titleSpan, {
    value: group.name,
    onCommit: async (text) => {
      group.name = text.slice(0, 120);
      await saveGroups();
    },
  });
}

async function removeGroup(group) {
  shown.groups = shown.groups.filter((g) => g.id !== group.id);
  await saveGroups();
  paint();
}

addGroupButton.addEventListener("click", async () => {
  if (!shown) return;
  closeBackdropPopover();
  const group = {
    id: "g" + Date.now().toString(36),
    name: "New section",
    items: [],
  };
  shown.groups.push(group);
  await saveGroups();
  paint();
  const titleSpan = sectionsEl.querySelector(
    `[data-group="${group.id}"] .group-title`,
  );
  if (titleSpan) {
    titleSpan.scrollIntoView({ block: "nearest" });
    renameGroup(group, titleSpan);
  }
});

function makeSection(group, entries) {
  const section = document.createElement("section");
  section.className = "section " + (group ? "section-group" : "section-loose");
  if (!entries.length) section.classList.add("empty");
  if (group) section.dataset.group = group.id;

  // only real groups get a heading
  if (group) {
    const head = document.createElement("div");
    head.className = "group-head";

    const title = document.createElement("span");
    title.className = "group-title";
    title.textContent = group.name;
    head.append(title);

    const pen = document.createElement("button");
    pen.className = "title-edit";
    pen.title = "Rename section";
    pen.append(svgElement(EDIT_SVG));
    pen.addEventListener("click", () => renameGroup(group, title));
    head.append(pen);

    const words = entries.reduce((sum, e) => sum + (e.words || 0), 0);
    const meta = document.createElement("span");
    meta.className = "group-meta";
    meta.textContent = `${plural(entries.length, "item")} · ${plural(words, "word")}`;
    head.append(meta);

    const remove = document.createElement("button");
    remove.className = "group-remove";
    remove.title = "Remove section (the pages stay)";
    remove.append(svgElement(CLOSE_SVG));
    remove.addEventListener("click", () => removeGroup(group));
    head.append(remove);

    section.append(head);
  }

  const grid = document.createElement("div");
  grid.className = "card-grid";
  if (entries.length) {
    grid.replaceChildren(...entries.map(makeCard));
  } else if (group) {
    const hint = document.createElement("div");
    hint.className = "group-empty";
    hint.textContent = "Drag pages here";
    grid.append(hint);
  }
  section.append(grid);

  wireSectionDrop(section, group ? group.id : null);
  return section;
}

// ----- cards (boxes) -----
// clicking a box does what clicking its row in the sidebar does
function activate(entry) {
  const handle = state.registry.get(entry.path);
  if (handle) {
    handle.activate();
    return;
  }
  if (entry.isDirectory) showFolder(entry.path, displayName(entry));
  else openFile(entry.path);
}

// save a summary typed into a box
async function writeSummary(entry, text) {
  if (entry.isDirectory) {
    await window.api.setFolderSummary(entry.path, text);
    return;
  }
  const doc = parseDocument(await window.api.readFile(entry.path));
  await window.api.writeFile(
    entry.path,
    serializeDocument(doc.html, { ...doc, summary: text }),
  );
}

function makeCard(entry) {
  const card = document.createElement("div");
  card.className = "card" + (entry.isDirectory ? " card-folder" : "");
  card.draggable = true;

  // title row, with a pen that appears on hover
  const head = document.createElement("div");
  head.className = "card-head";
  const title = document.createElement("span");
  title.className = "card-title";
  title.textContent = displayName(entry);
  title.title = displayName(entry);

  const pen = document.createElement("button");
  pen.className = "title-edit";
  pen.title = "Rename";
  pen.append(svgElement(EDIT_SVG));
  pen.addEventListener("click", (e) => {
    e.stopPropagation(); // don't open the box
    const handle = state.registry.get(entry.path);
    if (handle && handle.rename) handle.rename(title);
  });

  head.append(
    svgElement(entry.isDirectory ? FOLDER_CLOSED_SVG : pageIcon(entry.icon)),
    title,
    pen,
  );

  // the summary is a typing area right in the box
  const field = createSummaryField({
    placeholder: "Add a summary…",
    getSaved: () => entry.summary || "",
    onSave: (text) => {
      entry.summary = text;
      queueWrite(() => writeSummary(entry, text));
    },
    onFocusChange: (focused) => {
      card.draggable = !focused;
    },
  });
  field.setValue(entry.summary || "");

  const count = document.createElement("div");
  count.className = "card-count";
  count.textContent = plural(entry.words || 0, "word");

  card.append(head, field.root, count);

  card.addEventListener("click", () => activate(entry));
  card.addEventListener("contextmenu", (e) => {
    e.preventDefault();
    const handle = state.registry.get(entry.path);
    if (handle && handle.showMenu) {
      // renaming from a box edits the box's own title
      handle.showMenu(e.clientX, e.clientY, {
        rename: () => handle.rename(title),
      });
    }
  });

  wireCardDrag(card, entry);
  return card;
}

// ----- dragging boxes -----
const MARKS = ["drop-before", "drop-after", "drop-inside", "drop-end"];

function clearMarks() {
  viewEl
    .querySelectorAll(MARKS.map((m) => "." + m).join(","))
    .forEach((el) => el.classList.remove(...MARKS));
}

// left of the box = before, right = after, middle of a folder box = inside
function zoneFor(e, card, isFolder) {
  const rect = card.getBoundingClientRect();
  const x = (e.clientX - rect.left) / rect.width;
  if (!isFolder) return x < 0.5 ? "before" : "after";
  if (x < 0.25) return "before";
  if (x > 0.75) return "after";
  return "inside";
}

// Drop a page into a group (or "no group"), before or after another page, or at the end.
// Works for pages already in this folder and pages dragged in from elsewhere.
async function dropInView(dragged, groupId, refName, zone) {
  if (!shown) return;
  const dir = shown.path;
  try {
    const grouped = new Set(shown.groups.flatMap((g) => g.items));
    const targetGroup = groupId
      ? shown.groups.find((g) => g.id === groupId)
      : null;
    const inSection = (n) =>
      groupId
        ? !!targetGroup && targetGroup.items.includes(n)
        : !grouped.has(n);

    // where it goes in the folder's order
    const names = shown.entries
      .map((e) => e.name)
      .filter((n) => n !== dragged.name);
    let at = names.length;
    if (refName && names.includes(refName)) {
      at = names.indexOf(refName) + (zone === "after" ? 1 : 0);
    } else {
      const members = names.filter(inSection);
      if (members.length)
        at = names.lastIndexOf(members[members.length - 1]) + 1;
    }
    names.splice(at, 0, dragged.name);

    // which group it belongs to
    for (const g of shown.groups) {
      g.items = g.items.filter((n) => n !== dragged.name);
    }
    if (targetGroup) targetGroup.items.push(dragged.name);

    // the sidebar order follows what you see: loose pages first, then each group
    const rank = new Map(names.map((n, i) => [n, i]));
    const byRank = (list) =>
      list.filter((n) => rank.has(n)).sort((a, b) => rank.get(a) - rank.get(b));
    const nowGrouped = new Set(shown.groups.flatMap((g) => g.items));
    const sequence = [
      ...names.filter((n) => !nowGrouped.has(n)),
      ...shown.groups.flatMap((g) => byRank(g.items)),
    ];

    await window.api.setGroups(dir, shown.groups);
    if (dragged.parentPath === dir) {
      await reorderDir(dir, sequence);
    } else {
      const result = await moveEntry(dragged.path, dir, sequence);
      if (result.error) showNotice(result.error);
    }
  } catch (err) {
    console.error(err);
    showNotice("Could not move that.");
  } finally {
    drag.current = null;
    viewEl.classList.remove("is-dragging");
  }
}

function wireCardDrag(card, entry) {
  card.addEventListener("dragstart", (e) => {
    if (e.target !== card) return; // dragging selected text is not moving the box
    drag.current = {
      path: entry.path,
      name: entry.name,
      isDirectory: entry.isDirectory,
      parentPath: shown.path,
    };
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", entry.name);
    card.classList.add("dragging");
    setTimeout(() => viewEl.classList.add("is-dragging"), 0);
  });

  card.addEventListener("dragend", () => {
    drag.current = null;
    viewEl.classList.remove("is-dragging");
    card.classList.remove("dragging");
    clearMarks();
  });

  function resolve(e) {
    const d = drag.current;
    if (!d || !shown || d.path === entry.path) return null;
    const zone = zoneFor(e, card, entry.isDirectory);
    const targetDir = zone === "inside" ? entry.path : shown.path;
    if (!canDropInto(targetDir)) return null;
    return { d, zone };
  }

  card.addEventListener("dragover", (e) => {
    if (!drag.current) return;
    if (drag.current.path === entry.path) {
      e.stopPropagation(); // not a place to drop
      return;
    }
    const hit = resolve(e);
    if (!hit) return;
    e.preventDefault();
    e.stopPropagation();
    clearMarks();
    card.classList.add("drop-" + hit.zone);
  });

  card.addEventListener("dragleave", (e) => {
    if (!card.contains(e.relatedTarget)) {
      card.classList.remove("drop-before", "drop-after", "drop-inside");
    }
  });

  card.addEventListener("drop", async (e) => {
    const hit = resolve(e);
    if (!hit) return;
    e.preventDefault();
    e.stopPropagation();
    clearMarks();
    if (hit.zone === "inside") {
      await dropItem(hit.d, entry.path, null, "end");
    } else {
      await dropInView(hit.d, groupOf(entry.name), entry.name, hit.zone);
    }
  });
}

// dropping on the empty part of a group puts the page at the end of that group
function wireSectionDrop(section, groupId) {
  const allowed = () => shown && drag.current && canDropInto(shown.path);

  section.addEventListener("dragover", (e) => {
    if (!allowed()) return;
    e.preventDefault();
    clearMarks();
    section.classList.add("drop-end");
  });

  section.addEventListener("dragleave", (e) => {
    if (!section.contains(e.relatedTarget))
      section.classList.remove("drop-end");
  });

  section.addEventListener("drop", async (e) => {
    if (!allowed()) return;
    e.preventDefault();
    e.stopPropagation();
    clearMarks();
    await dropInView(drag.current, groupId, null, "end");
  });
}

// dropping outside any group puts the page at the end, with no group
const onBlank = (e) => e.target === viewEl || e.target === sectionsEl;

viewEl.addEventListener("dragover", (e) => {
  if (!shown || !drag.current || !onBlank(e)) return;
  if (!canDropInto(shown.path)) return;
  e.preventDefault();
});

viewEl.addEventListener("drop", async (e) => {
  if (!shown || !drag.current || !onBlank(e)) return;
  if (!canDropInto(shown.path)) return;
  e.preventDefault();
  clearMarks();
  await dropInView(drag.current, null, null, "end");
});
