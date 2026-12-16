/* ============================================================
   每日打卡
   逻辑对齐小程序 pages/checkin/checkin.js：每天一次 / 心得 / 周目标 / 日历热力图 / 连续天数 / 往日补卡。
   数据层复用 window.Storage（storageKey: toolbox-checkin-list）。订阅消息 Web 端不做。
   ============================================================ */
(function (global) {
  'use strict';

  var store = global.Storage.createLocalItemStore({ storageKey: 'toolbox-checkin-list' });
  var TARGET_KEY = 'toolbox-checkin-target';
  var DEFAULT_TARGET = 7;
  var WEEK_LABELS = ['一', '二', '三', '四', '五', '六', '日'];

  var tpl = [
    '<div class="tool-header"><a href="#/" class="back-link">← 返回工具箱</a>',
    '<h1>每日打卡</h1><p>记录每一个坚持的日子，往日也能补卡</p></div>',
    '<div class="checkin-app">',
    '  <div class="cardhv ci-hero">',
    '    <div class="ci-date" id="ci-todayText"></div>',
    '    <button class="btn-primary ci-big" id="ci-check" type="button">今日打卡</button>',
    '    <div class="ci-hint" id="ci-hint"></div>',
    '  </div>',
    '  <div class="ci-stats" id="ci-stats"></div>',
    '  <div class="cardhv ci-calendar">',
    '    <div class="ci-cal-head"><button class="btn-ghost-sm" id="ci-prev" type="button">‹</button><h3 id="ci-ym"></h3><div><button class="btn-ghost-sm" id="ci-this" type="button">本月</button><button class="btn-ghost-sm" id="ci-next" type="button">›</button></div></div>',
    '    <div class="cal-weekdays">' + WEEK_LABELS.map(function (w) { return '<span>' + w + '</span>'; }).join('') + '</div>',
    '    <div class="cal-grid" id="ci-grid"></div>',
    '  </div>',
    '  <div class="cardhv ci-records"><div class="ci-rec-head"><h3>打卡记录</h3><div><button class="btn-soft" id="ci-makeup" type="button">往日补卡</button><button class="btn-ghost-sm" id="ci-target" type="button">周目标 <span id="ci-targetval">' + DEFAULT_TARGET + '</span></button></div></div>',
    '    <div id="ci-list"></div></div>',
    '</div>',
    '<div class="modal-mask" id="ci-modal" hidden><div class="modal">',
    '  <div class="modal-head"><h3 id="ci-modalTitle">今日打卡</h3><button class="modal-x" id="ci-close" type="button">×</button></div>',
    '  <div class="modal-body"><p class="modal-sub" id="ci-modalSub"></p>',
    '    <div class="conv-field"><label>日期</label><input type="date" id="ci-f-date"></div>',
    '    <div class="conv-field"><label>今日心得（可选）</label><textarea id="ci-f-note" rows="3" placeholder="记录这一天的感受或收获"></textarea></div>',
    '    <div class="dv-error" id="ci-f-error"></div></div>',
    '  <div class="modal-foot"><button class="btn-ghost" id="ci-cancel" type="button">取消</button><button class="btn-primary" id="ci-save" type="button">确认打卡</button></div>',
    '</div></div>',
    '<div class="modal-mask" id="ci-targetModal" hidden><div class="modal modal-sm">',
    '  <div class="modal-head"><h3>设置每周目标</h3><button class="modal-x" id="ci-tclose" type="button">×</button></div>',
    '  <div class="modal-body"><div class="conv-field"><label>每周打卡天数（1-31）</label><input type="number" id="ci-tinput" min="1" max="31"></div><div class="dv-error" id="ci-t-error"></div></div>',
    '  <div class="modal-foot"><button class="btn-ghost" id="ci-tcancel" type="button">取消</button><button class="btn-primary" id="ci-tsave" type="button">保存</button></div>',
    '</div></div>',
  ].join('');

  function mount(root) {
    root.innerHTML = tpl;
    var $ = function (id) { return root.querySelector(id); };
    var today = formatDate(new Date());
    var state = { records: [], dateSet: {}, target: DEFAULT_TARGET, calYear: 0, calMonth: 0, mode: 'check' };

    function pad(v) { return v < 10 ? '0' + v : String(v); }
    function formatDate(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
    function parseDate(text) { var m = String(text || '').match(/^(\d{4})-(\d{2})-(\d{2})$/); if (!m) return NaN; return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])); }
    function fmtDateFromTs(ts) { var d = new Date(ts); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); }
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

    function loadTarget() {
      var v = DEFAULT_TARGET;
      try { var p = Number(global.localStorage.getItem(TARGET_KEY)); if (Number.isInteger(p) && p >= 1 && p <= 31) v = p; } catch (e) {}
      state.target = v;
      $('#ci-targetval').textContent = String(v);
    }
    function calcStreak(dates) {
      if (!dates.length) return 0;
      var set = {}; dates.forEach(function (d) { set[d] = true; });
      var cursor = parseDate(today);
      if (!set[fmtDateFromTs(cursor)]) { cursor -= 86400000; if (!set[fmtDateFromTs(cursor)]) return 0; }
      var n = 0;
      while (set[fmtDateFromTs(cursor)]) { n += 1; cursor -= 86400000; }
      return n;
    }
    function calcLongest(dates) {
      var sorted = dates.slice().sort(), best = 0, cur = 0, prev = null;
      sorted.forEach(function (d) {
        var ts = parseDate(d); if (!Number.isFinite(ts)) return;
        if (prev !== null && ts - prev === 86400000) cur += 1; else cur = 1;
        if (cur > best) best = cur; prev = ts;
      });
      return best;
    }
    function calcStats(dates) {
      var todayTs = parseDate(today), uniq = [], seen = {};
      dates.forEach(function (d) { if (!seen[d]) { seen[d] = true; uniq.push(d); } });
      var weekStart = todayTs - 6 * 86400000, monthStart = today.slice(0, 7), m30Start = todayTs - 29 * 86400000;
      var weekCount = 0, monthCount = 0, last30 = 0;
      uniq.forEach(function (d) {
        var ts = parseDate(d);
        if (Number.isFinite(ts)) { if (ts >= weekStart && ts <= todayTs) weekCount += 1; if (ts >= m30Start && ts <= todayTs) last30 += 1; }
        if (d.indexOf(monthStart) === 0) monthCount += 1;
      });
      return { weekCount: weekCount, weekRate: Math.min(100, Math.round(weekCount / (state.target > 0 ? state.target : DEFAULT_TARGET) * 100)), monthCount: monthCount, last30: last30, longest: calcLongest(uniq) };
    }
    function load() {
      store.list().then(function (result) {
        if (result.error) { $('#ci-list').innerHTML = '<div class="empty-state">加载失败</div>'; return; }
        var source = Array.isArray(result.data) ? result.data : [];
        state.records = source.map(function (item) {
          var note = typeof item.note === 'string' ? item.note : '';
          var d = new Date(item.updatedAt);
          return { id: String(item.id), date: item.title, note: note, timeText: isNaN(d.getTime()) ? '' : pad(d.getHours()) + ':' + pad(d.getMinutes()) };
        });
        var dates = state.records.map(function (r) { return r.date; }).sort();
        state.dateSet = {}; dates.forEach(function (d) { state.dateSet[d] = true; });
        var stats = calcStats(dates);
        var streak = calcStreak(dates);
        var checkedToday = state.dateSet[today] === true;
        $('#ci-todayText').textContent = today + ' · ' + ['周日','周一','周二','周三','周四','周五','周六'][new Date().getDay()];
        $('#ci-check').disabled = checkedToday;
        $('#ci-check').textContent = checkedToday ? '✓ 今日已打卡' : '今日打卡';
        $('#ci-hint').textContent = checkedToday ? '今天已经打过卡啦，明天继续' : '还没打卡，点上面的按钮记录今天';
        $('#ci-stats').innerHTML = [
          ['连续打卡', streak + ' 天'], ['本周打卡', stats.weekCount + '/' + state.target + ' 天'],
          ['本月打卡', stats.monthCount + ' 天'], ['最长连续', stats.longest + ' 天'], ['近 30 天', stats.last30 + ' 天'],
        ].map(function (s) { return '<div class="ci-stat"><div class="ci-stat-num">' + s[1] + '</div><div class="ci-stat-label">' + s[0] + '</div></div>'; }).join('');
        $('#ci-targetval').textContent = String(state.target);
        renderCalendar(state.calYear, state.calMonth);
        renderRecords();
      });
    }
    function renderCalendar(year, month) {
      state.calYear = year; state.calMonth = month;
      $('#ci-ym').textContent = year + ' 年 ' + month + ' 月';
      var cells = [];
      var firstWeekday = new Date(year, month - 1, 1).getDay();
      var leading = (firstWeekday + 6) % 7;
      var daysInMonth = new Date(year, month, 0).getDate();
      for (var i = 0; i < leading; i += 1) cells.push('<span class="cal-blank"></span>');
      for (var d = 1; d <= daysInMonth; d += 1) {
        var date = year + '-' + pad(month) + '-' + pad(d);
        var cls = 'cal-day' + (state.dateSet[date] ? ' checked' : '') + (date === today ? ' today' : '');
        cells.push('<span class="' + cls + '" title="' + date + '">' + d + '</span>');
      }
      var trailing = (7 - (cells.length % 7)) % 7;
      for (var t = 0; t < trailing; t += 1) cells.push('<span class="cal-blank"></span>');
      $('#ci-grid').innerHTML = cells.join('');
    }
    function changeMonth(delta) {
      var y = state.calYear, m = state.calMonth + delta;
      if (m < 1) { m = 12; y -= 1; } else if (m > 12) { m = 1; y += 1; }
      renderCalendar(y, m);
    }
    function renderRecords() {
      var list = state.records.slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; });
      if (!list.length) { $('#ci-list').innerHTML = '<div class="empty-state">还没有打卡记录，从今天开始吧</div>'; return; }
      $('#ci-list').innerHTML = list.map(function (r) {
        var parts = r.date.split('-');
        return '<div class="ci-record"><div class="ci-rec-date">' + Number(parts[1]) + '月' + Number(parts[2]) + '日 <small>' + r.timeText + '</small></div>'
          + '<div class="ci-rec-note">' + esc(r.note || '没有留下心得') + '</div>'
          + '<button class="mini-copy danger" data-del="' + r.id + '" type="button">删除</button></div>';
      }).join('');
    }
    function openModal(mode) {
      state.mode = mode;
      $('#ci-f-error').textContent = '';
      if (mode === 'check') {
        $('#ci-modalTitle').textContent = '今日打卡';
        $('#ci-modalSub').textContent = '记录今天的感受，留个念想';
        $('#ci-f-date').value = today; $('#ci-f-date').disabled = true;
      } else {
        $('#ci-modalTitle').textContent = '往日补卡';
        $('#ci-modalSub').textContent = '选择要补的日期（仅支持今天之前）';
        var y = new Date(); y.setDate(y.getDate() - 1);
        $('#ci-f-date').value = formatDate(y); $('#ci-f-date').disabled = false;
      }
      $('#ci-f-note').value = '';
      $('#ci-modal').hidden = false;
    }
    function closeModal() { $('#ci-modal').hidden = true; }
    function submit() {
      var date = $('#ci-f-date').value;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { $('#ci-f-error').textContent = '请选择日期'; return; }
      if (state.mode === 'makeup' && date >= today) { $('#ci-f-error').textContent = '补卡只支持往日，今天请正常打卡'; return; }
      if (state.dateSet[date]) { $('#ci-f-error').textContent = '该日期已经打过卡'; return; }
      var note = $('#ci-f-note').value;
      store.create({ title: date, note: note, done: true }).then(function (r) {
        if (r.error) { $('#ci-f-error').textContent = r.error.message || '打卡失败'; return; }
        closeModal(); load();
        if (global.App.refreshOverview) global.App.refreshOverview();
        global.App.toast(state.mode === 'check' ? '打卡成功' : '补卡成功');
      });
    }

    root.querySelector('#ci-check').addEventListener('click', function () { if (!this.disabled) openModal('check'); });
    root.querySelector('#ci-makeup').addEventListener('click', function () { openModal('makeup'); });
    root.querySelector('#ci-prev').addEventListener('click', function () { changeMonth(-1); });
    root.querySelector('#ci-next').addEventListener('click', function () { changeMonth(1); });
    root.querySelector('#ci-this').addEventListener('click', function () { var n = new Date(); renderCalendar(n.getFullYear(), n.getMonth() + 1); });
    root.querySelector('#ci-list').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-del]'); if (!btn) return;
      if (global.confirm('确定删除这条打卡记录吗？')) {
        store.remove(btn.getAttribute('data-del')).then(function (r) { if (!r.error) { load(); if (global.App.refreshOverview) global.App.refreshOverview(); } });
      }
    });
    root.querySelector('#ci-target').addEventListener('click', function () {
      $('#ci-tinput').value = String(state.target); $('#ci-t-error').textContent = ''; $('#ci-targetModal').hidden = false;
    });
    root.querySelector('#ci-tclose').addEventListener('click', function () { $('#ci-targetModal').hidden = true; });
    root.querySelector('#ci-tcancel').addEventListener('click', function () { $('#ci-targetModal').hidden = true; });
    root.querySelector('#ci-tsave').addEventListener('click', function () {
      var v = Number($('#ci-tinput').value);
      if (!Number.isInteger(v) || v < 1 || v > 31) { $('#ci-t-error').textContent = '请输入 1 到 31 之间的天数'; return; }
      try { global.localStorage.setItem(TARGET_KEY, String(v)); } catch (e) {}
      $('#ci-targetModal').hidden = true; load(); global.App.toast('周目标已更新');
    });
    root.querySelector('#ci-close').addEventListener('click', closeModal);
    root.querySelector('#ci-cancel').addEventListener('click', closeModal);
    root.querySelector('#ci-save').addEventListener('click', submit);
    $('#ci-modal').addEventListener('click', function (e) { if (e.target === $('#ci-modal')) closeModal(); });
    $('#ci-targetModal').addEventListener('click', function (e) { if (e.target === $('#ci-targetModal')) $('#ci-targetModal').hidden = true; });

    var now = new Date();
    state.calYear = now.getFullYear(); state.calMonth = now.getMonth() + 1;
    loadTarget();
    load();
  }

  global.Tools = global.Tools || {};
  global.Tools.checkin = { mount: mount };
})(window);
