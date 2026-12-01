import { fileRenamed } from "../files.js";
import { showNotice } from "../statusbar.js";
import {
  state,
  renameExpanded,
  refreshDir,
  notifyTreeChange,
} from "./state.js";
import { isInside } from "./helpers.js";

// what is being dragged right now (shared by the sidebar and the folder view)
export const drag = { current: null };

// a folder can't go into itself or into something inside itself
export function canDropInto(targetDir) {
  const d = drag.current;
  if (!d) return false;
  if (!d.isDirectory) return true;
  return targetDir !== d.path && !isInside(targetDir, d.path);
}

function parentOf(p) {
  return p.replace(/[\\/][^\\/]*$/, "");
}

export async function reorderDir(dirPath, order) {
  await window.api.reorderDir(dirPath, order);
  await refreshDir(dirPath);
  notifyTreeChange();
}

export async function moveEntry(sourcePath, targetDir, order) {
  const sourceDir = parentOf(sourcePath);
  const result = await window.api.moveEntry(sourcePath, targetDir, order);
  if (result.error) return result;

  fileRenamed(sourcePath, result.path);
  renameExpanded(sourcePath, result.path);
  state.registry.delete(sourcePath);

  await refreshDir(sourceDir);
  await refreshDir(targetDir);
  notifyTreeChange();
  return result;
}

// drop `dragged` into targetDir: before/after refName, or at the end
export async function dropItem(dragged, targetDir, refName, zone) {
  try {
    const listing = await window.api.listDir(targetDir);
    const names = listing.map((e) => e.name).filter((n) => n !== dragged.name);
    const at = refName ? names.indexOf(refName) : -1;
    if (at === -1) names.push(dragged.name);
    else names.splice(zone === "before" ? at : at + 1, 0, dragged.name);

    if (targetDir === dragged.parentPath) {
      await reorderDir(targetDir, names);
    } else {
      const result = await moveEntry(dragged.path, targetDir, names);
      if (result.error) showNotice(result.error);
    }
  } catch (err) {
    console.error(err);
    showNotice("Could not move that.");
  } finally {
    drag.current = null;
  }
}
