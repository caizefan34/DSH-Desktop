const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('dshDesktop', {
  // 应用信息
  getAppInfo: () => ipcRenderer.sendSync('get-app-info'),

  // 刷新 DSH UI
  reload: () => ipcRenderer.send('reload'),

  // 重启 DSH 服务
  restartDsh: () => ipcRenderer.send('restart-dsh'),

  // 打开外部链接
  openExternal: (url) => ipcRenderer.send('open-external', url),

  // 服务器状态监听
  onServerStatus: (callback) => {
    const handler = (_event, active) => callback(active);
    ipcRenderer.on('server-status', handler);
    return () => ipcRenderer.removeListener('server-status', handler);
  },

  // 启动画面状态监听
  onSplashStatus: (callback) => {
    const handler = (_event, status) => callback(status);
    ipcRenderer.on('splash-status', handler);
    return () => ipcRenderer.removeListener('splash-status', handler);
  },

  // 平台信息
  platform: process.platform,
});