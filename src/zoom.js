// FILE: src/zoom.js
// zoom for the page only: Ctrl + scroll, Ctrl + / - / 0, and the status bar buttons
const MIN = 0.5;
const MAX = 3;
const STEP = 0.1;

const desk = document.getElementById("desk");
const box = document.getElementById("zoom-box");
const editorEl = document.getElementById("editor");
const levelButton = document.getElementById("zoom-level");
const zoomInButton = document.getElementById("zoom-in");
const zoomOutButton = document.getElementById("zoom-out");

function load() {
  try {
    const saved = Number(localStorage.getItem("pageZoom"));
    return saved >= MIN && saved <= MAX ? saved : 1;
  } catch {
    return 1;
  }
}

function save() {
  try {
    localStorage.setItem("pageZoom", String(zoom));
  } catch {}
}

let zoom = load();

// the box is the size of the zoomed page, so scrolling and centering stay right
function size() {
  box.style.width = editorEl.offsetWidth * zoom + "px";
  box.style.height = editorEl.offsetHeight * zoom + "px";
}

function apply() {
  editorEl.style.transform = zoom === 1 ? "" : `scale(${zoom})`;
  size();
  levelButton.textContent = Math.round(zoom * 100) + "%";
  zoomInButton.disabled = zoom >= MAX;
  zoomOutButton.disabled = zoom <= MIN;
}

function setZoom(value) {
  const next = Math.min(MAX, Math.max(MIN, Math.round(value * 100) / 100));
  if (next === zoom) return;

  // keep the middle of what you are looking at in the middle
  const rx = (desk.scrollLeft + desk.clientWidth / 2) / (desk.scrollWidth || 1);
  const ry = (desk.scrollTop + desk.clientHeight / 2) / (desk.scrollHeight || 1);

  zoom = next;
  apply();
  save();

  desk.scrollLeft = rx * desk.scrollWidth - desk.clientWidth / 2;
  desk.scrollTop = ry * desk.scrollHeight - desk.clientHeight / 2;
}

const step = (direction) => setZoom(zoom + direction * STEP);

zoomInButton.addEventListener("click", () => step(1));
zoomOutButton.addEventListener("click", () => step(-1));
levelButton.addEventListener("click", () => setZoom(1));

// Ctrl + scroll. One notch of a mouse wheel is one step; a trackpad adds up first.
let wheelTotal = 0;
desk.addEventListener(
  "wheel",
  (e) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    wheelTotal += e.deltaY;
    if (Math.abs(wheelTotal) >= 60) {
      step(wheelTotal < 0 ? 1 : -1);
      wheelTotal = 0;
    }
  },
  { passive: false },
);

document.addEventListener("keydown", (e) => {
  if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
  if (e.key === "=" || e.key === "+") step(1);
  else if (e.key === "-" || e.key === "_") step(-1);
  else if (e.key === "0") setZoom(1);
  else return;
  e.preventDefault();
});

// the page grows and shrinks as you type
new ResizeObserver(size).observe(editorEl);

apply();
