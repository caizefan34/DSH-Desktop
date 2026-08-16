# 贡献指南

感谢你对 **DSH Desktop** 的关注！欢迎通过以下方式参与贡献。

## 🐛 提交问题 (Issues)

遇到 Bug 或有新想法时，请[提交 Issue](https://github.com/caizefan34/DSH-Desktop/issues) 并尽量包含：

- **环境信息**：Windows 版本、Node.js 版本（`node -v`）、Electron 版本
- **复现步骤**：清晰的操作步骤
- **预期 vs 实际**：你期望的行为和实际发生的行为
- **截图 / 日志**：控制台输出或错误信息

## 💻 提交代码 (Pull Requests)

1. Fork 本仓库
2. 创建特性分支：`git checkout -b feat/amazing-feature`
3. 提交更改：`git commit -m 'feat: add amazing feature'`
4. 推送到分支：`git push origin feat/amazing-feature`
5. 提交 Pull Request

### 提交信息规范

遵循 [Conventional Commits](https://www.conventionalcommits.org/)：

```
feat: 新功能
fix: 修复 Bug
docs: 文档更新
style: 代码格式（不影响逻辑）
refactor: 重构
chore: 构建/工具链更改
```

### 开发环境

```bash
# 安装依赖
npm install

# 运行开发模式
npm start

# 打包
npm run dist:win
```

### 代码风格

- 使用 ES6+ 语法
- 保持缩进一致（2 空格）
- 注释使用中文说明意图

## 🎯 路线图方向

欢迎就以下方向贡献想法和代码：

- [ ] cross-platform 支持（macOS / Linux）
- [ ] 多窗口 / 多会话管理
- [ ] 自定义主题
- [ ] 全局快捷键唤醒
- [ ] 深色模式跟随系统

## 📄 许可证

所有贡献均遵循 [MIT License](LICENSE)。