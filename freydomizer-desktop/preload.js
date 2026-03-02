const { contextBridge } = require('electron');

// Expose minimal flag to renderer so code can detect Electron if needed
contextBridge.exposeInMainWorld('freydomizerElectron', {
  isElectron: true
});
