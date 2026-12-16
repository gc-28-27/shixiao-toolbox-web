/* ============================================================
   番茄钟
   逻辑对齐小程序 pages/pomodoro/pomodoro.js：基于时间戳的倒计时（切后台不错位）。
   专注完成才计入统计，休息结束仅提示。数据存 localStorage。
   ============================================================ */
(function (global) {
  'use strict';

  var LOG_KEY = 'toolbox-pomodoro-log';
  var TICK_MS = 50;
  var MODES = [
    { key: 'focus', label: '专注', minutes: 25, color: '#1769e0' },
    { key: 'short', label: '短休息', minutes: 5, color: '#00a870' },
    { key: 'long', label: '长休息', minutes: 15, color: '#722ed1' },
  ];

  var tpl = [
    '<div class="tool-header"><a href="#/" class="back-link">← 返回工具箱</a>',
    '<h1>番茄钟</h1><p>专注与休息，张弛有度。切到别的页面计时也不会走偏</p></div>',
    '<div class="pomo-wrap">',
    '  <div class="cardhv pomo-main">',
    '    <div class="seg-tabs" id="pm-modes">' + MODES.map(function (m, i) { return '<button class="seg-btn' + (i === 0 ? ' active' : '') + '" data-mode="' + i + '" type="button">' + m.label + ' ' + m.minutes + '′</button>'; }).join('') + '</div>',
    '    <div class="pomo-timer" id="pm-timer">',
    '      <svg class="pomo-ring" viewBox="0 0 240 240"><circle class="ring-bg" cx="120" cy="120" r="108"></circle><circle class="ring-fg" id="pm-ring" cx="120" cy="120" r="108"></circle></svg>',
    '      <div class="pomo-time"><span id="pm-time">25:00</span><small id="pm-ms">000</small></div>',
    '    </div>',
    '    <div class="pomo-controls"><button class="btn-ghost" id="pm-reset" type="button">重置</button><button class="btn-primary pomo-toggle" id="pm-toggle" type="button">开始</button><button class="btn-ghost" id="pm-skip" type="button">跳过</button></div>',
    '  </div>',
    '  <aside class="cardhv pomo-stats"><h3>专注统计</h3><div id="pm-stats"></div><p class="tips-muted">只有完整完成的专注才计入统计。</p></aside>',
    '</div>',
  ].join('');

  function mount(root) {
    root.innerHTML = tpl;
    var $ = function (id) { return root.querySelector(id); };
    var pad = function (v) { return (v < 10 ? '0' : '') + String(v); };
    function formatTime(ms) { var t = Math.max(0, Math.floor(ms / 1000)); return pad(Math.floor(t / 60)) + ':' + pad(t % 60); }
    function formatMillis(ms) { return String(Math.max(0, Math.floor(ms)) % 1000).padStart(3, '0'); }
    function formatDate(d) { return String(d.getFullYear()) + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
    function calcProgress(remaining, total) { return !total || total <= 0 ? 0 : Math.max(0, Math.min(100, (remaining / total) * 100)); }

    var state = { mode: 0, totalMs: MODES[0].minutes * 60000, remainingMs: MODES[0].minutes * 60000, running: false, endAt: 0, timer: null };
    var CIRC = 2 * Math.PI * 108;

    function loadStats() {
      var records = [];
      try { var s = JSON.parse(global.localStorage.getItem(LOG_KEY) || '[]'); if (Array.isArray(s)) records = s.filter(function (i) { return i && typeof i.date === 'string' && typeof i.minutes === 'number'; }); } catch (e) {}
      var today = formatDate(new Date());
      var tr = records.filter(function (i) { return i.date === today; });
      $('#pm-stats').innerHTML = '<div class="kv"><span>今日专注</span><code>' + tr.length + ' 轮 / ' + tr.reduce(function (a, b) { return a + b.minutes; }, 0) + ' 分钟</code></div>'
        + '<div class="kv"><span>累计专注</span><code>' + records.length + ' 轮</code></div>'
        + '<div class="kv"><span>累计时长</span><code>' + records.reduce(function (a, b) { return a + b.minutes; }, 0) + ' 分钟</code></div>';
    }
    function appendRecord(minutes) {
      try {
        var records = JSON.parse(global.localStorage.getItem(LOG_KEY) || '[]');
        var list = Array.isArray(records) ? records.slice(-499) : [];
        list.push({ ts: Date.now(), date: formatDate(new Date()), minutes: minutes });
        global.localStorage.setItem(LOG_KEY, JSON.stringify(list));
      } catch (e) {}
    }
    function applyMode(index) {
      state.mode = index;
      var mode = MODES[index];
      state.totalMs = mode.minutes * 60000;
      state.remainingMs = state.totalMs;
      state.running = false; state.endAt = 0;
      clearTimer();
      $('#pm-timer').style.setProperty('--pomo-color', mode.color);
      root.querySelectorAll('#pm-modes .seg-btn').forEach(function (b, i) { b.classList.toggle('active', i === index); });
      $('#pm-toggle').textContent = '开始';
      paint();
    }
    function paint() {
      $('#pm-time').textContent = formatTime(state.remainingMs);
      $('#pm-ms').textContent = formatMillis(state.remainingMs);
      var ratio = calcProgress(state.remainingMs, state.totalMs) / 100;
      $('#pm-ring').style.strokeDasharray = CIRC;
      $('#pm-ring').style.strokeDashoffset = String(CIRC * (1 - ratio));
    }
    function applyRemaining(ms) {
      state.remainingMs = Math.max(0, ms);
      paint();
    }
    function clearTimer() { if (state.timer) { clearInterval(state.timer); state.timer = null; } }
    function tick() {
      var left = Math.max(0, state.endAt - Date.now());
      applyRemaining(left);
      if (left <= 0) finish();
    }
    function start() {
      if (state.running) return;
      if (state.remainingMs <= 0) applyMode(state.mode);
      state.endAt = Date.now() + state.remainingMs;
      clearTimer();
      state.timer = setInterval(tick, TICK_MS);
      state.running = true;
      $('#pm-toggle').textContent = '暂停';
    }
    function pause() {
      var left = Math.max(0, state.endAt - Date.now());
      clearTimer(); state.endAt = 0;
      applyRemaining(left);
      state.running = false;
      $('#pm-toggle').textContent = '继续';
    }
    function finish() {
      clearTimer(); state.endAt = 0; state.running = false;
      var mode = MODES[state.mode];
      var isFocus = mode.key === 'focus';
      if (isFocus) {
        appendRecord(mode.minutes); loadStats();
        global.App.toast('完成一轮专注 🎉');
      } else {
        global.App.toast('休息结束');
      }
      applyMode(isFocus ? 1 : 0);
    }

    root.querySelector('#pm-modes').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-mode]'); if (!btn) return;
      if (state.running) { global.App.toast('计时中，请先暂停'); return; }
      applyMode(Number(btn.getAttribute('data-mode')));
    });
    root.querySelector('#pm-toggle').addEventListener('click', function () { if (state.running) pause(); else start(); });
    root.querySelector('#pm-reset').addEventListener('click', function () { applyMode(state.mode); global.App.toast('已重置'); });
    root.querySelector('#pm-skip').addEventListener('click', function () { applyMode((state.mode + 1) % MODES.length); });
    document.addEventListener('visibilitychange', onVisible);
    function onVisible() { if (!document.hidden && state.running) tick(); }

    applyMode(0);
    loadStats();

    return function cleanup() { clearTimer(); document.removeEventListener('visibilitychange', onVisible); };
  }

  global.Tools = global.Tools || {};
  global.Tools.pomodoro = { mount: mount };
})(window);
