import { state } from "./state.js";
import { drag, canDropInto, dropItem } from "./move.js";

const MARKS = ["drop-before", "drop-after", "drop-inside", "drop-root"];

function clearMarks() {
  document
    .querySelectorAll(MARKS.map((m) => "." + m).join(","))
    .forEach((el) => el.classList.remove(...MARKS));
}

// where on the row the pointer is: top = before, bottom = after, middle of a folder = inside
function zoneFor(e, row, isFolder, isOpen) {
  const rect = row.getBoundingClientRect();
  const y = (e.clientY - rect.top) / rect.height;
  if (!isFolder) return y < 0.5 ? "before" : "after";
  if (y < 0.25) return "before";
  if (y > 0.75 && !isOpen) return "after";
  return "inside";
}

export function attachRowDrag({ row, entry, parentPath }) {
  row.draggable = true;

  row.addEventListener("dragstart", (e) => {
    drag.current = {
      path: entry.path,
      name: entry.name,
      isDirectory: entry.isDirectory,
      parentPath,
    };
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", entry.name);
    row.classList.add("dragging");
  });

  row.addEventListener("dragend", () => {
    drag.current = null;
    row.classList.remove("dragging");
    clearMarks();
  });

  function resolve(e) {
    const d = drag.current;
    if (!d || d.path === entry.path) return null;
    const zone = zoneFor(
      e,
      row,
      entry.isDirectory,
      state.expanded.has(entry.path),
    );
    const targetDir = zone === "inside" ? entry.path : parentPath;
    if (!canDropInto(targetDir)) return null;
    return { d, zone };
  }

  row.addEventListener("dragover", (e) => {
    const hit = resolve(e);
    if (!hit) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = "move";
    clearMarks();
    row.classList.add("drop-" + hit.zone);
  });

  row.addEventListener("dragleave", (e) => {
    if (!row.contains(e.relatedTarget)) {
      row.classList.remove("drop-before", "drop-after", "drop-inside");
    }
  });

  row.addEventListener("drop", async (e) => {
    const hit = resolve(e);
    if (!hit) return;
    e.preventDefault();
    e.stopPropagation();
    clearMarks();
    if (hit.zone === "inside") await dropItem(hit.d, entry.path, null, "end");
    else await dropItem(hit.d, parentPath, entry.name, hit.zone);
  });
}

// dropping on the workspace name or on empty space moves to the top level
export function attachRootDrop({ workspaceRow, treeEl, rootEl }) {
  function allowed() {
    return drag.current && canDropInto(state.workspacePath);
  }

  workspaceRow.addEventListener("dragover", (e) => {
    if (!allowed()) return;
    e.preventDefault();
    clearMarks();
    workspaceRow.classList.add("drop-inside");
  });
  workspaceRow.addEventListener("dragleave", (e) => {
    if (!workspaceRow.contains(e.relatedTarget)) {
      workspaceRow.classList.remove("drop-inside");
    }
  });
  workspaceRow.addEventListener("drop", async (e) => {
    if (!allowed()) return;
    e.preventDefault();
    clearMarks();
    await dropItem(drag.current, state.workspacePath, null, "end");
  });

  const isEmptySpace = (e) => e.target === treeEl || e.target === rootEl;

  treeEl.addEventListener("dragover", (e) => {
    if (!allowed() || !isEmptySpace(e)) return;
    e.preventDefault();
    clearMarks();
    treeEl.classList.add("drop-root");
  });
  treeEl.addEventListener("dragleave", (e) => {
    if (!treeEl.contains(e.relatedTarget)) treeEl.classList.remove("drop-root");
  });
  treeEl.addEventListener("drop", async (e) => {
    if (!allowed() || !isEmptySpace(e)) return;
    e.preventDefault();
    clearMarks();
    await dropItem(drag.current, state.workspacePath, null, "end");
  });
}
