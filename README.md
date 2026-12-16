# 拾效工具箱 · Web 版

> 一个纯本地、离线可用的效率工具集网页版。所有数据都保存在你的浏览器本地，不上传、无广告、免登录。

当前版本：**v0.4.0**（11 个工具全部上线）

## 特点

- **纯本地**：待办、打卡、统计数据全部存在浏览器本地存储中，不依赖服务器。
- **离线可用**：借助 Service Worker 缓存，断网也能用。
- **隐私优先**：无账号体系、无数据采集、无广告、无需后端。
- **免费部署**：静态站点，托管在 Cloudflare Pages，代码 push 后自动上线。
- **多端一致**：功能与微信小程序版「拾效工具箱」一一对应。

## 功能一览（规划，与小程序版对齐）

| 工具 | 说明 | 状态 |
| --- | --- | --- |
| 待办清单 | 增删改查、截止日期、优先级、分类、搜索排序、逾期高亮 | ✅ 已完成 |
| 每日打卡 | 每天一次、心得记录、周目标、连续天数、日历热力图、往日补卡 | ✅ 已完成 |
| 计算器 | 四则运算、百分号、连按等号、退格、错误态自恢复 | ✅ 已完成 |
| 番茄钟 | 25/5/15 分钟预设、倒计时、暂停/重置/跳过 | ✅ 已完成 |
| 单位换算 | 长度、重量、温度、时间双向换算 | ✅ 已完成 |
| 日期计算 | 日期间隔、日期加减（天/周/月），自动处理月末 | ✅ 已完成 |
| 随机工具 | 区间随机数、骰子、抽签 | ✅ 已完成 |
| 二维码 | 文字/链接生成，四档容错，可保存为图片 | ✅ 已完成 |
| 开发者工具 | JSON 格式化、Base64/Base58/URL 编解码、UUID、时间戳转换 | ✅ 已完成 |
| 空白名 | 隐形字符生成、插入方式、检测与净化 | ✅ 已完成 |
| 我的 | 昵称/简介本地保存、关于、清空数据 | ✅ 已完成 |

> 说明：小程序版的「订阅消息提醒」依赖微信生态能力，Web 版不做。

## 技术说明

- 原生 HTML / CSS / JavaScript，无 UI 框架、无第三方运行时依赖。
- `js/storage.js`：统一的本地存储数据层，对应小程序版 `utils/item-store.js`。
- `js/qrcode.js`：二维码编码器，对应小程序版 `utils/qrcode.js`。
- `sw.js`：Service Worker，负责离线缓存。
- 数据全部使用 `localStorage` / `IndexedDB`，不发起任何网络请求。

## 目录结构

```
.
├── public/                     静态资源目录（部署内容）
│   └── index.html              首页 / 工具入口
├── css/                        样式
├── js/                         工具逻辑与本地存储
│   ├── storage.js              本地存储数据层
│   ├── qrcode.js               二维码编码
│   └── devtools.js             开发者工具纯函数
├── sw.js                       Service Worker（离线缓存）
├── manifest.json               PWA 配置（可添加到桌面）
├── wrangler.jsonc              Cloudflare Workers 部署配置
├── .github/workflows/deploy.yml GitHub Actions 自动部署
└── CHANGELOG.md                版本更新日志
```

## 自动部署工作流

`.github/workflows/deploy.yml` 会在每次 push 到 `main` 分支后：

1. 检出代码
2. 用 Cloudflare API Token 通过 `wrangler deploy` 部署到 Cloudflare Workers（静态资源项目）

> Cloudflare 已将 Pages 合并进 Workers 体系，新项目用 Workers 静态资源方式部署。
> `wrangler.jsonc` 中的 `assets.directory` 指向 `public/`，即实际发布的目录。

首次使用需在 GitHub 仓库 `Settings → Secrets and variables → Actions` 配置两个 Secret：

- `CLOUDFLARE_API_TOKEN`：Cloudflare API Token（权限：Account → Cloudflare Pages → Edit + Workers → Edit）
- `CLOUDFLARE_ACCOUNT_ID`：Cloudflare 账户 ID

配置好后，之后每次 `git push` 都会自动上线。

## 本地运行

```bash
# 在 public/ 目录下启动静态服务器，例如
cd public && python -m http.server 8080
# 浏览器打开 http://localhost:8080
```
