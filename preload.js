const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("api", {
  getWorkspace: () => ipcRenderer.invoke("workspace:get"),
  chooseWorkspace: () => ipcRenderer.invoke("workspace:choose"),
  listDir: (dirPath) => ipcRenderer.invoke("workspace:list", dirPath),
  onWorkspaceOpened: (callback) =>
    ipcRenderer.on("workspace:opened", (event, rootPath) => callback(rootPath)),
  createEntry: (parentPath, name, isDirectory) =>
    ipcRenderer.invoke("workspace:create", { parentPath, name, isDirectory }),
  readFile: (filePath) => ipcRenderer.invoke("file:read", filePath),
  writeFile: (filePath, content) =>
    ipcRenderer.invoke("file:write", filePath, content),
  renameEntry: (oldPath, newName) =>
    ipcRenderer.invoke("workspace:rename", { oldPath, newName }),
  deleteEntry: (targetPath, name) =>
    ipcRenderer.invoke("workspace:delete", { targetPath, name }),
  onBeforeClose: (callback) => ipcRenderer.on("app:before-close", callback),
  closeReady: () => ipcRenderer.send("app:close-ready"),
  folderSummary: (dirPath) => ipcRenderer.invoke("folder:summary", dirPath),
  reorderDir: (dirPath, order) =>
    ipcRenderer.invoke("workspace:reorder", { dirPath, order }),
  moveEntry: (sourcePath, targetDir, order) =>
    ipcRenderer.invoke("workspace:move", { sourcePath, targetDir, order }),
  getFolderSummary: (dirPath) =>
    ipcRenderer.invoke("folder:get-summary", dirPath),
  setFolderSummary: (dirPath, summary) =>
    ipcRenderer.invoke("folder:set-summary", { dirPath, summary }),
  getFolderBackdrop: (dirPath) =>
    ipcRenderer.invoke("folder:get-backdrop", dirPath),
  setFolderBackdrop: (dirPath, backdrop) =>
    ipcRenderer.invoke("folder:set-backdrop", { dirPath, backdrop }),
  getGroups: (dirPath) => ipcRenderer.invoke("folder:get-groups", dirPath),
  setGroups: (dirPath, groups) =>
    ipcRenderer.invoke("folder:set-groups", { dirPath, groups }),
  folderKind: (dirPath) => ipcRenderer.invoke("folder:kind", dirPath),
  setFolderKind: (dirPath, kind) =>
    ipcRenderer.invoke("folder:setKind", { dirPath, kind }),
  isInNotes: (targetPath) => ipcRenderer.invoke("path:inNotes", targetPath),
  readGoal: (workspace) => ipcRenderer.invoke("goal:read", workspace),
  writeGoal: (workspace, data) =>
    ipcRenderer.invoke("goal:write", { workspace, data }),
});
