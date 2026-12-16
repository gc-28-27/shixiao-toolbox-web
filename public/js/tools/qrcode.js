/* ============================================================
   二维码
   逻辑对齐小程序 pages/qrcode/qrcode.js：文字/链接本地生成，四档容错，保存图片。
   矩阵来自 window.QrCode，用 Canvas 绘制；下载走 canvas.toDataURL + <a download>。
   ============================================================ */
(function (global) {
  'use strict';

  var LEVELS = [
    { key: 'L', label: '低 (L)', desc: '容量大' },
    { key: 'M', label: '中 (M)', desc: '推荐' },
    { key: 'Q', label: '较高 (Q)', desc: '稍抗遮挡' },
    { key: 'H', label: '高 (H)', desc: '最抗遮挡' },
  ];

  var tpl = [
    '<div class="tool-header"><a href="#/" class="back-link">← 返回工具箱</a>',
    '<h1>二维码</h1><p>把文字或链接生成本地二维码，内容不上传</p></div>',
    '<div class="qr-wrap">',
    '  <div class="cardhv qr-form"><h3>输入内容</h3>',
    '    <div class="conv-field"><textarea id="qr-input" rows="5" placeholder="输入文字或粘贴链接"></textarea></div>',
    '    <h3 class="mt">容错等级</h3><div class="chip-wrap" id="qr-levels"></div>',
    '    <div class="conv-actions"><button class="btn-ghost-sm" id="qr-clear" type="button">清空</button><button class="btn-soft" id="qr-copytext" type="button">复制内容</button></div>',
    '    <div class="dv-error" id="qr-error"></div>',
    '  </div>',
    '  <div class="cardhv qr-display"><div class="qr-canvas-box"><canvas id="qr-canvas"></canvas>',
    '      <div class="qr-empty" id="qr-empty">输入内容后<br>这里显示二维码</div></div>',
    '    <div class="qr-status" id="qr-status"></div>',
    '    <button class="btn-primary" id="qr-download" type="button" disabled>下载二维码图片</button>',
    '  </div>',
    '</div>',
  ].join('');

  function mount(root) {
    root.innerHTML = tpl;
    var $ = function (id) { return root.querySelector(id); };
    var levelIndex = 1;
    var currentQr = null;

    function renderLevels() {
      $('#qr-levels').innerHTML = LEVELS.map(function (l, i) {
        return '<button class="chip' + (i === levelIndex ? ' active' : '') + '" data-l="' + i + '" type="button">' + l.label + ' <small>' + l.desc + '</small></button>';
      }).join('');
    }
    function draw(qr) {
      var canvas = $('#qr-canvas');
      var ctx = canvas.getContext('2d');
      var n = qr.size, quiet = 4, total = n + quiet * 2;
      var display = 300, dpr = global.devicePixelRatio || 1;
      canvas.width = display * dpr; canvas.height = display * dpr;
      canvas.style.width = display + 'px'; canvas.style.height = display + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, display, display);
      ctx.fillStyle = '#000000';
      var cell = display / total;
      for (var y = 0; y < n; y += 1) {
        for (var x = 0; x < n; x += 1) {
          if (qr.modules[y][x]) ctx.fillRect((x + quiet) * cell, (y + quiet) * cell, Math.ceil(cell + 0.5), Math.ceil(cell + 0.5));
        }
      }
    }
    function clearCanvas() {
      var canvas = $('#qr-canvas');
      var ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    function generate() {
      var text = $('#qr-input').value;
      if (!text || text.trim() === '') {
        currentQr = null; clearCanvas();
        $('#qr-empty').hidden = false; $('#qr-status').textContent = '';
        $('#qr-download').disabled = true; $('#qr-error').textContent = '';
        return;
      }
      try {
        var qr = global.QrCode.createQrCode(text, LEVELS[levelIndex].key);
        currentQr = qr;
        draw(qr);
        $('#qr-empty').hidden = true;
        $('#qr-status').textContent = '版本 ' + qr.version + ' · ' + qr.size + '×' + qr.size + ' · 容错 ' + LEVELS[levelIndex].key;
        $('#qr-download').disabled = false;
        $('#qr-error').textContent = '';
      } catch (err) {
        currentQr = null; clearCanvas(); $('#qr-empty').hidden = false;
        $('#qr-status').textContent = ''; $('#qr-download').disabled = true;
        $('#qr-error').textContent = err.message || '生成失败';
      }
    }
    function download() {
      if (!currentQr) return;
      try {
        var canvas = $('#qr-canvas');
        var url = canvas.toDataURL('image/png');
        var a = document.createElement('a');
        a.href = url; a.download = '拾效二维码-' + Date.now() + '.png';
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
      } catch (err) { global.App.toast('下载失败：' + err.message); }
    }

    $('#qr-input').addEventListener('input', generate);
    $('#qr-levels').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-l]'); if (!btn) return;
      levelIndex = Number(btn.getAttribute('data-l')); renderLevels(); generate();
    });
    root.querySelector('#qr-clear').addEventListener('click', function () {
      $('#qr-input').value = ''; generate();
    });
    root.querySelector('#qr-copytext').addEventListener('click', function () {
      if (!$('#qr-input').value.trim()) return;
      if (global.App.copy) global.App.copy($('#qr-input').value, '内容已复制');
    });
    root.querySelector('#qr-download').addEventListener('click', download);

    renderLevels();
    // 画布初始给个透明底
    var canvas = $('#qr-canvas'); canvas.width = 300; canvas.height = 300;
  }

  global.Tools = global.Tools || {};
  global.Tools.qrcode = { mount: mount };
})(window);
