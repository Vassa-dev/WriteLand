# Writeland — changes, round 12: add buttons in the folder view, and "Organize into sections"

Blocks marked `// FILE: path` are complete files: create that file. Everything else is an edit to an existing file. `main.js` and `preload.js` do not change.

What it does:

- **Folder view header.** The "New section" button is gone from there. In its place, two quiet buttons: **+ Add page or folder** and **Organize into sections**.
- **+ Add page or folder** (header) opens a tiny menu: New page, New folder. The new item is created in the folder you are looking at.
- **Every section heading gets its own +** with the same menu. The new page or folder lands at the end of that section.
- **Organize into sections** opens a popup:
  - Every section is a block, and every page or folder is a small block with just its title. No summaries.
  - **Drag** a title from one section into another. Pull it near the top or bottom edge of the list and the list scrolls by itself, so section 5 to section 50 is one drag. Drop on another title to put it before or after that one, or on the section's empty space to put it at the end.
  - **Or click** a title: a small "Move to…" list opens with every section and a filter box. Type a few letters of the section name, press Enter or click, done.
  - **+ New section** is in the popup's top bar. A section's name can be edited right in the popup, and its ✕ removes the section (the pages stay).
  - Changes happen right away, and the folder view behind the popup updates too.
- Not in this round: moving whole sections up and down. We can add that once you have tried this.

---

## 1. `src/icons.js`

If there is no plus icon yet, add one in the same format as `EDIT_SVG` (same helper, same kind of string):

```js
export const PLUS_SVG = /* same format as EDIT_SVG */ '<svg viewBox="0 0 16 16"><path d="M8 3v10M3 8h10" /></svg>';
```

If `EDIT_SVG` is just the inner shapes and not a whole `<svg>`, write `PLUS_SVG` the same way (only the `<path d="M8 3v10M3 8h10" />` part). The point is that `svgElement(PLUS_SVG)` gives a small plus that is drawn like the other icons (stroke, no fill, `viewBox` 0 0 16 16).

## 2. `index.html`

### 2a. Header buttons

In `#folder-header`, replace the `<button id="add-group" ...> ... </button>` block with:

```html
<div id="folder-actions">
  <button id="folder-add" class="link-button" title="Add a page or a folder here">
    <svg viewBox="0 0 16 16"><path d="M8 3v10M3 8h10" /></svg>
    Add page or folder
  </button>
  <button id="organize-button" class="link-button" title="Move pages between sections">
    <svg viewBox="0 0 16 16"><path d="M2.5 4h11M2.5 8h11M2.5 12h7" /></svg>
    Organize into sections
  </button>
</div>
```

### 2b. The small add menu and the organize popup

Add both as direct children of `<body>`, next to the other popovers and dialogs:

```html
<div id="add-menu" hidden>
  <button data-kind="page">New page</button>
  <button data-kind="folder">New folder</button>
</div>

<div id="organize-backdrop" hidden>
  <div id="organize-dialog" role="dialog" aria-label="Organize into sections">
    <div id="organize-head">
      <h3>Organize into sections</h3>
      <button id="organize-new" class="link-button">
        <svg viewBox="0 0 16 16"><path d="M8 3v10M3 8h10" /></svg>
        New section
      </button>
      <span class="organize-spacer"></span>
      <button id="organize-close" title="Close (Esc)">
        <svg viewBox="0 0 10 10"><path d="M2.5 2.5l5 5M7.5 2.5l-5 5" /></svg>
      </button>
    </div>
    <p id="organize-tip">
      Drag a title into a section. Near the top or bottom edge the list scrolls by itself.
      Or click a title to pick the section from a list.
    </p>
    <div id="organize-body"></div>
  </div>

  <div id="organize-move" hidden>
    <input id="organize-move-filter" placeholder="Move to…" spellcheck="false" autocomplete="off" />
    <div id="organize-move-list"></div>
  </div>
</div>
```

Add the stylesheet link next to the others: `<link rel="stylesheet" href="styles/organize.css" />`

## 3. `src/folder-view.js`

### 3a. Imports and elements

Add `PLUS_SVG` to the import from `"./icons.js"`, and `startCreate` as a new import:

```js
import { startCreate } from "./sidebar/create.js";
```

Replace the line `const addGroupButton = document.getElementById("add-group");` with:

```js
const addButton = document.getElementById("folder-add");
const organizeButton = document.getElementById("organize-button");
const addMenu = document.getElementById("add-menu");
```

### 3b. Make `paint()` tell listeners

Rename the existing `function paint() { ... }` to `function paintBody() { ... }` (nothing inside changes), then add right above it:

```js
// other parts (the organize popup) redraw when the folder view does
const paintListeners = [];
export function onFolderPaint(fn) {
  paintListeners.push(fn);
}

function paint() {
  paintBody();
  for (const fn of paintListeners) fn();
}
```

### 3c. Replace the "New section" button handler

Delete the whole `addGroupButton.addEventListener("click", async () => { ... });` block. In its place add:

```js
// ----- used by the organize popup -----
export function getShown() {
  return shown;
}

export async function addSection() {
  if (!shown) return null;
  const group = { id: "g" + Date.now().toString(36), name: "New section", items: [] };
  shown.groups.push(group);
  await saveGroups();
  paint();
  return group;
}

export async function renameSection(group, name) {
  group.name = (name.trim() || "Section").slice(0, 120);
  await saveGroups();
  paint();
}

export async function removeSection(group) {
  await removeGroup(group); // saves and repaints
}

// put a page or folder of this folder into a section (null = no section),
// before or after another one, or at the end
export async function placeEntry(entry, groupId, refName, zone) {
  if (!shown) return;
  await dropInView(
    {
      path: entry.path,
      name: entry.name,
      isDirectory: entry.isDirectory,
      parentPath: shown.path,
    },
    groupId,
    refName,
    zone,
  );
  Object.assign(shown, await loadFolder(shown.path));
  paint();
}

// ----- adding pages and folders from the folder view -----
let addMenuGroup = null;

function openAddMenu(anchor, groupId) {
  addMenuGroup = groupId;
  addMenu.hidden = false;
  const rect = anchor.getBoundingClientRect();
  const { offsetWidth: w, offsetHeight: h } = addMenu;
  addMenu.style.left = Math.max(4, Math.min(rect.left, window.innerWidth - w - 4)) + "px";
  addMenu.style.top = Math.min(rect.bottom + 4, window.innerHeight - h - 4) + "px";
}

function closeAddMenu() {
  addMenu.hidden = true;
}

async function createHere(isDirectory, groupId) {
  if (!shown) return;
  const dir = shown.path;
  await startCreate(isDirectory, {
    path: dir,
    // runs after the item exists, before a new page is opened
    onCreated: async (newPath) => {
      if (!shown || shown.path !== dir) return;
      const name = newPath.split(/[\\/]/).pop();
      Object.assign(shown, await loadFolder(dir));
      const entry = shown.entries.find((e) => e.name === name);
      if (entry) await placeEntry(entry, groupId, null, "end");
    },
  });
}

addButton.addEventListener("click", (e) => {
  e.stopPropagation();
  if (!addMenu.hidden) closeAddMenu();
  else openAddMenu(addButton, null);
});

addMenu.addEventListener("click", (e) => {
  const button = e.target.closest("button[data-kind]");
  if (!button) return;
  const groupId = addMenuGroup;
  closeAddMenu();
  createHere(button.dataset.kind === "folder", groupId);
});

document.addEventListener("click", (e) => {
  if (!addMenu.hidden && !addMenu.contains(e.target)) closeAddMenu();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeAddMenu();
});

organizeButton.addEventListener("click", () => {
  document.dispatchEvent(new CustomEvent("writeland:organize"));
});
```

### 3d. A + on every section heading

In `makeSection`, in the part that builds the heading (the `if (group) { ... }` block that creates `head`), add this right before `section.append(head);`:

```js
    const add = document.createElement("button");
    add.className = "section-add";
    add.title = "Add a page or folder to this section";
    add.append(svgElement(PLUS_SVG));
    add.addEventListener("click", (e) => {
      e.stopPropagation();
      if (!addMenu.hidden) closeAddMenu();
      else openAddMenu(add, group.id);
    });
    head.append(add);
```

(`makeSection` may be called with a slightly different signature in your file than the one in the earlier rounds. Use whatever name holds the group object there.)

Also change the empty-folder message in `paintBody` to: `"Nothing in this folder yet. Use Add page or folder above."`

## 4. `src/sidebar/create.js`

Add the optional second argument to `startCreate`, and a way to say which folder to create in.

Change the first lines of the function from

```js
export async function startCreate(isDirectory) {
  if (!state.target || !state.target.container.isConnected) selectRoot();
```

to

```js
export async function startCreate(isDirectory, options = {}) {
  // called from the folder view: create inside that folder, as if its row was selected
  if (options.path) {
    const handle =
      options.path === state.workspacePath ? null : state.registry.get(options.path);
    if (handle) setSelected(handle);
    else selectRoot();
  }
  if (!state.target || !state.target.container.isConnected) selectRoot();
```

and add `setSelected` to the import from `"./state.js"` if it is not imported there yet (it is the function the tree uses when you click a row; if it has another name in `state.js`, use that one).

Then call `onCreated` in both branches, once the new item exists and the tree has been refreshed:

- In the page branch, right after `notifyTreeChange();` and **before** the lines that open the new page, add:

  ```js
        if (options.onCreated) await options.onCreated(result.path);
  ```

- In the folder branch (the `onSubmit` of `openFolderDialog`), right after `notifyTreeChange();`, add the same line:

  ```js
      if (options.onCreated) await options.onCreated(result.path);
  ```

Nothing else in `create.js` changes. Without the extra argument it behaves exactly as before.

## 5. `src/organize.js` (new file)

```js
// FILE: src/organize.js
import {
  getShown,
  onFolderPaint,
  placeEntry,
  addSection,
  renameSection,
  removeSection,
} from "./folder-view.js";
import { FOLDER_CLOSED_SVG, FILE_SVG, CLOSE_SVG, svgElement } from "./icons.js";
import { displayName, isDocumentName } from "./sidebar/helpers.js";

const backdrop = document.getElementById("organize-backdrop");
const body = document.getElementById("organize-body");
const closeButton = document.getElementById("organize-close");
const newButton = document.getElementById("organize-new");
const moveMenu = document.getElementById("organize-move");
const moveFilter = document.getElementById("organize-move-filter");
const moveList = document.getElementById("organize-move-list");

let isOpen = false;
let dragged = null; // the entry being dragged
let pointerY = 0;
let scrollTimer = null;
let moveFor = null; // the entry the "Move to" list is open for

function open() {
  if (!getShown()) return;
  isOpen = true;
  backdrop.hidden = false;
  render();
}

function close() {
  isOpen = false;
  backdrop.hidden = true;
  closeMove();
  stopScroll();
  dragged = null;
}

document.addEventListener("writeland:organize", open);
closeButton.addEventListener("click", close);
backdrop.addEventListener("mousedown", (e) => {
  if (e.target === backdrop) close();
});
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || !isOpen) return;
  if (!moveMenu.hidden) closeMove();
  else close();
});

// the folder view behind us changed: redraw
onFolderPaint(() => {
  if (isOpen) render();
});

newButton.addEventListener("click", async () => {
  const group = await addSection();
  if (!group) return;
  // show the new section and put the cursor in its name
  const input = body.querySelector(`[data-group="${group.id}"] .org-name`);
  if (input) {
    input.scrollIntoView({ block: "center" });
    input.focus();
    input.select();
  }
});

// ----- drawing -----
function render() {
  const shown = getShown();
  if (!shown || !isOpen) return;
  const scrollTop = body.scrollTop;

  const entries = shown.entries.filter((e) => e.isDirectory || isDocumentName(e.name));
  const grouped = new Set(shown.groups.flatMap((g) => g.items));

  const blocks = [makeBlock(null, entries.filter((e) => !grouped.has(e.name)))];
  for (const g of shown.groups) {
    blocks.push(makeBlock(g, entries.filter((e) => g.items.includes(e.name))));
  }
  body.replaceChildren(...blocks);
  body.scrollTop = scrollTop;
}

function makeBlock(group, list) {
  const block = document.createElement("section");
  block.className = "org-section";
  block.dataset.group = group ? group.id : "";

  const head = document.createElement("div");
  head.className = "org-head";

  if (group) {
    const input = document.createElement("input");
    input.className = "org-name";
    input.value = group.name;
    input.spellcheck = false;
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") input.blur();
      if (e.key === "Escape") {
        e.stopPropagation();
        input.value = group.name;
        input.blur();
      }
    });
    input.addEventListener("change", () => renameSection(group, input.value));
    head.append(input);

    const count = document.createElement("span");
    count.className = "org-count";
    count.textContent = list.length;
    head.append(count);

    const remove = document.createElement("button");
    remove.className = "org-remove";
    remove.title = "Remove section (the pages stay)";
    remove.append(svgElement(CLOSE_SVG));
    remove.addEventListener("click", () => removeSection(group));
    head.append(remove);
  } else {
    const title = document.createElement("span");
    title.className = "org-title";
    title.textContent = "Not in a section";
    head.append(title);

    const count = document.createElement("span");
    count.className = "org-count";
    count.textContent = list.length;
    head.append(count);
  }
  block.append(head);

  const chips = document.createElement("div");
  chips.className = "org-chips";
  if (list.length) {
    chips.replaceChildren(...list.map((entry) => makeChip(entry, group ? group.id : null)));
  } else {
    const hint = document.createElement("span");
    hint.className = "org-empty";
    hint.textContent = "Drop pages here";
    chips.append(hint);
  }
  block.append(chips);

  // dropping on the empty part of a section puts it at the end
  block.addEventListener("dragover", (e) => {
    if (!dragged) return;
    e.preventDefault();
    clearMarks();
    block.classList.add("drop-end");
  });
  block.addEventListener("dragleave", (e) => {
    if (!block.contains(e.relatedTarget)) block.classList.remove("drop-end");
  });
  block.addEventListener("drop", async (e) => {
    if (!dragged) return;
    e.preventDefault();
    const entry = dragged;
    finishDrag();
    await placeEntry(entry, group ? group.id : null, null, "end");
  });

  return block;
}

function makeChip(entry, groupId) {
  const chip = document.createElement("div");
  chip.className = "org-chip" + (entry.isDirectory ? " org-folder" : "");
  chip.draggable = true;
  chip.title = displayName(entry);

  const label = document.createElement("span");
  label.className = "org-label";
  label.textContent = displayName(entry);
  chip.append(svgElement(entry.isDirectory ? FOLDER_CLOSED_SVG : FILE_SVG), label);

  chip.addEventListener("click", () => openMove(chip, entry));

  chip.addEventListener("dragstart", (e) => {
    dragged = entry;
    closeMove();
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", entry.name);
    chip.classList.add("dragging");
    startScroll();
  });
  chip.addEventListener("dragend", () => {
    chip.classList.remove("dragging");
    finishDrag();
  });

  // left half of a title = before it, right half = after it
  chip.addEventListener("dragover", (e) => {
    if (!dragged || dragged.name === entry.name) return;
    e.preventDefault();
    e.stopPropagation();
    clearMarks();
    const rect = chip.getBoundingClientRect();
    chip.classList.add((e.clientX - rect.left) / rect.width < 0.5 ? "drop-before" : "drop-after");
  });
  chip.addEventListener("dragleave", (e) => {
    if (!chip.contains(e.relatedTarget)) chip.classList.remove("drop-before", "drop-after");
  });
  chip.addEventListener("drop", async (e) => {
    if (!dragged || dragged.name === entry.name) return;
    e.preventDefault();
    e.stopPropagation();
    const rect = chip.getBoundingClientRect();
    const zone = (e.clientX - rect.left) / rect.width < 0.5 ? "before" : "after";
    const moving = dragged;
    finishDrag();
    await placeEntry(moving, groupId, entry.name, zone);
  });

  return chip;
}

function clearMarks() {
  body
    .querySelectorAll(".drop-before, .drop-after, .drop-end")
    .forEach((el) => el.classList.remove("drop-before", "drop-after", "drop-end"));
}

function finishDrag() {
  dragged = null;
  stopScroll();
  clearMarks();
}

// ----- scrolling by itself while dragging near the top or bottom edge -----
document.addEventListener(
  "dragover",
  (e) => {
    if (dragged) pointerY = e.clientY;
  },
  true,
);

function startScroll() {
  stopScroll();
  scrollTimer = setInterval(() => {
    const rect = body.getBoundingClientRect();
    const edge = 70;
    let dy = 0;
    if (pointerY < rect.top + edge) dy = -(rect.top + edge - pointerY) / 3;
    else if (pointerY > rect.bottom - edge) dy = (pointerY - (rect.bottom - edge)) / 3;
    if (dy) body.scrollTop += Math.max(-28, Math.min(28, dy));
  }, 16);
}

function stopScroll() {
  if (scrollTimer) clearInterval(scrollTimer);
  scrollTimer = null;
}

// ----- click a title: pick the section from a list -----
function openMove(chip, entry) {
  moveFor = entry;
  moveFilter.value = "";
  fillMove();
  moveMenu.hidden = false;

  const rect = chip.getBoundingClientRect();
  const { offsetWidth: w, offsetHeight: h } = moveMenu;
  moveMenu.style.left = Math.max(8, Math.min(rect.left, window.innerWidth - w - 8)) + "px";
  moveMenu.style.top = Math.max(8, Math.min(rect.bottom + 4, window.innerHeight - h - 8)) + "px";
  moveFilter.focus();
}

function closeMove() {
  moveMenu.hidden = true;
  moveFor = null;
}

function fillMove() {
  const shown = getShown();
  if (!shown || !moveFor) return;
  const query = moveFilter.value.trim().toLowerCase();
  const current = shown.groups.find((g) => g.items.includes(moveFor.name));
  const options = [{ id: null, name: "Not in a section" }, ...shown.groups].filter(
    (o) => !query || o.name.toLowerCase().includes(query),
  );

  moveList.replaceChildren(
    ...options.map((option) => {
      const button = document.createElement("button");
      button.textContent = option.name;
      const isCurrent = option.id === null ? !current : current && current.id === option.id;
      if (isCurrent) button.classList.add("current");
      button.addEventListener("click", () => moveTo(option.id));
      return button;
    }),
  );
  if (!options.length) {
    const none = document.createElement("div");
    none.className = "org-none";
    none.textContent = "No section with that name";
    moveList.append(none);
  }
}

async function moveTo(groupId) {
  const entry = moveFor;
  closeMove();
  if (entry) await placeEntry(entry, groupId, null, "end");
}

moveFilter.addEventListener("input", fillMove);
moveFilter.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    const first = moveList.querySelector("button");
    if (first) first.click();
  }
});
moveMenu.addEventListener("mousedown", (e) => e.stopPropagation());
backdrop.addEventListener("mousedown", (e) => {
  if (!moveMenu.hidden && !moveMenu.contains(e.target)) closeMove();
});
```

Add `import "./organize.js";` to `src/renderer.js`, after the `folder-view.js` import (or after the other imports if there is none).

## 6. `styles/folder-view.css`

Add at the bottom:

```css
/* the two buttons under the folder's title */
#folder-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 8px;
}

/* a + on each section heading */
.section-add {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--text);
  cursor: pointer;
}

.section-add:hover {
  background: var(--hover);
}

.section-add svg {
  width: 14px;
  height: 14px;
  fill: none;
  stroke: var(--accent-strong);
  stroke-width: 1.6;
  stroke-linecap: round;
}

/* the small New page / New folder menu */
#add-menu {
  position: fixed;
  z-index: 250;
  display: flex;
  flex-direction: column;
  min-width: 140px;
  padding: 4px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 8px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.18);
}

#add-menu[hidden] {
  display: none;
}

#add-menu button {
  padding: 6px 10px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--text);
  font: inherit;
  font-size: 13px;
  text-align: left;
  cursor: pointer;
}

#add-menu button:hover {
  background: var(--hover);
}
```

If `.section-add` sits oddly in the heading row (for example far from the title), give it `margin-left: 2px;` and make sure the heading is a flex row with `align-items: center`, as the pen and remove buttons already are.

## 7. `styles/organize.css` (new file)

```css
#organize-backdrop {
  position: fixed;
  inset: 0;
  z-index: 300;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.35);
}

#organize-backdrop[hidden] {
  display: none;
}

#organize-dialog {
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  width: min(860px, calc(100vw - 48px));
  height: min(680px, calc(100vh - 48px));
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 10px;
  box-shadow: 0 10px 40px rgba(0, 0, 0, 0.3);
  overflow: hidden;
}

#organize-head {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
  padding: 14px 16px 4px;
}

#organize-head h3 {
  margin: 0;
  font-size: 16px;
  color: var(--text);
}

.organize-spacer {
  flex: 1;
}

#organize-head .link-button {
  margin-top: 0;
}

#organize-close {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--text-muted);
  cursor: pointer;
}

#organize-close:hover {
  background: var(--hover);
  color: var(--text);
}

#organize-close svg {
  width: 10px;
  height: 10px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.5;
  stroke-linecap: round;
}

#organize-tip {
  flex-shrink: 0;
  margin: 0;
  padding: 0 16px 12px;
  font-size: 12px;
  color: var(--text-muted);
  border-bottom: 1px solid var(--border);
}

/* the list of sections: this is what scrolls */
#organize-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 8px 16px 24px;
}

.org-section {
  margin-top: 10px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--panel);
}

.org-section.drop-end {
  border-color: var(--accent);
  background: var(--accent-softer);
}

.org-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px 0;
}

.org-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-muted);
}

.org-name {
  box-sizing: border-box;
  flex: 0 1 280px;
  min-width: 0;
  height: 26px;
  padding: 0 6px;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: var(--text);
  font: inherit;
  font-size: 13px;
  font-weight: 600;
}

.org-name:hover {
  border-color: var(--border);
}

.org-name:focus {
  outline: none;
  border-color: var(--accent);
  background: var(--surface);
}

.org-count {
  font-size: 12px;
  color: var(--text-muted);
}

.org-remove {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  margin-left: auto;
  padding: 0;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--text-muted);
  cursor: pointer;
}

.org-remove:hover {
  background: var(--hover);
  color: var(--text);
}

.org-remove svg {
  width: 10px;
  height: 10px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.5;
  stroke-linecap: round;
}

.org-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding: 8px 10px 10px;
  min-height: 24px;
}

.org-empty {
  font-size: 12px;
  color: var(--text-muted);
}

/* one page or folder: just its title */
.org-chip {
  position: relative;
  display: flex;
  align-items: center;
  gap: 6px;
  max-width: 200px;
  height: 28px;
  box-sizing: border-box;
  padding: 0 10px 0 8px;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--surface);
  color: var(--text);
  font-size: 12px;
  cursor: grab;
  user-select: none;
}

.org-chip:hover {
  border-color: var(--accent);
}

.org-chip.dragging {
  opacity: 0.4;
}

.org-chip svg {
  flex: 0 0 auto;
  width: 14px;
  height: 14px;
}

.org-label {
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

/* the line that shows where it will land */
.org-chip.drop-before::before,
.org-chip.drop-after::after {
  content: "";
  position: absolute;
  top: -2px;
  bottom: -2px;
  width: 3px;
  border-radius: 2px;
  background: var(--accent);
}

.org-chip.drop-before::before {
  left: -5px;
}

.org-chip.drop-after::after {
  right: -5px;
}

/* the "Move to" list that opens when you click a title */
#organize-move {
  position: fixed;
  z-index: 310;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  width: 250px;
  padding: 6px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 8px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.25);
}

#organize-move[hidden] {
  display: none;
}

#organize-move-filter {
  box-sizing: border-box;
  width: 100%;
  height: 28px;
  padding: 0 8px;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--surface);
  color: var(--text);
  font: inherit;
  font-size: 13px;
}

#organize-move-filter:focus {
  outline: none;
  border-color: var(--accent);
}

#organize-move-list {
  display: flex;
  flex-direction: column;
  max-height: 240px;
  margin-top: 6px;
  overflow-y: auto;
}

#organize-move-list button {
  padding: 6px 8px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--text);
  font: inherit;
  font-size: 13px;
  text-align: left;
  cursor: pointer;
}

#organize-move-list button:hover {
  background: var(--hover);
}

#organize-move-list button.current {
  color: var(--accent-strong);
  font-weight: 600;
}

.org-none {
  padding: 6px 8px;
  font-size: 12px;
  color: var(--text-muted);
}
```
