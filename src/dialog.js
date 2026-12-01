import { PAGE_SIZES, DEFAULT_PAGE } from "./pages.js";
import { PAGE_ICONS } from "./icons.js";

// the popup used for a new file, renaming, summaries, and changing a page size
const fileDialog = document.getElementById("file-dialog");
const fileDialogTitle = document.getElementById("file-dialog-title");
const fileDialogNameField = document.getElementById("file-dialog-name-field");
const fileDialogSummaryField = document.getElementById(
  "file-dialog-summary-field",
);
const fileDialogPageField = document.getElementById("file-dialog-page-field");
const fileDialogCountsField = document.getElementById("file-dialog-counts-field");
const fileDialogCounts = document.getElementById("file-dialog-counts");
const fileDialogIconField = document.getElementById("file-dialog-icon-field");
const iconGrid = document.getElementById("icon-grid");
const fileDialogName = document.getElementById("file-dialog-name");
const fileDialogSummary = document.getElementById("file-dialog-summary");
const pageGrid = document.getElementById("page-grid");
const fileDialogError = document.getElementById("file-dialog-error");
const fileDialogOk = document.getElementById("file-dialog-ok");
const fileDialogCancel = document.getElementById("file-dialog-cancel");

let dialogPage = DEFAULT_PAGE;
let dialogIcon = "";

function selectDialogIcon(key) {
  dialogIcon = key;
  iconGrid.querySelectorAll(".icon-choice").forEach((b) => {
    b.classList.toggle("selected", b.dataset.key === key);
  });
}

for (const icon of PAGE_ICONS) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "icon-choice";
  button.dataset.key = icon.key;
  button.title = icon.label;
  button.innerHTML = icon.svg;
  button.addEventListener("click", () => selectDialogIcon(icon.key));
  iconGrid.append(button);
}

function selectDialogPage(key) {
  dialogPage = key;
  pageGrid.querySelectorAll(".page-card").forEach((card) => {
    card.classList.toggle("selected", card.dataset.page === key);
  });
}

// build the size cards once
for (const [key, p] of Object.entries(PAGE_SIZES)) {
  const card = document.createElement("button");
  card.type = "button";
  card.className = "page-card";
  card.dataset.page = key;
  card.innerHTML = `
    <span class="page-preview-wrap"><span class="page-preview"></span></span>
    <span class="page-card-label">${p.label}</span>
    <span class="page-card-dims">${p.dims}</span>`;
  const preview = card.querySelector(".page-preview");
  preview.style.setProperty("--pw", p.w);
  preview.style.setProperty("--ph", p.h);
  card.addEventListener("click", () => selectDialogPage(key));
  pageGrid.append(card);
}

// onSubmit({ name, page, summary }) returns an error message to show, or nothing to close
export function openFileDialog({
  title,
  okLabel,
  askName,
  askPage = true,
  askSummary = false,
  askCounts = false,
  askIcon = false,
  name = "",
  summary = "",
  page = DEFAULT_PAGE,
  counts = true,
  icon = "",
  onSubmit,
}) {
  fileDialogTitle.textContent = title;
  fileDialogOk.textContent = okLabel;
  fileDialogNameField.hidden = !askName;
  fileDialogSummaryField.hidden = !askSummary;
  fileDialogPageField.hidden = !askPage;
  fileDialogCountsField.hidden = !askCounts;
  fileDialogIconField.hidden = !askIcon;
  fileDialogCounts.checked = counts;
  selectDialogIcon(icon);
  fileDialogName.value = name;
  fileDialogSummary.value = summary;
  fileDialogError.textContent = "";
  selectDialogPage(page);
  fileDialog.hidden = false;

  if (askName) {
    fileDialogName.focus();
    fileDialogName.select();
  } else if (askSummary) {
    fileDialogSummary.focus();
    fileDialogSummary.setSelectionRange(summary.length, summary.length);
  } else {
    fileDialogOk.focus();
  }

  const close = () => {
    fileDialog.hidden = true;
  };

  async function submit() {
    fileDialogError.textContent = "";
    fileDialogOk.disabled = true;
    try {
      const error = await onSubmit({
        name: fileDialogName.value,
        page: dialogPage,
        summary: fileDialogSummary.value,
        counts: fileDialogCounts.checked,
        icon: dialogIcon,
      });
      if (error) fileDialogError.textContent = error;
      else close();
    } catch (err) {
      fileDialogError.textContent = "Something went wrong: " + err.message;
      console.error(err);
    }
    fileDialogOk.disabled = false;
  }

  fileDialogOk.onclick = submit;
  fileDialogCancel.onclick = close;
  fileDialog.onmousedown = (e) => {
    if (e.target === fileDialog) close(); // clicking the dark area cancels
  };
  fileDialog.onkeydown = (e) => {
    if (e.key === "Escape") close();
    else if (e.key === "Enter" && e.target === fileDialogName) {
      e.preventDefault();
      submit();
    } else if (
      e.key === "Enter" &&
      (e.ctrlKey || e.metaKey) &&
      e.target === fileDialogSummary
    ) {
      e.preventDefault();
      submit();
    }
  };
  fileDialogName.oninput = () => {
    fileDialogError.textContent = "";
  };
}
