/* ============================================================
   拾效工具箱 · Web 版
   路由控制（操作 index.html 里的静态骨架）/ 首页数据 / 轻提示
   ============================================================ */
(function (global) {
  'use strict';

  var todoStore = global.Storage.createLocalItemStore({ storageKey: 'toolbox-todo-list' });
  var checkinStore = global.Storage.createLocalItemStore({ storageKey: 'toolbox-checkin-list' });

  var viewHome, viewCalc, viewOther, otherTitle, navLinks, toastEl, toastTimer;
  var calcCleanup = null;
  var calcBooted = false;

  function init() {
    viewHome = document.getElementById('view-home');
    viewCalc = document.getElementById('view-calculator');
    viewOther = document.getElementById('view-other');
    otherTitle = document.getElementById('other-title');
    navLinks = document.querySelectorAll('.nav-link');
    toastEl = document.getElementById('toast');

    document.querySelectorAll('.tool-card:not(.ready)').forEach(function (card) {
      card.addEventListener('click', function () { showToast('这个工具即将上线，敬请期待'); });
    });

    var installBtn = document.getElementById('install-btn');
    if (installBtn) installBtn.addEventListener('click', onInstall);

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

    // 清理上一个工具的事件
    if (typeof calcCleanup === 'function') {
      try { calcCleanup(); } catch (e) {}
      calcCleanup = null;
    }

    viewHome.hidden = true;
    viewCalc.hidden = true;
    viewOther.hidden = true;

    if (route.name === 'home') {
      viewHome.hidden = false;
      setActiveNav('home');
      loadOverview();
    } else if (route.name === 'calculator') {
      viewCalc.hidden = false;
      setActiveNav('');
      if (!calcBooted && global.Tools && global.Tools.calculator) {
        calcCleanup = global.Tools.calculator.mount(viewCalc) || null;
        calcBooted = true;
      }
    } else {
      viewOther.hidden = false;
      otherTitle.textContent = titleFor(route.name);
      setActiveNav(route.name);
    }

    global.scrollTo(0, 0);
  }

  function titleFor(key) {
    var map = { todo: '待办清单', checkin: '每日打卡', profile: '我的' };
    return map[key] || '敬请期待';
  }

  function setActiveNav(key) {
    navLinks.forEach(function (link) {
      link.classList.toggle('active', link.getAttribute('data-nav') === key);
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

  var deferredPrompt = null;
  global.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredPrompt = e;
  });
  function onInstall() {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      deferredPrompt = null;
    } else {
      showToast('请用浏览器的「添加到主屏幕」菜单安装');
    }
  }

  function showToast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 2000);
  }

  global.App = { showToast: showToast };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
