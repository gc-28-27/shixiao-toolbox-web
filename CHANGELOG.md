# 拾效工具箱 · Web 版 · 更新日志

> 一个纯本地、离线可用的效率工具集网页版。

---

## v0.2.0（2026-12-16）

**框架搭建 + 首个工具上线**

- 修复自动部署链路：Cloudflare 已将 Pages 并入 Workers 体系，改用 `wrangler deploy` + `wrangler.jsonc`（`assets.directory = ./public`），解决 `pages deploy` 报「项目不存在」的失败。
- 搭建单页应用框架：哈希路由（静态托管刷新不 404）、统一顶部栏与底部标签栏、首页概览与工具网格。
- 建立设计系统与响应式布局：移动端满屏、桌面端居中手机视图；工具网格手机 2 列 / 宽屏 3 列；适配安全区与刘海屏。
- 新增本地存储数据层 `js/storage.js`，对齐小程序版 `utils/item-store.js`（localStorage 版）。
- 接入 PWA：`manifest.webmanifest` + `sw.js` 离线缓存 + 应用图标，支持添加到桌面与离线使用。
- **计算器上线**：对齐小程序版逻辑（四则运算、百分号、连按等号、退格、除零错误自恢复、位数限制），额外支持物理键盘输入（数字、运算符、Enter、退格、Esc、%）。
- 其余 10 个工具在首页以「即将上线」标记占位，后续逐一迁移。

## v0.1.0（2026-12-16）

**项目初始化**

- 新建仓库 `shixiao-toolbox-web`，作为微信小程序版「拾效工具箱」的网页版。
- 确立技术路线：原生 HTML/CSS/JS，纯静态、零后端、零第三方运行时依赖，数据全部存浏览器本地。
- 对齐小程序版 v1.5.0 的 11 项工具，规划逐一迁移；订阅消息提醒依赖微信生态，Web 版不做。
- 配置 GitHub Actions 自动部署工作流（`.github/workflows/deploy.yml`），push 到 main 自动发布到 Cloudflare Pages。
- 建立 README、CHANGELOG、目录规范，与小程序版保持一致的版本管理节奏。
