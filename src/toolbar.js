import { editor } from "./editor.js";

// keep the cursor in the editor when any toolbar button is clicked
document.querySelectorAll("#toolbar button").forEach((button) => {
  button.addEventListener("mousedown", (e) => e.preventDefault());
});

// alignment buttons
const alignButtons = document.querySelectorAll("#toolbar button[data-align]");

alignButtons.forEach((button) => {
  button.addEventListener("click", () => {
    editor.chain().focus().setTextAlign(button.dataset.align).run();
  });
});

// indent button
const indentButton = document.getElementById("indent");

indentButton.addEventListener("click", () => {
  editor.chain().focus().toggleIndent().run();
});

// bold and italic
const boldButton = document.getElementById("bold");
const italicButton = document.getElementById("italic");

boldButton.addEventListener("click", () => {
  editor.chain().focus().toggleBold().run();
});

italicButton.addEventListener("click", () => {
  editor.chain().focus().toggleItalic().run();
});

// divider: the icon inserts the current style, the arrow picks a style
const dividerButton = document.getElementById("divider");
const dividerArrow = document.getElementById("divider-arrow");
const dividerMenu = document.getElementById("divider-menu");
let currentDivider = "stars5";

function updateDividerMenu() {
  dividerMenu.querySelectorAll("button").forEach((item) => {
    item.classList.toggle("active", item.dataset.kind === currentDivider);
  });
}

dividerButton.addEventListener("click", () => {
  editor.chain().focus().setDivider(currentDivider).run();
});

dividerArrow.addEventListener("click", (e) => {
  e.stopPropagation();
  dividerMenu.hidden = !dividerMenu.hidden;
});

dividerMenu.addEventListener("click", (e) => {
  const item = e.target.closest("button[data-kind]");
  if (!item) return;
  currentDivider = item.dataset.kind;
  updateDividerMenu();
  editor.chain().focus().setDivider(currentDivider).run();
});

// clicking anywhere else closes the menu
document.addEventListener("click", () => {
  dividerMenu.hidden = true;
});

updateDividerMenu();

// font dropdown
const fontSelect = document.getElementById("font-family");
const defaultFont = fontSelect.options[0].value;

fontSelect.addEventListener("change", () => {
  if (fontSelect.value === defaultFont) {
    editor.chain().focus().unsetFontFamily().run();
  } else {
    editor.chain().focus().setFontFamily(fontSelect.value).run();
  }
});

// size dropdown (12pt is the page's base size)
const sizeSelect = document.getElementById("font-size");
const defaultSize = "12pt";

sizeSelect.addEventListener("change", () => {
  if (sizeSelect.value === defaultSize) {
    editor.chain().focus().unsetFontSize().run();
  } else {
    editor.chain().focus().setFontSize(sizeSelect.value).run();
  }
});

// keep the whole toolbar in sync with wherever the cursor is
editor.on("transaction", () => {
  const style = editor.getAttributes("textStyle");

  fontSelect.value = style.fontFamily || defaultFont;
  if (!fontSelect.value) fontSelect.value = defaultFont;
  fontSelect.style.fontFamily = fontSelect.value;

  sizeSelect.value = style.fontSize || defaultSize;
  if (!sizeSelect.value) sizeSelect.value = defaultSize;

  boldButton.classList.toggle("active", editor.isActive("bold"));
  italicButton.classList.toggle("active", editor.isActive("italic"));

  indentButton.classList.toggle(
    "active",
    !!editor.getAttributes("paragraph").indent,
  );

  const anyAligned = ["center", "right", "justify"].some((a) =>
    editor.isActive({ textAlign: a }),
  );
  alignButtons.forEach((button) => {
    const a = button.dataset.align;
    const active =
      a === "left" ? !anyAligned : editor.isActive({ textAlign: a });
    button.classList.toggle("active", active);
  });
});

fontSelect.style.fontFamily = fontSelect.value;
