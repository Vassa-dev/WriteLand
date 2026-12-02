# Fix: a whole paragraph jumps to the next page and leaves a big gap

Only `src/extensions/pagination.js` changes.

**What was wrong.** When a paragraph runs past the bottom of a page, the code looks for the line where it should be split. It estimates each line's height from the first letter's size. In paragraphs that mix font sizes or fonts, that estimate can come out a few pixels too small, so the code decided "the last line fits" even though the paragraph clearly did not. It then moved the whole paragraph to the next page, leaving a big empty space at the bottom of the page and starting a new page early.

**The fix.** If the estimate says every line fits but the paragraph does not, split before the paragraph's last line instead of moving the whole paragraph.

## 1. Add this function right above `findSplit`

```js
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
```

## 2. Replace the whole `findSplit` function with

```js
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
```

The only difference from the old `findSplit` is that the line `if (lineBox(view, end, natY, lh).bottom <= pageEnd + 0.5) return null;` is gone, and the `if (...) { lo = startOfLastLine(...) }` block is new. Nothing else in the file changes.
