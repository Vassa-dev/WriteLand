import { CHECK_SVG, CLOSE_SVG, svgElement } from "./icons.js";
import { onFlush } from "./pending.js";

// fields with typing that isn't saved yet (saved if the window closes)
const dirtyFields = new Set();
onFlush(() => dirtyFields.forEach((save) => save()));

// A summary typing area. Enter or the check saves, Esc or the x undoes.
// Clicking away saves too, so nothing you typed is ever lost.
export function createSummaryField({
  placeholder = "",
  maxLength = 500,
  getSaved,
  onSave,
  onFocusChange,
}) {
  const root = document.createElement("div");
  root.className = "summary-field";

  const textarea = document.createElement("textarea");
  textarea.className = "summary-textarea";
  textarea.placeholder = placeholder;
  textarea.maxLength = maxLength;

  const actions = document.createElement("div");
  actions.className = "summary-actions";

  const ok = document.createElement("button");
  ok.type = "button";
  ok.className = "summary-action ok";
  ok.title = "Save (Enter)";
  ok.append(svgElement(CHECK_SVG));

  const cancel = document.createElement("button");
  cancel.type = "button";
  cancel.className = "summary-action";
  cancel.title = "Undo changes (Esc)";
  cancel.append(svgElement(CLOSE_SVG));

  actions.append(ok, cancel);
  root.append(textarea, actions);

  let dirty = false;

  function save() {
    dirtyFields.delete(save);
    if (!dirty) return;
    dirty = false;
    const text = textarea.value.trim();
    textarea.value = text;
    onSave(text);
    textarea.classList.remove("saved");
    void textarea.offsetWidth; // restart the little flash
    textarea.classList.add("saved");
  }

  function undo() {
    dirty = false;
    dirtyFields.delete(save);
    textarea.value = getSaved();
  }

  textarea.addEventListener("input", () => {
    dirty = true;
    dirtyFields.add(save);
  });

  textarea.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      save();
      textarea.blur();
    } else if (e.key === "Escape") {
      e.stopPropagation();
      undo();
      textarea.blur();
    }
  });

  // a draggable box would otherwise drag instead of selecting text
  textarea.addEventListener(
    "mousedown",
    () => onFocusChange && onFocusChange(true),
  );
  textarea.addEventListener(
    "focus",
    () => onFocusChange && onFocusChange(true),
  );
  textarea.addEventListener("blur", () => {
    save();
    onFocusChange && onFocusChange(false);
  });

  // pressing the buttons must not take focus away from the text
  for (const button of [ok, cancel]) {
    button.addEventListener("mousedown", (e) => e.preventDefault());
  }
  ok.addEventListener("click", () => {
    save();
    textarea.blur();
  });
  cancel.addEventListener("click", () => {
    undo();
    textarea.blur();
  });

  // clicks in here must never open the box underneath
  root.addEventListener("click", (e) => e.stopPropagation());

  return {
    root,
    textarea,
    setValue(text) {
      dirty = false;
      dirtyFields.delete(save);
      textarea.value = text;
    },
    isFocused: () => document.activeElement === textarea,
  };
}
