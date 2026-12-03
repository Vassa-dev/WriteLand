const {
  app,
  BrowserWindow,
  Menu,
  ipcMain,
  dialog,
  shell,
} = require("electron");
const fs = require("fs");
const path = require("path");
const closable = new WeakSet(); // windows that have finished saving and may close

const configPath = path.join(app.getPath("userData"), "config.json");
function readConfig() {
  try {
    return JSON.parse(fs.readFileSync(configPath, "utf8"));
  } catch {
    return {};
  }
}

function writeConfig(config) {
  fs.writeFileSync(configPath, JSON.stringify(config), "utf8");
}

// each folder you reorder gets a hidden .folder.json holding its order
const META_FILE = ".folder.json";

function readFolderMeta(dirPath) {
  try {
    const meta = JSON.parse(
      fs.readFileSync(path.join(dirPath, META_FILE), "utf8"),
    );
    return meta && typeof meta === "object" ? meta : null;
  } catch {
    return null;
  }
}

function writeFolderMeta(dirPath, meta) {
  try {
    fs.writeFileSync(
      path.join(dirPath, META_FILE),
      JSON.stringify(meta, null, 2),
      "utf8",
    );
  } catch {}
}

function readOrder(dirPath) {
  const meta = readFolderMeta(dirPath);
  return meta && Array.isArray(meta.order) ? meta.order : null;
}

function writeOrder(dirPath, names) {
  writeFolderMeta(dirPath, {
    ...(readFolderMeta(dirPath) || {}),
    order: names,
  });
}

// these three only touch a folder that already has a saved order
function orderRemove(dirPath, name) {
  const order = readOrder(dirPath);
  if (order)
    writeOrder(
      dirPath,
      order.filter((n) => n !== name),
    );
}

function orderAppend(dirPath, name) {
  const order = readOrder(dirPath);
  if (order && !order.includes(name)) writeOrder(dirPath, [...order, name]);
}

function orderReplace(dirPath, oldName, newName) {
  const order = readOrder(dirPath);
  if (order)
    writeOrder(
      dirPath,
      order.map((n) => (n === oldName ? newName : n)),
    );
}

// folders are "manuscript" unless their hidden file says "notes"
function folderKind(dirPath) {
  const meta = readFolderMeta(dirPath)
  return meta && meta.kind === 'notes' ? 'notes' : 'manuscript'
}

// true if this path, or any folder above it, is a Notes folder
function inNotes(targetPath) {
  let current = path.resolve(targetPath)
  for (;;) {
    if (folderKind(current) === 'notes') return true
    const parent = path.dirname(current)
    if (parent === current) return false
    current = parent
  }
}

function defaultCompare(a, b) {
  if (a.isDirectory !== b.isDirectory) return a.isDirectory ? -1 : 1;
  return a.name.localeCompare(b.name, undefined, { numeric: true });
}

// one folder's contents: in its saved order, then anything new alphabetically
// the icon saved in a page's header, read from the first few KB only
function readHeaderIcon(filePath) {
  try {
    const fd = fs.openSync(filePath, 'r')
    const buffer = Buffer.alloc(4096)
    const bytes = fs.readSync(fd, buffer, 0, 4096, 0)
    fs.closeSync(fd)
    const match = buffer.toString('utf8', 0, bytes).match(/^<!--writeland (\{.*?\})-->/)
    if (!match) return ''
    const meta = JSON.parse(match[1])
    return typeof meta.icon === 'string' ? meta.icon : ''
  } catch {
    return ''
  }
}

function listDirectory(dirPath) {
  const entries = fs
    .readdirSync(dirPath, { withFileTypes: true })
    .filter((entry) => !entry.name.startsWith("."))
    .map((entry) => {
      const full = path.join(dirPath, entry.name)
      const isDirectory = entry.isDirectory()
      const item = { name: entry.name, path: full, isDirectory }
      if (!isDirectory && entry.name.toLowerCase().endsWith('.html')) {
        item.icon = readHeaderIcon(full)
      }
      if (item.isDirectory && folderKind(full) === 'notes') item.kind = 'notes'
      return item
    })

  const rank = new Map((readOrder(dirPath) || []).map((n, i) => [n, i]));
  entries.sort((a, b) => {
    const ra = rank.has(a.name) ? rank.get(a.name) : null;
    const rb = rank.has(b.name) ? rank.get(b.name) : null;
    if (ra !== null && rb !== null) return ra - rb;
    if (ra !== null) return -1;
    if (rb !== null) return 1;
    return defaultCompare(a, b);
  });
  return entries;
}

// counts words in a saved document, ignoring tags and divider symbols
function countWords(html) {
  const text = html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<div[^>]*data-divider[^>]*>[\s\S]*?<\/div>/gi, " ")
    .replace(/<\/(p|div|h[1-6]|li|blockquote)>/gi, " ")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .trim();
  return text ? text.split(/\s+/).length : 0;
}

function countFile(filePath) {
  try {
    return countWords(fs.readFileSync(filePath, "utf8"));
  } catch {
    return 0;
  }
}

// total words in every document inside a folder, including subfolders
function countFolder(dirPath) {
  let total = 0;
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    if (entry.name.startsWith(".")) continue;
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) total += countFolder(full);
    else if (entry.name.toLowerCase().endsWith(".html"))
      total += countFile(full);
  }
  return total;
}

// ----- groups (acts): sections inside a folder, kept in the folder's .folder.json -----
function readGroups(dirPath) {
  const meta = readFolderMeta(dirPath);
  if (!meta || !Array.isArray(meta.groups)) return [];
  return meta.groups
    .filter((g) => g && typeof g.id === "string" && typeof g.name === "string")
    .map((g) => ({
      id: g.id,
      name: g.name,
      items: Array.isArray(g.items) ? g.items.map(String) : [],
    }));
}

function writeGroups(dirPath, groups) {
  const meta = readFolderMeta(dirPath) || {};
  if (groups.length) meta.groups = groups;
  else delete meta.groups;
  writeFolderMeta(dirPath, meta);
}

function groupsRemove(dirPath, name) {
  const groups = readGroups(dirPath);
  if (!groups.some((g) => g.items.includes(name))) return;
  writeGroups(
    dirPath,
    groups.map((g) => ({ ...g, items: g.items.filter((n) => n !== name) })),
  );
}

function groupsReplace(dirPath, oldName, newName) {
  const groups = readGroups(dirPath);
  if (!groups.some((g) => g.items.includes(oldName))) return;
  writeGroups(
    dirPath,
    groups.map((g) => ({
      ...g,
      items: g.items.map((n) => (n === oldName ? newName : n)),
    })),
  );
}

// a document's word count and summary, read from the file in one go
function readDocInfo(filePath) {
  try {
    const raw = fs.readFileSync(filePath, "utf8");
    let summary = "";
    const match = raw.match(/^<!--writeland (\{.*?\})-->/);
    if (match) {
      try {
        const meta = JSON.parse(match[1]);
        if (typeof meta.summary === "string") summary = meta.summary;
      } catch {}
    }
    return { words: countWords(raw), summary };
  } catch {
    return { words: 0, summary: "" };
  }
}

function folderSummaryText(dirPath) {
  const meta = readFolderMeta(dirPath);
  return meta && typeof meta.summary === "string" ? meta.summary : "";
}

function createWindow(fresh = false) {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
    },
  });
  win.loadFile("index.html", fresh ? { query: { fresh: "1" } } : undefined);

  // on close: let the page save first, then close
  win.on("close", (e) => {
    if (closable.has(win)) return;
    e.preventDefault();
    win.webContents.send("app:before-close");
    setTimeout(() => {
      // never trap the window if the page is stuck
      closable.add(win);
      if (!win.isDestroyed()) win.close();
    }, 3000);
  });

  // right-click in text: copy, paste, and spelling suggestions
  win.webContents.on("context-menu", (event, params) => {
    const items = [];

    if (params.misspelledWord) {
      for (const suggestion of params.dictionarySuggestions) {
        items.push({
          label: suggestion,
          click: () => win.webContents.replaceMisspelling(suggestion),
        });
      }
      if (!params.dictionarySuggestions.length) {
        items.push({ label: "No suggestions", enabled: false });
      }
      items.push({
        label: "Add to dictionary",
        click: () =>
          win.webContents.session.addWordToSpellCheckerDictionary(
            params.misspelledWord,
          ),
      });
      items.push({ type: "separator" });
    }

    if (params.isEditable) {
      items.push(
        { role: "cut", enabled: params.editFlags.canCut },
        { role: "copy", enabled: params.editFlags.canCopy },
        { role: "paste", enabled: params.editFlags.canPaste },
        {
          role: "pasteAndMatchStyle",
          label: "Paste as plain text",
          enabled: params.editFlags.canPaste,
        },
        { type: "separator" },
        { role: "selectAll" },
      );
    } else if (params.selectionText) {
      items.push({ role: "copy" });
    }

    if (items.length) Menu.buildFromTemplate(items).popup({ window: win });
  });

  return win;
}

// show the folder picker for one window, remember the choice, and tell that window
async function openWorkspaceDialog(win) {
  win = win || BrowserWindow.getFocusedWindow();
  if (!win) return;
  const result = await dialog.showOpenDialog(win, {
    properties: ["openDirectory", "createDirectory"],
  });
  if (result.canceled) return;
  const workspace = result.filePaths[0];
  writeConfig({ ...readConfig(), workspace });
  win.webContents.send("workspace:opened", workspace);
}

function buildMenu() {
  const isMac = process.platform === "darwin";
  const template = [
    ...(isMac ? [{ role: "appMenu" }] : []),
    {
      label: "File",
      submenu: [
        {
          label: "New Window",
          accelerator: "CmdOrCtrl+Shift+N",
          click: () => createWindow(true),
        },
        { type: "separator" },
        {
          label: "Open Workspace...",
          accelerator: "CmdOrCtrl+O",
          click: (item, win) => openWorkspaceDialog(win),
        },
        { type: "separator" },
        isMac ? { role: "close" } : { role: "quit" },
      ],
    },
    { role: "editMenu" },
    {
      label: "View",
      submenu: [
        { role: "reload" },
        { role: "forceReload" },
        { role: "toggleDevTools" },
        { type: "separator" },
        { role: "togglefullscreen" },
      ],
    },
    { role: "windowMenu" },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

ipcMain.on("app:close-ready", (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win) return;
  closable.add(win);
  win.close();
});

// the saved workspace, if it still exists
ipcMain.handle("workspace:get", () => {
  const { workspace } = readConfig();
  return workspace && fs.existsSync(workspace) ? workspace : null;
});

ipcMain.handle("workspace:choose", (event) =>
  openWorkspaceDialog(BrowserWindow.fromWebContents(event.sender)),
);

// list one folder: folders first, then files, sorted by name
ipcMain.handle("workspace:list", (event, dirPath) => listDirectory(dirPath));

ipcMain.handle('folder:kind', (event, dirPath) => folderKind(dirPath))

ipcMain.handle('folder:setKind', (event, { dirPath, kind }) => {
  const meta = { ...(readFolderMeta(dirPath) || {}) }
  if (kind === 'notes') meta.kind = 'notes'
  else delete meta.kind
  writeFolderMeta(dirPath, meta)
})

// is this folder or page inside a Notes folder?
ipcMain.handle('path:inNotes', (event, targetPath) => inNotes(targetPath))

// a folder's contents with a word count and summary for each item
ipcMain.handle("folder:summary", (event, dirPath) =>
  listDirectory(dirPath).map((entry) => {
    if (entry.isDirectory) {
      return {
        ...entry,
        words: countFolder(entry.path),
        summary: folderSummaryText(entry.path),
      };
    }
    if (entry.name.toLowerCase().endsWith(".html")) {
      return { ...entry, ...readDocInfo(entry.path) };
    }
    return { ...entry, words: null, summary: "" };
  }),
);

ipcMain.handle("folder:get-summary", (event, dirPath) =>
  folderSummaryText(dirPath),
);

ipcMain.handle("folder:set-summary", (event, { dirPath, summary }) => {
  const meta = readFolderMeta(dirPath) || {};
  const text = String(summary || "")
    .trim()
    .slice(0, 500);
  if (text) meta.summary = text;
  else delete meta.summary;
  writeFolderMeta(dirPath, meta);
});

ipcMain.handle("folder:get-groups", (event, dirPath) => readGroups(dirPath));

ipcMain.handle("folder:set-groups", (event, { dirPath, groups }) => {
  if (!Array.isArray(groups)) return;
  writeGroups(
    dirPath,
    groups
      .filter((g) => g && g.id && typeof g.name === "string")
      .map((g) => ({
        id: String(g.id),
        name: g.name.slice(0, 120),
        items: Array.isArray(g.items) ? g.items.map(String) : [],
      })),
  );
});

// the daily writing goal and the days you reached it (one hidden file per workspace)
const GOAL_FILE = ".writeland-goal.json";

ipcMain.handle("goal:read", (event, workspace) => {
  try {
    return JSON.parse(fs.readFileSync(path.join(workspace, GOAL_FILE), "utf8"));
  } catch {
    return null;
  }
});

ipcMain.handle("goal:write", (event, { workspace, data }) => {
  const filePath = path.join(workspace, GOAL_FILE);
  const tempPath = filePath + ".tmp";
  const text = JSON.stringify(data);
  fs.writeFileSync(tempPath, text, "utf8");
  try {
    fs.renameSync(tempPath, filePath);
  } catch {
    fs.writeFileSync(filePath, text, "utf8");
    fs.rmSync(tempPath, { force: true });
  }
});

ipcMain.handle("workspace:reorder", (event, { dirPath, order }) => {
  if (Array.isArray(order)) writeOrder(dirPath, order.map(String));
});

ipcMain.handle("workspace:move", (event, { sourcePath, targetDir, order }) => {
  const name = path.basename(sourcePath);
  const sourceDir = path.dirname(sourcePath);
  const newPath = path.join(targetDir, name);
  const norm = (p) =>
    process.platform === "win32"
      ? path.resolve(p).toLowerCase()
      : path.resolve(p);
  const sameDir = norm(sourceDir) === norm(targetDir);

  try {
    if (fs.statSync(sourcePath).isDirectory()) {
      const rel = path.relative(sourcePath, targetDir);
      if (rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel))) {
        return { error: "A folder cannot be moved into itself." };
      }
    }
    if (!sameDir) {
      if (fs.existsSync(newPath)) {
        return {
          error: `There is already something called "${name}" in that folder.`,
        };
      }
      fs.renameSync(sourcePath, newPath);
      orderRemove(sourceDir, name);
      groupsRemove(sourceDir, name);
    }
  } catch {
    return { error: "Could not move it." };
  }

  if (Array.isArray(order)) writeOrder(targetDir, order.map(String));
  else if (!sameDir) orderAppend(targetDir, name);
  return { path: newPath };
});

ipcMain.handle("folder:get-backdrop", (event, dirPath) => {
  const meta = readFolderMeta(dirPath);
  return meta && typeof meta.backdrop === "string" ? meta.backdrop : "";
});

ipcMain.handle("folder:set-backdrop", (event, { dirPath, backdrop }) => {
  const meta = readFolderMeta(dirPath) || {};
  if (backdrop) meta.backdrop = String(backdrop);
  else delete meta.backdrop;
  writeFolderMeta(dirPath, meta);
});

const INVALID_NAME = /[<>:"\/\\|?*\x00-\x1f]/;

// create an empty file or a folder inside parentPath
ipcMain.handle(
  "workspace:create",
  (event, { parentPath, name, isDirectory }) => {
    name = String(name || "").trim();
    if (!name) return { error: "Please enter a name." };
    if (INVALID_NAME.test(name) || name === "." || name === "..") {
      return { error: "That name has characters that are not allowed." };
    }
    if (!isDirectory && !name.toLowerCase().endsWith(".html")) name += ".html";

    const fullPath = path.join(parentPath, name);
    try {
      if (isDirectory) fs.mkdirSync(fullPath);
      else fs.writeFileSync(fullPath, "", { flag: "wx" }); // wx: never overwrite
      orderAppend(parentPath, name);
      return { path: fullPath };
    } catch (err) {
      if (err.code === "EEXIST") {
        return { error: "A file or folder with that name already exists." };
      }
      return { error: "Could not create it." };
    }
  },
);

ipcMain.handle("file:read", (event, filePath) =>
  fs.readFileSync(filePath, "utf8"),
);

// write to a hidden temp file first, then swap it in, so a crash never leaves half a file
ipcMain.handle("file:write", (event, filePath, content) => {
  const tempPath = path.join(
    path.dirname(filePath),
    "." + path.basename(filePath) + ".tmp",
  );
  fs.writeFileSync(tempPath, content, "utf8");
  try {
    fs.renameSync(tempPath, filePath);
  } catch {
    // some programs lock files on Windows; fall back to a direct write
    fs.writeFileSync(filePath, content, "utf8");
    fs.rmSync(tempPath, { force: true });
  }
});

ipcMain.handle("workspace:rename", (event, { oldPath, newName }) => {
  newName = String(newName || "").trim();
  if (!newName) return { error: "Please enter a name." };
  if (INVALID_NAME.test(newName) || newName === "." || newName === "..") {
    return { error: "That name has characters that are not allowed." };
  }
  const newPath = path.join(path.dirname(oldPath), newName);
  const onlyCaseChange = newPath.toLowerCase() === oldPath.toLowerCase();
  if (!onlyCaseChange && fs.existsSync(newPath)) {
    return { error: "A file or folder with that name already exists." };
  }
  try {
    fs.renameSync(oldPath, newPath);
    orderReplace(path.dirname(oldPath), path.basename(oldPath), newName);
    groupsReplace(path.dirname(oldPath), path.basename(oldPath), newName);
    return { path: newPath };
  } catch {
    return { error: "Could not rename it." };
  }
});

ipcMain.handle("workspace:delete", async (event, { targetPath, name }) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  const { response } = await dialog.showMessageBox(win, {
    type: "warning",
    buttons: ["Delete", "Cancel"],
    defaultId: 1,
    cancelId: 1,
    message: `Delete "${name}"?`,
    detail: `It will be moved to the ${process.platform === "darwin" ? "Trash" : "Recycle Bin"}.`,
  });
  if (response !== 0) return { deleted: false };
  try {
    await shell.trashItem(targetPath);
    orderRemove(path.dirname(targetPath), path.basename(targetPath));
    groupsRemove(path.dirname(targetPath), path.basename(targetPath));
    return { deleted: true };
  } catch {
    return { deleted: false };
  }
});

app.whenReady().then(() => {
  buildMenu();
  createWindow();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
