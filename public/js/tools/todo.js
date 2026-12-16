/* ============================================================
   待办清单
   逻辑对齐小程序 pages/todo/todo.js：增删改查 / 截止日期 / 优先级 / 分类 / 搜索排序 / 逾期高亮。
   数据层复用 window.Storage（storageKey: toolbox-todo-list）。订阅消息在 Web 端不做。
   ============================================================ */
(function (global) {
  'use strict';

  var store = global.Storage.createLocalItemStore({ storageKey: 'toolbox-todo-list' });
  var PRIORITIES = [{ key: 'high', label: '高', text: '高优先级' }, { key: 'medium', label: '中', text: '中优先级' }, { key: 'low', label: '低', text: '低优先级' }];
  var PRIORITY_RANK = { high: 3, medium: 2, low: 1 };
  var CATEGORIES = ['工作', '生活', '学习', '其他'];
  var SORTS = [{ key: 'updated', label: '最近更新' }, { key: 'due', label: '截止日期' }, { key: 'priority', label: '优先级' }];

  var tpl = [
    '<div class="tool-header"><a href="#/" class="back-link">← 返回工具箱</a>',
    '<h1>待办清单</h1><p>截止日期、优先级、分类，一眼看清轻重缓急</p></div>',
    '<div class="todo-app">',
    '  <div class="cardhv todo-main">',
    '    <div class="todo-toolbar"><div class="todo-search"><input type="text" id="td-search" placeholder="搜索待办…"></div>',
    '      <button class="btn-primary" id="td-add" type="button">＋ 新增待办</button></div>',
    '    <div class="todo-filters"><div class="seg-inline" id="td-filters">',
    '      <button class="chip active" data-filter="all" type="button">全部</button><button class="chip" data-filter="active" type="button">未完成</button><button class="chip" data-filter="done" type="button">已完成</button></div>',
    '      <label class="sort-label">排序 <select id="td-sort">' + SORTS.map(function (s) { return '<option value="' + s.key + '">' + s.label + '</option>'; }).join('') + '</select></label></div>',
    '    <div class="todo-summary" id="td-summary"></div>',
    '    <div class="todo-list" id="td-list"></div>',
    '  </div>',
    '  <aside class="cardhv todo-aside"><h3>概览</h3><div id="td-stats"></div><p class="tips-muted">数据只存在你的浏览器本地，清理浏览器数据会一并清除。</p></aside>',
    '</div>',
    '<div class="modal-mask" id="td-modal" hidden><div class="modal">',
    '  <div class="modal-head"><h3 id="td-modalTitle">新增待办</h3><button class="modal-x" id="td-close" type="button">×</button></div>',
    '  <div class="modal-body">',
    '    <div class="conv-field"><label>标题</label><input type="text" id="td-f-title" placeholder="要做什么？"></div>',
    '    <div class="conv-field"><label>备注</label><textarea id="td-f-note" rows="3" placeholder="补充说明（可选）"></textarea></div>',
    '    <div class="conv-field"><label>截止日期</label><div class="input-with-btn"><input type="date" id="td-f-due"><button class="btn-ghost-sm" id="td-f-dueClear" type="button">清除</button></div></div>',
    '    <div class="form-group"><label>优先级</label><div class="seg-inline" id="td-f-priority"></div></div>',
    '    <div class="form-group"><label>分类</label><div class="seg-inline" id="td-f-category"></div></div>',
    '    <div class="dv-error" id="td-f-error"></div>',
    '  </div>',
    '  <div class="modal-foot"><button class="btn-ghost" id="td-cancel" type="button">取消</button><button class="btn-primary" id="td-save" type="button">保存</button></div>',
    '</div></div>',
  ].join('');

  function mount(root) {
    root.innerHTML = tpl;
    var $ = function (id) { return root.querySelector(id); };
    var state = { items: [], filter: 'all', keyword: '', sort: 'updated', editingId: '', formPriority: 'medium', formCategory: '其他' };

    function todayText() { return formatDate(new Date()); }
    function formatDate(d) { function p(v) { return v < 10 ? '0' + v : String(v); } return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); }
    function shortDate(v) { var p = v.split('-'); return Number(p[1]) + '月' + Number(p[2]) + '日'; }
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

    function mapViewItem(item) {
      var title = typeof item.title === 'string' && item.title.trim() !== '' ? item.title.trim() : '未命名';
      var note = typeof item.note === 'string' ? item.note : '';
      var dueDate = item.dueDate || '';
      var done = item.done === true;
      var priority = ['high', 'low'].indexOf(item.priority) >= 0 ? item.priority : 'medium';
      var pOpt = PRIORITIES.filter(function (p) { return p.key === priority; })[0];
      return {
        id: String(item.id), title: title, note: note, dueDate: dueDate, done: done,
        overdue: dueDate !== '' && !done && dueDate < todayText(),
        dueText: dueDate === '' ? '' : (dueDate < todayText() ? ((done ? '截止 ' : '已逾期 · ') + shortDate(dueDate)) : (dueDate === todayText() ? (done ? '今天截止' : '今天到期') : '截止 ' + shortDate(dueDate))),
        priority: priority, priorityText: pOpt ? pOpt.text : '中优先级',
        category: item.category || '其他', updatedAt: item.updatedAt || 0,
      };
    }
    function compare(a, b) {
      if (state.sort === 'due') {
        if (a.dueDate !== b.dueDate) { if (!a.dueDate) return 1; if (!b.dueDate) return -1; return a.dueDate < b.dueDate ? -1 : 1; }
      }
      if (state.sort === 'priority') { var r = (PRIORITY_RANK[b.priority] || 2) - (PRIORITY_RANK[a.priority] || 2); if (r !== 0) return r; }
      return (b.updatedAt || 0) - (a.updatedAt || 0);
    }
    function visibleItems() {
      var kw = state.keyword.toLowerCase();
      return state.items.filter(function (it) {
        if (state.filter === 'active' && it.done) return false;
        if (state.filter === 'done' && !it.done) return false;
        if (!kw) return true;
        return ((it.title + ' ' + it.note + ' ' + it.category).toLowerCase()).indexOf(kw) !== -1;
      }).sort(compare);
    }
    function render() {
      var list = visibleItems();
      var doneCount = state.items.filter(function (i) { return i.done; }).length;
      var overdueCount = state.items.filter(function (i) { return i.overdue; }).length;
      $('#td-summary').textContent = '共 ' + state.items.length + ' 项 · 已完成 ' + doneCount + ' 项' + (overdueCount ? ' · 逾期 ' + overdueCount + ' 项' : '');
      $('#td-stats').innerHTML = '<div class="kv"><span>全部</span><code>' + state.items.length + '</code></div>'
        + '<div class="kv"><span>已完成</span><code>' + doneCount + '</code></div>'
        + '<div class="kv"><span>待完成</span><code>' + (state.items.length - doneCount) + '</code></div>'
        + '<div class="kv"><span>逾期</span><code class="danger">' + overdueCount + '</code></div>';
      if (!list.length) {
        $('#td-list').innerHTML = '<div class="empty-state">' + (state.items.length ? '没有符合条件的待办' : '还没有待办，点右上角「新增待办」开始') + '</div>';
        return;
      }
      $('#td-list').innerHTML = list.map(function (it) {
        return '<div class="todo-item' + (it.done ? ' done' : '') + (it.overdue ? ' overdue' : '') + '">'
          + '<button class="todo-check" data-toggle="' + it.id + '" type="button">' + (it.done ? '✓' : '') + '</button>'
          + '<div class="todo-body"><div class="todo-title">' + esc(it.title) + '</div>'
          + (it.note ? '<div class="todo-note">' + esc(it.note) + '</div>' : '')
          + '<div class="todo-tags"><span class="tag-pri pri-' + it.priority + '">' + it.priorityText + '</span>'
          + '<span class="tag-cat">' + esc(it.category) + '</span>'
          + (it.dueText ? '<span class="tag-due' + (it.overdue ? ' is-overdue' : '') + '">' + it.dueText + '</span>' : '') + '</div></div>'
          + '<div class="todo-ops"><button class="mini-copy" data-edit="' + it.id + '" type="button">编辑</button>'
          + '<button class="mini-copy danger" data-del="' + it.id + '" type="button">删除</button></div></div>';
      }).join('');
    }
    function load() {
      store.list().then(function (result) {
        if (result.error) { $('#td-list').innerHTML = '<div class="empty-state">加载失败：' + esc(result.error.message) + '</div>'; return; }
        state.items = (Array.isArray(result.data) ? result.data : []).map(mapViewItem);
        render();
      });
    }

    function renderFormChips() {
      $('#td-f-priority').innerHTML = PRIORITIES.map(function (p) { return '<button class="chip' + (p.key === state.formPriority ? ' active' : '') + '" data-pri="' + p.key + '" type="button">' + p.label + '</button>'; }).join('');
      $('#td-f-category').innerHTML = CATEGORIES.map(function (c) { return '<button class="chip' + (c === state.formCategory ? ' active' : '') + '" data-cat="' + c + '" type="button">' + c + '</button>'; }).join('');
    }
    function openModal(item) {
      state.editingId = item ? item.id : '';
      $('#td-modalTitle').textContent = item ? '编辑待办' : '新增待办';
      $('#td-f-title').value = item ? item.title : '';
      $('#td-f-note').value = item ? item.note : '';
      $('#td-f-due').value = item ? (item.dueDate || '') : '';
      state.formPriority = item ? item.priority : 'medium';
      state.formCategory = item ? item.category : '其他';
      $('#td-f-error').textContent = '';
      renderFormChips();
      $('#td-modal').hidden = false;
    }
    function closeModal() { $('#td-modal').hidden = true; }
    function save() {
      var title = $('#td-f-title').value.trim();
      if (!title) { $('#td-f-error').textContent = '请填写待办标题'; return; }
      var payload = { title: title, note: $('#td-f-note').value, dueDate: $('#td-f-due').value, priority: state.formPriority, category: state.formCategory };
      var req = state.editingId ? store.update(state.editingId, payload) : store.create(payload);
      req.then(function (result) {
        if (result.error) { $('#td-f-error').textContent = result.error.message || '保存失败'; return; }
        closeModal(); load();
        if (global.App && global.App.refreshOverview) global.App.refreshOverview();
      });
    }

    // 事件
    $('#td-search').addEventListener('input', function (e) { state.keyword = e.target.value; render(); });
    root.querySelector('#td-filters').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-filter]'); if (!btn) return;
      state.filter = btn.getAttribute('data-filter');
      root.querySelectorAll('#td-filters .chip').forEach(function (b) { b.classList.toggle('active', b === btn); });
      render();
    });
    $('#td-sort').addEventListener('change', function (e) { state.sort = e.target.value; render(); });
    root.querySelector('#td-add').addEventListener('click', function () { openModal(null); });
    $('#td-list').addEventListener('click', function (e) {
      var toggle = e.target.closest('[data-toggle]');
      if (toggle) {
        var id = toggle.getAttribute('data-toggle');
        var item = state.items.filter(function (i) { return i.id === id; })[0];
        if (!item) return;
        store.update(id, { done: !item.done }).then(function (r) { if (!r.error) { load(); if (global.App.refreshOverview) global.App.refreshOverview(); } });
        return;
      }
      var edit = e.target.closest('[data-edit]');
      if (edit) {
        var eid = edit.getAttribute('data-edit');
        var it = state.items.filter(function (i) { return i.id === eid; })[0];
        if (it) openModal(it);
        return;
      }
      var del = e.target.closest('[data-del]');
      if (del) {
        var did = del.getAttribute('data-del');
        if (global.confirm('确定删除这条待办吗？删除后不可恢复。')) {
          store.remove(did).then(function (r) { if (!r.error) { load(); if (global.App.refreshOverview) global.App.refreshOverview(); } else global.App.toast('删除失败'); });
        }
      }
    });
    root.querySelector('#td-close').addEventListener('click', closeModal);
    root.querySelector('#td-cancel').addEventListener('click', closeModal);
    root.querySelector('#td-save').addEventListener('click', save);
    root.querySelector('#td-f-dueClear').addEventListener('click', function () { $('#td-f-due').value = ''; });
    $('#td-f-priority').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-pri]'); if (!btn) return;
      state.formPriority = btn.getAttribute('data-pri'); renderFormChips();
    });
    $('#td-f-category').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-cat]'); if (!btn) return;
      state.formCategory = btn.getAttribute('data-cat'); renderFormChips();
    });
    $('#td-modal').addEventListener('click', function (e) { if (e.target === $('#td-modal')) closeModal(); });

    load();
  }

  global.Tools = global.Tools || {};
  global.Tools.todo = { mount: mount };
})(window);
