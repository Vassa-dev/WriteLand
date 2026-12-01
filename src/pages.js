import { repaginate } from "./extensions/pagination.js";
import { normalizeNumbers, DEFAULT_NUMBERS } from "./numbers.js";

// page sizes: add or change one by editing this list
export const PAGE_SIZES = {
  letter: {
    label: "US Letter",
    dims: "8.5 × 11 in",
    w: "8.5in",
    h: "11in",
    margin: "1in",
  },
  a4: {
    label: "A4",
    dims: "210 × 297 mm",
    w: "210mm",
    h: "297mm",
    margin: "25mm",
  },
  a5: {
    label: "A5",
    dims: "148 × 210 mm",
    w: "148mm",
    h: "210mm",
    margin: "20mm",
  },
  "us-trade": {
    label: "US Trade",
    dims: "6 × 9 in",
    w: "6in",
    h: "9in",
    margin: "0.75in",
  },
  digest: {
    label: "Digest",
    dims: "5.5 × 8.5 in",
    w: "5.5in",
    h: "8.5in",
    margin: "0.75in",
  },
  trade: {
    label: "Trade",
    dims: "5.25 × 8 in",
    w: "5.25in",
    h: "8in",
    margin: "0.7in",
  },
  "five-eight": {
    label: "5 × 8",
    dims: "5 × 8 in",
    w: "5in",
    h: "8in",
    margin: "0.7in",
  },
  mass: {
    label: "Mass market",
    dims: "4.25 × 6.87 in",
    w: "4.25in",
    h: "6.87in",
    margin: "0.6in",
  },
  "b-format": {
    label: "B-format (UK)",
    dims: "129 × 198 mm",
    w: "129mm",
    h: "198mm",
    margin: "18mm",
  },
};

export const DEFAULT_PAGE = "letter";

// the size new files start with (remembered between launches)
let lastPage = DEFAULT_PAGE;

try {
  const saved = localStorage.getItem("lastPage");
  if (saved && PAGE_SIZES[saved]) lastPage = saved;
} catch {}

export function getLastPage() {
  return lastPage;
}

export function setLastPage(key) {
  lastPage = key;
  try {
    localStorage.setItem("lastPage", key);
  } catch {}
}

// a file starts with a comment holding its settings, then the text
const META_RE = /^<!--writeland (\{.*?\})-->\s*/;

export function parseDocument(raw) {
  const match = raw.match(META_RE);
  let page = DEFAULT_PAGE;
  let summary = "";
  let counts = true;
  let icon = "";
  let numbers = normalizeNumbers(null);
  if (match) {
    try {
      const meta = JSON.parse(match[1]);
      if (PAGE_SIZES[meta.page]) page = meta.page;
      if (typeof meta.summary === "string") summary = meta.summary;
      if (meta.counts === false) counts = false;
      if (typeof meta.icon === "string" && /^[a-z]{1,20}$/.test(meta.icon)) icon = meta.icon;
      numbers = normalizeNumbers(meta.numbers);
    } catch {}
  }
  return { page, summary, counts, icon, numbers, html: match ? raw.slice(match[0].length) : raw };
}

export function serializeDocument(html, { page, summary = "", counts = true, icon = "", numbers = null }) {
  const meta = { page };
  if (summary) meta.summary = summary;
  if (counts === false) meta.counts = false;
  if (icon) meta.icon = icon;
  const n = normalizeNumbers(numbers);
  if (JSON.stringify(n) !== JSON.stringify(DEFAULT_NUMBERS)) meta.numbers = n;
  // < and > are escaped so a summary can never close the comment early
  const json = JSON.stringify(meta).replace(/</g, "\\u003c").replace(/>/g, "\\u003e");
  return `<!--writeland ${json}-->\n${html}`;
}

// make the paper on screen match a page size
const editorEl = document.getElementById("editor");

export function applyPage(key) {
  const page = PAGE_SIZES[key] || PAGE_SIZES[DEFAULT_PAGE];
  editorEl.style.setProperty("--page-w", page.w);
  editorEl.style.setProperty("--page-h", page.h);
  editorEl.style.setProperty("--page-margin", page.margin);
  repaginate();
}
