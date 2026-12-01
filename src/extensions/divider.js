import { Node, mergeAttributes } from "@tiptap/core";

// divider styles: add new ones here later
export const DIVIDERS = {
  line: "",
  stars3: "* * *",
  stars5: "* * * * *",
  asterism: "⁂",
  fleuron: "❦",
  diamond: "❖",
  dots: "• • •",
  tildes: "~ ~ ~",
};

// a divider block that remembers its style
export const Divider = Node.create({
  name: "divider",
  group: "block",
  atom: true,
  selectable: true,

  addAttributes() {
    return {
      kind: {
        default: "line",
        parseHTML: (el) => el.getAttribute("data-divider"),
        renderHTML: (attrs) => ({ "data-divider": attrs.kind }),
      },
    };
  },

  parseHTML() {
    return [{ tag: "div[data-divider]" }];
  },

  renderHTML({ node, HTMLAttributes }) {
    const attrs = mergeAttributes(HTMLAttributes, { class: "divider" });
    const text = DIVIDERS[node.attrs.kind];
    return text ? ["div", attrs, text] : ["div", attrs];
  },

  addCommands() {
    return {
      setDivider:
        (kind) =>
        ({ chain, state }) => {
          const { $to } = state.selection;
          // insert after the current block (or at the cursor if a block is selected)
          const pos = $to.depth > 0 ? $to.after() : $to.pos;
          return chain()
            .insertContentAt(pos, [
              { type: this.name, attrs: { kind } },
              { type: "paragraph" },
            ])
            .run();
        },
    };
  },
});
