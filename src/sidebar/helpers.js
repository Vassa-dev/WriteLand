export function isDocumentName(name) {
  return name.toLowerCase().endsWith(".html");
}

// documents are stored as .html, but the tree never shows the extension
export function displayName(entry) {
  return !entry.isDirectory && isDocumentName(entry.name)
    ? entry.name.slice(0, -5)
    : entry.name;
}

export function isInside(child, parent) {
  return child.startsWith(parent + "\\") || child.startsWith(parent + "/");
}
