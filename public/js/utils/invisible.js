/* ============================================================
   隐形字符工具库
   从小程序 utils/invisible.js 移植：生成空白名 / 检测零宽字符 / 净化。
   字符一律用 String.fromCharCode 构造，避免源码混入不可见字符。挂到 window.Invisible。
   ============================================================ */
(function (global) {
  'use strict';

  function makeChar(codePoint) { return String.fromCharCode(codePoint); }

  var INVISIBLE_CHARS = [
    { key: 'zwsp', label: '零宽空格', code: 'U+200B', group: 'zero', desc: '最常用，网页和多数 App 完全不显示' },
    { key: 'zwnj', label: '零宽不连字', code: 'U+200C', group: 'zero', desc: '常用于波斯文、阿拉伯文，视觉不可见' },
    { key: 'zwj', label: '零宽连字', code: 'U+200D', group: 'zero', desc: '用于连接表情，单独使用时不可见' },
    { key: 'zwnbsp', label: '零宽不换行空格', code: 'U+FEFF', group: 'zero', desc: '也叫 BOM，多数场景不显示' },
    { key: 'wj', label: '词连接器', code: 'U+2060', group: 'zero', desc: '推荐的零宽连接符' },
    { key: 'is', label: '不可见分隔符', code: 'U+2063', group: 'zero', desc: '专为不可见设计的分隔符' },
    { key: 'shy', label: '软连字符', code: 'U+00AD', group: 'zero', desc: '只在换行时才显示的连字符' },
    { key: 'cgj', label: '组合连接符', code: 'U+034F', group: 'zero', desc: '零宽组合标记' },
    { key: 'hf', label: '韩文填充符', code: 'U+3164', group: 'block', desc: '显示为空白方块，游戏空白名常用' },
    { key: 'hff', label: '半角韩文填充', code: 'U+FFA0', group: 'block', desc: '半角空白方块' },
    { key: 'chf', label: '韩文首音填充', code: 'U+115F', group: 'block', desc: '占一个字符位的空白' },
    { key: 'hjf', label: '韩文中音填充', code: 'U+1160', group: 'block', desc: '占一个字符位的空白' },
  ].map(function (item) {
    return Object.assign({ char: makeChar(parseInt(item.code.slice(2), 16)) }, item);
  });

  var CHAR_GROUPS = [
    { key: 'zero', label: '零宽字符 · 完全看不见', items: INVISIBLE_CHARS.filter(function (i) { return i.group === 'zero'; }) },
    { key: 'block', label: '空白方块 · 占一个字位', items: INVISIBLE_CHARS.filter(function (i) { return i.group === 'block'; }) },
  ];

  var CHAR_BY_KEY = {};
  INVISIBLE_CHARS.forEach(function (item) { CHAR_BY_KEY[item.key] = item; });

  var MODES = [
    { key: 'between', label: '字与字之间' },
    { key: 'prefix', label: '开头' },
    { key: 'suffix', label: '结尾' },
    { key: 'wrap', label: '首尾都加' },
    { key: 'pure', label: '纯空白名' },
  ];

  function isInvisibleCodePoint(cp) {
    if (cp === 0x00AD || cp === 0x034F || cp === 0x061C || cp === 0x180E || cp === 0xFEFF) return true;
    if (cp >= 0x200B && cp <= 0x200F) return true;
    if (cp >= 0x202A && cp <= 0x202E) return true;
    if (cp >= 0x2060 && cp <= 0x2064) return true;
    if (cp >= 0x2066 && cp <= 0x2069) return true;
    if (cp === 0x115F || cp === 0x1160 || cp === 0x3164 || cp === 0xFFA0) return true;
    return false;
  }

  function repeatChar(char, count) {
    var out = '';
    for (var i = 0; i < count; i += 1) out += char;
    return out;
  }

  function generateBlankName(options) {
    var opts = options || {};
    var base = typeof opts.base === 'string' ? opts.base : '';
    var item = CHAR_BY_KEY[opts.charKey] || INVISIBLE_CHARS[0];
    var count = Math.max(1, Math.min(30, Number(opts.count) || 1));
    var mode = opts.mode || 'between';
    var unit = repeatChar(item.char, count);
    var text = '';
    if (mode === 'pure') {
      text = unit;
    } else {
      var chars = Array.from(base);
      if (chars.length === 0) return { ok: false, error: '请输入昵称，或选择「纯空白名」' };
      if (mode === 'prefix') text = unit + base;
      else if (mode === 'suffix') text = base + unit;
      else if (mode === 'wrap') text = unit + base + unit;
      else text = chars.join(unit);
    }
    return { ok: true, text: text, char: item, count: count, mode: mode, charCount: Array.from(text).length };
  }

  function inspectText(text) {
    var chars = Array.from(String(text === null || text === undefined ? '' : text));
    var list = chars.map(function (char, index) {
      var cp = char.codePointAt(0);
      var code = 'U+' + cp.toString(16).toUpperCase().padStart(4, '0');
      var known = INVISIBLE_CHARS.filter(function (item) { return item.char === char; })[0];
      var invisible = isInvisibleCodePoint(cp);
      return {
        index: index, char: invisible ? '□' : char, raw: char, code: code,
        name: known ? known.label : (invisible ? '隐形字符' : '可见字符'), invisible: invisible,
      };
    });
    return { list: list, total: list.length, invisibleCount: list.filter(function (i) { return i.invisible; }).length };
  }

  function visualize(text) {
    return Array.from(String(text === null || text === undefined ? '' : text))
      .map(function (char) { return isInvisibleCodePoint(char.codePointAt(0)) ? '□' : char; })
      .join('');
  }

  function stripInvisible(text) {
    return Array.from(String(text === null || text === undefined ? '' : text))
      .filter(function (char) { return !isInvisibleCodePoint(char.codePointAt(0)); })
      .join('');
  }

  global.Invisible = {
    INVISIBLE_CHARS: INVISIBLE_CHARS, CHAR_BY_KEY: CHAR_BY_KEY, CHAR_GROUPS: CHAR_GROUPS,
    MODES: MODES, isInvisibleCodePoint: isInvisibleCodePoint,
    generateBlankName: generateBlankName, inspectText: inspectText,
    visualize: visualize, stripInvisible: stripInvisible,
  };
})(window);
