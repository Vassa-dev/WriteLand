# Writeland — changes, round 8

Blocks marked `// FILE: path` are complete files: create or replace that file. Everything else is an edit to an existing file. Find the quoted text by meaning if the exact wording differs.

---

## 1. Dialog: the "count toward goal" hint goes on the same line

Before: a title with the hint on a second line. After: one line, `Count words toward my daily goal (turn off for outlines and drafts)`, with the part in brackets in the muted color.

### 1a. `index.html`

Replace the `<label id="file-dialog-counts-field" ...> ... </label>` block with:

```html
<label id="file-dialog-counts-field" class="check-field" hidden>
  <input type="checkbox" id="file-dialog-counts" checked />
  <span>
    Count words toward my daily goal
    <span class="check-hint">(turn off for outlines and drafts)</span>
  </span>
</label>
```

### 1b. `styles/dialog.css`

Replace the `.check-field`, `.check-field input`, `.check-title` and `.check-hint` rules with:

```css
.check-field {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 14px;
  font-size: 13px;
  line-height: 1.4;
  color: var(--text);
  cursor: pointer;
}

.check-field input {
  flex-shrink: 0;
  margin: 0;
  accent-color: var(--accent);
}

.check-hint {
  color: var(--text-muted);
}
```

---

## 2. Zoom the page, not the whole app

- Zoom now only changes the page (the white sheets). The sidebar, top bar and status bar stay the same size.
- **Ctrl + scroll** over the page zooms in and out, like Word. **Ctrl + `+`**, **Ctrl + `-`** and **Ctrl + `0`** work too.
- The status bar gets a small control: `−  100%  +`. Click the percentage to go back to 100%.
- Range 50% to 300%, in steps of 10%. The last zoom is remembered.
- Page breaks and page numbers do not change with zoom. Pagination is always measured at 100%.

### 2a. `main.js` (needs a full restart of `npm run dev`)

In `buildMenu`, replace `{ role: 'viewMenu' },` with a View menu that has no app zoom items:

```js
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'forceReload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
      ],
    },
```

(The old `viewMenu` role is what made Ctrl + `+` / `-` zoom the whole app.)

### 2b. `index.html`

**Wrap the page.** Find the `#editor` element inside `#desk` and wrap it in a new `#zoom-box`:

```html
<div id="desk">
  <div id="zoom-box">
    <div id="editor"></div>
  </div>
</div>
```

Keep whatever else is already inside `#desk` and whatever attributes `#editor` already has. Only add the wrapper.

**Add the zoom control** in `#statusbar`, right after `<span class="status-spacer"></span>` and before `<button id="status-session" ...>`:

```html
<div id="zoom-control">
  <button id="zoom-out" title="Zoom out (Ctrl + scroll down)">
    <svg viewBox="0 0 10 10"><path d="M2 5h6" /></svg>
  </button>
  <button id="zoom-level" title="Back to 100%">100%</button>
  <button id="zoom-in" title="Zoom in (Ctrl + scroll up)">
    <svg viewBox="0 0 10 10"><path d="M2 5h6M5 2v6" /></svg>
  </button>
</div>
```

### 2c. `src/zoom.js` (new file)

```js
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
```

Add `import "./zoom.js";` to `src/renderer.js`.

### 2d. `src/extensions/pagination.js`

Find `function measure(view) {` and rename it to `function measureAtFullSize(view) {` (its body stays exactly as it is). Then add this new function right above it:

```js
// the page may be zoomed with a CSS transform. Measure it at 100%, so page breaks
// never depend on the zoom. (Nothing is painted between these lines, so no flicker.)
function measure(view) {
  const paper = view.dom.parentElement;
  const saved = paper ? paper.style.transform : "";
  if (paper) paper.style.transform = "none";
  try {
    return measureAtFullSize(view);
  } finally {
    if (paper) paper.style.transform = saved;
  }
}
```

### 2e. CSS

`styles/editor.css`, append:

```css
/* zoom: the box takes the zoomed size, the page is scaled inside it */
#zoom-box {
  position: relative;
  margin: 0 auto;
}

#zoom-box > #editor {
  margin: 0;
  transform-origin: 0 0;
}
```

`styles/statusbar.css`, append:

```css
#zoom-control {
  display: flex;
  align-items: center;
  gap: 2px;
  margin-right: 14px;
}

#zoom-control button {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 20px;
  padding: 0 4px;
  border: none;
  border-radius: 4px;
  background: transparent;
  color: var(--text-muted);
  font: inherit;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
}

#zoom-control button:hover:not(:disabled) {
  background: var(--hover);
  color: var(--text);
}

#zoom-control button:disabled {
  opacity: 0.35;
  cursor: default;
}

#zoom-level {
  min-width: 42px;
}

#zoom-control svg {
  width: 10px;
  height: 10px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.4;
  stroke-linecap: round;
}
```

---

## 3. Tinted themes: a pinkish background with a pink accent

The theme panel (the dot at the bottom right) gets a checkbox: **"Tint the whole app with the accent"**. When it is on, the sidebar, top bar, status bar and the desk behind the page all take on the accent color, in both light and night mode. The white page stays white. Pick pink and you get a pink app; pick blue and you get a blue one. Default is off, so nothing changes until you tick it.

### 3a. `index.html`

In the theme panel (`#accent-popover`), right after the `<div class="swatch-row"> ... </div>` block, add:

```html
<label class="tint-row">
  <input type="checkbox" id="tint-toggle" />
  <span>Tint the whole app with the accent</span>
</label>
```

### 3b. `src/theme.js` (replace the whole file)

```js
// FILE: src/theme.js
const ACCENTS = ["pink", "blue", "yellow", "green"];
const THEMES = ["light", "night"];
const TINTS = ["off", "on"];
const root = document.documentElement;
const button = document.getElementById("accent-button");
const popover = document.getElementById("accent-popover");
const themeSwitch = document.getElementById("theme-switch");
const tintToggle = document.getElementById("tint-toggle");

function read(key, allowed, fallback) {
  try {
    const saved = localStorage.getItem(key);
    return allowed.includes(saved) ? saved : fallback;
  } catch {
    return fallback;
  }
}

function save(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {}
}

function apply() {
  const accent = read("accent", ACCENTS, "pink");
  const theme = read("theme", THEMES, "light");
  const tint = read("tint", TINTS, "off");
  root.dataset.accent = accent;
  root.dataset.theme = theme;
  root.dataset.tint = tint;
  themeSwitch.setAttribute("aria-checked", String(theme === "night"));
  tintToggle.checked = tint === "on";
  popover.querySelectorAll(".swatch").forEach((swatch) => {
    swatch.classList.toggle("selected", swatch.dataset.accent === accent);
  });
}

apply();

button.addEventListener("click", (e) => {
  e.stopPropagation();
  popover.hidden = !popover.hidden;
});

themeSwitch.addEventListener("click", () => {
  save("theme", read("theme", THEMES, "light") === "night" ? "light" : "night");
  apply();
});

tintToggle.addEventListener("change", () => {
  save("tint", tintToggle.checked ? "on" : "off");
  apply();
});

// the panel stays open after a choice so you can try a few
popover.addEventListener("click", (e) => {
  const swatch = e.target.closest(".swatch");
  if (!swatch) return;
  save("accent", swatch.dataset.accent);
  apply();
});

document.addEventListener("click", (e) => {
  if (!popover.contains(e.target)) popover.hidden = true;
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") popover.hidden = true;
});

// other windows follow when you change it in one of them
window.addEventListener("storage", (e) => {
  if (e.key === "accent" || e.key === "theme" || e.key === "tint") apply();
});
```

### 3c. `styles/base.css`

Add this at the very end of the theme variables, right after the `:root[data-theme="night"] { ... }` block (it must come after it). Each color is the normal gray with some of the accent mixed in, so it follows whichever accent is chosen.

```css
/* tinted light theme: the grays take on the accent */
:root[data-theme="light"][data-tint="on"] {
  --desk: color-mix(in srgb, var(--accent) 22%, #ececef);
  --panel: color-mix(in srgb, var(--accent) 12%, #f7f7f8);
  --surface: color-mix(in srgb, var(--accent) 5%, #ffffff);
  --hover: color-mix(in srgb, var(--accent) 20%, #f0f0f2);
  --border: color-mix(in srgb, var(--accent) 30%, #d4d4d8);
  --guide: color-mix(in srgb, var(--accent) 22%, #e4e4e8);
  --guide-hover: color-mix(in srgb, var(--accent) 38%, #c9c9d1);
  --text-muted: color-mix(in srgb, var(--accent-strong) 30%, #5f5f67);
  --accent-soft: color-mix(in srgb, var(--accent) 26%, #ffffff);
  --accent-softer: color-mix(in srgb, var(--accent) 13%, #ffffff);
}

/* tinted night theme */
:root[data-theme="night"][data-tint="on"] {
  --desk: color-mix(in srgb, var(--accent) 16%, #141418);
  --panel: color-mix(in srgb, var(--accent) 14%, #1d1d22);
  --surface: color-mix(in srgb, var(--accent) 12%, #26262c);
  --hover: color-mix(in srgb, var(--accent) 22%, #33333a);
  --border: color-mix(in srgb, var(--accent) 24%, #3b3b44);
  --guide: color-mix(in srgb, var(--accent) 18%, #30303a);
  --guide-hover: color-mix(in srgb, var(--accent) 34%, #484852);
  --accent-soft: color-mix(in srgb, var(--accent) 34%, #26262c);
  --accent-softer: color-mix(in srgb, var(--accent) 20%, #26262c);
}

/* the tint checkbox in the theme panel */
.tint-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 12px;
  font-size: 12px;
  color: var(--text);
  cursor: pointer;
}

.tint-row input {
  margin: 0;
  accent-color: var(--accent);
}
```

If the tint looks too strong or too weak, change the percentage in front of `var(--accent)` in `--desk`, `--panel` and `--surface`. Those three set most of the look.
