// the workspace row at the top of the sidebar
const treeEl = document.getElementById("tree");
const workspaceChevron = document.getElementById("workspace-chevron");
const workspaceName = document.getElementById("workspace-name");
const iconClosed = document.getElementById("icon-closed");
const iconOpen = document.getElementById("icon-open");

export function setWorkspaceName(name) {
  workspaceName.textContent = name;
}

export function isWorkspaceExpanded() {
  return !treeEl.hidden;
}

export function setWorkspaceExpanded(expanded) {
  treeEl.hidden = !expanded;
  workspaceChevron.classList.toggle("collapsed", !expanded);
  iconClosed.toggleAttribute("hidden", expanded);
  iconOpen.toggleAttribute("hidden", !expanded);
}
