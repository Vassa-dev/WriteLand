import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import TextAlign from "@tiptap/extension-text-align";
import { TextStyle } from "@tiptap/extension-text-style";
import { FontFamily } from "@tiptap/extension-font-family";
import { FontSize } from "./extensions/font-size.js";
import { Divider } from "./extensions/divider.js";
import { ParagraphIndent } from "./extensions/paragraph-indent.js";
import { Pagination } from "./extensions/pagination.js";
import { Search } from "./extensions/search.js";

export const editor = new Editor({
  element: document.getElementById("editor"),
  extensions: [
    StarterKit,
    TextAlign.configure({ types: ["paragraph", "heading"] }),
    TextStyle,
    FontFamily,
    FontSize,
    Divider,
    ParagraphIndent,
    Pagination,
    Search,
  ],
  content: "",
  editorProps: {
    // don't scroll the page when a divider (a selected block) is clicked
    handleScrollToSelection: (view) => !!view.state.selection.node,
  },
});
