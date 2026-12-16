/* ============================================================
   空白名
   逻辑对齐小程序 pages/invisible/invisible.js + utils/invisible.js。
   生成隐形昵称 / 检测零宽字符 / 一键净化。全本地。
   ============================================================ */
(function (global) {
  'use strict';

  var COUNTS = [1, 2, 3, 5, 10];

  var tpl = [
    '<div class="tool-header"><a href="#/" class="back-link">← 返回工具箱</a>',
    '<h1>空白名</h1><p>插入零宽字符做出空白昵称，也能检测并净化别人文字里的隐藏字符</p></div>',
    '<div class="seg-tabs" id="iv-tabs"><button class="seg-btn active" data-tab="0" type="button">生成空白名</button><button class="seg-btn" data-tab="1" type="button">检测与净化</button></div>',
    '<div id="iv-p0">',
    '  <div class="cardhv"><h3>插入方式</h3><div class="chip-wrap" id="iv-modes"></div>',
    '    <h3 class="mt">隐形字符</h3><div id="iv-chars"></div>',
    '    <h3 class="mt">每次插入个数</h3><div class="chip-wrap" id="iv-counts"></div>',
    '    <div class="conv-field mt"><label>原昵称</label><input type="text" id="iv-base" placeholder="输入你的昵称（纯空白名可留空）"></div>',
    '    <div class="conv-actions"><button class="btn-ghost-sm" id="iv-clear" type="button">清空</button><button class="btn-primary" id="iv-gen" type="button">生成</button></div>',
    '    <div class="iv-error" id="iv-error"></div>',
    '  </div>',
    '  <div class="cardhv iv-preview"><h3>生成结果</h3>',
    '    <div class="iv-result" id="iv-result">—</div>',
    '    <div class="iv-visual">可视化：<code id="iv-visual"></code></div>',
    '    <div class="iv-meta" id="iv-meta"></div>',
    '    <button class="btn-soft" id="iv-copy" type="button">复制结果</button></div>',
    '</div>',
    '<div id="iv-p1" hidden>',
    '  <div class="cardhv"><h3>粘贴待检测的文字</h3>',
    '    <div class="conv-field"><textarea id="iv-inspect" rows="4" placeholder="把可疑的昵称或文字粘贴到这里"></textarea></div>',
    '    <div class="conv-actions"><button class="btn-ghost-sm" id="iv-clearinspect" type="button">清空</button><button class="btn-primary" id="iv-run" type="button">检测</button></div>',
    '  </div>',
    '  <div class="cardhv" id="iv-inspectResult" hidden><h3>检测结果</h3>',
    '    <p class="iv-countline" id="iv-countline"></p>',
    '    <div class="char-list" id="iv-charlist"></div>',
    '    <h3 class="mt">净化后的文字</h3><div class="iv-clean" id="iv-clean"></div>',
    '    <button class="btn-soft" id="iv-copyclean" type="button">复制净化结果</button></div>',
    '</div>',
  ].join('');

  function mount(root) {
    root.innerHTML = tpl;
    var U = global.Invisible;
    var $ = function (id) { return root.querySelector(id); };
    var state = { charKey: 'zwsp', mode: 0, count: 0, resultText: '' };

    function renderModes() {
      $('#iv-modes').innerHTML = U.MODES.map(function (m, i) {
        return '<button class="chip' + (i === state.mode ? ' active' : '') + '" data-mode="' + i + '" type="button">' + m.label + '</button>';
      }).join('');
    }
    function renderCounts() {
      $('#iv-counts').innerHTML = COUNTS.map(function (c, i) {
        return '<button class="chip' + (i === state.count ? ' active' : '') + '" data-count="' + i + '" type="button">' + c + '</button>';
      }).join('');
    }
    function renderChars() {
      $('#iv-chars').innerHTML = U.CHAR_GROUPS.map(function (g) {
        return '<div class="char-group"><div class="char-group-title">' + g.label + '</div><div class="chip-wrap">'
          + g.items.map(function (item) {
            return '<button class="chip char-chip' + (item.key === state.charKey ? ' active' : '') + '" data-key="' + item.key + '" title="' + item.desc + '" type="button">' + item.label + ' <small>' + item.code + '</small></button>';
          }).join('') + '</div></div>';
      }).join('');
    }
    function generate() {
      var result = U.generateBlankName({
        base: $('#iv-base').value, charKey: state.charKey,
        mode: U.MODES[state.mode].key, count: COUNTS[state.count],
      });
      if (!result.ok) {
        $('#iv-error').textContent = result.error;
        state.resultText = '';
        $('#iv-result').textContent = '—';
        $('#iv-visual').textContent = '';
        $('#iv-meta').textContent = '';
        return;
      }
      $('#iv-error').textContent = '';
      state.resultText = result.text;
      $('#iv-result').textContent = result.text || '（空白，看不见是正常的）';
      $('#iv-visual').textContent = U.visualize(result.text) || '（空）';
      $('#iv-meta').textContent = result.char.code + ' × ' + result.count + ' · 共 ' + result.charCount + ' 个字符';
    }
    function runInspect() {
      var text = $('#iv-inspect').value;
      var info = U.inspectText(text);
      $('#iv-inspectResult').hidden = false;
      $('#iv-countline').textContent = '共 ' + info.total + ' 个字符，发现 ' + info.invisibleCount + ' 个隐形字符';
      $('#iv-charlist').innerHTML = info.list.map(function (c) {
        return '<div class="char-cell' + (c.invisible ? ' invis' : '') + '" title="' + c.name + ' ' + c.code + '"><span>' + c.char + '</span><small>' + c.code + '</small></div>';
      }).join('');
      var clean = U.stripInvisible(text);
      $('#iv-clean').textContent = clean || '（净化后为空）';
    }
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

    root.querySelector('#iv-tabs').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-tab]'); if (!btn) return;
      var tab = btn.getAttribute('data-tab');
      root.querySelectorAll('#iv-tabs .seg-btn').forEach(function (b) { b.classList.toggle('active', b === btn); });
      $('#iv-p0').hidden = tab !== '0';
      $('#iv-p1').hidden = tab !== '1';
    });
    $('#iv-modes').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-mode]'); if (!btn) return;
      state.mode = Number(btn.getAttribute('data-mode')); renderModes();
    });
    $('#iv-counts').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-count]'); if (!btn) return;
      state.count = Number(btn.getAttribute('data-count')); renderCounts();
    });
    $('#iv-chars').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-key]'); if (!btn) return;
      state.charKey = btn.getAttribute('data-key'); renderChars();
    });
    root.querySelector('#iv-gen').addEventListener('click', generate);
    root.querySelector('#iv-copy').addEventListener('click', function () {
      if (!state.resultText) { global.App.toast('请先生成'); return; }
      if (global.App.copy) global.App.copy(state.resultText, '已复制，去粘贴试试');
    });
    root.querySelector('#iv-clear').addEventListener('click', function () {
      $('#iv-base').value = ''; $('#iv-error').textContent = '';
      state.resultText = ''; $('#iv-result').textContent = '—'; $('#iv-visual').textContent = ''; $('#iv-meta').textContent = '';
    });
    root.querySelector('#iv-run').addEventListener('click', runInspect);
    root.querySelector('#iv-clearinspect').addEventListener('click', function () {
      $('#iv-inspect').value = ''; $('#iv-inspectResult').hidden = true;
    });
    root.querySelector('#iv-copyclean').addEventListener('click', function () {
      var clean = U.stripInvisible($('#iv-inspect').value);
      if (!clean) { global.App.toast('净化结果为空'); return; }
      if (global.App.copy) global.App.copy(clean, '净化结果已复制');
    });

    renderModes(); renderCounts(); renderChars();
  }

  global.Tools = global.Tools || {};
  global.Tools.invisible = { mount: mount };
})(window);
