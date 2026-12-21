# AGENTS.md — 拾效工具箱 · Web 版

> 给接手这个仓库的 AI Agent / 开发者的工作指南。先读本文件，再动代码。

## 1. 项目是什么

「拾效工具箱」Web 版：**纯本地、离线可用、免登录**的效率工具集，是微信小程序版「拾效工具箱」的网页对应物。当前 **v0.4.0**，11 个工具全部上线：待办清单、每日打卡、计算器、番茄钟、单位换算、日期计算、随机工具、二维码、开发者工具、空白名、我的。

- 仓库根：`D:/shixiao-toolbox-web`
- 部署内容目录：`public/`
- 数据全部存浏览器 `localStorage`，**不发起任何网络请求**、无后端、无账号体系。
- 小程序版依赖微信生态的「订阅消息提醒」在 Web 版明确不做。

## 2. 技术栈与硬约束

| 项 | 约定 |
| --- | --- |
| 技术栈 | 原生 HTML + CSS + JavaScript（ES5 风格，`var` + `function`） |
| 框架/构建 | **无**。没有 `package.json`、没有打包器、没有 npm 依赖 |
| 脚本加载 | `index.html` 底部按顺序 `<script src>` 经典脚本，非 ES Module |
| 全局命名空间 | `window.Storage`（存储层）、`window.Tools`（工具注册表）、`window.App`（toast/copy/confirm/refreshOverview） |
| 外部请求 | 禁止。字体、CDN、图标一律本地化（图标用内联 SVG） |
| 存储 | `localStorage`；所有数据 key 以 `toolbox-` 开头 |
| 部署 | Cloudflare Workers 静态资源（`wrangler.jsonc` → `assets.directory: ./public`），GitHub Actions 在 push 到 `main` 时跑 `wrangler deploy` |
| UI 语言 | 简体中文；桌面优先全屏响应式布局（窄屏自动适配，CSS 变量在 `:root`） |

> 为什么坚持 ES5 风格：整个仓库是从小程序版平移过来的，保持零依赖、单文件可读、旧浏览器/WebView 兼容。

## 3. 目录结构

```
shixiao-toolbox-web/
├── public/                       # 唯一部署目录
│   ├── index.html                # 页面骨架：顶部导航 / 首页 / 计算器静态骨架 / 各工具空 section / 脚本列表
│   ├── sw.js                     # Service Worker：预缓存 + 网络优先、离线回退
│   ├── manifest.webmanifest      # PWA 配置
│   ├── icon.svg
│   ├── css/app.css               # 全部样式（单文件，按区块注释组织）
│   └── js/
│       ├── app.js                # 路由（hash）、工具按需挂载、首页统计、全局 App API
│       ├── storage.js            # 本地存储数据层：Storage.createLocalItemStore
│       ├── utils/                # 纯函数库（无 DOM、无副作用）
│       │   ├── devtools.js       # JSON / Base64 / Base58 / URL / UUID / 时间戳
│       │   ├── invisible.js      # 零宽字符生成 / 检测 / 净化
│       │   └── qrcode.js         # 二维码编码器（本地实现，无第三方库）
│       └── tools/                # 11 个工具，每个文件导出一个 { mount(root) }
│           ├── calculator.js  converter.js  datecalc.js  random.js
│           ├── invisible.js   devtools.js   qrcode.js    todo.js
│           └── checkin.js     pomodoro.js   profile.js
├── .github/workflows/deploy.yml  # push main → wrangler deploy
├── wrangler.jsonc
├── README.md                     # 功能介绍与部署说明
├── CHANGELOG.md                  # 版本日志（Keep a Changelog 风格，中文）
└── .gitignore
```

## 4. 核心架构

### 4.1 路由与挂载（`public/js/app.js`）

- 哈希路由：`#/` 首页，`#/<tool>` 对应工具（如 `#/todo`、`#/calculator`）。
- `TOOLS` 映射表：`name → { view: 'view-<name>', nav: 'todo' | 'checkin' | 'profile' | '' }`。
- 每个工具在 `index.html` 里有一个空的 `<section class="view" id="view-<name>" hidden></section>`（计算器例外，键盘在 HTML 静态骨架中）。
- 切到某工具时：隐藏所有 `.view` → 显示目标 → 首次进入调用 `window.Tools[name].mount(view)`。
- 每个工具 `mount(root)` 返回一个可选的 `cleanup` 函数，离开时由 `app.js` 调用（用于清定时器 / 解绑全局监听）。
- 待办与打卡是数据类工具，再次进入会**重新 mount** 以刷新数据（`refreshMount`）。新增数据类工具若需要同样行为，要在 `render()` 里补分支，或自行在 `mount` 内监听数据变化。

### 4.2 存储层（`public/js/storage.js`）

```js
var store = window.Storage.createLocalItemStore({ storageKey: 'toolbox-xxx' });
// 也兼容 createLocalItemStore('toolbox-xxx')

store.list()                 // → Promise<{ data: Item[], error: null }>
store.create({ title, note, done, dueDate, priority, category })
store.update(id, { done: true })   // 部分更新，只合并传入字段
store.remove(id)             // → { data: { removed: n }, error }
```

- 所有方法**不抛异常**，统一返回 `{ data, error }`，`error` 形如 `{ code, message }`（`NOT_FOUND` / `INVALID_ID` / `INVALID_PAYLOAD` / `CLIENT_EXCEPTION`）。
- 记录字段：`id, title, note, done, dueDate(YYYY-MM-DD|''), priority(high|medium|low), category, createdAt, updatedAt`。
- `list()` 按 `updatedAt` 倒序。标题必填（trim 后为空则创建失败）。
- 现有数据 key：`toolbox-todo-list`、`toolbox-checkin-list`（item store）；此外 `toolbox-checkin-target`、番茄钟日志、随机工具历史、个人资料等直接用 `localStorage` 读写（见各工具文件顶部常量）。

### 4.3 全局 API（`window.App`）

- `App.toast(msg)` / `App.showToast(msg)`：底部轻提示
- `App.copy(text, successMsg)`：复制到剪贴板（带降级）
- `App.confirm(msg)`：确认框（`window.confirm`）
- `App.refreshOverview()`：刷新首页三项统计（待办完成数、连续打卡、累计打卡）

### 4.4 代码风格

- 每个文件是一个 IIFE：`(function (global) { 'use strict'; ... })(window);`，文件顶部有中文区块注释说明用途与对应小程序页面。
- 用 `var` / `function`，不用箭头函数、`const/let`、模板字符串、可选链（保持与存量一致）。
- 模板字符串拼接用数组 `.join('')`（见各工具的 `tpl`）。
- DOM 查询用 `root.querySelector('#id')` 并封装成 `$`；用户输入渲染进 `innerHTML` 前**必须 `esc()` 转义**。
- CSS 类名：布局 `wrap / view / cardhv / tool-header`；组件 `btn-primary / btn-ghost / btn-ghost-sm / btn-soft / chip / modal-mask / modal / conv-field / dv-error / empty-state`；工具专属前缀（`todo- / ci- / calc- / dv-` 等）。
- 颜色与圆角用 `public/css/app.css` 里 `:root` 变量与现有类，不要引入新色系。

## 5. 新增一个工具（标准流程）

1. 新建 `public/js/tools/<name>.js`，按以下骨架实现：

```js
(function (global) {
  'use strict';
  // 如需要持久化：var store = global.Storage.createLocalItemStore({ storageKey: 'toolbox-<name>' });
  var tpl = [ '<div class="tool-header"><a href="#/" class="back-link">← 返回工具箱</a>',
    '<h1>工具名</h1><p>一句话说明</p></div>', '...' ].join('');

  function mount(root) {
    root.innerHTML = tpl;
    var $ = function (id) { return root.querySelector(id); };
    // 事件绑定、渲染、load()
    return function cleanup() { /* 清定时器 / 移除 window 监听 */ };
  }

  global.Tools = global.Tools || {};
  global.Tools.<name> = { mount: mount };
})(window);
```

2. `public/index.html`：
   - 工具网格里加一张 `<a class="tool-card ready" href="#/<name>">…</a>`（图标为 24×24 内联 SVG，`--tc` 选已有色值）；
   - 主区域加空容器 `<section class="view" id="view-<name>" hidden></section>`；
   - 脚本列表里在 `app.js` **之前**加 `<script src="./js/tools/<name>.js"></script>`。
3. `public/js/app.js`：在 `TOOLS` 表里登记 `{ view: 'view-<name>', nav: '' }`。
4. `public/sw.js`：把新脚本加进 `PRECACHE`，并升级 `CACHE = 'shixiao-web-vX.Y.Z'`。
5. `public/css/app.css`：补样式（优先复用现有组件类）。
6. 若属于数据类且希望返回时刷新，在 `app.js` 的 `render()` 里扩展 `refreshMount` 分支。
7. 更新 `README.md` 功能表、`CHANGELOG.md` 新版本段落。
8. 纯函数逻辑放 `public/js/utils/`，便于单测与小程序的同构移植。

## 6. 本地运行与验证

无构建步骤。改完代码直接刷新页面即可；但 Service Worker 是**网络优先 + 缓存回退**，改了资源记得：
- DevTools → Application → Service Workers 勾选 "Update on reload"，或清缓存后刷新；
- 若新增/重命名文件，务必同步 `sw.js` 的 `PRECACHE` 与 `CACHE` 版本号。

```bash
# 在 public/ 启动静态服务（需保持 ./ 相对路径可用）
cd public && python -m http.server 8080
# 打开 http://localhost:8080/#/
```

**验证清单（改完必做，可用浏览器 DevTools 或 Playwright 控制台）**
- 控制台无报错；首页 11 张卡片都能进入且 `← 返回工具箱` 正常。
- 待办：新增 / 编辑 / 完成勾选 / 删除 / 搜索 / 筛选 / 排序 / 逾期高亮；刷新页面数据仍在；首页「待办已完成」同步更新。
- 打卡：今日打卡、往日补卡、周目标、日历热力图、连续天数。
- 计算器：四则运算、百分号、连按等号、退格、除零显示「错误」后可自恢复、物理键盘输入。
- 其余工具各跑一遍主要交互；断网刷新仍可打开（SW 生效）。

## 7. 部署

- 配置文件：`wrangler.jsonc`（`compatibility_date: 2026-12-16`，`assets.directory: ./public`）。
- 工作流：`.github/workflows/deploy.yml`，push 到 `main` 自动 `wrangler deploy`。
- 依赖 GitHub 仓库 Secrets：`CLOUDFLARE_API_TOKEN`、`CLOUDFLARE_ACCOUNT_ID`。
- 注意：不要改回 `pages deploy`（Cloudflare 已把 Pages 并入 Workers；历史提交里 `pages deploy` 曾因“项目不存在”失败）。
- 发布前：确认 `CHANGELOG.md` 已记录、`sw.js` 缓存版本已递增、`README.md` 状态表同步。

## 8. 已知坑 / 注意事项

- **脚本顺序**：`storage.js` → `utils/*` → `tools/*` → `app.js`，顺序错了会 `Cannot read properties of undefined`。
- **`Storage.createLocalItemStore` 传参**：历史上同时出现过字符串与 `{ storageKey }` 两种写法，现已兼容，新代码统一用 `{ storageKey: '…' }`。
- **`app.js` 的 `$` 是 `root.querySelector`**：只查当前 `<section>` 内部；`document.getElementById` 只用于静态骨架（计算器、toast、统计数字）。
- **`hidden` 属性**：视图切换靠 `section.hidden`，不要用 `display:none` 覆盖 `[hidden]`。
- **弹窗**：统一 `.modal-mask` + `.modal`，显隐用 `hidden` 属性，点击遮罩空白处关闭，Esc 可选。
- **日期**：统一 `YYYY-MM-DD` 字符串比较；任何用 `Date.UTC` 解析日期的地方避免本地时区偏移。
- **二维码/空白名/开发者工具**是纯本地算法，不要替换为在线 API。
- **不要引入 npm 依赖、打包器、外链字体/CDN**；新增文件必须同时登记到 `index.html` 与 `sw.js`。
- 每个工具文件保持自包含（模板 + 逻辑 + 样式类引用），便于与小程序版一一对照。

## 9. 提交与版本

- 提交信息风格：`feat: …` / `fix: …` / `redesign: …` / `chore: …`，中文描述，末尾可带 `(vX.Y.Z)`。
- 版本号语义：新工具或大改 → minor；修复 → patch；同步更新 `CHANGELOG.md`（顶部加新版本段）与 `sw.js` 的 `CACHE` 常量。
