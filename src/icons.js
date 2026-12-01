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

export function svgElement(markup) {
  const template = document.createElement("template");
  template.innerHTML = markup;
  return template.content.firstElementChild;
}
