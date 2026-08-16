const { app, BrowserWindow, Tray, Menu, nativeImage, Notification, ipcMain, dialog, shell } = require('electron');
const { spawn } = require('child_process');
const path = require('path');
const http = require('http');
const fs = require('fs');

// ─── Config ─────────────────────────────────────────────────────────────
const DSH_WEB_URL = 'http://127.0.0.1:3080';
const GITHUB_URL = 'https://github.com/caizefan34/DSH-Desktop';
const DSH_GITHUB_URL = 'https://github.com/deepseek-ai/deepseek-harness';
const CHECK_INTERVAL_MS = 2000;
const MAX_START_WAIT_MS = 30000;
const CONFIG_PATH = path.join(app.getPath('userData'), 'window-state.json');
const ICON_PATH = path.join(__dirname, 'assets', 'icon.png');
const SPLASH_PATH = path.join(__dirname, 'splash.html');
const OFFLINE_PATH = path.join(__dirname, 'offline.html');

let mainWindow = null;
let splashWindow = null;
let tray = null;
let dshProcess = null;
let isQuitting = false;
let isServerActive = false;

// ─── Window State Persistence ──────────────────────────────────────────
function loadWindowState() {
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8'));
    }
  } catch (_) { /* ignore */ }
  return null;
}

function saveWindowState() {
  if (!mainWindow) return;
  try {
    const bounds = mainWindow.getBounds();
    const maximized = mainWindow.isMaximized();
    fs.writeFileSync(CONFIG_PATH, JSON.stringify({ ...bounds, maximized }), 'utf-8');
  } catch (_) { /* ignore */ }
}

// ─── Tray Icon ─────────────────────────────────────────────────────────
function createTray() {
  let icon = nativeImage.createFromPath(ICON_PATH);
  if (icon.isEmpty()) {
    icon = nativeImage.createEmpty();
  }
  if (process.platform === 'win32') {
    icon = icon.resize({ width: 16, height: 16 });
  }

  tray = new Tray(icon);
  tray.setToolTip('DSH Desktop — DeepSeek Harness');

  const contextMenu = Menu.buildFromTemplate([
    {
      label: '显示窗口',
      click: () => { if (mainWindow) { mainWindow.show(); mainWindow.focus(); } }
    },
    { type: 'separator' },
    {
      label: isServerActive ? '● DSH 服务运行中' : '○ DSH 服务未连接',
      enabled: false
    },
    { type: 'separator' },
    {
      label: '重新加载 DSH',
      click: () => { if (mainWindow) mainWindow.loadURL(DSH_WEB_URL); }
    },
    {
      label: '重启 DSH 服务',
      click: () => restartDshServer()
    },
    { type: 'separator' },
    {
      label: '关于 DSH Desktop',
      click: () => showAbout()
    },
    {
      label: '退出',
      click: () => { isQuitting = true; app.quit(); }
    }
  ]);

  tray.setContextMenu(contextMenu);
  tray.on('double-click', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

function updateTrayStatus(active) {
  isServerActive = active;
  if (tray) {
    tray.setToolTip(active
      ? 'DSH Desktop — DeepSeek Harness (已连接)'
      : 'DSH Desktop — DeepSeek Harness (未连接)');
    // 重建菜单以更新状态文案
    createTray();
  }
}

// ─── DSH Server Management ─────────────────────────────────────────────
function findDshCommand() {
  return {
    cmd: process.platform === 'win32' ? 'npx.cmd' : 'npx',
    args: ['@deepseek-ai/dsh', 'web']
  };
}

function startDshServer() {
  return new Promise((resolve, reject) => {
    const { cmd, args } = findDshCommand();
    console.log(`[DSH-Desktop] Starting DSH web server: ${cmd} ${args.join(' ')}`);
    sendSplashStatus('正在启动 DSH 服务...');

    dshProcess = spawn(cmd, args, {
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env },
      shell: process.platform === 'win32',
      windowsHide: true,
    });

    dshProcess.stdout.on('data', (data) => {
      const text = data.toString();
      console.log(`[DSH] ${text}`);
      if (text.includes('listening') || text.includes('started') || text.includes('http')) {
        setTimeout(() => resolve(true), 1000);
      }
    });

    dshProcess.stderr.on('data', (data) => {
      console.error(`[DSH:err] ${data}`);
    });

    dshProcess.on('error', (err) => {
      console.error(`[DSH-Desktop] Failed to start DSH server:`, err.message);
      reject(err);
    });

    dshProcess.on('exit', (code, signal) => {
      console.log(`[DSH-Desktop] DSH server exited (code=${code}, signal=${signal})`);
      dshProcess = null;
      if (tray) updateTrayStatus(false);
      if (!isQuitting) {
        setTimeout(() => {
          if (!isQuitting && mainWindow) {
            console.log('[DSH-Desktop] Auto-restarting DSH server...');
            startDshServer().catch(() => {});
          }
        }, 3000);
      }
    });

    setTimeout(() => {
      if (dshProcess) {
        checkServer().then(ok => {
          if (ok) resolve(true);
          else reject(new Error('DSH server start timed out'));
        }).catch(() => reject(new Error('DSH server start timed out')));
      }
    }, MAX_START_WAIT_MS);
  });
}

function stopDshServer() {
  if (dshProcess) {
    console.log('[DSH-Desktop] Stopping DSH server...');
    dshProcess.kill('SIGTERM');
    setTimeout(() => {
      if (dshProcess) {
        dshProcess.kill('SIGKILL');
        dshProcess = null;
      }
    }, 5000);
  }
}

function restartDshServer() {
  stopDshServer();
  setTimeout(() => {
    try {
      startDshServer().then(() => {
        if (tray) updateTrayStatus(true);
        if (mainWindow) mainWindow.loadURL(DSH_WEB_URL);
      });
    } catch (err) {
      console.error('[DSH-Desktop] Restart failed:', err.message);
    }
  }, 2000);
}

// ─── Server Health Check ───────────────────────────────────────────────
function checkServer() {
  return new Promise((resolve) => {
    const req = http.get(DSH_WEB_URL, (res) => {
      resolve(res.statusCode >= 200 && res.statusCode < 400);
    });
    req.on('error', () => resolve(false));
    req.setTimeout(2000, () => { req.destroy(); resolve(false); });
    req.end();
  });
}

function startHealthCheck() {
  let wasActive = false;
  const interval = setInterval(async () => {
    const active = await checkServer();
    if (active !== wasActive) {
      wasActive = active;
      if (tray) updateTrayStatus(active);
      if (mainWindow) {
        mainWindow.webContents.send('server-status', active);
        if (active && !mainWindow.webContents.getURL().startsWith(DSH_WEB_URL)) {
          mainWindow.loadURL(DSH_WEB_URL);
        }
      }
    }
  }, CHECK_INTERVAL_MS);

  app.on('before-quit', () => clearInterval(interval));
}

// ─── Window Creation ───────────────────────────────────────────────────
function createSplashWindow() {
  splashWindow = new BrowserWindow({
    width: 420,
    height: 360,
    frame: false,
    transparent: true,
    resizable: false,
    movable: true,
    alwaysOnTop: true,
    show: false,
    skipTaskbar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: false,
    },
  });

  splashWindow.loadFile(SPLASH_PATH);
  splashWindow.once('ready-to-show', () => {
    if (splashWindow) splashWindow.show();
  });
}

function sendSplashStatus(status) {
  if (splashWindow && !splashWindow.isDestroyed()) {
    splashWindow.webContents.send('splash-status', status);
  }
}

function closeSplash() {
  if (splashWindow && !splashWindow.isDestroyed()) {
    splashWindow.close();
    splashWindow = null;
  }
}

function createWindow() {
  const state = loadWindowState();
  const { width = 1280, height = 800, x, y, maximized = false } = state || {};

  const windowOptions = {
    width,
    height,
    minWidth: 800,
    minHeight: 600,
    show: false,
    title: 'DSH Desktop',
    icon: ICON_PATH,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: false,
    },
    backgroundColor: '#0f172a',
  };

  if (x !== undefined && y !== undefined) {
    windowOptions.x = x;
    windowOptions.y = y;
  }

  mainWindow = new BrowserWindow(windowOptions);

  // 先加载离线页占位，连接成功后切换到 DSH URL
  mainWindow.loadFile(OFFLINE_PATH);

  mainWindow.on('resize', saveWindowState);
  mainWindow.on('move', saveWindowState);
  mainWindow.on('maximize', saveWindowState);
  mainWindow.on('unmaximize', saveWindowState);

  mainWindow.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault();
      mainWindow.hide();
      try {
        if (Notification.isSupported()) {
          new Notification({
            title: 'DSH Desktop',
            body: '应用已最小化到系统托盘，双击托盘图标可重新打开。',
            silent: true,
          }).show();
        }
      } catch (_) { /* ignore */ }
    }
  });

  if (maximized) {
    mainWindow.maximize();
  }

  mainWindow.once('ready-to-show', () => {
    if (!mainWindow) return;
    mainWindow.show();
    closeSplash();
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (!url.startsWith(DSH_WEB_URL) && !url.startsWith('file://')) {
      shell.openExternal(url);
      return { action: 'deny' };
    }
    return { action: 'allow' };
  });

  mainWindow.webContents.userAgent = mainWindow.webContents.userAgent.replace(
    /Electron\/\S+/,
    'DSHDesktop/1.0'
  );

  // ─── Keyboard Shortcuts ──────────────────────────────────────
  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.key === 'F5' && !input.control && !input.meta) {
      mainWindow.loadURL(DSH_WEB_URL);
      event.preventDefault();
    }
    if (input.key === 'F12' && !input.control && !input.meta) {
      if (mainWindow.webContents.isDevToolsOpened()) {
        mainWindow.webContents.closeDevTools();
      } else {
        mainWindow.webContents.openDevTools({ mode: 'detach' });
      }
      event.preventDefault();
    }
    if (input.key === 'r' && (input.control || input.meta) && !input.shift) {
      mainWindow.loadURL(DSH_WEB_URL);
      event.preventDefault();
    }
    if (input.key === 'i' && (input.control || input.meta) && input.shift) {
      if (mainWindow.webContents.isDevToolsOpened()) {
        mainWindow.webContents.closeDevTools();
      } else {
        mainWindow.webContents.openDevTools({ mode: 'detach' });
      }
      event.preventDefault();
    }
  });
}

// ─── Menu Bar ──────────────────────────────────────────────────────────
function createMenu() {
  const template = [
    {
      label: '文件',
      submenu: [
        { label: '重新加载 DSH', accelerator: 'F5', click: () => { if (mainWindow) mainWindow.loadURL(DSH_WEB_URL); } },
        { label: '重启 DSH 服务', click: () => restartDshServer() },
        { type: 'separator' },
        { role: 'quit', label: '退出' }
      ]
    },
    {
      label: '编辑',
      submenu: [
        { role: 'undo', label: '撤销' },
        { role: 'redo', label: '重做' },
        { type: 'separator' },
        { role: 'cut', label: '剪切' },
        { role: 'copy', label: '复制' },
        { role: 'paste', label: '粘贴' },
        { role: 'selectAll', label: '全选' }
      ]
    },
    {
      label: '视图',
      submenu: [
        { role: 'reload', label: '刷新' },
        { role: 'toggleDevTools', label: '开发者工具' },
        { type: 'separator' },
        { role: 'resetZoom', label: '重置缩放' },
        { role: 'zoomIn', label: '放大' },
        { role: 'zoomOut', label: '缩小' },
        { type: 'separator' },
        { role: 'togglefullscreen', label: '全屏' }
      ]
    },
    {
      label: '帮助',
      submenu: [
        { label: '关于 DSH Desktop', click: () => showAbout() },
        { type: 'separator' },
        { label: 'GitHub 仓库', click: () => shell.openExternal(GITHUB_URL) },
        { label: 'DeepSeek Harness', click: () => shell.openExternal(DSH_GITHUB_URL) },
        { type: 'separator' },
        { label: '报告 Bug', click: () => shell.openExternal(GITHUB_URL + '/issues/new?labels=bug') },
        { label: '功能建议', click: () => shell.openExternal(GITHUB_URL + '/issues/new?labels=enhancement') }
      ]
    }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

// ─── About Dialog ──────────────────────────────────────────────────────
function showAbout() {
  const info = {
    version: app.getVersion(),
    electron: process.versions.electron,
    chrome: process.versions.chrome,
    node: process.versions.node,
  };
  dialog.showMessageBox({
    type: 'info',
    title: '关于 DSH Desktop',
    message: 'DSH Desktop',
    detail: `DeepSeek Harness 桌面客户端\n\n版本: v${info.version}\nElectron: ${info.electron}\nChromium: ${info.chrome}\nNode.js: ${info.node}\n\n目标服务: ${DSH_WEB_URL}\n\n© 2025 Zefan Cai\nMIT License`,
    buttons: ['确定', 'GitHub 仓库'],
    defaultId: 0,
    cancelId: 0,
    noLink: true,
    icon: nativeImage.createFromPath(ICON_PATH),
  }).then(({ response }) => {
    if (response === 1) shell.openExternal(GITHUB_URL);
  });
}

// ─── App Lifecycle ─────────────────────────────────────────────────────
app.whenReady().then(async () => {
  createSplashWindow();
  createTray();
  createWindow();
  createMenu();
  startHealthCheck();

  sendSplashStatus('正在检查 DSH 服务...');

  const serverRunning = await checkServer();
  if (!serverRunning) {
    try {
      await startDshServer();
      if (tray) updateTrayStatus(true);
      if (mainWindow) {
        sendSplashStatus('连接成功，正在加载...');
        mainWindow.loadURL(DSH_WEB_URL);
      }
      closeSplash();
    } catch (err) {
      console.error('[DSH-Desktop] Could not start DSH server:', err.message);
      // 显示离线页
      if (mainWindow) {
        mainWindow.loadFile(OFFLINE_PATH);
      }
      closeSplash();
    }
  } else {
    if (tray) updateTrayStatus(true);
    sendSplashStatus('连接成功，正在加载...');
    if (mainWindow) mainWindow.loadURL(DSH_WEB_URL);
    closeSplash();
  }

  // IPC handlers
  ipcMain.on('get-app-info', (event) => {
    event.returnValue = {
      version: app.getVersion(),
      electronVersion: process.versions.electron,
      chromeVersion: process.versions.chrome,
      nodeVersion: process.versions.node,
      platform: process.platform,
      dshUrl: DSH_WEB_URL,
    };
  });

  ipcMain.on('reload', () => {
    if (mainWindow) mainWindow.loadURL(DSH_WEB_URL);
  });

  ipcMain.on('restart-dsh', () => {
    restartDshServer();
  });

  ipcMain.on('open-external', (_event, url) => {
    if (typeof url === 'string' && (url.startsWith('https://') || url.startsWith('http://'))) {
      shell.openExternal(url);
    }
  });
});

app.on('window-all-closed', () => {
  // Windows 上常驻托盘，不退出
});

app.on('activate', () => {
  if (mainWindow) {
    mainWindow.show();
    mainWindow.focus();
  }
});

app.on('before-quit', () => {
  isQuitting = true;
  stopDshServer();
  saveWindowState();
  closeSplash();
  if (tray) {
    tray.destroy();
    tray = null;
  }
});

// Prevent multiple instances
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

console.log(`[DSH-Desktop] DSH Desktop v${app.getVersion()}`);
console.log(`[DSH-Desktop] Target: ${DSH_WEB_URL}`);