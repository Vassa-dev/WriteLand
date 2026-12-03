import { openFile } from "../files.js";
import { getLastPage, setLastPage, serializeDocument } from "../pages.js";
import { openFileDialog } from "../dialog.js";
import { state, selectRoot, refreshDir, notifyTreeChange } from "./state.js";
import { openFolderDialog } from "../folder-dialog.js";

// "new file" opens a popup. "new folder" shows a name box in the tree.
export async function startCreate(isDirectory) {
  if (!state.target || !state.target.container.isConnected) selectRoot();
  const parentTarget = state.target;
  const parentPath = parentTarget.path;

  // files: a popup with a name and a page size
  if (!isDirectory) {
    const inNotes = await window.api.isInNotes(parentPath);
    openFileDialog({
      title: "New File",
      okLabel: "Create",
      askName: true,
      page: getLastPage(),
      askCounts: !inNotes,
      counts: true,
      askIcon: true,
      onSubmit: async ({ name, page, counts, icon }) => {
        await parentTarget.open();
        const result = await window.api.createEntry(parentPath, name, false);
        if (result.error) return result.error;

        setLastPage(page);
        await window.api.writeFile(result.path, serializeDocument("", { page, counts, icon }));
        await refreshDir(parentPath);
        notifyTreeChange();

        // open it so you can start writing
        const handle = state.registry.get(result.path);
        if (handle) handle.activate();
        else openFile(result.path);
      },
    });
    return;
  }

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
