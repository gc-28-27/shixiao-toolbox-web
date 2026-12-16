/* ============================================================
   日期计算
   逻辑对齐小程序 pages/datecalc/datecalc.js：日期相差 + 日期加减（天/周/月）。
   全部按 UTC 归一化，避开夏令时与时区偏差。
   ============================================================ */
(function (global) {
  'use strict';

  var WEEKDAYS = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
  var UNITS = ['天', '周', '月'];

  var tpl = [
    '<div class="tool-header"><a href="#/" class="back-link">← 返回工具箱</a>',
    '<h1>日期计算</h1><p>算两个日期相差多少天，或从某天推前后若干天/周/月</p></div>',
    '<div class="seg-tabs" id="dc-modes"><button class="seg-btn active" data-mode="diff" type="button">日期相差</button><button class="seg-btn" data-mode="add" type="button">日期加减</button></div>',
    '<div class="datecalc" id="dc-diff">',
    '  <div class="cardhv"><h3>两个日期相差</h3>',
    '    <div class="dc-row"><div class="conv-field"><label>开始日期</label><input type="date" id="dc-start"></div>',
    '      <button class="btn-soft dc-today" data-today="start" type="button">今天</button></div>',
    '    <div class="dc-row"><div class="conv-field"><label>结束日期</label><input type="date" id="dc-end"></div>',
    '      <button class="btn-soft dc-today" data-today="end" type="button">今天</button></div>',
    '    <button class="btn-ghost-sm" id="dc-swap" type="button">⇅ 交换日期</button>',
    '  </div>',
    '  <div class="cardhv dc-result"><div class="dc-big" id="dc-diffDays">0</div><div class="dc-unit">天</div>',
    '    <div class="dc-sub" id="dc-weeks">0 周 0 天</div><div class="dc-rel" id="dc-rel">两个日期是同一天</div>',
    '    <button class="btn-soft" id="dc-copyDiff" type="button">复制结果</button></div>',
    '</div>',
    '<div class="datecalc" id="dc-add" hidden>',
    '  <div class="cardhv"><h3>日期加减</h3>',
    '    <div class="dc-row"><div class="conv-field"><label>基准日期</label><input type="date" id="dc-base"></div>',
    '      <button class="btn-soft dc-today" data-today="base" type="button">今天</button></div>',
    '    <div class="dc-row"><div class="conv-field"><label>偏移量（负数表示减）</label><input type="text" inputmode="numeric" id="dc-offset" value="1"></div>',
    '      <div class="conv-field"><label>单位</label><select id="dc-unit"><option>天</option><option>周</option><option>月</option></select></div></div>',
    '  </div>',
    '  <div class="cardhv dc-result"><div class="dc-date" id="dc-resultDate">—</div><div class="dc-weekday" id="dc-weekday"></div>',
    '    <div class="dc-sub" id="dc-delta"></div><button class="btn-soft" id="dc-copyAdd" type="button">复制结果</button></div>',
    '</div>',
  ].join('');

  function mount(root) {
    root.innerHTML = tpl;
    var today = formatDate(new Date());
    var els = {
      start: root.querySelector('#dc-start'), end: root.querySelector('#dc-end'),
      base: root.querySelector('#dc-base'), offset: root.querySelector('#dc-offset'),
      unit: root.querySelector('#dc-unit'),
      diffView: root.querySelector('#dc-diff'), addView: root.querySelector('#dc-add'),
      diffDays: root.querySelector('#dc-diffDays'), weeks: root.querySelector('#dc-weeks'),
      rel: root.querySelector('#dc-rel'), resultDate: root.querySelector('#dc-resultDate'),
      weekday: root.querySelector('#dc-weekday'), delta: root.querySelector('#dc-delta'),
    };
    els.start.value = today; els.end.value = today; els.base.value = today;

    function parseDate(text) {
      var m = String(text || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
      if (!m) return null;
      var y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
      var date = new Date(Date.UTC(y, mo - 1, d));
      if (date.getUTCFullYear() !== y || date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d) return null;
      return date;
    }
    function daysInMonth(y, mo) { return new Date(Date.UTC(y, mo, 0)).getUTCDate(); }
    function addAmount(base, amount, unit) {
      if (unit === '月') {
        var y = base.getUTCFullYear(), mo = base.getUTCMonth() + amount;
        var target = new Date(Date.UTC(y, mo, 1));
        var lastDay = daysInMonth(target.getUTCFullYear(), target.getUTCMonth() + 1);
        var day = Math.min(base.getUTCDate(), lastDay);
        return new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth(), day));
      }
      var step = unit === '周' ? 7 : 1;
      return new Date(base.getTime() + amount * step * 86400000);
    }
    function formatDateText(d) { return d.getUTCFullYear() + '年' + (d.getUTCMonth() + 1) + '月' + d.getUTCDate() + '日'; }
    function calcDiff() {
      var s = parseDate(els.start.value), e = parseDate(els.end.value);
      if (!s || !e) return;
      var signed = Math.round((e - s) / 86400000);
      var days = Math.abs(signed);
      els.diffDays.textContent = String(days);
      els.weeks.textContent = Math.floor(days / 7) + ' 周 ' + (days % 7) + ' 天';
      els.rel.textContent = signed > 0 ? '结束日期晚于开始日期' : (signed < 0 ? '结束日期早于开始日期' : '两个日期是同一天');
    }
    function calcAdd() {
      var base = parseDate(els.base.value);
      var offset = Number(els.offset.value);
      if (!base || !Number.isFinite(offset)) {
        els.resultDate.textContent = '—'; els.weekday.textContent = ''; els.delta.textContent = '';
        return;
      }
      var unit = els.unit.value || '天';
      var result = addAmount(base, Math.trunc(offset), unit);
      var delta = Math.round((result.getTime() - base.getTime()) / 86400000);
      els.resultDate.textContent = formatDateText(result);
      els.weekday.textContent = WEEKDAYS[result.getUTCDay()];
      els.delta.textContent = delta === 0 ? '与基准同一天' : ('相距 ' + delta + ' 天');
    }
    function copyDiff() {
      var text = els.start.value + ' 至 ' + els.end.value + ' 相差 ' + els.diffDays.textContent + ' 天';
      if (global.App && global.App.copy) global.App.copy(text);
    }
    function copyAdd() {
      if (els.resultDate.textContent === '—') return;
      var n = Number(els.offset.value);
      var text = els.base.value + ' ' + (n >= 0 ? '加 ' : '减 ') + Math.abs(n) + els.unit.value + ' = ' + els.resultDate.textContent;
      if (global.App && global.App.copy) global.App.copy(text);
    }

    root.querySelector('#dc-modes').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-mode]');
      if (!btn) return;
      var mode = btn.getAttribute('data-mode');
      root.querySelectorAll('#dc-modes .seg-btn').forEach(function (b) { b.classList.toggle('active', b === btn); });
      els.diffView.hidden = mode !== 'diff';
      els.addView.hidden = mode !== 'add';
    });
    root.querySelectorAll('.dc-today').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var f = btn.getAttribute('data-today');
        if (f === 'start') { els.start.value = today; calcDiff(); }
        else if (f === 'end') { els.end.value = today; calcDiff(); }
        else { els.base.value = today; calcAdd(); }
      });
    });
    els.start.addEventListener('change', calcDiff);
    els.end.addEventListener('change', calcDiff);
    els.base.addEventListener('change', calcAdd);
    els.offset.addEventListener('input', calcAdd);
    els.unit.addEventListener('change', calcAdd);
    root.querySelector('#dc-swap').addEventListener('click', function () {
      var t = els.start.value; els.start.value = els.end.value; els.end.value = t; calcDiff();
    });
    root.querySelector('#dc-copyDiff').addEventListener('click', copyDiff);
    root.querySelector('#dc-copyAdd').addEventListener('click', copyAdd);

    calcDiff();
    calcAdd();
  }

  function formatDate(date) {
    function pad(v) { return v < 10 ? '0' + v : String(v); }
    return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
  }

  global.Tools = global.Tools || {};
  global.Tools.datecalc = { mount: mount };
})(window);
