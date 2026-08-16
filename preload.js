const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('dshDesktop', {
  // App info
  getAppInfo: () => ipcRenderer.sendSync('get-app-info'),

  // Reload the DSH UI
  reload: () => ipcRenderer.send('reload'),

  // Restart DSH server
  restartDsh: () => ipcRenderer.send('restart-dsh'),

  // Server status listener
  onServerStatus: (callback) => {
    const handler = (_event, active) => callback(active);
    ipcRenderer.on('server-status', handler);
    // Return cleanup function
    return () => ipcRenderer.removeListener('server-status', handler);
  },

  // Platform info
  platform: process.platform,
});
