import {
  getCurrentFile,
  getSummary,
  setSummary,
  onFileChange,
} from "./files.js";
import { queueWrite } from "./pending.js";
import { createSummaryField } from "./summary-field.js";

const panel = document.getElementById("summary-panel");
const mount = document.getElementById("summary-mount");

const field = createSummaryField({
  placeholder: "Write a short summary of this page…",
  getSaved: () => getSummary(),
  onSave: (text) => queueWrite(() => setSummary(text)),
});
mount.append(field.root);

function refresh() {
  const file = getCurrentFile();
  panel.classList.toggle("disabled", !file);
  field.textarea.disabled = !file;
  field.textarea.placeholder = file
    ? "Write a short summary of this page…"
    : "Open a page to write its summary.";
  if (!file) {
    field.setValue("");
    return;
  }
  // never overwrite what you are typing
  if (!field.isFocused()) field.setValue(getSummary());
}

onFileChange(refresh);
refresh();
