const {contextBridge, ipcRenderer} = require('electron')
contextBridge.exposeInMainWorld('host', {
  ...Object.fromEntries(['garments', 'open', 'save', 'opened', 'autosave', 'dirty', 'busy', 'setAside', 'restore', 'exportDir', 'write', 'pdf', 'reveal', 'recents', 'recent', 'forget', 'openRecent', 'launchFile', 'update', 'getUpdate'].map(n => [n, (...a) => ipcRenderer.invoke(n, ...a)])),
  onOpen: f => { ipcRenderer.on('open-file', (e, r) => f(r)) },
  onUpdate: f => { ipcRenderer.on('update', (e, u) => f(u)) },      // a newer release on GitHub      // a design double-clicked while the app is open
})
