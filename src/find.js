// FILE: src/find.js
import { editor } from "./editor.js";
import { settings, onSearchChange, getMatches, refreshSearch } from "./extensions/search.js";

const bar = document.getElementById("find-bar");
const input = document.getElementById("find-input");
const count = document.getElementById("find-count");
const caseButton = document.getElementById("find-case");
const wordButton = document.getElementById("find-word");
const prevButton = document.getElementById("find-prev");
const nextButton = document.getElementById("find-next");
const closeButton = document.getElementById("find-close");
const editorEl = document.getElementById("editor");

let open = false;

const matches = () => getMatches(editor.state);

function render() {
  const n = matches().length;
  prevButton.disabled = n === 0;
  nextButton.disabled = n === 0;
  count.classList.remove("none");
  if (!open || !settings.query) {
    count.textContent = "";
  } else if (n === 0) {
    count.textContent = "No results";
    count.classList.add("none");
  } else {
    count.textContent = `${settings.current + 1} of ${n}`;
  }
}

// the plugin tells us whenever the editor changes (typing, switching pages)
onSearchChange(render);

function showCurrent() {
  const el = editorEl.querySelector(".search-current");
  if (el) el.scrollIntoView({ block: "center", inline: "nearest" });
}

// start from the first match at or after the cursor
function search() {
  settings.query = open ? input.value : "";
  settings.caseSensitive = caseButton.classList.contains("on");
  settings.wholeWord = wordButton.classList.contains("on");
  settings.current = 0;
  refreshSearch(editor.view);

  const from = editor.state.selection.from;
  const index = matches().findIndex((m) => m.from >= from);
  settings.current = index === -1 ? 0 : index;
  refreshSearch(editor.view);
  showCurrent();
}

function step(direction) {
  const n = matches().length;
  if (!n) return;
  settings.current = (settings.current + direction + n) % n;
  refreshSearch(editor.view);
  showCurrent();
}

function openBar() {
  // nothing to search while no page is open
  if (editorEl.getClientRects().length === 0) return;

  const { from, to, empty } = editor.state.selection;
  if (!empty) {
    const text = editor.state.doc.textBetween(from, to, " ");
    if (text && text.length <= 100) input.value = text;
  }

  open = true;
  bar.hidden = false;
  input.focus();
  input.select();
  search();
}

function closeBar() {
  if (!open) return;
  const hit = matches()[settings.current];
  open = false;
  bar.hidden = true;
  search(); // clears the highlights

  // carry on writing where the search ended
  if (hit) editor.chain().setTextSelection({ from: hit.from, to: hit.to }).focus().run();
  else editor.commands.focus();
}

input.addEventListener("input", search);
input.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    step(e.shiftKey ? -1 : 1);
  } else if (e.key === "Escape") {
    e.preventDefault();
    e.stopPropagation();
    closeBar();
  }
});

for (const button of [caseButton, wordButton]) {
  button.addEventListener("click", () => {
    button.classList.toggle("on");
    search();
    input.focus();
  });
}
prevButton.addEventListener("click", () => step(-1));
nextButton.addEventListener("click", () => step(1));
closeButton.addEventListener("click", closeBar);

// keep the focus in the box when clicking the small buttons
for (const button of [caseButton, wordButton, prevButton, nextButton, closeButton]) {
  button.addEventListener("mousedown", (e) => e.preventDefault());
}

document.addEventListener("keydown", (e) => {
  const mod = e.ctrlKey || e.metaKey;
  if (mod && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "f") {
    e.preventDefault();
    openBar();
  } else if (open && e.key === "F3") {
    e.preventDefault();
    step(e.shiftKey ? -1 : 1);
  }
});

render();
