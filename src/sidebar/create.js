import { FOLDER_CLOSED_SVG, svgElement } from "../icons.js";
import { openFile } from "../files.js";
import { getLastPage, setLastPage, serializeDocument } from "../pages.js";
import { openFileDialog } from "../dialog.js";
import { state, selectRoot, refreshDir, notifyTreeChange } from "./state.js";

// "new file" opens a popup. "new folder" shows a name box in the tree.
export async function startCreate(isDirectory) {
  if (!state.target || !state.target.container.isConnected) selectRoot();
  const parentTarget = state.target;
  const parentPath = parentTarget.path;

  // files: a popup with a name and a page size
  if (!isDirectory) {
    openFileDialog({
      title: "New File",
      okLabel: "Create",
      askName: true,
      page: getLastPage(),
      askCounts: true,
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

  // folders: a name box right in the tree
  await parentTarget.open();
  const { container, depth } = parentTarget;

  const wrapper = document.createElement("div");
  wrapper.style.setProperty("--depth", depth);

  const row = document.createElement("div");
  row.className = "tree-input-row";

  const spacer = document.createElement("span");
  spacer.className = "tree-spacer";
  const input = document.createElement("input");
  input.className = "tree-input";
  input.spellcheck = false;
  input.placeholder = "Folder name";
  row.append(spacer, svgElement(FOLDER_CLOSED_SVG), input);

  const error = document.createElement("div");
  error.className = "tree-error";
  wrapper.append(row, error);

  container.prepend(wrapper);
  input.scrollIntoView({ block: "nearest" });
  input.focus();

  input.addEventListener("input", () => {
    error.textContent = "";
    input.classList.remove("invalid");
  });

  // remove the name box exactly once, even if blur fires while it is removed
  let finished = false;
  function finish() {
    if (finished) return;
    finished = true;
    wrapper.remove();
  }

  input.addEventListener("keydown", async (e) => {
    if (e.key === "Escape") {
      finish();
      return;
    }
    if (e.key !== "Enter") return;
    e.preventDefault();

    try {
      const result = await window.api.createEntry(
        parentPath,
        input.value,
        true,
      );
      if (result.error) {
        error.textContent = result.error;
        input.classList.add("invalid");
        return;
      }
      finish();
      await refreshDir(parentPath);
      notifyTreeChange();
    } catch (err) {
      error.textContent = "Something went wrong: " + err.message;
      input.classList.add("invalid");
      console.error(err);
    }
  });

  // clicking away cancels
  input.addEventListener("blur", finish);
}
