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
