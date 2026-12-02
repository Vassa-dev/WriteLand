# Writeland — changes, round 10: Ctrl+F find

Blocks marked `// FILE: path` are complete files: create that file. Everything else is an edit to an existing file. `main.js` and `preload.js` do not change.

What it does:

- **Ctrl+F** opens a small find bar at the top right of the page area. If you have a word selected, it is filled in for you.
- Every match in the open page is highlighted, and the current one is stronger. A counter shows `3 of 12`, or `No results`.
- **Enter** goes to the next match, **Shift+Enter** to the previous one (the arrow buttons and **F3** / **Shift+F3** do the same).
- **Aa** switches match case on or off. **ab** switches whole word on or off.
- **Esc** (or the X) closes the bar, removes the highlights, and selects the match you were on so you can keep typing right there.
- It searches the open page only, across formatting changes (a word that is half bold still matches). It updates while you edit and when you switch pages.

---

## 1. `src/extensions/search.js` (new file)

```js
// FILE: src/extensions/search.js
import { Extension } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";

const key = new PluginKey("search");

// what is being searched for. Lives here (not in the plugin state) so it survives
// switching pages, which builds a new editor state.
export const settings = { query: "", caseSensitive: false, wholeWord: false, current: 0 };

let listener = () => {};
export function onSearchChange(fn) {
  listener = fn;
}

const isWordChar = (ch) => !!ch && /[\p{L}\p{N}]/u.test(ch);

function findMatches(doc) {
  const { query, caseSensitive, wholeWord } = settings;
  if (!query) return [];
  const needle = caseSensitive ? query : query.toLowerCase();
  const matches = [];

  doc.descendants((node, pos) => {
    if (!node.isTextblock) return true;

    // the text of one paragraph. Anything that is not text (a line break) counts as one
    // character, so a position in this string is a position in the document.
    let text = "";
    node.forEach((child) => {
      text += child.isText ? child.text : "\0";
    });
    const haystack = caseSensitive ? text : text.toLowerCase();

    let from = 0;
    while ((from = haystack.indexOf(needle, from)) !== -1) {
      const end = from + needle.length;
      if (!wholeWord || (!isWordChar(text[from - 1]) && !isWordChar(text[end]))) {
        matches.push({ from: pos + 1 + from, to: pos + 1 + end });
      }
      from = end;
    }
    return false;
  });

  return matches;
}

function build(doc) {
  const matches = findMatches(doc);
  if (settings.current >= matches.length) settings.current = 0;
  const decorations = matches.map((m, i) =>
    Decoration.inline(m.from, m.to, {
      class: i === settings.current ? "search-match search-current" : "search-match",
    }),
  );
  return { matches, decorations: DecorationSet.create(doc, decorations) };
}

export function getMatches(state) {
  const value = key.getState(state);
  return value ? value.matches : [];
}

// call after changing `settings`
export function refreshSearch(view) {
  view.dispatch(view.state.tr.setMeta(key, true));
}

export const Search = Extension.create({
  name: "search",

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key,
        state: {
          init: (_, state) => build(state.doc),
          apply(tr, value) {
            if (tr.getMeta(key) || tr.docChanged) return build(tr.doc);
            return value;
          },
        },
        props: {
          decorations(state) {
            const value = key.getState(state);
            return value ? value.decorations : null;
          },
        },
        view: () => ({
          update: () => listener(),
        }),
      }),
    ];
  },
});
```

## 2. `src/editor.js`

Add the import next to the other extension imports:

```js
import { Search } from "./extensions/search.js";
```

and add `Search` to the `extensions: [ ... ]` list of the editor (next to `Pagination`).

## 3. `src/find.js` (new file)

```js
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
```

Add `import "./find.js";` to `src/renderer.js`, after the `editor.js` import.

## 4. `index.html`

Add the stylesheet link next to the other stylesheet links:

```html
<link rel="stylesheet" href="styles/find.css" />
```

Add the find bar as a direct child of `<body>`, next to the other popovers (for example right before `<div id="welcome" hidden>`):

```html
<div id="find-bar" hidden>
  <input id="find-input" placeholder="Find in this page" spellcheck="false" />
  <span id="find-count"></span>
  <button id="find-case" class="find-toggle" title="Match case">Aa</button>
  <button id="find-word" class="find-toggle" title="Whole word"><u>ab</u></button>
  <button id="find-prev" title="Previous (Shift+Enter)">
    <svg viewBox="0 0 10 10"><path d="M2 6.5l3-3 3 3" /></svg>
  </button>
  <button id="find-next" title="Next (Enter)">
    <svg viewBox="0 0 10 10"><path d="M2 3.5l3 3 3-3" /></svg>
  </button>
  <button id="find-close" title="Close (Esc)">
    <svg viewBox="0 0 10 10"><path d="M2.5 2.5l5 5M7.5 2.5l-5 5" /></svg>
  </button>
</div>
```

## 5. `styles/find.css` (new file)

```css
/* the find bar */
#find-bar {
  position: fixed;
  top: calc(var(--topbar-h, 88px) + 10px);
  right: 28px;
  z-index: 120;
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 6px 8px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 8px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.18);
}

/* a plain display:flex would beat the hidden attribute */
#find-bar[hidden] {
  display: none;
}

#find-input {
  box-sizing: border-box;
  width: 190px;
  height: 28px;
  padding: 0 8px;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--surface);
  color: var(--text);
  font: inherit;
  font-size: 13px;
}

#find-input:focus {
  outline: none;
  border-color: var(--accent);
}

#find-count {
  min-width: 56px;
  padding: 0 4px;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  text-align: center;
  white-space: nowrap;
  color: var(--text-muted);
}

#find-count.none {
  color: #dc2626;
}

#find-bar button {
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 26px;
  height: 26px;
  padding: 0 4px;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: var(--text-muted);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}

#find-bar button:hover:not(:disabled) {
  background: var(--hover);
  color: var(--text);
}

#find-bar button:disabled {
  opacity: 0.35;
  cursor: default;
}

#find-bar .find-toggle.on {
  border-color: var(--accent);
  background: var(--accent-soft);
  color: var(--accent-strong);
}

#find-bar svg {
  width: 10px;
  height: 10px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.5;
  stroke-linecap: round;
  stroke-linejoin: round;
}

/* the highlights on the page (the page is always white, so these are fixed mixes) */
.search-match {
  background: color-mix(in srgb, var(--accent) 30%, #fff);
  border-radius: 2px;
}

.search-current {
  background: color-mix(in srgb, var(--accent) 65%, #fff);
  outline: 1px solid var(--accent-strong);
}
```
