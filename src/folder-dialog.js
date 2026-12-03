const backdrop = document.getElementById("folder-dialog-backdrop");
const form = document.getElementById("folder-dialog");
const nameInput = document.getElementById("folder-dialog-name");
const errorEl = document.getElementById("folder-dialog-error");
const cancelButton = document.getElementById("folder-dialog-cancel");
const radios = [...form.querySelectorAll('input[name="folder-kind"]')];

let onSubmit = null;

// onSubmit({ name, kind }) returns an error text to show, or nothing to close the popup
export function openFolderDialog({ kind = "manuscript", onSubmit: submit }) {
  onSubmit = submit;
  nameInput.value = "";
  errorEl.textContent = "";
  for (const radio of radios) radio.checked = radio.value === kind;
  backdrop.hidden = false;
  nameInput.focus();
}

function close() {
  backdrop.hidden = true;
  onSubmit = null;
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!onSubmit) return;
  const kind = radios.find((r) => r.checked).value;
  const error = await onSubmit({ name: nameInput.value, kind });
  if (error) errorEl.textContent = error;
  else close();
});

nameInput.addEventListener("input", () => {
  errorEl.textContent = "";
});
cancelButton.addEventListener("click", close);
backdrop.addEventListener("mousedown", (e) => {
  if (e.target === backdrop) close();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !backdrop.hidden) close();
});
