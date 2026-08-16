<div align="center">
  <img src="assets/icon.png" width="96" alt="DSH Desktop Logo">

  # DSH Desktop 🚀

  **DeepSeek Harness 桌面客户端** — 更顺手的 AI 助手体验

  <br>

  ![OS](https://img.shields.io/badge/OS-Windows%2010%2F11-0078D4?logo=windows)
  ![Node](https://img.shields.io/badge/Node.js-24%2B-5FA04E?logo=nodedotjs)
  ![Electron](https://img.shields.io/badge/Electron-33-47848F?logo=electron)
  ![License](https://img.shields.io/badge/License-MIT-yellow)
</div>

<br>

将 `dsh web` 打包为原生 Windows 桌面应用，无需在浏览器中保留标签页，即可享受更流畅的 DSH 体验。

## ✨ 特性一览

| 特性 | 说明 |
|------|------|
| 🪟 **原生窗口** | 独立桌面窗口，更好的多任务体验 |
| 🎯 **系统托盘** | 关闭窗口时最小化到托盘，后台常驻 |
| ⚡ **自动管理 DSH** | 自动检测并启动 `npx @deepseek-ai/dsh web` |
| 💾 **窗口记忆** | 记住窗口位置、大小、最大化状态 |
| 🖥️ **单实例** | 防止重复打开多个窗口 |
| 🔗 **外部链接** | 自动用默认浏览器打开外部链接 |
| 🚨 **掉线重连** | 服务断开时自动重试连接 |
| 🔔 **系统通知** | 最小化到托盘时给出提示 |

## 📸 启动效果

启动 `start.ps1` 后，你将看到带 **彩色 ASCII 艺术 LOGO** 和 **实时进度** 的控制台界面：

```
╔══════════════════════════════════════════════════════════════════════╗
║                                                                      ║
║     ____  _     ____    _____            _            _              ║
║    / ___|| |__ / ___|  |  ___|__  _ __ | |_ ___  ___| |_             ║
║    \___ \| '_ \\___ \  | |_ / _ \| '_ \| __/ _ \/ __| __|            ║
║     ___) | | | |___) | |  _| (_) | | | | ||  __/ (__| |_             ║
║    |____/|_| |_|____/  |_|  \___/|_| |_|\__\___|\___|\__|            ║
║                                                                      ║
║         ◆  DeepSeek Harness  ◆  DesKTop Client  ◆                   ║
║                                                                      ║
╚══════════════════════════════════════════════════════════════════════╝
```

## 🚀 快速开始

### 方式一：PowerShell 启动器 (推荐)

```powershell
# 直接双击 start.ps1
# 或右键 → 使用 PowerShell 运行
# 或从命令行:
cd DSH-Desktop
.\start.ps1
```

启动器会自动：
1. ✅ 检查 Node.js 环境
2. ✅ 检查 / 安装 Electron
3. ✅ 检测 DSH Web 服务 (`http://127.0.0.1:3080`)
4. ✅ 自动启动 DSH (若未运行)
5. 🚀 打开桌面窗口

### 方式二：双击 `start.bat`

自动检测 PowerShell 并调用 `start.ps1`；无 PowerShell 时降级为直接启动。

### 方式三：直接启动

```bash
cd DSH-Desktop
npm start
```

## 📦 打包安装

```bash
npm install
npm run dist:win
```

安装包生成在 `dist/` 目录下 (NSIS 安装程序)。

## ⌨️ 快捷键

| 快捷键 | 功能 |
|--------|------|
| `F5` | 刷新页面 |
| `F12` | 打开 / 关闭开发者工具 |
| `Ctrl+R` | 重新加载 |
| `Ctrl+Shift+I` | 打开 / 关闭开发者工具 |

## 🖥️ 项目结构

```
DSH-Desktop/
├── main.js          # Electron 主进程 (窗口/托盘/服务管理)
├── preload.js       # 安全 IPC 桥接
├── start.ps1        # 🎨 彩色 PowerShell 启动器 (推荐)
├── start.bat        # 🪟 批处理启动入口
├── package.json     # npm 项目配置
├── README.md        # 本文件
├── .gitignore
└── assets/
    ├── icon.png     # 应用图标 (PNG, 256x256)
    └── icon.ico     # 应用图标 (ICO)
```

## 🛠️ 技术栈

| 组件 | 技术 |
|------|------|
| 🖼️ 桌面框架 | [Electron 33](https://www.electronjs.org/) |
| ⚙️ 后端服务 | [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) |
| 🔌 进程通信 | Electron IPC (contextBridge) |
| 📦 打包 | electron-builder + NSIS |

## 📄 许可证

MIT © 2025 caizefan34
