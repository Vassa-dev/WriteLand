import { setWorkspaceExpanded } from "./header.js";
import { isInside } from "./helpers.js";

const rootEl = document.getElementById("tree-root");

// shared by the other sidebar files
export const state = {
  workspacePath: null,
  target: null, // the folder that "new file" / "new folder" put things in
  selectedRow: null, // the row you last clicked
  activeRow: null, // the row of the open file
  expanded: new Set(), // paths of the folders that are open in the tree
  registry: new Map(), // path -> { activate, showMenu, refreshChildren }
};

export function setSelected(row) {
  if (state.selectedRow) state.selectedRow.classList.remove("selected");
  state.selectedRow = row;
  if (row) row.classList.add("selected");
}

export function setActive(row) {
  if (state.activeRow) state.activeRow.classList.remove("active");
  state.activeRow = row;
  if (row) row.classList.add("active");
}

export function rootTarget() {
  return {
    path: state.workspacePath,
    container: rootEl,
    depth: 1,
    open: async () => setWorkspaceExpanded(true),
  };
}

// back to the workspace root
export function selectRoot() {
  setSelected(null);
  state.target = rootTarget();
}

// when a folder is renamed or moved, keep it open if it was open
export function renameExpanded(oldPath, newPath) {
  for (const p of [...state.expanded]) {
    if (p === oldPath || isInside(p, oldPath)) {
      state.expanded.delete(p);
      state.expanded.add(newPath + p.slice(oldPath.length));
    }
  }
}

// rebuild one folder's rows from disk
export async function refreshDir(dirPath) {
  const handle = state.registry.get(dirPath);
  if (handle && handle.refreshChildren) await handle.refreshChildren();
}

// other parts of the app (the folder view) listen for changes to the tree
const listeners = [];

export function onTreeChange(fn) {
  listeners.push(fn);
}

export function notifyTreeChange() {
  listeners.forEach((fn) => fn());
}
