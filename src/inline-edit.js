import { showNotice } from "./statusbar.js";

// Make an element's own text editable right where it is. Nothing else changes.
// Enter saves, Esc cancels, clicking away saves.
// onCommit(text) returns an error message (the text stays open) or nothing (done).
export function editInline(el, { value, onCommit }) {
  if (!el || !el.isConnected || el.dataset.editing) return;
  el.dataset.editing = "1";

  // a draggable row or box would otherwise start dragging while you select text
  const host = el.closest('[draggable="true"]');
  if (host) host.draggable = false;

  el.contentEditable = "plaintext-only";
  el.spellcheck = false;
  el.classList.add("is-editing");
  el.focus();

  const range = document.createRange();
  range.selectNodeContents(el);
  const selection = window.getSelection();
  selection.removeAllRanges();
  selection.addRange(range);

  let done = false;
  let busy = false;

  const clean = () => el.textContent.replace(/\s+/g, " ").trim();

  function close(text) {
    if (done) return;
    done = true;
    el.removeEventListener("click", stop);
    el.removeEventListener("contextmenu", stop);
    el.removeEventListener("keydown", onKey);
    el.removeEventListener("blur", onBlur);
    el.removeEventListener("input", onInput);
    el.removeAttribute("contenteditable");
    el.classList.remove("is-editing", "invalid");
    delete el.dataset.editing;
    el.textContent = text === undefined ? value : text;
    if (host) host.draggable = true;
    window.getSelection().removeAllRanges();
  }

  async function commit(fromEnter) {
    if (done || busy) return;
    const text = clean();
    if (!text || text === value) {
      close();
      return;
    }
    busy = true;
    let error;
    try {
      error = await onCommit(text);
    } catch (err) {
      console.error(err);
      error = "Something went wrong.";
    }
    busy = false;

    if (error) {
      showNotice(error);
      if (fromEnter && el.isConnected) {
        el.classList.add("invalid");
        el.focus();
        return;
      }
      close();
      return;
    }
    close(text);
  }

  // clicks and right-clicks inside the text must not reach the row or box underneath
  function stop(e) {
    e.stopPropagation();
  }

  function onKey(e) {
    if (e.key === "Escape") {
      e.stopPropagation();
      close();
    } else if (e.key === "Enter") {
      e.preventDefault();
      commit(true);
    }
  }

  function onBlur() {
    commit(false);
  }

  function onInput() {
    el.classList.remove("invalid");
  }

  el.addEventListener("click", stop);
  el.addEventListener("contextmenu", stop);
  el.addEventListener("keydown", onKey);
  el.addEventListener("blur", onBlur);
  el.addEventListener("input", onInput);
}
