// page number settings for the open page
export const DEFAULT_NUMBERS = { on: true, font: "", hide: [] };

export function normalizeNumbers(raw) {
  const n = { on: true, font: "", hide: [] };
  if (!raw || typeof raw !== "object") return n;
  if (raw.on === false) n.on = false;
  if (typeof raw.font === "string" && raw.font.length <= 120) n.font = raw.font;
  if (Array.isArray(raw.hide)) {
    n.hide = [...new Set(raw.hide.filter((x) => Number.isInteger(x) && x >= 1 && x <= 9999))]
      .sort((a, b) => a - b)
      .slice(0, 500);
  }
  return n;
}

let current = normalizeNumbers(null);
const listeners = new Set();

export function getNumbers() {
  return { ...current, hide: [...current.hide] };
}

export function setNumbers(next) {
  current = normalizeNumbers(next);
  listeners.forEach((fn) => fn());
}

export function numbersSignature() {
  return JSON.stringify(current);
}

export function onNumbersChange(fn) {
  listeners.add(fn);
}

// "1, 3-5" -> [1, 3, 4, 5]
export function parsePageList(text) {
  const pages = [];
  for (const part of String(text).split(/[,\s]+/)) {
    const m = part.match(/^(\d+)(?:-(\d+))?$/);
    if (!m) continue;
    const a = Number(m[1]);
    const b = m[2] ? Number(m[2]) : a;
    for (let p = Math.min(a, b); p <= Math.max(a, b) && p <= 9999; p++) pages.push(p);
  }
  return pages;
}

// [1, 3, 4, 5] -> "1, 3-5"
export function formatPageList(pages) {
  const parts = [];
  for (let i = 0; i < pages.length; i++) {
    let j = i;
    while (j + 1 < pages.length && pages[j + 1] === pages[j] + 1) j++;
    parts.push(j > i ? `${pages[i]}-${pages[j]}` : String(pages[i]));
    i = j;
  }
  return parts.join(", ");
}
