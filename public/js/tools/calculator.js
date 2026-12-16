/* ============================================================
   计算器
   逻辑对齐小程序 pages/calculator/calculator.js：
   四则运算 / 百分号 / 连按等号 / 退格 / 错误态自恢复 / 位数限制。
   额外：支持物理键盘输入。
   ============================================================ */
(function (global) {
  'use strict';

  var ERROR_TEXT = '错误';
  var MAX_DIGITS = 12;

  function mount(root) {
    var state = {
      display: '0',
      expression: '',
      first: null,
      operator: '',
      waiting: false,
      lastOp: '',
      lastOperand: null,
    };

    // 键盘与屏幕已在 index.html 静态骨架中，这里只取引用
    var resultEl = document.getElementById('calc-result');
    var exprEl = document.getElementById('calc-expression');
    var keypad = document.getElementById('calc-keypad');
    if (!resultEl || !exprEl || !keypad) return function () {};

    function paint() {
      resultEl.textContent = state.display;
      exprEl.textContent = state.expression;
      // 运算符高亮当前选中的那个
      var opBtns = keypad.querySelectorAll('.calc-key.op');
      for (var i = 0; i < opBtns.length; i += 1) {
        var isActive = state.operator !== '' && !state.waiting &&
          opBtns[i].getAttribute('data-op') === state.operator;
        opBtns[i].classList.toggle('active', isActive);
      }
    }

    function isError() { return state.display === ERROR_TEXT; }

    function resetState() {
      state.display = '0';
      state.expression = '';
      state.first = null;
      state.operator = '';
      state.waiting = false;
      state.lastOp = '';
      state.lastOperand = null;
    }

    function clearRepeat() {
      state.lastOp = '';
      state.lastOperand = null;
    }

    function pressNumber(value) {
      if (isError()) resetState();
      if (state.waiting) {
        state.display = value;
        state.waiting = false;
        clearRepeat();
        return;
      }
      if (state.display === '0') {
        state.display = value;
        clearRepeat();
        return;
      }
      if (state.display.replace('.', '').length >= MAX_DIGITS) return;
      state.display += value;
      clearRepeat();
    }

    function pressDot() {
      if (isError()) resetState();
      if (state.waiting) {
        state.display = '0.';
        state.waiting = false;
        clearRepeat();
        return;
      }
      if (state.display.indexOf('.') !== -1) return;
      state.display += '.';
      clearRepeat();
    }

    function pressOperator(operator) {
      if (isError()) resetState();
      var value = parseFloat(state.display);
      if (!Number.isFinite(value)) return;
      if (state.operator && !state.waiting) {
        var result = calculate(state.first, value, state.operator);
        var text = formatNumber(result);
        state.display = text;
        state.expression = text + ' ' + operator;
        state.first = result;
        state.operator = operator;
        state.waiting = true;
      } else {
        state.expression = formatNumber(value) + ' ' + operator;
        state.first = value;
        state.operator = operator;
        state.waiting = true;
      }
      clearRepeat();
    }

    function pressEquals() {
      if (isError()) return;
      if (state.operator) {
        var second = parseFloat(state.display);
        var result = calculate(state.first, second, state.operator);
        state.display = formatNumber(result);
        state.expression = '';
        state.first = null;
        state.lastOp = state.operator;
        state.lastOperand = second;
        state.operator = '';
        state.waiting = true;
        return;
      }
      if (state.lastOp && state.lastOperand !== null) {
        var again = calculate(parseFloat(state.display), state.lastOperand, state.lastOp);
        state.display = formatNumber(again);
        state.expression = '';
        state.waiting = true;
      }
    }

    function pressBackspace() {
      if (isError()) { resetState(); return; }
      if (state.waiting) state.waiting = false;
      state.display = state.display.length <= 1 ? '0' : state.display.slice(0, -1);
      clearRepeat();
    }

    function pressPercent() {
      if (isError() || state.waiting) return;
      state.display = formatNumber(parseFloat(state.display) / 100);
      clearRepeat();
    }

    function calculate(first, second, operator) {
      if (operator === '+') return first + second;
      if (operator === '-') return first - second;
      if (operator === '×') return first * second;
      if (operator === '÷') return second === 0 ? NaN : first / second;
      return second;
    }

    function formatNumber(value) {
      if (!Number.isFinite(value)) return ERROR_TEXT;
      var rounded = Math.round(value * 100000000) / 100000000;
      var text = String(rounded);
      // 结果过长时退化为科学计数法显示，避免撑破布局
      if (text.replace('-', '').length > MAX_DIGITS + 2) {
        return rounded.toExponential(6).replace('e+', 'e');
      }
      return text;
    }

    // 点击
    function onClick(event) {
      var btn = event.target.closest('.calc-key');
      if (!btn) return;
      if (btn.hasAttribute('data-num')) pressNumber(btn.getAttribute('data-num'));
      else if (btn.hasAttribute('data-op')) pressOperator(btn.getAttribute('data-op'));
      else {
        var act = btn.getAttribute('data-act');
        if (act === 'clear') resetState();
        else if (act === 'backspace') pressBackspace();
        else if (act === 'percent') pressPercent();
        else if (act === 'dot') pressDot();
        else if (act === 'equals') pressEquals();
      }
      paint();
    }
    keypad.addEventListener('click', onClick);

    // 物理键盘
    function onKeyDown(event) {
      var k = event.key;
      if (/^[0-9]$/.test(k)) pressNumber(k);
      else if (k === '.') pressDot();
      else if (k === '+' || k === '-' || k === '*' || k === '/') {
        pressOperator({ '+': '+', '-': '-', '*': '×', '/': '÷' }[k]);
      } else if (k === 'Enter' || k === '=') {
        event.preventDefault();
        pressEquals();
      } else if (k === 'Backspace') {
        event.preventDefault();
        pressBackspace();
      } else if (k === 'Escape' || k === 'c' || k === 'C') resetState();
      else if (k === '%') pressPercent();
      else return;
      paint();
    }
    document.addEventListener('keydown', onKeyDown);

    paint();

    // 返回清理函数，路由切走时解绑键盘监听
    return function cleanup() {
      document.removeEventListener('keydown', onKeyDown);
    };
  }

  global.Tools = global.Tools || {};
  global.Tools.calculator = { mount: mount };
})(window);
