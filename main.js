const { app, BrowserWindow, Tray, Menu, nativeImage, Notification, ipcMain, screen } = require('electron');
const { spawn } = require('child_process');
const path = require('path');
const http = require('http');
const fs = require('fs');

// ─── Config ─────────────────────────────────────────────────────────────
const DSH_WEB_URL = 'http://127.0.0.1:3080';
const CHECK_INTERVAL_MS = 2000;
const MAX_START_WAIT_MS = 30000;
const CONFIG_PATH = path.join(app.getPath('userData'), 'window-state.json');

let mainWindow = null;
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
  // Create a simple 16x16 tray icon programmatically
  const iconSize = 16;
  const canvas = nativeImage.createEmpty();
  // Use a simple colored square as icon
  const icon = nativeImage.createFromBuffer(
    Buffer.from(
      // Minimal PNG: blue square
      'iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAMklEQVQ4T2P8z8BQz0BpwEQpBhiwA0YK8xkpzGekMINCmf7//89Qr2CkvICBggAA0kMMERBEBG4AAAAASUVORK5CYII=',
      'base64'
    ),
    { width: iconSize, height: iconSize }
  );

  tray = new Tray(icon);
  tray.setToolTip('DSH Desktop — DeepSeek Harness');

  const contextMenu = Menu.buildFromTemplate([
    {
      label: '显示窗口',
      click: () => { if (mainWindow) { mainWindow.show(); mainWindow.focus(); } }
    },
    { type: 'separator' },
    {
      label: 'DSH 状态',
      enabled: false,
      icon: isServerActive
        ? createStatusIcon('#22c55e')  // green
        : createStatusIcon('#ef4444')  // red
    },
    {
      label: isServerActive ? '● 运行中' : '○ 未连接',
      enabled: false
    },
    { type: 'separator' },
    {
      label: '退出',
      click: () => { isQuitting = true; app.quit(); }
    }
  ]);

  tray.setContextMenu(contextMenu);
  tray.on('double-click', () => {
    if (mainWindow) {
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

function createStatusIcon(color) {
  // Simple colored dot as status indicator
  return nativeImage.createEmpty();
}

function updateTrayStatus(active) {
  isServerActive = active;
  if (tray) {
    tray.setToolTip(active
      ? 'DSH Desktop — DeepSeek Harness (已连接)'
      : 'DSH Desktop — DeepSeek Harness (未连接)');
  }
}

// ─── DSH Server Management ─────────────────────────────────────────────
function findDshCommand() {
  // Try common locations
  const candidates = [
    // npx
    { cmd: process.platform === 'win32' ? 'npx.cmd' : 'npx', args: ['@deepseek-ai/dsh', 'web'] },
    // dsh directly (if installed globally or via corepack)
    { cmd: 'dsh', args: ['web'] },
  ];

  // Also check if DSH_HOME/config/agent-presets exists for custom paths
  const dshHome = process.env.DSH_HOME || path.join(require('os').homedir(), '.dsh');
  const dshNpxPath = path.join(require('os').homedir(), 'AppData', 'Local', 'npm-cache', '_npx');

  return candidates[0]; // Prefer npx
}

function startDshServer() {
  return new Promise((resolve, reject) => {
    const { cmd, args } = findDshCommand();
    console.log(`[DSH-Desktop] Starting DSH web server: ${cmd} ${args.join(' ')}`);

    const env = { ...process.env };

    dshProcess = spawn(cmd, args, {
      stdio: ['ignore', 'pipe', 'pipe'],
      env,
      shell: process.platform === 'win32',
      windowsHide: true,
    });

    dshProcess.stdout.on('data', (data) => {
      const text = data.toString();
      console.log(`[DSH] ${text}`);
      // Check for the server listening message
      if (text.includes('listening') || text.includes('started') || text.includes('http')) {
        // Give it a moment to fully initialize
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
      updateTrayStatus(false);
      if (!isQuitting) {
        // Auto-restart after 3 seconds if not intentional quit
        setTimeout(() => {
          if (!isQuitting && mainWindow) {
            console.log('[DSH-Desktop] Auto-restarting DSH server...');
            startDshServer().catch(() => {});
          }
        }, 3000);
      }
    });

    // Timeout
    setTimeout(() => {
      if (dshProcess) {
        // Server might still be starting, check if port is open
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
    // Force kill after 5 seconds
    setTimeout(() => {
      if (dshProcess) {
        dshProcess.kill('SIGKILL');
        dshProcess = null;
      }
    }, 5000);
  }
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
      updateTrayStatus(active);
      if (mainWindow) {
        mainWindow.webContents.send('server-status', active);
        if (active && mainWindow.webContents.getURL().startsWith('about:blank')) {
          mainWindow.loadURL(DSH_WEB_URL);
        }
      }
      if (!active && mainWindow && !mainWindow.webContents.isLoading()) {
        // Show a status page when disconnected
        mainWindow.webContents.send('server-status', false);
      }
    }
  }, CHECK_INTERVAL_MS);

  app.on('before-quit', () => clearInterval(interval));
}

// ─── Window Creation ───────────────────────────────────────────────────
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
    icon: path.join(__dirname, 'assets', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: false,
    },
    backgroundColor: '#0f172a',  // slate-900 while loading
  };

  // Restore position if saved and valid
  if (x !== undefined && y !== undefined) {
    windowOptions.x = x;
    windowOptions.y = y;
  }

  mainWindow = new BrowserWindow(windowOptions);

  // Load the DSH web UI
  mainWindow.loadURL(DSH_WEB_URL);

  // Window state persistence
  mainWindow.on('resize', saveWindowState);
  mainWindow.on('move', saveWindowState);
  mainWindow.on('maximize', saveWindowState);
  mainWindow.on('unmaximize', saveWindowState);

  // Minimize to tray instead of closing
  mainWindow.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault();
      mainWindow.hide();
      // Show notification that app is still running
      if (Notification.isSupported()) {
        const notif = new Notification({
          title: 'DSH Desktop',
          body: '应用已最小化到系统托盘，双击托盘图标可重新打开。',
          silent: true,
        });
        notif.show();
      }
    }
  });

  // Maximize if previously maximized
  if (maximized) {
    mainWindow.maximize();
  }

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  // Handle external links
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    // Open external links in default browser
    if (!url.startsWith(DSH_WEB_URL)) {
      require('electron').shell.openExternal(url);
      return { action: 'deny' };
    }
    return { action: 'allow' };
  });

  // Set custom user agent
  mainWindow.webContents.userAgent = mainWindow.webContents.userAgent.replace(
    /Electron\/\S+/,
    'DSHDesktop/1.0'
  );

  // ─── Keyboard Shortcuts ──────────────────────────────────────
  mainWindow.webContents.on('before-input-event', (event, input) => {
    // F5 = reload
    if (input.key === 'F5' && !input.control && !input.meta) {
      mainWindow.loadURL(DSH_WEB_URL);
      event.preventDefault();
    }
    // F12 = toggle devtools
    if (input.key === 'F12' && !input.control && !input.meta) {
      if (mainWindow.webContents.isDevToolsOpened()) {
        mainWindow.webContents.closeDevTools();
      } else {
        mainWindow.webContents.openDevTools();
      }
      event.preventDefault();
    }
    // Ctrl+R = reload
    if (input.key === 'r' && (input.control || input.meta) && !input.shift) {
      mainWindow.loadURL(DSH_WEB_URL);
      event.preventDefault();
    }
    // Ctrl+Shift+I = devtools
    if (input.key === 'i' && (input.control || input.meta) && input.shift) {
      if (mainWindow.webContents.isDevToolsOpened()) {
        mainWindow.webContents.closeDevTools();
      } else {
        mainWindow.webContents.openDevTools();
      }
      event.preventDefault();
    }
  });
}

// ─── App Lifecycle ─────────────────────────────────────────────────────
app.whenReady().then(async () => {
  createTray();
  createWindow();
  startHealthCheck();

  // Check if DSH server is already running
  const serverRunning = await checkServer();
  if (!serverRunning) {
    try {
      await startDshServer();
      updateTrayStatus(true);
      if (mainWindow) {
        mainWindow.loadURL(DSH_WEB_URL);
      }
    } catch (err) {
      console.error('[DSH-Desktop] Could not start DSH server:', err.message);
      // Show error in window
      if (mainWindow) {
        mainWindow.loadURL(`data:text/html,${encodeURIComponent(`
          <!DOCTYPE html>
          <html>
          <head><meta charset="utf-8"><title>DSH Desktop</title>
          <style>
            * { margin: 0; padding: 0; box-sizing: border-box; }
            body {
              background: #0f172a; color: #e2e8f0;
              font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
              display: flex; align-items: center; justify-content: center;
              min-height: 100vh;
            }
            .container { text-align: center; max-width: 480px; padding: 2rem; }
            .icon { font-size: 3rem; margin-bottom: 1.5rem; }
            h1 { font-size: 1.5rem; margin-bottom: 0.75rem; color: #f1f5f9; }
            p { color: #94a3b8; line-height: 1.6; margin-bottom: 1.5rem; }
            .btn {
              display: inline-block; padding: 0.75rem 2rem;
              background: #3b82f6; color: white; border: none;
              border-radius: 0.5rem; font-size: 0.95rem;
              cursor: pointer; text-decoration: none;
            }
            .btn:hover { background: #2563eb; }
            .detail { font-size: 0.8rem; color: #64748b; margin-top: 1rem; }
          </style>
          </head>
          <body>
            <div class="container">
              <div class="icon">🚀</div>
              <h1>DSH 服务未启动</h1>
              <p>无法连接到 DSH Web 服务。请手动启动 DSH 后再试。</p>
              <p style="font-family:monospace;background:#1e293b;padding:0.75rem;border-radius:0.5rem;font-size:0.85rem;">
                npx @deepseek-ai/dsh web
              </p>
              <button class="btn" onclick="location.reload()">重试连接</button>
              <div class="detail">尝试连接: ${DSH_WEB_URL}</div>
            </div>
          </body>
          </html>
        `)}`);
      }
    }
  } else {
    updateTrayStatus(true);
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

  ipcMain.on('restart-dsh', async () => {
    stopDshServer();
    setTimeout(async () => {
      try {
        await startDshServer();
        updateTrayStatus(true);
        if (mainWindow) mainWindow.loadURL(DSH_WEB_URL);
      } catch (err) {
        console.error('[DSH-Desktop] Restart failed:', err.message);
      }
    }, 2000);
  });
});

app.on('window-all-closed', () => {
  // On Windows, we keep the app running in tray
  // Only quit if explicitly told to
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
