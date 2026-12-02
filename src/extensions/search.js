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
