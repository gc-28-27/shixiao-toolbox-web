# 拾效工具箱 · Web 版 · 更新日志

> 一个纯本地、离线可用的效率工具集网页版。

---

## v0.1.0（2026-12-16）

**项目初始化**

- 新建仓库 `shixiao-toolbox-web`，作为微信小程序版「拾效工具箱」的网页版。
- 确立技术路线：原生 HTML/CSS/JS，纯静态、零后端、零第三方运行时依赖，数据全部存浏览器本地。
- 对齐小程序版 v1.5.0 的 11 项工具，规划逐一迁移；订阅消息提醒依赖微信生态，Web 版不做。
- 配置 GitHub Actions 自动部署工作流（`.github/workflows/deploy.yml`），push 到 main 自动发布到 Cloudflare Pages。
- 建立 README、CHANGELOG、目录规范，与小程序版保持一致的版本管理节奏。
