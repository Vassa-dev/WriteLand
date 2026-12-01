import { Extension } from "@tiptap/core";

// a per-paragraph first-line indent you can toggle
export const ParagraphIndent = Extension.create({
  name: "paragraphIndent",
  addGlobalAttributes() {
    return [
      {
        types: ["paragraph"],
        attributes: {
          indent: {
            default: false,
            parseHTML: (el) => el.hasAttribute("data-indent"),
            renderHTML: (attrs) =>
              attrs.indent ? { "data-indent": "true" } : {},
          },
        },
      },
    ];
  },
  addCommands() {
    return {
      toggleIndent:
        () =>
        ({ editor, commands }) => {
          const on = !editor.getAttributes("paragraph").indent;
          return commands.updateAttributes("paragraph", { indent: on });
        },
    };
  },
});
