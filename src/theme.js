const ACCENTS = ["pink", "blue", "yellow", "green"];
const THEMES = ["light", "night"];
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
  root.dataset.accent = accent;
  root.dataset.theme = theme;
  themeSwitch.setAttribute("aria-checked", String(theme === "night"));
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
  if (e.key === "accent" || e.key === "theme") apply();
});
