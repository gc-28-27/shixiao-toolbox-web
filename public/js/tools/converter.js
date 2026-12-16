/* ============================================================
   单位换算
   逻辑对齐小程序 pages/converter/converter.js：长度/重量/温度/时间。
   线性走「原值×系数÷目标系数」，温度走摄氏度中转。全屏双栏布局。
   ============================================================ */
(function (global) {
  'use strict';

  var CATEGORIES = [
    { key: 'length', label: '长度', units: [
      { key: 'mm', label: '毫米', factor: 0.001 }, { key: 'cm', label: '厘米', factor: 0.01 },
      { key: 'm', label: '米', factor: 1 }, { key: 'km', label: '千米', factor: 1000 },
      { key: 'in', label: '英寸', factor: 0.0254 }, { key: 'ft', label: '英尺', factor: 0.3048 },
    ] },
    { key: 'weight', label: '重量', units: [
      { key: 'g', label: '克', factor: 1 }, { key: 'kg', label: '千克', factor: 1000 },
      { key: 'jin', label: '斤', factor: 500 }, { key: 'lb', label: '磅', factor: 453.59237 },
      { key: 'oz', label: '盎司', factor: 28.349523125 },
    ] },
    { key: 'temperature', label: '温度', defaultTo: 1, units: [
      { key: 'c', label: '摄氏度' }, { key: 'f', label: '华氏度' }, { key: 'k', label: '开尔文' },
    ] },
    { key: 'time', label: '时间', units: [
      { key: 's', label: '秒', factor: 1 }, { key: 'min', label: '分钟', factor: 60 },
      { key: 'h', label: '小时', factor: 3600 }, { key: 'day', label: '天', factor: 86400 },
      { key: 'week', label: '周', factor: 604800 },
    ] },
  ];

  var tpl = [
    '<div class="tool-header"><a href="#/" class="back-link">← 返回工具箱</a>',
    '<h1>单位换算</h1><p>长度、重量、温度、时间，双向实时换算</p></div>',
    '<div class="conv-wrap">',
    '  <div class="cardhv conv-panel">',
    '    <div class="seg-tabs" id="cv-cats"></div>',
    '    <div class="conv-row">',
    '      <div class="conv-field"><label>输入数值</label><input type="text" inputmode="decimal" id="cv-from" placeholder="0"></div>',
    '      <div class="conv-field"><label>从单位</label><select id="cv-from-unit"></select></div>',
    '    </div>',
    '    <div class="conv-swap"><button class="btn-soft" id="cv-swap" type="button">⇅ 交换</button></div>',
    '    <div class="conv-row">',
    '      <div class="conv-field"><label>换算结果</label><input type="text" inputmode="decimal" id="cv-to" placeholder="0"></div>',
    '      <div class="conv-field"><label>到单位</label><select id="cv-to-unit"></select></div>',
    '    </div>',
    '    <div class="conv-actions"><button class="btn-ghost-sm" id="cv-clear" type="button">清空</button><button class="btn-soft" id="cv-copy" type="button">复制结果</button></div>',
    '  </div>',
    '  <aside class="cardhv conv-tips"><h3>使用说明</h3>',
    '    <p>两边都可以输入：改左边算右边，改右边算左边。</p>',
    '    <p>温度按摄氏度中转，自动处理华氏/开尔文换算。结果过大或过小时用科学计数法显示。</p>',
    '    <p class="tips-muted">全部在本地计算，不联网、不上传。</p>',
    '  </aside>',
    '</div>',
  ].join('');

  function mount(root) {
    root.innerHTML = tpl;
    var state = { catIndex: 0, from: 0, to: 2, active: 'from' };
    var catsEl = root.querySelector('#cv-cats');
    var fromInput = root.querySelector('#cv-from');
    var toInput = root.querySelector('#cv-to');
    var fromUnit = root.querySelector('#cv-from-unit');
    var toUnit = root.querySelector('#cv-to-unit');

    function setCategory(index) {
      var cat = CATEGORIES[index];
      if (!cat) return;
      state.catIndex = index;
      state.from = 0;
      state.to = cat.defaultTo !== undefined ? cat.defaultTo : (cat.units.length > 2 ? 2 : cat.units.length - 1);
      state.active = 'from';
      renderCats();
      renderUnits();
      fromInput.value = '';
      toInput.value = '';
    }
    function renderCats() {
      catsEl.innerHTML = CATEGORIES.map(function (c, i) {
        return '<button class="seg-btn' + (i === state.catIndex ? ' active' : '') + '" data-cat="' + i + '" type="button">' + c.label + '</button>';
      }).join('');
    }
    function renderUnits() {
      var units = CATEGORIES[state.catIndex].units;
      var opts = units.map(function (u, i) { return '<option value="' + i + '">' + u.label + '</option>'; }).join('');
      fromUnit.innerHTML = opts;
      toUnit.innerHTML = opts;
      fromUnit.value = String(state.from);
      toUnit.value = String(state.to);
    }
    function parseNumber(text) {
      if (typeof text !== 'string' || text.trim() === '') return null;
      var v = Number(text);
      return Number.isFinite(v) ? v : null;
    }
    function toCelsius(value, key) {
      if (key === 'f') return (value - 32) * 5 / 9;
      if (key === 'k') return value - 273.15;
      return value;
    }
    function fromCelsius(c, key) {
      if (key === 'f') return c * 9 / 5 + 32;
      if (key === 'k') return c + 273.15;
      return c;
    }
    function convert(value, fi, ti, cat) {
      if (fi === ti) return value;
      if (cat.key === 'temperature') {
        return fromCelsius(toCelsius(value, cat.units[fi].key), cat.units[ti].key);
      }
      var a = cat.units[fi], b = cat.units[ti];
      if (!a || !b || !a.factor || !b.factor) return value;
      return (value * a.factor) / b.factor;
    }
    function formatNumber(value) {
      if (!Number.isFinite(value)) return '';
      var abs = Math.abs(value);
      if (abs !== 0 && (abs >= 1e12 || abs < 1e-7)) return value.toExponential(4);
      return String(Math.round(value * 1e8) / 1e8);
    }
    function recalc() {
      var cat = CATEGORIES[state.catIndex];
      if (state.active === 'to') {
        var v2 = parseNumber(toInput.value);
        if (v2 === null) { fromInput.value = ''; return; }
        fromInput.value = formatNumber(convert(v2, state.to, state.from, cat));
      } else {
        var v1 = parseNumber(fromInput.value);
        if (v1 === null) { toInput.value = ''; return; }
        toInput.value = formatNumber(convert(v1, state.from, state.to, cat));
      }
    }

    catsEl.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-cat]');
      if (btn) setCategory(Number(btn.getAttribute('data-cat')));
    });
    fromInput.addEventListener('input', function () { state.active = 'from'; recalc(); });
    toInput.addEventListener('input', function () { state.active = 'to'; recalc(); });
    fromUnit.addEventListener('change', function () { state.from = Number(fromUnit.value); recalc(); });
    toUnit.addEventListener('change', function () { state.to = Number(toUnit.value); recalc(); });
    root.querySelector('#cv-swap').addEventListener('click', function () {
      var t = state.from; state.from = state.to; state.to = t;
      var tv = fromInput.value; fromInput.value = toInput.value; toInput.value = tv;
      fromUnit.value = String(state.from); toUnit.value = String(state.to);
      state.active = state.active === 'from' ? 'to' : 'from';
      recalc();
    });
    root.querySelector('#cv-clear').addEventListener('click', function () {
      fromInput.value = ''; toInput.value = ''; state.active = 'from';
    });
    root.querySelector('#cv-copy').addEventListener('click', function () {
      if (!toInput.value) return;
      var unit = toUnit.options[toUnit.selectedIndex].textContent;
      if (global.App && global.App.copy) global.App.copy(toInput.value + ' ' + unit);
    });

    setCategory(0);
  }

  global.Tools = global.Tools || {};
  global.Tools.converter = { mount: mount };
})(window);
