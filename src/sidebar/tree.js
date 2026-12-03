import {
  CHEVRON_SVG,
  FOLDER_CLOSED_SVG,
  FOLDER_OPEN_SVG,
  pageIcon,
  svgElement,
} from "../icons.js";
import { getCurrentFile, openFile } from "../files.js";
import { showFolder } from "../folder-view.js";
import { state, setSelected, setActive } from "./state.js";
import { showContextMenu } from "./context-menu.js";
import {
  startRename,
  removeItem,
  changePageSize,
  editSummary,
  toggleFolderKind,
} from "./actions.js";
import { startCreate } from "./create.js";
import { attachRowDrag } from "./dnd.js";
import { displayName, isDocumentName } from "./helpers.js";

// build one row of the tree (and, for a folder, its children container)
export function makeItem(entry, depth, parent) {
  const item = document.createElement("div");
  item.className = "tree-item";

  const row = document.createElement("div");
  row.className = "tree-row";
  row.style.setProperty("--depth", depth);

  const label = document.createElement("span");
  label.className = "tree-label";
  label.textContent = displayName(entry);
  label.title = displayName(entry); // full name on hover

  const isDocument = !entry.isDirectory && isDocumentName(entry.name);
  let ownTarget = parent; // for a file: its folder. for a folder: itself

  // rename in place; the folder view passes in its own title element
  const rename = (el, className) =>
    startRename({ entry, parent, el: el || label, className });

  const showMenu = (x, y, overrides = {}) => {
    setSelected(row);
    state.target = ownTarget;
    showContextMenu(x, y, {
      rename: () => rename(),
      remove: () => removeItem({ entry, item }),
      summary:
        isDocument || entry.isDirectory ? () => editSummary(entry) : null,
      pageSize: isDocument ? () => changePageSize(entry) : null,
      addPage: entry.isDirectory ? () => startCreate(false) : null,
      addFolder: entry.isDirectory ? () => startCreate(true) : null,
      toggleKind: entry.isDirectory
        ? () => toggleFolderKind(entry)
        : null,
      kindLabel: entry.isDirectory
        ? entry.kind === "notes"
          ? "notes"
          : "manuscript"
        : null,
      ...overrides,
    });
  };

  if (!entry.isDirectory) {
    const spacer = document.createElement("span");
    spacer.className = "tree-spacer";
    row.append(spacer, svgElement(pageIcon(entry.icon)), label);
    item.append(row);

    if (entry.path === getCurrentFile()) setActive(row);

    const activate = () => {
      setSelected(row);
      state.target = parent;
      if (isDocument) {
        setActive(row);
        openFile(entry.path);
      }
    };
    row.addEventListener("click", activate);
    state.registry.set(entry.path, {
      activate,
      showMenu,
      editSummary: () => editSummary(entry),
      rename,
    });
  } else {
    const chevron = svgElement(CHEVRON_SVG);
    let icon = svgElement(FOLDER_CLOSED_SVG);
    icon.classList.add("tree-icon");
    row.append(chevron, icon, label);
    item.append(row);
    if (entry.kind === "notes") row.classList.add("is-notes");

    const children = document.createElement("div");
    children.className = "tree-children";
    children.style.setProperty("--depth", depth + 1);
    children.hidden = true;
    item.append(children);

    const setOpen = async (open) => {
      if (open) await fillFolder(entry.path, children, depth + 1, ownTarget);
      children.hidden = !open;
      if (open) state.expanded.add(entry.path);
      else state.expanded.delete(entry.path);
      chevron.classList.toggle("collapsed", !open);
      const newIcon = svgElement(open ? FOLDER_OPEN_SVG : FOLDER_CLOSED_SVG);
      newIcon.classList.add("tree-icon");
      icon.replaceWith(newIcon);
      icon = newIcon;
    };

    ownTarget = {
      path: entry.path,
      container: children,
      depth: depth + 1,
      open: async () => {
        if (children.hidden) await setOpen(true);
      },
    };

    // the arrow only collapses or expands, so you can tidy the tree while you write
    chevron.addEventListener("click", (e) => {
      e.stopPropagation();
      setOpen(children.hidden);
    });

    // the row shows the folder's boxes (and opens the folder if it was closed)
    const activate = () => {
      setSelected(row);
      state.target = ownTarget;
      if (children.hidden) setOpen(true);
      showFolder(entry.path, displayName(entry));
    };
    row.addEventListener("click", activate);

    state.registry.set(entry.path, {
      activate,
      showMenu,
      editSummary: () => editSummary(entry),
      rename,
      refreshChildren: () =>
        fillFolder(entry.path, children, depth + 1, ownTarget),
    });

    // a rebuilt tree re-opens the folders that were open
    if (state.expanded.has(entry.path)) setOpen(true);
  }

  row.addEventListener("contextmenu", (e) => {
    e.preventDefault();
    showMenu(e.clientX, e.clientY);
  });

  attachRowDrag({ row, entry, parentPath: parent.path });

  return item;
}

export async function fillFolder(dirPath, container, depth, parentTarget) {
  const entries = await window.api.listDir(dirPath);
  container.replaceChildren(
    ...entries.map((entry) => makeItem(entry, depth, parentTarget)),
  );
}
