import {
  fileRenamed,
  fileDeleted,
  flushSave,
  setPageSettingsIfOpen,
  setSummaryIfOpen,
  refreshNotesState,
} from "../files.js";
import { openFileDialog } from "../dialog.js";
import { editInline } from "../inline-edit.js";
import { parseDocument, serializeDocument } from "../pages.js";
import { folderRenamed } from "../folder-view.js";
import {
  state,
  selectRoot,
  setSelected,
  setActive,
  renameExpanded,
  refreshDir,
  notifyTreeChange,
} from "./state.js";
import { displayName, isDocumentName } from "./helpers.js";

export async function toggleFolderKind(entry) {
  const next = entry.kind === "notes" ? "manuscript" : "notes";
  await window.api.setFolderKind(entry.path, next);
  await refreshDir(entry.path.replace(/[\\/][^\\/]*$/, ""));
  notifyTreeChange();
  refreshNotesState();
}

// the rename itself. Returns an error message, or nothing when it worked
async function renameTo({ entry, parent, typed }) {
  const isHtml = !entry.isDirectory && isDocumentName(entry.name);
  const newName = isHtml && !isDocumentName(typed) ? typed + ".html" : typed;

  await flushSave();
  const result = await window.api.renameEntry(entry.path, newName);
  if (result.error) return result.error;

  fileRenamed(entry.path, result.path);
  renameExpanded(entry.path, result.path);
  folderRenamed(entry.path, result.path);
  state.registry.delete(entry.path);
  await refreshDir(parent.path);
  notifyTreeChange();
}

// rename right where the name is shown: a sidebar row, a box title, or a folder heading
export function startRename({ entry, parent, el, className }) {
  editInline(el, {
    value: displayName(entry),
    className,
    onCommit: (typed) => renameTo({ entry, parent, typed }),
  });
}

// ----- delete -----
export async function removeItem({ entry, item }) {
  await flushSave();
  const result = await window.api.deleteEntry(entry.path, displayName(entry));
  if (!result.deleted) return;

  fileDeleted(entry.path);
  state.registry.delete(entry.path);
  state.expanded.delete(entry.path);

  if (state.target && item.contains(state.target.container)) selectRoot();
  if (state.selectedRow && item.contains(state.selectedRow)) setSelected(null);
  if (state.activeRow && item.contains(state.activeRow)) setActive(null);
  item.remove();
  notifyTreeChange();
}

// ----- page settings: page size + whether the page counts toward the goal -----
export async function changePageSize(entry) {
  await flushSave();
  const doc = parseDocument(await window.api.readFile(entry.path));
  const inNotes = await window.api.isInNotes(entry.path);
  openFileDialog({
    title: "Page settings",
    okLabel: "Apply",
    askName: false,
    askCounts: !inNotes,
    page: doc.page,
    counts: doc.counts,
    askIcon: true,
    icon: doc.icon,
    onSubmit: async ({ page, counts, icon }) => {
      await window.api.writeFile(
        entry.path,
        serializeDocument(doc.html, { ...doc, page, counts, icon }),
      );
      setPageSettingsIfOpen(entry.path, { page, counts, icon });

      // re-read the folder so the sidebar and the boxes show the new icon
      await refreshDir(entry.path.replace(/[\\/][^\\/]*$/, ""));
      notifyTreeChange();
    },
  });
}

// ----- edit the summary of a document or folder (popup version) -----
export async function editSummary(entry) {
  await flushSave();

  let current = "";
  let doc = null;
  if (entry.isDirectory) {
    current = await window.api.getFolderSummary(entry.path);
  } else {
    doc = parseDocument(await window.api.readFile(entry.path));
    current = doc.summary;
  }

  openFileDialog({
    title: "Summary",
    okLabel: "Save",
    askName: false,
    askPage: false,
    askSummary: true,
    summary: current,
    onSubmit: async ({ summary }) => {
      const text = summary.trim();
      if (entry.isDirectory) {
        await window.api.setFolderSummary(entry.path, text);
      } else {
        await window.api.writeFile(
          entry.path,
          serializeDocument(doc.html, { ...doc, summary: text }),
        );
        setSummaryIfOpen(entry.path, text);
      }
      notifyTreeChange(); // repaints the boxes
    },
  });
}
