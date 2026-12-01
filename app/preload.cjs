const {contextBridge, ipcRenderer} = require('electron')
contextBridge.exposeInMainWorld('host', Object.fromEntries(['garments', 'open', 'save', 'opened', 'autosave', 'dirty', 'busy', 'setAside', 'restore', 'exportDir', 'write', 'pdf', 'reveal', 'recents', 'recent', 'forget', 'openRecent'].map(n => [n, (...a) => ipcRenderer.invoke(n, ...a)])))
