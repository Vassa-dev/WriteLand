import { Extension } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { getNumbers, numbersSignature } from "../numbers.js";

const key = new PluginKey("pagination");

let requestMeasure = () => {};

// call after anything that changes the page size or layout
export function repaginate() {
  requestMeasure();
}

// how many pages there are, and which one the cursor is on
export function getPageInfo(state) {
  const plugin = key.getState(state);
  const breaks = plugin ? plugin.breaks : [];
  const head = state.selection.head;
  let page = 1;
  for (const b of breaks) if (b.pos <= head) page++;
  return { page, total: breaks.length + 1 };
}

// turn a CSS length (like "148mm") into pixels
function toPx(el, cssValue) {
  const probe = document.createElement("div");
  probe.style.cssText = "position:absolute;visibility:hidden;width:0;";
  probe.style.height = cssValue;
  el.append(probe);
  const px = probe.getBoundingClientRect().height;
  probe.remove();
  return px;
}

// the invisible block that pushes the text onto the next page
function makeSpacer(height) {
  const el = document.createElement("span");
  el.className = "page-spacer";
  el.style.height = height + "px";
  el.contentEditable = "false";
  return el;
}

function buildDecorations(doc, breaks) {
  return DecorationSet.create(
    doc,
    breaks.map((b) =>
      Decoration.widget(b.pos, () => makeSpacer(b.height), {
        side: -1,
        key: `pb-${b.pos}-${Math.round(b.height)}`,
      }),
    ),
  );
}

// the top and bottom of the line that holds position q
function lineBox(view, q, natY, lh) {
  const c = view.coordsAtPos(q, 1);
  const h = c.bottom - c.top;
  const lead = lh > h ? (lh - h) / 2 : 0; // the space line-height adds around the letters
  return { top: natY(c.top) - lead, bottom: natY(c.bottom) + lead };
}

// where the last line of a paragraph starts
function startOfLastLine(view, start, end, lh) {
  const endBottom = view.coordsAtPos(end, 1).bottom;
  let lo = start;
  let hi = end;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (view.coordsAtPos(mid, 1).bottom >= endBottom - lh / 2) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}

// find the first line of a paragraph that does not fit above pageEnd.
// The caller already knows the paragraph runs past the page, so there is always a line to split at.
function findSplit(view, node, offset, pageEnd, natY, lh) {
  const start = offset + 1;
  const end = offset + node.nodeSize - 1;
  try {
    let lo = start;
    let hi = end;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (lineBox(view, mid, natY, lh).bottom > pageEnd + 0.5) hi = mid;
      else lo = mid + 1;
    }
    // the estimate says every line fits, but the paragraph does not: its last line is the one
    // that overflows. (Pushing the whole paragraph instead would leave a big gap behind.)
    if (lineBox(view, lo, natY, lh).bottom <= pageEnd + 0.5) {
      lo = startOfLastLine(view, start, end, lh);
    }
    if (lo <= start) return null; // even the first line does not fit
    return { pos: lo, lineTop: lineBox(view, lo, natY, lh).top };
  } catch {
    return null;
  }
}

// work out where every page break goes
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

function measureAtFullSize(view) {
  const dom = view.dom;
  const paper = dom.parentElement;
  if (!paper || paper.hidden) return null;

  const pageH = toPx(paper, "var(--page-h, 11in)");
  const margin = toPx(paper, "var(--page-margin, 1in)");
  const gap = toPx(paper, "var(--page-gap, 28px)");
  const usable = pageH - 2 * margin; // text height on one page
  const extra = 2 * margin + gap; // bottom margin + gap + top margin
  if (usable < 50) return null;

  // "natural" positions: where things are without any spacers
  const viewTop = dom.getBoundingClientRect().top;
  const spacers = [...dom.querySelectorAll(".page-spacer")].map((el) => {
    const r = el.getBoundingClientRect();
    return { top: r.top, height: r.height };
  });
  const natY = (clientY) => {
    let shift = 0;
    for (const s of spacers) if (s.top < clientY - 0.5) shift += s.height;
    return clientY - viewTop - shift;
  };

  const breaks = [];
  let pageTop = 0; // where the current page's text starts

  view.state.doc.forEach((node, offset) => {
    const el = view.nodeDOM(offset);
    if (!el || el.nodeType !== 1) return;

    const rect = el.getBoundingClientRect();
    let top = natY(rect.top);
    const bottom = natY(rect.bottom);
    const lh = parseFloat(getComputedStyle(el).lineHeight) || 0;

    for (let guard = 0; guard < 500; guard++) {
      const pageEnd = pageTop + usable;
      if (bottom <= pageEnd + 0.5) break; // fits on this page

      const startsPage = top <= pageTop + 0.5;

      // a paragraph that runs off the page: split it at the first line that doesn't fit
      if (top < pageEnd - 0.5 && node.isTextblock) {
        const split = findSplit(view, node, offset, pageEnd, natY, lh);
        if (split) {
          breaks.push({
            pos: split.pos,
            height: Math.max(0, pageEnd - split.lineTop) + extra,
          });
          pageTop = split.lineTop;
          top = split.lineTop;
          continue;
        }
      }

      if (startsPage) break; // taller than a whole page: let it overflow

      // push the whole block to the next page
      breaks.push({ pos: offset, height: Math.max(0, pageEnd - top) + extra });
      pageTop = top;
    }
  });

  return {
    breaks,
    pageH,
    margin,
    gap,
    // makes the last sheet a full page even when the text is short
    minHeight: breaks.length * (pageH + gap) + usable,
  };
}

function sameBreaks(a, b) {
  return (
    a.length === b.length &&
    a.every(
      (x, i) => x.pos === b[i].pos && Math.abs(x.height - b[i].height) < 1,
    )
  );
}

// the page numbers printed at the bottom of each sheet
function renderNumbers(paper, count, pageH, margin, gap) {
  let box = paper.querySelector(".page-numbers");
  if (!box) {
    box = document.createElement("div");
    box.className = "page-numbers";
    paper.append(box);
  }
  const { on, font, hide } = getNumbers();
  box.replaceChildren(
    ...Array.from({ length: count }, (_, i) => i + 1)
      .filter((p) => on && !hide.includes(p))
      .map((p) => {
      const n = document.createElement("div");
      n.className = "page-number";
      n.textContent = String(p);
      n.style.top = (p - 1) * (pageH + gap) + pageH - margin / 2 - 6 + "px";
      if (font) n.style.fontFamily = font;
      return n;
    }),
  );
}

export const Pagination = Extension.create({
  name: "pagination",

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key,

        state: {
          init: () => ({ breaks: [], decos: DecorationSet.empty }),
          apply(tr, prev) {
            const meta = tr.getMeta(key);
            if (meta)
              return { breaks: meta, decos: buildDecorations(tr.doc, meta) };
            if (!tr.docChanged) return prev;
            // the text changed: keep the breaks in the right place until we re-measure
            return {
              breaks: prev.breaks.map((b) => ({
                ...b,
                pos: tr.mapping.map(b.pos),
              })),
              decos: prev.decos.map(tr.mapping, tr.doc),
            };
          },
        },

        props: {
          decorations: (state) => key.getState(state).decos,
        },

        view(editorView) {
          let frame = null;
          let settle = 0;
          let lastSig = "";

          const run = () => {
            frame = null;
            let result;
            try {
              result = measure(editorView);
            } catch (err) {
              console.error(err);
              return;
            }
            if (!result) return;

            editorView.dom.style.minHeight = result.minHeight + "px";

            const count = result.breaks.length + 1;
            const sig = [count, result.pageH, result.margin, result.gap, numbersSignature()].join("|");
            if (sig !== lastSig) {
              lastSig = sig;
              renderNumbers(
                editorView.dom.parentElement,
                count,
                result.pageH,
                result.margin,
                result.gap,
              );
            }

            const current = key.getState(editorView.state).breaks;
            if (!sameBreaks(result.breaks, current)) {
              editorView.dispatch(
                editorView.state.tr.setMeta(key, result.breaks),
              );
              if (settle++ < 3) requestMeasure(); // check that it settled
            } else {
              settle = 0;
            }
          };

          requestMeasure = () => {
            if (frame === null) frame = requestAnimationFrame(run);
          };
          requestMeasure();

          return {
            update(view, prevState) {
              if (view.state.doc !== prevState.doc) {
                settle = 0;
                requestMeasure();
              }
            },
            destroy() {
              if (frame !== null) cancelAnimationFrame(frame);
            },
          };
        },
      }),
    ];
  },
});
