import { getNumbers, setNumbers, onNumbersChange, parsePageList, formatPageList } from "./numbers.js";
import { repaginate } from "./extensions/pagination.js";
import { markDocumentChanged } from "./files.js";

const button = document.getElementById("numbers-button");
const arrow = document.getElementById("numbers-arrow");
const menu = document.getElementById("numbers-menu");
const fontSelect = document.getElementById("numbers-font");
const hideInput = document.getElementById("numbers-hide");

// the font list is the same as the text font list, plus "Default"
fontSelect.append(new Option("Default", ""));
for (const option of document.getElementById("font-family").options) {
  const copy = new Option(option.textContent.trim(), option.value);
  copy.style.fontFamily = option.value;
  fontSelect.append(copy);
}

function refresh() {
  const n = getNumbers();
  button.classList.toggle("active", n.on);
  fontSelect.value = n.font;
  if (document.activeElement !== hideInput) hideInput.value = formatPageList(n.hide);
}

function change(patch) {
  setNumbers({ ...getNumbers(), ...patch });
  repaginate();
  markDocumentChanged();
}

button.addEventListener("click", () => change({ on: !getNumbers().on }));
arrow.addEventListener("click", (e) => {
  e.stopPropagation();
  menu.hidden = !menu.hidden;
});
fontSelect.addEventListener("change", () => change({ font: fontSelect.value }));

function commitHide() {
  change({ hide: parsePageList(hideInput.value) });
  hideInput.value = formatPageList(getNumbers().hide);
}
hideInput.addEventListener("change", commitHide);
hideInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    commitHide();
    menu.hidden = true;
  }
});

document.addEventListener("click", (e) => {
  if (!menu.hidden && !menu.contains(e.target)) menu.hidden = true;
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") menu.hidden = true;
});

onNumbersChange(refresh);
refresh();
