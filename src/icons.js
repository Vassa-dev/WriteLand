export const CHEVRON_SVG =
  '<svg class="chevron collapsed" viewBox="0 0 10 10"><path d="M2 3.5l3 3 3-3" /></svg>';
export const FOLDER_CLOSED_SVG =
  '<svg class="tree-icon" viewBox="0 0 16 16"><path d="M1.5 4.5a1 1 0 0 1 1-1h2.7l1.3 1.3H13.5a1 1 0 0 1 1 1V12a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1z" /></svg>';
export const FOLDER_OPEN_SVG =
  '<svg class="tree-icon" viewBox="0 0 16 16"><path d="M1.5 12.5V4.5h3.7l1.3 1.3H12.5V7" /><path d="M1.5 12.5L3.3 7.5H14.5L12.7 12.5z" /></svg>';
export const FILE_SVG =
  '<svg class="tree-icon" viewBox="0 0 16 16"><path d="M3.5 1.5h6l3 3v10h-9zM9.5 1.5v3h3" /></svg>';
export const EDIT_SVG =
  '<svg viewBox="0 0 16 16"><path d="M11 2.5l2.5 2.5-8 8-3 .5.5-3zM9.5 4l2.5 2.5" /></svg>';
export const CHECK_SVG =
  '<svg viewBox="0 0 16 16"><path d="M3 8.5l3.2 3.2L13 4.8" /></svg>';
export const CLOSE_SVG =
  '<svg viewBox="0 0 16 16"><path d="M4 4l8 8M12 4l-8 8" /></svg>';

// icons a page can use. "" is the normal page icon.
export const PAGE_ICONS = [
  { key: "", label: "Page", svg: FILE_SVG },
  {
    key: "book",
    label: "Book",
    svg: '<svg class="tree-icon" viewBox="0 0 16 16"><path d="M2.5 3.5h4A1.5 1.5 0 0 1 8 5v8a1.2 1.2 0 0 0-1.2-1.2H2.5zM13.5 3.5h-4A1.5 1.5 0 0 0 8 5v8a1.2 1.2 0 0 1 1.2-1.2h4.3z" /></svg>',
  },
  {
    key: "list",
    label: "Outline",
    svg: '<svg class="tree-icon" viewBox="0 0 16 16"><path d="M5.5 4h8M5.5 8h8M5.5 12h8M2.5 4h.01M2.5 8h.01M2.5 12h.01" /></svg>',
  },
  {
    key: "pencil",
    label: "Draft",
    svg: '<svg class="tree-icon" viewBox="0 0 16 16"><path d="M11 2.5l2.5 2.5-8 8-3 .5.5-3zM9.5 4L12 6.5" /></svg>',
  },
  {
    key: "map",
    label: "Map",
    svg: '<svg class="tree-icon" viewBox="0 0 16 16"><path d="M2 4.5l4-1.5 4 1.5 4-1.5v8.5l-4 1.5-4-1.5-4 1.5zM6 3v9M10 4.5v9" /></svg>',
  },
  {
    key: "star",
    label: "Star",
    svg: '<svg class="tree-icon" viewBox="0 0 16 16"><path d="M8 2l1.8 3.7 4 .6-2.9 2.8.7 4L8 11.2l-3.6 1.9.7-4L2.2 6.3l4-.6z" /></svg>',
  },
  {
    key: "idea",
    label: "Idea",
    svg: '<svg class="tree-icon" viewBox="0 0 16 16"><path d="M6 12h4M6.5 14h3M8 2a4 4 0 0 0-2.3 7.3c.5.4.8 1 .8 1.7h3c0-.7.3-1.3.8-1.7A4 4 0 0 0 8 2z" /></svg>',
  },
  {
    key: "flag",
    label: "Flag",
    svg: '<svg class="tree-icon" viewBox="0 0 16 16"><path d="M4 2v12M4 3h8l-1.8 2.8L12 8.5H4" /></svg>',
  },
  {
    key: "crown",
    label: "Character",
    svg: '<svg class="tree-icon" viewBox="0 0 16 16"><path d="M2.5 11.5L2 5.5l3.5 3L8 4l2.5 4.5 3.5-3-.5 6zM2.5 13.5h11" /></svg>',
  },
  {
    key: "magic",
    label: "Magic",
    svg: '<svg class="tree-icon" viewBox="0 0 16 16"><path d="M8 2v3M8 11v3M2 8h3M11 8h3M4.2 4.2l2 2M9.8 9.8l2 2M11.8 4.2l-2 2M6.2 9.8l-2 2" /></svg>',
  },
];

export function pageIcon(key) {
  const found = PAGE_ICONS.find((i) => i.key === key);
  return found ? found.svg : FILE_SVG;
}

export function svgElement(markup) {
  const template = document.createElement("template");
  template.innerHTML = markup;
  return template.content.firstElementChild;
}
