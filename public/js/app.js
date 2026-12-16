/* ============================================================
   拾效工具箱 · Web 版
   路由控制（hash）/ 首页数据 / 工具按需挂载 / 全局轻提示与剪贴板
   ============================================================ */
(function (global) {
  'use strict';

  var todoStore = global.Storage.createLocalItemStore({ storageKey: 'toolbox-todo-list' });
  var checkinStore = global.Storage.createLocalItemStore({ storageKey: 'toolbox-checkin-list' });

  // 工具路由表：name -> { viewId, title, nav }
  var TOOLS = {
    calculator: { view: 'view-calculator', nav: '' },
    todo: { view: 'view-todo', nav: 'todo' },
    checkin: { view: 'view-checkin', nav: 'checkin' },
    pomodoro: { view: 'view-pomodoro', nav: '' },
    converter: { view: 'view-converter', nav: '' },
    datecalc: { view: 'view-datecalc', nav: '' },
    random: { view: 'view-random', nav: '' },
    qrcode: { view: 'view-qrcode', nav: '' },
    devtools: { view: 'view-devtools', nav: '' },
    invisible: { view: 'view-invisible', nav: '' },
    profile: { view: 'view-profile', nav: 'profile' },
  };

  var toastEl, toastTimer;
  var cleanups = {};   // name -> cleanup fn
  var mounted = {};    // name -> true
  var currentTool = null;
  var allViews = [];

  function init() {
    toastEl = document.getElementById('toast');
    allViews = Array.prototype.slice.call(document.querySelectorAll('.view'));

    global.addEventListener('hashchange', render);
    render();
    loadOverview();

    if ('serviceWorker' in navigator) {
      global.addEventListener('load', function () {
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
    var route = parseRoute();

    // 清理上一个工具的定时器/监听
    if (currentTool && typeof cleanups[currentTool] === 'function') {
      try { cleanups[currentTool](); } catch (e) {}
      cleanups[currentTool] = null;
    }

    allViews.forEach(function (v) { v.hidden = true; });

    if (route.name === 'home') {
      document.getElementById('view-home').hidden = false;
      setActiveNav('home');
      currentTool = null;
      loadOverview();
    } else if (TOOLS[route.name]) {
      var cfg = TOOLS[route.name];
      var view = document.getElementById(cfg.view);
      if (view) view.hidden = false;
      setActiveNav(cfg.nav);
      currentTool = route.name;
      if (!mounted[route.name] && global.Tools && global.Tools[route.name]) {
        try {
          var cleanup = global.Tools[route.name].mount(view);
          if (typeof cleanup === 'function') cleanups[route.name] = cleanup;
          mounted[route.name] = true;
        } catch (err) {
          view.innerHTML = '<div class="tool-header"><h1>加载失败</h1><p>' + String(err && err.message || err) + '</p></div>';
        }
      } else if (mounted[route.name] && route.name === 'todo' && global.Tools.todo) {
        // 待办/打卡返回时刷新数据
        refreshMount(route.name, view);
      } else if (mounted[route.name] && route.name === 'checkin' && global.Tools.checkin) {
        refreshMount(route.name, view);
      }
    } else {
      document.getElementById('view-home').hidden = false;
      setActiveNav('home');
      currentTool = null;
    }

    global.scrollTo(0, 0);
  }

  // 数据类工具返回时重新挂载以保证数据最新（简单可靠，代价是重建 DOM）
  function refreshMount(name, view) {
    if (typeof cleanups[name] === 'function') { try { cleanups[name](); } catch (e) {} }
    if (global.Tools[name]) {
      try {
        var cleanup = global.Tools[name].mount(view);
        if (typeof cleanup === 'function') cleanups[name] = cleanup;
      } catch (e) {}
    }
  }

  function setActiveNav(key) {
    var links = document.querySelectorAll('.nav-link');
    links.forEach(function (link) {
      link.classList.toggle('active', key !== '' && link.getAttribute('data-nav') === key);
    });
  }

  function loadOverview() {
    Promise.all([todoStore.list(), checkinStore.list()]).then(function (results) {
      var todos = Array.isArray(results[0].data) ? results[0].data : [];
      var checkins = Array.isArray(results[1].data) ? results[1].data : [];
      var dates = checkins.map(function (item) { return item.title; }).sort();
      setText('stat-todo', todos.filter(function (x) { return x.done; }).length + '/' + todos.length);
      setText('stat-streak', String(calcStreak(dates)));
      setText('stat-checkin', String(checkins.length));
    });
  }

  function setText(id, text) {
    var el = document.getElementById(id);
    if (el) el.textContent = text;
  }
  function formatDate(date) { return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate()); }
  function pad(v) { return v < 10 ? '0' + v : String(v); }
  function calcStreak(dates) {
    if (!dates.length) return 0;
    var set = {}; dates.forEach(function (d) { set[d] = true; });
    var cursor = new Date();
    if (!set[formatDate(cursor)]) { cursor.setDate(cursor.getDate() - 1); if (!set[formatDate(cursor)]) return 0; }
    var n = 0;
    while (set[formatDate(cursor)]) { n += 1; cursor.setDate(cursor.getDate() - 1); }
    return n;
  }

  // ---------- 全局工具方法 ----------
  function showToast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 2200);
  }
  function copyText(text, successMsg) {
    if (!text) { showToast('没有可复制的内容'); return; }
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); showToast(successMsg || '已复制'); }
      catch (e) { showToast('复制失败，请手动选择'); }
      document.body.removeChild(ta);
    }
    if (navigator.clipboard && global.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () { showToast(successMsg || '已复制'); }).catch(fallback);
    } else fallback();
  }

  var deferredPrompt = null;
  global.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferredPrompt = e; });
  function onInstall() {
    if (deferredPrompt) { deferredPrompt.prompt(); deferredPrompt = null; }
    else showToast('请用浏览器的「添加到主屏幕」菜单安装');
  }
  var installBtn = document.getElementById('install-btn');
  if (installBtn) installBtn.addEventListener('click', onInstall);

  global.App = {
    toast: showToast,
    showToast: showToast,
    copy: copyText,
    confirm: function (msg) { return global.confirm(msg); },
    refreshOverview: loadOverview,
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
