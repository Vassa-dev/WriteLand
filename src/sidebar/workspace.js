import { flushSave, closeFile } from "../files.js";
import { showFolder } from "../folder-view.js";
import {
  setWorkspaceExpanded,
  setWorkspaceName,
  isWorkspaceExpanded,
} from "./header.js";
import { state, selectRoot, setActive, rootTarget } from "./state.js";
import { fillFolder } from "./tree.js";
import { startCreate } from "./create.js";
import { attachRootDrop } from "./dnd.js";
import { settleWrites } from "../pending.js";
import { loadGoal } from "../goal.js";

const treeEl = document.getElementById("tree");
const rootEl = document.getElementById("tree-root");
const emptyEl = document.getElementById("sidebar-empty");
const workspaceEl = document.getElementById("sidebar-workspace");
const workspaceRow = document.getElementById("workspace-row");
const welcomeEl = document.getElementById("welcome");

function rootName() {
  return state.workspacePath.split(/[\\/]/).pop();
}

// the workspace name shows the boxes for everything at the top level
function showRoot() {
  selectRoot();
  setWorkspaceExpanded(true);
  showFolder(state.workspacePath, rootName());
}

async function loadWorkspace(rootPath) {
  await flushSave();
  await settleWrites();
  closeFile();
  setActive(null);

  state.workspacePath = rootPath;
  state.expanded.clear();
  state.registry.clear();
  state.registry.set(rootPath, {
    activate: showRoot,
    refreshChildren: () => fillFolder(rootPath, rootEl, 1, rootTarget()),
  });

  setWorkspaceName(rootName());
  selectRoot();
  setWorkspaceExpanded(true);
  emptyEl.hidden = true;
  workspaceEl.hidden = false;
  welcomeEl.hidden = true;
  await loadGoal(rootPath);
  await fillFolder(rootPath, rootEl, 1, state.target);
}

// the name shows the boxes. the arrow collapses or expands the tree
workspaceRow.addEventListener("click", showRoot);
document.getElementById("workspace-chevron").addEventListener("click", (e) => {
  e.stopPropagation();
  setWorkspaceExpanded(!isWorkspaceExpanded());
});

attachRootDrop({ workspaceRow, treeEl, rootEl });

// clicking empty space in the sidebar means "the workspace root"
treeEl.addEventListener("click", (e) => {
  if (e.target === treeEl || e.target === rootEl) selectRoot();
});

// new file / new folder buttons (stopPropagation: don't open the root view)
document.getElementById("new-file").addEventListener("click", (e) => {
  e.stopPropagation();
  startCreate(false);
});
document.getElementById("new-folder").addEventListener("click", (e) => {
  e.stopPropagation();
  startCreate(true);
});

// both buttons open the folder picker; the result arrives via onWorkspaceOpened
document
  .getElementById("open-workspace")
  .addEventListener("click", () => window.api.chooseWorkspace());
document
  .getElementById("welcome-choose")
  .addEventListener("click", () => window.api.chooseWorkspace());
document.getElementById("welcome-skip").addEventListener("click", () => {
  welcomeEl.hidden = true;
});

// File > Open Workspace... and the buttons all end up here
window.api.onWorkspaceOpened(loadWorkspace);

// on launch: reopen the last workspace. A "New Window" starts empty.
const isNewWindow = new URLSearchParams(location.search).has("fresh");

function showEmptyState() {
  emptyEl.hidden = false;
  welcomeEl.hidden = false;
}

if (isNewWindow) {
  showEmptyState();
} else {
  window.api.getWorkspace().then((rootPath) => {
    if (rootPath) loadWorkspace(rootPath);
    else showEmptyState();
  });
}
