const editorEl = document.getElementById("editor");
const noFileEl = document.getElementById("no-file");
const folderEl = document.getElementById("folder-view");
const toolbarEl = document.getElementById("toolbar");
const deskEl = document.getElementById("desk");
const backdropEl = document.getElementById("backdrop-picker");

let mode = "none";

export function getDeskMode() {
  return mode;
}

// the desk shows one of: "none" (nothing open), "editor" (a file), "folder" (boxes)
export function setDeskMode(next) {
  mode = next;
  editorEl.hidden = next !== "editor";
  noFileEl.hidden = next !== "none";
  folderEl.hidden = next !== "folder";
  backdropEl.hidden = next !== "folder";
  toolbarEl.classList.toggle("disabled", next !== "editor");
  if (next !== "folder") deskEl.style.background = "";
  if (next === "folder") deskEl.scrollTop = 0;
}
