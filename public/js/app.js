/* ============================================================
   拾效工具箱 · Web 版
   应用外壳 / 哈希路由 / 首页 / 工具注册
   ============================================================ */
(function (global) {
  'use strict';

  var todoStore = global.Storage.createLocalItemStore({ storageKey: 'toolbox-todo-list' });
  var checkinStore = global.Storage.createLocalItemStore({ storageKey: 'toolbox-checkin-list' });

  // 线性图标（stroke），用于卡片和标签栏
  var ICONS = {
    toolbox: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    todo: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="m8 12 2.5 2.5L16 9"/>',
    checkin: '<rect x="3" y="4" width="18" height="17" rx="3"/><path d="M8 2v4M16 2v4M3 9h18"/><circle cx="12" cy="14" r="2.5"/>',
    calculator: '<rect x="4" y="2" width="16" height="20" rx="3"/><rect x="7" y="5" width="10" height="4" rx="1"/><path d="M8 13h.01M12 13h.01M16 13h.01M8 17h.01M12 17h.01M16 17h.01"/>',
    pomodoro: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>',
    converter: '<path d="M4 8h13l-3-3M20 16H7l3 3"/>',
    datecalc: '<rect x="3" y="4" width="18" height="17" rx="3"/><path d="M8 2v4M16 2v4M3 9h18M8 13h3M8 17h7"/>',
    random: '<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8.5" cy="8.5" r="1"/><circle cx="15.5" cy="8.5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="8.5" cy="15.5" r="1"/><circle cx="15.5" cy="15.5" r="1"/>',
    qrcode: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v0M14 20h3M21 20v0"/>',
    devtools: '<path d="m8 8-4 4 4 4M16 8l4 4-4 4M14 4l-4 16"/>',
    invisible: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/><path d="M3 3l18 18"/>',
    profile: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  };

  function icon(name, cls) {
    return '<svg class="' + (cls || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
      'stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      (ICONS[name] || '') + '</svg>';
  }

  // 工具注册表：key 对应工具模块；ready=true 表示已实现
  var TOOLS = [
    { key: 'todo', title: '待办清单', desc: '把要做的事一件件搞定', color: '#1769e0', ready: false },
    { key: 'checkin', title: '每日打卡', desc: '记录每一个坚持的日子', color: '#00b42a', ready: false },
    { key: 'calculator', title: '计算器', desc: '随手算一算', color: '#ff7d00', ready: true },
    { key: 'pomodoro', title: '番茄钟', desc: '专注与休息，张弛有度', color: '#f53f3f', ready: false },
    { key: 'converter', title: '单位换算', desc: '长度重量温度时间', color: '#14c9c9', ready: false },
    { key: 'datecalc', title: '日期计算', desc: '算间隔，推日期', color: '#7b61ff', ready: false },
    { key: 'random', title: '随机工具', desc: '随机数、骰子、抽签', color: '#ff7d00', ready: false },
    { key: 'qrcode', title: '二维码', desc: '文字链接本地生成', color: '#14c9c9', ready: false },
    { key: 'devtools', title: '开发者工具', desc: 'JSON、编解码、UUID、时间戳', color: '#165dff', ready: false },
    { key: 'invisible', title: '空白名', desc: '隐形字符，生成与检测', color: '#f5319d', ready: false },
    { key: 'profile', title: '我的', desc: '个人资料与常用入口', color: '#722ed1', ready: false },
  ];

  var TABS = [
    { key: 'home', label: '工具箱', icon: 'toolbox', hash: '#/' },
    { key: 'todo', label: '待办', icon: 'todo', hash: '#/todo' },
    { key: 'checkin', label: '打卡', icon: 'checkin', hash: '#/checkin' },
    { key: 'profile', label: '我的', icon: 'profile', hash: '#/profile' },
  ];

  var appEl, viewEl, topbarEl, tabbarEl, toastEl, toastTimer;
  var currentCleanup = null;

  function init() {
    appEl = document.getElementById('app');
    viewEl = document.getElementById('view');
    topbarEl = document.getElementById('topbar');
    tabbarEl = document.getElementById('tabbar');
    toastEl = document.getElementById('toast');

    global.addEventListener('hashchange', render);
    render();

    if ('serviceWorker' in navigator) {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('./sw.js').catch(function () {});
      });
    }
  }

  function parseRoute() {
    var hash = (global.location.hash || '#/').replace(/^#/, '');
    var path = hash.split('?')[0];
    var parts = path.split('/').filter(Boolean);
    return { name: parts[0] || 'home', param: parts[1] || '' };
  }

  function render() {
    if (typeof currentCleanup === 'function') {
      try { currentCleanup(); } catch (e) {}
      currentCleanup = null;
    }
    var route = parseRoute();
    if (route.name === 'home') {
      renderHomeChrome();
      renderHome();
    } else if (route.name === 'calculator') {
      renderToolChrome('计算器');
      if (global.Tools && global.Tools.calculator) {
        currentCleanup = global.Tools.calculator.mount(viewEl) || null;
      } else {
        viewEl.innerHTML = '<div class="empty-hint">工具未能加载，请刷新重试</div>';
      }
    } else {
      renderToolChrome('敬请期待');
      viewEl.innerHTML =
        '<div class="empty-hint">「' + escapeHtml(route.name) + '」还在搬家途中<br>马上就好，先看看其他工具吧</div>';
    }
    global.scrollTo(0, 0);
  }

  function renderHomeChrome() {
    topbarEl.classList.add('hidden');
    tabbarEl.classList.remove('hidden');
    renderTabbar('home');
  }

  function renderToolChrome(title) {
    topbarEl.classList.remove('hidden');
    tabbarEl.classList.add('hidden');
    topbarEl.innerHTML =
      '<button class="topbar-btn" id="back-btn" aria-label="返回">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ' +
      'stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg></button>' +
      '<span class="topbar-title">' + escapeHtml(title) + '</span>' +
      '<span class="topbar-spacer"></span>';
    document.getElementById('back-btn').addEventListener('click', function () {
      global.location.hash = '#/';
    });
  }

  function renderTabbar(activeKey) {
    var html = '';
    for (var i = 0; i < TABS.length; i += 1) {
      var tab = TABS[i];
      html += '<a class="tab-item' + (tab.key === activeKey ? ' active' : '') + '" href="' + tab.hash + '">' +
        icon(tab.icon) + '<span>' + tab.label + '</span></a>';
    }
    tabbarEl.innerHTML = html;
  }

  function renderHome() {
    var cardsHtml = '';
    for (var i = 0; i < TOOLS.length; i += 1) {
      var t = TOOLS[i];
      cardsHtml +=
        '<button class="tool-card' + (t.ready ? '' : ' soon') + '" data-key="' + t.key + '">' +
        (t.ready ? '' : '<span class="tool-soon-badge">即将上线</span>') +
        '<span class="tool-icon" style="background:' + t.color + '">' + icon(t.key) + '</span>' +
        '<span class="tool-title">' + t.title + '</span>' +
        '<span class="tool-desc">' + t.desc + '</span>' +
        '</button>';
    }

    viewEl.innerHTML =
      '<section class="page">' +
        '<header class="hero">' +
          '<span class="hero-eyebrow">WORKBUDDY TOOLBOX</span>' +
          '<h1 class="hero-name">拾效工具箱</h1>' +
          '<p class="hero-greeting">今天也高效一点</p>' +
        '</header>' +
        '<div class="overview">' +
          '<div class="overview-item"><span class="overview-num" id="ov-todo">0/0</span><span class="overview-label">待办已完成</span></div>' +
          '<div class="overview-divider"></div>' +
          '<div class="overview-item"><span class="overview-num" id="ov-streak">0</span><span class="overview-label">连续打卡天数</span></div>' +
          '<div class="overview-divider"></div>' +
          '<div class="overview-item"><span class="overview-num" id="ov-checkin">0</span><span class="overview-label">累计打卡</span></div>' +
        '</div>' +
        '<span class="section-title">常用工具</span>' +
        '<div class="tool-grid">' + cardsHtml + '</div>' +
        '<div class="tip-card">' +
          '<span class="tip-title">小提示</span>' +
          '<span class="tip-text">所有数据都保存在你的浏览器本地，不联网、不上传，隐私有保障。可添加到桌面，像 App 一样离线使用。</span>' +
          '<span class="tip-status" id="tip-status" style="display:none"></span>' +
        '</div>' +
        '<p class="footer-note">拾效工具箱 · Web 版 v0.2.0<br>纯本地 · 免登录 · 离线可用</p>' +
      '</section>';

    var grid = viewEl.querySelector('.tool-grid');
    grid.addEventListener('click', function (event) {
      var card = event.target.closest('.tool-card');
      if (!card) return;
      handleToolTap(card.getAttribute('data-key'));
    });

    loadOverview();
  }

  function handleToolTap(key) {
    var tool = null;
    for (var i = 0; i < TOOLS.length; i += 1) {
      if (TOOLS[i].key === key) { tool = TOOLS[i]; break; }
    }
    if (!tool) return;
    if (tool.ready) {
      global.location.hash = '#/' + key;
    } else {
      showToast('「' + tool.title + '」即将上线');
    }
  }

  function loadOverview() {
    Promise.all([todoStore.list(), checkinStore.list()]).then(function (results) {
      var todos = Array.isArray(results[0].data) ? results[0].data : [];
      var checkins = Array.isArray(results[1].data) ? results[1].data : [];
      var dates = checkins.map(function (item) { return item.title; }).sort();
      setText('ov-todo', todos.filter(function (x) { return x.done; }).length + '/' + todos.length);
      setText('ov-streak', String(calcStreak(dates)));
      setText('ov-checkin', String(checkins.length));
      if (dates.indexOf(formatDate(new Date())) !== -1) {
        var status = document.getElementById('tip-status');
        if (status) {
          status.textContent = '今天已经打过卡啦，继续保持 ✓';
          status.style.display = 'block';
        }
      }
    });
  }

  function setText(id, text) {
    var el = document.getElementById(id);
    if (el) el.textContent = text;
  }

  function formatDate(date) {
    return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
  }
  function pad(v) { return v < 10 ? '0' + v : String(v); }

  function calcStreak(dates) {
    if (dates.length === 0) return 0;
    var dateSet = {};
    dates.forEach(function (d) { dateSet[d] = true; });
    var cursor = new Date();
    if (!dateSet[formatDate(cursor)]) {
      cursor.setDate(cursor.getDate() - 1);
      if (!dateSet[formatDate(cursor)]) return 0;
    }
    var streak = 0;
    while (dateSet[formatDate(cursor)]) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    }
    return streak;
  }

  function showToast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 1800);
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  global.App = { showToast: showToast, icon: icon };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
