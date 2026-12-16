/* ============================================================
   开发者工具
   逻辑对齐小程序 pages/devtools/devtools.js：JSON / Base64·Base58·URL / UUID / 时间戳。
   调用 window.DevTools 纯函数库，全部本地。
   ============================================================ */
(function (global) {
  'use strict';

  var D = global.DevTools;
  var JSON_EXAMPLE = '{\n  "name": "拾效工具箱",\n  "version": "1.5.0",\n  "offline": true,\n  "tools": ["待办", "打卡", "开发者工具"]\n}';

  var tpl = [
    '<div class="tool-header"><a href="#/" class="back-link">← 返回工具箱</a>',
    '<h1>开发者工具</h1><p>JSON 格式化、Base64/Base58/URL 编解码、UUID、时间戳互转</p></div>',
    '<div class="seg-tabs" id="dv-tabs"><button class="seg-btn active" data-tool="json" type="button">JSON</button><button class="seg-btn" data-tool="codec" type="button">编解码</button><button class="seg-btn" data-tool="uuid" type="button">UUID</button><button class="seg-btn" data-tool="ts" type="button">时间戳</button></div>',

    '<div class="dv-panel" id="dv-json">',
    '  <div class="cardhv"><div class="dv-bar"><h3>JSON 处理</h3><button class="btn-ghost-sm" id="jv-example" type="button">填入示例</button></div>',
    '    <div class="conv-field"><label>输入 JSON</label><textarea id="jv-input" rows="7" spellcheck="false" placeholder="粘贴 JSON 内容"></textarea></div>',
    '    <div class="dv-controls"><label class="check-line">缩进 <select id="jv-indent"><option value="2">2 空格</option><option value="4">4 空格</option></select></label>',
    '      <label class="check-line"><input type="checkbox" id="jv-sort"> 键名排序</label></div>',
    '    <div class="conv-actions"><button class="btn-ghost-sm" id="jv-clear" type="button">清空</button>',
    '      <button class="btn-soft" id="jv-validate" type="button">校验</button><button class="btn-soft" id="jv-compact" type="button">压缩</button><button class="btn-primary" id="jv-format" type="button">格式化</button></div>',
    '    <div class="dv-error" id="jv-error"></div>',
    '    <div class="dv-outhead"><span>结果 <em id="jv-stats"></em></span><button class="btn-ghost-sm" id="jv-copy" type="button">复制</button></div>',
    '    <textarea id="jv-output" rows="8" readonly spellcheck="false" placeholder="处理结果"></textarea>',
    '  </div>',
    '</div>',

    '<div class="dv-panel" id="dv-codec" hidden>',
    '  <div class="cardhv"><h3>文本编解码</h3>',
    '    <div class="dv-controls"><div class="seg-inline" id="cd-types"></div>',
    '      <div class="seg-inline" id="cd-modes"><button class="chip active" data-mode="encode" type="button">编码</button><button class="chip" data-mode="decode" type="button">解码</button></div></div>',
    '    <div class="conv-field"><label>输入</label><textarea id="cd-input" rows="5" spellcheck="false"></textarea></div>',
    '    <div class="conv-actions"><button class="btn-ghost-sm" id="cd-clear" type="button">清空</button><button class="btn-soft" id="cd-swap" type="button">⇅ 反转</button><button class="btn-primary" id="cd-run" type="button">转换</button></div>',
    '    <div class="dv-error" id="cd-error"></div>',
    '    <div class="dv-outhead"><span>结果</span><button class="btn-ghost-sm" id="cd-copy" type="button">复制</button></div>',
    '    <textarea id="cd-output" rows="5" readonly spellcheck="false"></textarea>',
    '  </div>',
    '</div>',

    '<div class="dv-panel" id="dv-uuid" hidden>',
    '  <div class="cardhv"><h3>UUID 生成器</h3>',
    '    <div class="dv-controls"><span>数量：</span><div class="seg-inline" id="uu-counts"></div></div>',
    '    <div class="dv-controls"><span>格式：</span><div class="seg-inline" id="uu-formats"></div></div>',
    '    <div class="conv-actions"><button class="btn-ghost-sm" id="uu-clear" type="button">清空</button><button class="btn-primary" id="uu-gen" type="button">生成</button></div>',
    '    <div id="uu-list" class="uuid-list"></div>',
    '    <div class="conv-actions" id="uu-copybar" hidden><button class="btn-soft" id="uu-copyall" type="button">复制全部</button></div>',
    '  </div>',
    '</div>',

    '<div class="dv-panel" id="dv-ts" hidden>',
    '  <div class="cardhv"><h3>时间戳互转</h3>',
    '    <div class="dv-controls"><div class="seg-inline" id="ts-modes"><button class="chip active" data-mode="toDate" type="button">时间戳 → 日期</button><button class="chip" data-mode="toTs" type="button">日期 → 时间戳</button></div></div>',
    '    <div id="ts-unitwrap" class="dv-controls"><span>单位：</span><div class="seg-inline" id="ts-units"><button class="chip active" data-unit="s" type="button">秒</button><button class="chip" data-unit="ms" type="button">毫秒</button></div></div>',
    '    <div class="conv-field"><label id="ts-label">时间戳</label><div class="input-with-btn"><input type="text" id="ts-input" inputmode="text"><button class="btn-ghost-sm" id="ts-now" type="button">当前时间</button></div></div>',
    '    <div class="conv-actions"><button class="btn-ghost-sm" id="ts-clear" type="button">清空</button><button class="btn-primary" id="ts-run" type="button">转换</button></div>',
    '    <div class="dv-error" id="ts-error"></div>',
    '    <div id="ts-out-toDate" class="kv-out"><div class="kv"><span>本地时间</span><code id="ts-local"></code></div><div class="kv"><span>UTC 时间</span><code id="ts-utc"></code></div><div class="kv"><span>ISO</span><code id="ts-iso"></code></div></div>',
    '    <div id="ts-out-toTs" class="kv-out" hidden><div class="kv"><span>秒级</span><code id="ts-seconds"></code></div><div class="kv"><span>毫秒级</span><code id="ts-millis"></code></div></div>',
    '    <div class="conv-actions" id="ts-copybar" hidden><button class="btn-soft" id="ts-copy" type="button">复制结果</button></div>',
    '  </div>',
    '</div>',
  ].join('');

  function mount(root) {
    root.innerHTML = tpl;
    var $ = function (id) { return root.querySelector(id); };
    function copy(text, msg) { if (text && global.App && global.App.copy) global.App.copy(text, msg); }
    function currentDateTime() {
      function pad(v) { return v < 10 ? '0' + v : String(v); }
      var d = new Date();
      return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
    }

    // ---------- tab 切换 ----------
    root.querySelector('#dv-tabs').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-tool]'); if (!btn) return;
      var key = btn.getAttribute('data-tool');
      root.querySelectorAll('#dv-tabs .seg-btn').forEach(function (b) { b.classList.toggle('active', b === btn); });
      ['json', 'codec', 'uuid', 'ts'].forEach(function (k) { $('#dv-' + k).hidden = k !== key; });
    });

    // ---------- JSON ----------
    $('#jv-example').addEventListener('click', function () { $('#jv-input').value = JSON_EXAMPLE; $('#jv-error').textContent = ''; });
    function jsonRun(fn, isValidate) {
      var input = $('#jv-input').value;
      $('#jv-error').textContent = ''; $('#jv-stats').textContent = '';
      if (!input.trim()) { $('#jv-error').textContent = '请先粘贴 JSON 内容'; $('#jv-output').value = ''; return; }
      var result = fn(input);
      if (!result.ok) { $('#jv-error').textContent = (isValidate ? '格式错误：' : '') + result.error; $('#jv-output').value = ''; return; }
      if (isValidate) { $('#jv-output').value = ''; $('#jv-stats').textContent = '✓ 合法 JSON · 根类型：' + result.type; return; }
      $('#jv-output').value = result.text;
      $('#jv-stats').textContent = fn === D.compactJson
        ? (result.text.length + ' 字符 · 已压缩为单行')
        : (result.text.length + ' 字符 · ' + result.text.split('\n').length + ' 行');
    }
    $('#jv-format').addEventListener('click', function () {
      jsonRun(function (t) { return D.formatJson(t, Number($('#jv-indent').value), $('#jv-sort').checked); }, false);
    });
    $('#jv-compact').addEventListener('click', function () { jsonRun(D.compactJson, false); });
    $('#jv-validate').addEventListener('click', function () { jsonRun(D.validateJson, true); });
    $('#jv-clear').addEventListener('click', function () {
      $('#jv-input').value = ''; $('#jv-output').value = ''; $('#jv-error').textContent = ''; $('#jv-stats').textContent = '';
    });
    $('#jv-copy').addEventListener('click', function () { copy($('#jv-output').value, '结果已复制'); });

    // ---------- 编解码 ----------
    var codec = { typeIndex: 0, mode: 'encode' };
    function renderCodecBars() {
      $('#cd-types').innerHTML = D.CODEC_TYPES.map(function (t, i) {
        return '<button class="chip' + (i === codec.typeIndex ? ' active' : '') + '" data-t="' + i + '" type="button">' + t.label + '</button>';
      }).join('');
      root.querySelectorAll('#cd-modes .chip').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-mode') === codec.mode); });
    }
    $('#cd-types').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-t]'); if (!btn) return;
      codec.typeIndex = Number(btn.getAttribute('data-t')); $('#cd-error').textContent = ''; $('#cd-output').value = ''; renderCodecBars();
    });
    $('#cd-modes').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-mode]'); if (!btn) return;
      codec.mode = btn.getAttribute('data-mode'); $('#cd-error').textContent = ''; $('#cd-output').value = ''; renderCodecBars();
    });
    $('#cd-run').addEventListener('click', function () {
      var input = $('#cd-input').value;
      $('#cd-error').textContent = ''; $('#cd-output').value = '';
      if (!input) { $('#cd-error').textContent = '请先输入内容'; return; }
      var type = D.CODEC_TYPES[codec.typeIndex].key;
      try {
        $('#cd-output').value = codec.mode === 'encode' ? D.encodeText(type, input) : D.decodeText(type, input);
      } catch (err) { $('#cd-error').textContent = err.message; }
    });
    $('#cd-swap').addEventListener('click', function () {
      if (!$('#cd-output').value) { global.App.toast('请先转换一次'); return; }
      $('#cd-input').value = $('#cd-output').value; $('#cd-output').value = '';
      codec.mode = codec.mode === 'encode' ? 'decode' : 'encode'; renderCodecBars();
    });
    $('#cd-clear').addEventListener('click', function () { $('#cd-input').value = ''; $('#cd-output').value = ''; $('#cd-error').textContent = ''; });
    $('#cd-copy').addEventListener('click', function () { copy($('#cd-output').value, '结果已复制'); });
    renderCodecBars();

    // ---------- UUID ----------
    var uuid = { count: 5, format: 'standard' };
    function renderUuidBars() {
      $('#uu-counts').innerHTML = [1, 5, 10, 20].map(function (n) {
        return '<button class="chip' + (n === uuid.count ? ' active' : '') + '" data-n="' + n + '" type="button">' + n + '</button>';
      }).join('');
      root.querySelectorAll('#uu-formats [data-f]').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-f') === uuid.format); });
    }
    $('#uu-formats').innerHTML = [{ k: 'standard', l: '标准' }, { k: 'plain', l: '无横线' }, { k: 'upper', l: '大写' }].map(function (f) {
      return '<button class="chip' + (f.k === uuid.format ? ' active' : '') + '" data-f="' + f.k + '" type="button">' + f.l + '</button>';
    }).join('');
    $('#uu-counts').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-n]'); if (!btn) return;
      uuid.count = Number(btn.getAttribute('data-n')); renderUuidBars();
    });
    $('#uu-formats').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-f]'); if (!btn) return;
      uuid.format = btn.getAttribute('data-f'); renderUuidBars();
    });
    $('#uu-gen').addEventListener('click', function () {
      var list = D.uuidv4(uuid.count, uuid.format);
      $('#uu-list').innerHTML = list.map(function (v, i) {
        return '<div class="uuid-item"><code>' + v + '</code><button class="mini-copy" data-i="' + i + '" type="button">复制</button></div>';
      }).join('');
      $('#uu-copybar').hidden = false;
    });
    $('#uu-list').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-i]'); if (!btn) return;
      var val = btn.parentNode.querySelector('code').textContent;
      copy(val, 'UUID 已复制');
    });
    $('#uu-copyall').addEventListener('click', function () {
      var codes = $('#uu-list').querySelectorAll('code');
      var all = Array.prototype.map.call(codes, function (c) { return c.textContent; }).join('\n');
      copy(all, '全部 UUID 已复制');
    });
    $('#uu-clear').addEventListener('click', function () { $('#uu-list').innerHTML = ''; $('#uu-copybar').hidden = true; });
    renderUuidBars();

    // ---------- 时间戳 ----------
    var ts = { mode: 'toDate', unit: 's' };
    function renderTsBars() {
      root.querySelectorAll('#ts-modes .chip').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-mode') === ts.mode); });
      root.querySelectorAll('#ts-units .chip').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-unit') === ts.unit); });
      $('#ts-unitwrap').hidden = ts.mode !== 'toDate';
      $('#ts-label').textContent = ts.mode === 'toDate' ? '时间戳' : '日期时间（如 2026-12-16 17:00:00）';
      $('#ts-input').value = '';
      $('#ts-error').textContent = '';
      $('#ts-out-toDate').hidden = ts.mode !== 'toDate';
      $('#ts-out-toTs').hidden = ts.mode !== 'toTs';
      $('#ts-copybar').hidden = true;
    }
    $('#ts-modes').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-mode]'); if (!btn) return;
      ts.mode = btn.getAttribute('data-mode'); renderTsBars();
    });
    $('#ts-units').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-unit]'); if (!btn) return;
      ts.unit = btn.getAttribute('data-unit'); renderTsBars();
    });
    $('#ts-now').addEventListener('click', function () {
      var ms = Date.now();
      $('#ts-input').value = ts.mode === 'toDate' ? String(ts.unit === 's' ? Math.floor(ms / 1000) : ms) : currentDateTime();
      $('#ts-error').textContent = '';
    });
    $('#ts-run').addEventListener('click', function () {
      var input = $('#ts-input').value.trim();
      $('#ts-error').textContent = '';
      if (!input) { $('#ts-error').textContent = '请先输入内容'; return; }
      try {
        if (ts.mode === 'toDate') {
          var r = D.timestampToDate(input, ts.unit);
          $('#ts-local').textContent = r.local; $('#ts-utc').textContent = r.utc; $('#ts-iso').textContent = r.iso;
          $('#ts-copybar').hidden = false;
        } else {
          var r2 = D.dateToTimestamp(input);
          $('#ts-seconds').textContent = String(r2.seconds); $('#ts-millis').textContent = String(r2.millis);
          $('#ts-copybar').hidden = false;
        }
      } catch (err) { $('#ts-error').textContent = err.message; }
    });
    $('#ts-copy').addEventListener('click', function () {
      var text = ts.mode === 'toDate'
        ? [$('#ts-local').textContent, $('#ts-utc').textContent, $('#ts-iso').textContent].filter(Boolean).join('\n')
        : [$('#ts-seconds').textContent, $('#ts-millis').textContent].filter(Boolean).join('\n');
      copy(text, '结果已复制');
    });
    $('#ts-clear').addEventListener('click', function () {
      $('#ts-input').value = ''; $('#ts-error').textContent = '';
      $('#ts-local').textContent = ''; $('#ts-utc').textContent = ''; $('#ts-iso').textContent = '';
      $('#ts-seconds').textContent = ''; $('#ts-millis').textContent = ''; $('#ts-copybar').hidden = true;
    });

    renderTsBars();
  }

  global.Tools = global.Tools || {};
  global.Tools.devtools = { mount: mount };
})(window);
