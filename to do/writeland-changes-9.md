# Writeland — changes, round 9

This replaces **section 1 (dialog)** and **section 3 (tint)** of `writeland-changes-8.md`. Section 2 (zoom) of that file stays as it is. If section 3 was already applied, the steps below undo it.

Blocks marked `// FILE: path` are complete files: replace that file. Everything else is an edit to an existing file.

---

## 1. Dialog: hint back under the checkbox, more space between the settings

### 1a. `index.html`

Replace the `<label id="file-dialog-counts-field" ...> ... </label>` block with:

```html
<label id="file-dialog-counts-field" class="check-field" hidden>
  <input type="checkbox" id="file-dialog-counts" checked />
  <span>
    <span class="check-title">Count words toward my daily goal</span>
    <span class="check-hint">Turn this off for outlines and drafts.</span>
  </span>
</label>
```

### 1b. `styles/dialog.css`

Replace the `.check-field`, `.check-field input`, `.check-title` and `.check-hint` rules with:

```css
.check-field {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  cursor: pointer;
}

.check-field input {
  flex-shrink: 0;
  margin: 2px 0 0;
  accent-color: var(--accent);
}

.check-title {
  display: block;
  font-size: 13px;
  color: var(--text);
}

.check-hint {
  display: block;
  margin-top: 2px;
  font-size: 12px;
  color: var(--text-muted);
}

/* room between the settings: goal checkbox, page size, icon */
#file-dialog-counts-field,
#file-dialog-page-field,
#file-dialog-icon-field {
  margin-top: 26px;
}
```

---

## 2. Theme: pick the background color and the accent separately

Undo the single "Tint" checkbox. The theme panel now has two rows:

- **Accent**: the highlight color (buttons, progress bars, the cursor line, confetti), as before.
- **Background**: the color of the app's grays (sidebar, top bar, status bar, the desk behind the page). Neutral (the plain gray), pink, blue, green, yellow, lavender or peach.

The two are independent, so pink background with green accent works. Both work in light and night mode. The white page stays white. The default background is Neutral, so nothing changes until you pick one.

### 2a. `index.html`

In the theme panel (`#accent-popover`), delete the `<label class="tint-row"> ... </label>` block from the previous round. After the Accent `<div class="swatch-row"> ... </div>`, add:

```html
<div class="popover-label">Background</div>
<div class="swatch-row">
  <button class="base-swatch" data-base="neutral" title="Neutral"></button>
  <button class="base-swatch" data-base="pink" title="Pink"></button>
  <button class="base-swatch" data-base="blue" title="Blue"></button>
  <button class="base-swatch" data-base="green" title="Green"></button>
  <button class="base-swatch" data-base="yellow" title="Yellow"></button>
  <button class="base-swatch" data-base="lavender" title="Lavender"></button>
  <button class="base-swatch" data-base="peach" title="Peach"></button>
</div>
```

### 2b. `src/theme.js` (replace the whole file)

```js
// FILE: src/theme.js
const ACCENTS = ["pink", "blue", "yellow", "green"];
const THEMES = ["light", "night"];
const BASES = ["neutral", "pink", "blue", "green", "yellow", "lavender", "peach"];
const root = document.documentElement;
const button = document.getElementById("accent-button");
const popover = document.getElementById("accent-popover");
const themeSwitch = document.getElementById("theme-switch");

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
  const base = read("base", BASES, "neutral");
  root.dataset.accent = accent;
  root.dataset.theme = theme;
  root.dataset.base = base;
  themeSwitch.setAttribute("aria-checked", String(theme === "night"));
  popover.querySelectorAll(".swatch").forEach((swatch) => {
    swatch.classList.toggle("selected", swatch.dataset.accent === accent);
  });
  popover.querySelectorAll(".base-swatch").forEach((swatch) => {
    swatch.classList.toggle("selected", swatch.dataset.base === base);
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

// the panel stays open after a choice so you can try a few
popover.addEventListener("click", (e) => {
  const accentSwatch = e.target.closest(".swatch");
  if (accentSwatch) {
    save("accent", accentSwatch.dataset.accent);
    apply();
    return;
  }
  const baseSwatch = e.target.closest(".base-swatch");
  if (baseSwatch) {
    save("base", baseSwatch.dataset.base);
    apply();
  }
});

document.addEventListener("click", (e) => {
  if (!popover.contains(e.target)) popover.hidden = true;
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") popover.hidden = true;
});

// other windows follow when you change it in one of them
window.addEventListener("storage", (e) => {
  if (e.key === "accent" || e.key === "theme" || e.key === "base") apply();
});
```

### 2c. `styles/base.css`

**Delete** the three blocks added last round: `:root[data-theme="light"][data-tint="on"] { ... }`, `:root[data-theme="night"][data-tint="on"] { ... }`, and the `.tint-row` and `.tint-row input` rules.

**Add** this in their place (it must stay after the `:root[data-theme="night"] { ... }` block):

```css
/* background colors: the color each base mixes into the grays */
:root[data-base="pink"] { --base: #ec4899; }
:root[data-base="blue"] { --base: #3b6fd4; }
:root[data-base="green"] { --base: #16a34a; }
:root[data-base="yellow"] { --base: #eab308; }
:root[data-base="lavender"] { --base: #8b5cf6; }
:root[data-base="peach"] { --base: #f97316; }

/* any background but Neutral, light theme */
:root[data-theme="light"]:not([data-base="neutral"]) {
  --desk: color-mix(in srgb, var(--base) 22%, #ececef);
  --panel: color-mix(in srgb, var(--base) 12%, #f7f7f8);
  --surface: color-mix(in srgb, var(--base) 5%, #ffffff);
  --hover: color-mix(in srgb, var(--base) 20%, #f0f0f2);
  --border: color-mix(in srgb, var(--base) 30%, #d4d4d8);
  --guide: color-mix(in srgb, var(--base) 22%, #e4e4e8);
  --guide-hover: color-mix(in srgb, var(--base) 38%, #c9c9d1);
}

/* any background but Neutral, night theme */
:root[data-theme="night"]:not([data-base="neutral"]) {
  --desk: color-mix(in srgb, var(--base) 16%, #141418);
  --panel: color-mix(in srgb, var(--base) 14%, #1d1d22);
  --surface: color-mix(in srgb, var(--base) 12%, #26262c);
  --hover: color-mix(in srgb, var(--base) 22%, #33333a);
  --border: color-mix(in srgb, var(--base) 24%, #3b3b44);
  --guide: color-mix(in srgb, var(--base) 18%, #30303a);
  --guide-hover: color-mix(in srgb, var(--base) 34%, #484852);
}

/* the background swatches in the theme panel */
.base-swatch {
  width: 22px;
  height: 22px;
  padding: 0;
  border: 1px solid var(--border);
  border-radius: 50%;
  cursor: pointer;
}

.base-swatch[data-base="neutral"] { background: #e4e4e7; }
.base-swatch[data-base="pink"] { background: #f4c6dc; }
.base-swatch[data-base="blue"] { background: #c9d9f2; }
.base-swatch[data-base="green"] { background: #c5e6cf; }
.base-swatch[data-base="yellow"] { background: #f3e6a8; }
.base-swatch[data-base="lavender"] { background: #d9ccf2; }
.base-swatch[data-base="peach"] { background: #f6d3b8; }

.base-swatch.selected {
  box-shadow:
    0 0 0 2px var(--surface),
    0 0 0 4px var(--accent-strong);
}
```

If the Background swatches do not sit in a row the way the Accent ones do, give them the same layout the Accent row has (the `.swatch-row` rule already handles that, since the new row uses the same class).

If the background looks too strong or too weak, change the percentage in front of `var(--base)` in `--desk`, `--panel` and `--surface`. Those three set most of the look.
