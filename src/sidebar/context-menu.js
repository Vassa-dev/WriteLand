const ctxMenu = document.getElementById("context-menu");
const ctxAddPage = document.getElementById("ctx-add-page");
const ctxAddFolder = document.getElementById("ctx-add-folder");
const ctxSep = document.getElementById("ctx-sep");
const ctxSummary = document.getElementById("ctx-summary");
const ctxPage = document.getElementById("ctx-page");
const ctxKind = document.getElementById("ctx-kind");

let ctxActions = null;

// actions: { rename, remove, summary, pageSize, addPage, addFolder, toggleKind } (any may be null)
export function showContextMenu(x, y, actions) {
  ctxActions = actions;
  ctxAddPage.hidden = !actions.addPage;
  ctxAddFolder.hidden = !actions.addFolder;
  ctxSep.hidden = !actions.addPage && !actions.addFolder;
  ctxSummary.hidden = !actions.summary;
  ctxPage.hidden = !actions.pageSize;
  ctxKind.hidden = !actions.toggleKind;
  if (actions.toggleKind) {
    ctxKind.textContent =
      actions.kindLabel === "notes"
        ? "Change to Manuscript folder"
        : "Change to Notes folder";
  }
  ctxMenu.hidden = false;
  const { offsetWidth: w, offsetHeight: h } = ctxMenu;
  ctxMenu.style.left = Math.min(x, window.innerWidth - w - 4) + "px";
  ctxMenu.style.top = Math.min(y, window.innerHeight - h - 4) + "px";
}

function hideContextMenu() {
  ctxMenu.hidden = true;
  ctxActions = null;
}

function choose(name) {
  const actions = ctxActions;
  hideContextMenu();
  if (actions && actions[name]) actions[name]();
}

document
  .getElementById("ctx-rename")
  .addEventListener("click", () => choose("rename"));
document
  .getElementById("ctx-delete")
  .addEventListener("click", () => choose("remove"));
ctxAddPage.addEventListener("click", () => choose("addPage"));
ctxAddFolder.addEventListener("click", () => choose("addFolder"));
ctxSummary.addEventListener("click", () => choose("summary"));
ctxPage.addEventListener("click", () => choose("pageSize"));
ctxKind.addEventListener("click", () => choose("toggleKind"));

document.addEventListener("mousedown", (e) => {
  if (!ctxMenu.contains(e.target)) hideContextMenu();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") hideContextMenu();
});
window.addEventListener("blur", hideContextMenu);
