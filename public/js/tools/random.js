/* ============================================================
   随机工具
   逻辑对齐小程序 pages/random/random.js：区间随机 / 掷骰子 / 抽签 + 历史。
   优先 crypto.getRandomValues。骰子用 CSS 翻滚动画替代小程序音效/震动。
   ============================================================ */
(function (global) {
  'use strict';

  var HISTORY_KEY = 'toolbox-random-history';
  var DICE_PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  var SHAKE_INTERVAL = 70, SHAKE_DURATION = 1200;

  var tpl = [
    '<div class="tool-header"><a href="#/" class="back-link">← 返回工具箱</a>',
    '<h1>随机工具</h1><p>区间随机、掷骰子、抽签，结果都可留痕</p></div>',
    '<div class="seg-tabs" id="rd-modes"><button class="seg-btn active" data-mode="0" type="button">随机数</button><button class="seg-btn" data-mode="1" type="button">掷骰子</button><button class="seg-btn" data-mode="2" type="button">抽签</button></div>',
    '<div class="rand-panel" id="rd-p0">',
    '  <div class="cardhv"><h3>区间随机数</h3>',
    '    <div class="rand-grid3"><div class="conv-field"><label>最小值</label><input type="text" inputmode="numeric" id="rd-min" value="1"></div>',
    '      <div class="conv-field"><label>最大值</label><input type="text" inputmode="numeric" id="rd-max" value="100"></div>',
    '      <div class="conv-field"><label>个数</label><input type="text" inputmode="numeric" id="rd-count" value="1"></div></div>',
    '    <label class="check-line"><input type="checkbox" id="rd-repeat" checked> 允许重复</label>',
    '    <div class="conv-actions"><button class="btn-ghost-sm" id="rd-clear0" type="button">清空</button><button class="btn-primary" id="rd-gen" type="button">生成随机数</button></div>',
    '    <div class="result-box" id="rd-r0"></div>',
    '  </div>',
    '</div>',
    '<div class="rand-panel" id="rd-p1" hidden>',
    '  <div class="cardhv"><h3>掷骰子</h3>',
    '    <div class="dice-count-row"><span>骰子个数</span><div class="seg-inline" id="rd-dicecounts"></div></div>',
    '    <div class="dice-tray" id="rd-dicetray"></div>',
    '    <div class="conv-actions"><button class="btn-ghost-sm" id="rd-clear1" type="button">清空</button><button class="btn-primary" id="rd-roll" type="button">摇一摇</button></div>',
    '  </div>',
    '</div>',
    '<div class="rand-panel" id="rd-p2" hidden>',
    '  <div class="cardhv"><h3>抽签</h3>',
    '    <div class="conv-field"><label>选项（每行一个）</label><textarea id="rd-options" rows="5" placeholder="张三\n李四\n王五"></textarea></div>',
    '    <div class="rand-grid2"><div class="conv-field"><label>抽取个数</label><input type="text" inputmode="numeric" id="rd-drawcount" value="1"></div>',
    '      <label class="check-line"><input type="checkbox" id="rd-norepeat" checked> 不放回</label></div>',
    '    <div class="conv-actions"><button class="btn-ghost-sm" id="rd-clear2" type="button">清空</button><button class="btn-primary" id="rd-draw" type="button">开始抽签</button></div>',
    '    <div class="result-box" id="rd-r2"></div>',
    '  </div>',
    '</div>',
    '<div class="cardhv history-card"><div class="history-head"><h3>历史记录</h3><button class="btn-ghost-sm" id="rd-clearhist" type="button">清空</button></div>',
    '  <div id="rd-history" class="history-list"></div></div>',
  ].join('');

  function mount(root) {
    root.innerHTML = tpl;
    var state = { mode: 0, diceCount: 5, diceOpened: false, shaking: false, history: [], rollTimer: null, stopTimer: null };
    var $ = function (id) { return root.querySelector(id); };

    function random() {
      try {
        if (global.crypto && global.crypto.getRandomValues) {
          var buf = new Uint32Array(1);
          global.crypto.getRandomValues(buf);
          return buf[0] / 4294967296;
        }
      } catch (e) {}
      return Math.random();
    }
    function parseInteger(text) {
      if (typeof text !== 'string' || text.trim() === '') return null;
      var v = Number(text);
      return Number.isInteger(v) ? v : null;
    }
    function formatTime(date) {
      function pad(v) { return v < 10 ? '0' + v : String(v); }
      return pad(date.getMonth() + 1) + '-' + pad(date.getDate()) + ' ' + pad(date.getHours()) + ':' + pad(date.getMinutes());
    }
    function loadHistory() {
      try {
        var stored = JSON.parse(global.localStorage.getItem(HISTORY_KEY) || '[]');
        state.history = Array.isArray(stored) ? stored.slice(0, 30) : [];
      } catch (e) { state.history = []; }
      renderHistory();
    }
    function pushHistory(title, result, subtitle) {
      state.history = [{ title: title, result: result, subtitle: subtitle, ts: Date.now(), time: formatTime(new Date()) }]
        .concat(state.history).slice(0, 30);
      try { global.localStorage.setItem(HISTORY_KEY, JSON.stringify(state.history)); } catch (e) {}
      renderHistory();
    }
    function renderHistory() {
      var el = $('#rd-history');
      if (!state.history.length) { el.innerHTML = '<p class="tips-muted">还没有记录，去生成一组试试</p>'; return; }
      el.innerHTML = state.history.map(function (h) {
        return '<div class="history-item"><div class="hi-top"><strong>' + esc(h.title) + '</strong><span>' + esc(h.time) + '</span></div>'
          + '<div class="hi-result">' + esc(h.result) + '</div><div class="hi-sub">' + esc(h.subtitle || '') + '</div></div>';
      }).join('');
    }
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

    function renderChips() {
      $('#rd-dicecounts').innerHTML = [1,2,3,4,5,6,7,8,9,10].map(function (n) {
        return '<button class="chip' + (n === state.diceCount ? ' active' : '') + '" data-count="' + n + '" type="button">' + n + '</button>';
      }).join('');
    }
    function makeDiceHtml(value) {
      var cells = new Array(9).fill(0);
      (DICE_PIPS[value] || []).forEach(function (p) { cells[p] = (value === 1 || value === 4) ? 2 : 1; });
      return '<div class="die">' + cells.map(function (c) {
        return '<span class="pip' + (c === 2 ? ' red' : (c === 1 ? ' blue' : '')) + '"></span>';
      }).join('') + '</div>';
    }
    function rollPoints() {
      var html = '';
      for (var i = 0; i < state.diceCount; i += 1) html += makeDiceHtml(1 + Math.floor(random() * 6));
      $('#rd-dicetray').innerHTML = html;
    }
    function clearRollTimers() {
      if (state.rollTimer) { clearInterval(state.rollTimer); state.rollTimer = null; }
      if (state.stopTimer) { clearTimeout(state.stopTimer); state.stopTimer = null; }
    }
    function rollDice() {
      if (state.shaking) return;
      clearRollTimers();
      state.shaking = true; state.diceOpened = false;
      $('#rd-dicetray').classList.add('shaking');
      rollPoints();
      state.rollTimer = setInterval(rollPoints, SHAKE_INTERVAL);
      state.stopTimer = setTimeout(function () {
        clearRollTimers();
        $('#rd-dicetray').classList.remove('shaking');
        rollPoints();
        state.shaking = false; state.diceOpened = true;
        pushHistory('掷骰子', Array(state.diceCount).fill(0).map(function () { return '⚄'; }).join(' '), state.diceCount + ' 颗骰子');
      }, SHAKE_DURATION);
    }

    function generateRandom() {
      var min = parseInteger($('#rd-min').value), max = parseInteger($('#rd-max').value), count = parseInteger($('#rd-count').value);
      if (min === null || max === null || count === null) { global.App.toast('请填完整的整数'); return; }
      if (min > max) { global.App.toast('最小值不能大于最大值'); return; }
      if (count < 1 || count > 100) { global.App.toast('个数需在 1~100 之间'); return; }
      var allowRepeat = $('#rd-repeat').checked;
      var pool = max - min + 1;
      if (!allowRepeat && count > pool) { global.App.toast('不重复时个数不能超过范围'); return; }
      var results = [];
      if (!allowRepeat) {
        var bag = [];
        for (var i = min; i <= max; i += 1) bag.push(i);
        for (var j = bag.length - 1; j > 0; j -= 1) { var k = Math.floor(random() * (j + 1)); var t = bag[j]; bag[j] = bag[k]; bag[k] = t; }
        results = bag.slice(0, count);
      } else {
        for (var n = 0; n < count; n += 1) results.push(min + Math.floor(random() * pool));
      }
      $('#rd-r0').innerHTML = '<div class="result-chips">' + results.map(function (r) { return '<span class="result-chip">' + r + '</span>'; }).join('') + '</div>';
      pushHistory('随机数', results.join('、'), '#' + results.length + ' 个');
    }
    function drawLots() {
      var options = $('#rd-options').value.split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
      if (options.length < 2) { global.App.toast('至少写两个选项'); return; }
      var count = parseInteger($('#rd-drawcount').value);
      var noRepeat = $('#rd-norepeat').checked;
      if (count === null || count < 1) { global.App.toast('抽取个数要 ≥ 1'); return; }
      if (noRepeat && count > options.length) { global.App.toast('不放回时不能超过选项数'); return; }
      var results = [];
      if (noRepeat) {
        var pool = options.slice();
        for (var i = pool.length - 1; i > 0; i -= 1) { var j = Math.floor(random() * (i + 1)); var t = pool[i]; pool[i] = pool[j]; pool[j] = t; }
        results = pool.slice(0, count);
      } else {
        for (var n = 0; n < count; n += 1) results.push(options[Math.floor(random() * options.length)]);
      }
      $('#rd-r2').innerHTML = '<div class="result-chips">' + results.map(function (r) { return '<span class="result-chip chip-accent">' + esc(r) + '</span>'; }).join('') + '</div>';
      pushHistory('抽签', results.join('、'), '从 ' + options.length + ' 项中抽');
    }

    // 事件
    root.querySelector('#rd-modes').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-mode]'); if (!btn) return;
      state.mode = Number(btn.getAttribute('data-mode'));
      root.querySelectorAll('#rd-modes .seg-btn').forEach(function (b) { b.classList.toggle('active', b === btn); });
      [0, 1, 2].forEach(function (i) { $('#rd-p' + i).hidden = i !== state.mode; });
    });
    $('#rd-dicecounts').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-count]'); if (!btn || state.shaking) return;
      state.diceCount = Number(btn.getAttribute('data-count'));
      renderChips();
      if (state.diceOpened) rollPoints();
    });
    root.querySelector('#rd-gen').addEventListener('click', generateRandom);
    root.querySelector('#rd-roll').addEventListener('click', rollDice);
    root.querySelector('#rd-draw').addEventListener('click', drawLots);
    root.querySelector('#rd-clear0').addEventListener('click', function () { $('#rd-r0').innerHTML = ''; });
    root.querySelector('#rd-clear1').addEventListener('click', function () { $('#rd-dicetray').innerHTML = ''; state.diceOpened = false; });
    root.querySelector('#rd-clear2').addEventListener('click', function () { $('#rd-r2').innerHTML = ''; });
    root.querySelector('#rd-clearhist').addEventListener('click', function () {
      state.history = [];
      try { global.localStorage.removeItem(HISTORY_KEY); } catch (e) {}
      renderHistory();
    });

    renderChips();
    loadHistory();
    rollPoints();

    return function cleanup() { clearRollTimers(); };
  }

  global.Tools = global.Tools || {};
  global.Tools.random = { mount: mount };
})(window);
