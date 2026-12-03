# Writeland — changes, round 11: folder types

Blocks marked `// FILE: path` are complete files: create that file. Everything else is an edit to an existing file. `main.js` and `preload.js` change, so restart `npm run dev` fully.

What it does:

- Making a folder now opens a small popup with the folder name and two types, each explained in plain words:
  - **Manuscript**: your story. Words count toward your daily goal.
  - **Notes**: outlines, worldbuilding, research, drafts you are not sure about. Words do not count toward your goal.
- The type is inherited: everything inside a Notes folder is Notes, including pages and folders you add later. Pages inside Notes do not show the "count words" checkbox.
- A new folder starts with the same type as the folder it is made in (the top level starts as Manuscript).
- Right-click a folder → **Change to Notes folder** / **Change to Manuscript folder**.
- Notes folders get a dashed folder icon in the sidebar.
- Trash is not in this round. It is a separate change that comes next.

---

## 1. `main.js`

### 1a. Add after `orderReplace`

```js
// folders are "manuscript" unless their hidden file says "notes"
function folderKind(dirPath) {
  const meta = readFolderMeta(dirPath)
  return meta && meta.kind === 'notes' ? 'notes' : 'manuscript'
}

// true if this path, or any folder above it, is a Notes folder
function inNotes(targetPath) {
  let current = path.resolve(targetPath)
  for (;;) {
    if (folderKind(current) === 'notes') return true
    const parent = path.dirname(current)
    if (parent === current) return false
    current = parent
  }
}
```

### 1b. In `listDirectory`, add `kind` to each entry

Replace the `.map((entry) => ({ ... }))` part with:

```js
    .map((entry) => {
      const full = path.join(dirPath, entry.name)
      const item = {
        name: entry.name,
        path: full,
        isDirectory: entry.isDirectory(),
      }
      if (item.isDirectory && folderKind(full) === 'notes') item.kind = 'notes'
      return item
    })
```

(If `listDirectory` in your file also adds `icon` to entries, keep that part as it is.)

### 1c. Add these handlers next to the other `workspace:` handlers

```js
ipcMain.handle('folder:kind', (event, dirPath) => folderKind(dirPath))

ipcMain.handle('folder:setKind', (event, { dirPath, kind }) => {
  const meta = { ...(readFolderMeta(dirPath) || {}) }
  if (kind === 'notes') meta.kind = 'notes'
  else delete meta.kind
  writeFolderMeta(dirPath, meta)
})

// is this folder or page inside a Notes folder?
ipcMain.handle('path:inNotes', (event, targetPath) => inNotes(targetPath))
```

## 2. `preload.js`

Add inside `exposeInMainWorld`:

```js
  folderKind: (dirPath) => ipcRenderer.invoke('folder:kind', dirPath),
  setFolderKind: (dirPath, kind) =>
    ipcRenderer.invoke('folder:setKind', { dirPath, kind }),
  isInNotes: (targetPath) => ipcRenderer.invoke('path:inNotes', targetPath),
```

## 3. `index.html`

Add the dialog as a direct child of `<body>`, next to the other dialogs:

```html
<div id="folder-dialog-backdrop" hidden>
  <form id="folder-dialog">
    <h3>New folder</h3>

    <label class="field-label" for="folder-dialog-name">Name</label>
    <input id="folder-dialog-name" spellcheck="false" autocomplete="off" />

    <div class="field-label type-label">What is this folder for?</div>
    <div class="type-options">
      <label class="type-option">
        <input type="radio" name="folder-kind" value="manuscript" checked />
        <span class="type-card">
          <span class="type-name">Manuscript</span>
          <span class="type-desc">Your story: chapters, scenes, parts. Words count toward your daily goal.</span>
        </span>
      </label>
      <label class="type-option">
        <input type="radio" name="folder-kind" value="notes" />
        <span class="type-card">
          <span class="type-name">Notes</span>
          <span class="type-desc">Outlines, worldbuilding, research, ideas. Words here do not count toward your goal.</span>
        </span>
      </label>
    </div>

    <div id="folder-dialog-error" class="dialog-error"></div>

    <div class="dialog-buttons">
      <button type="button" id="folder-dialog-cancel" class="plain-button">Cancel</button>
      <button type="submit" id="folder-dialog-ok" class="accent-button">Create</button>
    </div>
  </form>
</div>
```

Add one item to the folder context menu, right after `<... id="ctx-page">`:

```html
<button id="ctx-kind" hidden></button>
```

(Use the same element type and `class` the other items in `#context-menu` use, for example the `ctx-summary` one.)

Add the stylesheet link next to the others: `<link rel="stylesheet" href="styles/folder-dialog.css" />`

## 4. `styles/folder-dialog.css` (new file)

```css
#folder-dialog-backdrop {
  position: fixed;
  inset: 0;
  z-index: 300;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.35);
}

#folder-dialog-backdrop[hidden] {
  display: none;
}

#folder-dialog {
  box-sizing: border-box;
  width: 420px;
  max-width: calc(100vw - 32px);
  padding: 20px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 10px;
  box-shadow: 0 10px 40px rgba(0, 0, 0, 0.3);
}

#folder-dialog h3 {
  margin: 0 0 14px;
  font-size: 16px;
  color: var(--text);
}

#folder-dialog .field-label {
  display: block;
  margin-bottom: 6px;
  font-size: 12px;
  color: var(--text-muted);
}

#folder-dialog .type-label {
  margin-top: 20px;
}

#folder-dialog-name {
  box-sizing: border-box;
  width: 100%;
  height: 32px;
  padding: 0 10px;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--surface);
  color: var(--text);
  font: inherit;
  font-size: 13px;
}

#folder-dialog-name:focus {
  outline: none;
  border-color: var(--accent);
}

.type-options {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.type-option {
  display: block;
  cursor: pointer;
}

.type-option input {
  position: absolute;
  opacity: 0;
  pointer-events: none;
}

.type-card {
  display: block;
  padding: 10px 12px;
  border: 1px solid var(--border);
  border-radius: 8px;
}

.type-option:hover .type-card {
  background: var(--hover);
}

.type-option input:checked + .type-card {
  border-color: var(--accent);
  background: var(--accent-softer);
}

.type-option input:focus-visible + .type-card {
  outline: 2px solid var(--accent);
  outline-offset: 1px;
}

.type-name {
  display: block;
  font-size: 13px;
  font-weight: 600;
  color: var(--text);
}

.type-desc {
  display: block;
  margin-top: 2px;
  font-size: 12px;
  color: var(--text-muted);
}

#folder-dialog .dialog-error {
  min-height: 16px;
  margin-top: 10px;
  font-size: 12px;
  color: #dc2626;
}

#folder-dialog .dialog-buttons {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 8px;
}

/* Notes folders get a dashed outline in the sidebar */
.tree-row.is-notes .tree-icon,
.tree-row.is-notes svg:first-of-type {
  stroke-dasharray: 2 2;
}
```

(If the folder rows in `src/sidebar/tree.js` use a different class name than `.tree-row`, change the two selectors above to match. See section 7.)

## 5. `src/folder-dialog.js` (new file)

```js
// FILE: src/folder-dialog.js
const backdrop = document.getElementById("folder-dialog-backdrop");
const form = document.getElementById("folder-dialog");
const nameInput = document.getElementById("folder-dialog-name");
const errorEl = document.getElementById("folder-dialog-error");
const cancelButton = document.getElementById("folder-dialog-cancel");
const radios = [...form.querySelectorAll('input[name="folder-kind"]')];

let onSubmit = null;

// onSubmit({ name, kind }) returns an error text to show, or nothing to close the popup
export function openFolderDialog({ kind = "manuscript", onSubmit: submit }) {
  onSubmit = submit;
  nameInput.value = "";
  errorEl.textContent = "";
  for (const radio of radios) radio.checked = radio.value === kind;
  backdrop.hidden = false;
  nameInput.focus();
}

function close() {
  backdrop.hidden = true;
  onSubmit = null;
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!onSubmit) return;
  const kind = radios.find((r) => r.checked).value;
  const error = await onSubmit({ name: nameInput.value, kind });
  if (error) errorEl.textContent = error;
  else close();
});

nameInput.addEventListener("input", () => {
  errorEl.textContent = "";
});
cancelButton.addEventListener("click", close);
backdrop.addEventListener("mousedown", (e) => {
  if (e.target === backdrop) close();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !backdrop.hidden) close();
});
```

Add `import "./folder-dialog.js";` to `src/renderer.js` (any place among the other imports).

## 6. `src/sidebar/create.js`

Add the import at the top:

```js
import { openFolderDialog } from "../folder-dialog.js";
```

**Folders.** Replace everything from the comment `// folders: a name box right in the tree` to the end of `startCreate` with:

```js
  // folders: a popup with a name and a type. It starts with the type of the folder you are in.
  const parentKind = (await window.api.isInNotes(parentPath)) ? "notes" : "manuscript";
  openFolderDialog({
    kind: parentKind,
    onSubmit: async ({ name, kind }) => {
      await parentTarget.open();
      const result = await window.api.createEntry(parentPath, name, true);
      if (result.error) return result.error;
      if (kind === "notes") await window.api.setFolderKind(result.path, "notes");
      await refreshDir(parentPath);
      notifyTreeChange();
    },
  });
}
```

Delete the imports that are no longer used in this file (`FOLDER_CLOSED_SVG`, `svgElement`) if nothing else in the file uses them.

**Pages inside Notes.** In the file branch of `startCreate`, before `openFileDialog({`, add:

```js
    const inNotes = await window.api.isInNotes(parentPath);
```

and add `askCounts: !inNotes,` to the options passed to `openFileDialog` (next to `askName: true`). If the dialog code needs `counts` passed to be well defined when `askCounts` is false, pass `counts: true`; the page's own flag stays on and the folder decides.

## 7. Sidebar: show Notes folders and offer the switch

### 7a. `src/sidebar/tree.js`

Where a folder row is built, add the class when the entry is a Notes folder:

```js
if (entry.kind === "notes") row.classList.add("is-notes");
```

`row` is whatever element holds the folder icon and name. Use that element's real class name in the CSS from section 4 in place of `.tree-row` if it differs.

### 7b. `src/sidebar/actions.js`

Where the context menu actions for an entry are built, for **folders only**, add a `toggleKind` action:

```js
toggleKind: async () => {
  const next = entry.kind === "notes" ? "manuscript" : "notes";
  await window.api.setFolderKind(entry.path, next);
  await refreshDir(entry.path.replace(/[\\/][^\\/]*$/, ""));
  notifyTreeChange();
  refreshNotesState();
},
```

and add `refreshNotesState` to the import from `"../files.js"` at the top of the file.

### 7c. `src/sidebar/context-menu.js`

Add next to the other element lookups: `const ctxKind = document.getElementById("ctx-kind");`

In `showContextMenu`, after `ctxPage.hidden = !actions.pageSize;`:

```js
  ctxKind.hidden = !actions.toggleKind;
  if (actions.toggleKind) {
    ctxKind.textContent =
      actions.kindLabel === "notes"
        ? "Change to Manuscript folder"
        : "Change to Notes folder";
  }
```

Add next to the other click handlers: `ctxKind.addEventListener("click", () => choose("toggleKind"));`

Update the comment above `showContextMenu` to include `toggleKind` in the actions list.

In `actions.js`, where the action object for a folder is passed to `showContextMenu`, also pass `kindLabel: entry.kind === "notes" ? "notes" : "manuscript"`.

## 8. `src/files.js`: Notes pages do not count

The page's own "count" setting stays as it is in the file. Notes only change whether the goal counts the page.

Add near the other module-level variables:

```js
let currentInNotes = false;
```

Every place `files.js` calls the goal's `setCounting(...)` (in `openFile`, and in `setPageSettingsIfOpen`), change the argument to include the folder type:

```js
setCounting(counts && !currentInNotes);
```

(`counts` here is whatever value that call passed before.) In `openFile`, right before the `setCounting` call, add:

```js
  currentInNotes = await window.api.isInNotes(filePath);
```

Add this exported function at the bottom, for when a folder's type is switched while a page is open:

```js
// call after a folder's type changes: the open page may now be in (or out of) Notes
export async function refreshNotesState() {
  if (!currentFile) return;
  currentInNotes = await window.api.isInNotes(currentFile);
  setCounting(currentCounts && !currentInNotes);
}
```

`currentFile` and `currentCounts` stand for the variables `files.js` already uses for the open page's path and its own count flag; use their real names. Do not change what is written to the page file: `serializeDocument` keeps using the page's own flag (`currentCounts`), never the combined one.
