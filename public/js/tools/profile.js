/* ============================================================
   我的
   逻辑对齐小程序 pages/profile/profile.js：昵称/简介本地保存、关于、清空待办/打卡数据。
   ============================================================ */
(function (global) {
  'use strict';

  var PROFILE_KEY = 'toolbox-profile';
  var TODO_KEY = 'toolbox-todo-list';
  var CHECKIN_KEY = 'toolbox-checkin-list';

  var tpl = [
    '<div class="tool-header"><a href="#/" class="back-link">← 返回工具箱</a>',
    '<h1>我的</h1><p>个人资料与常用入口，全部保存在本地</p></div>',
    '<div class="profile-wrap">',
    '  <div class="cardhv profile-card">',
    '    <div class="profile-avatar" id="pf-avatar">?</div>',
    '    <div class="profile-info"><h2 id="pf-nick">未设置昵称</h2><p id="pf-intro">这个人很低调，还没有留下简介</p></div>',
    '    <button class="btn-soft" id="pf-edit" type="button">编辑资料</button>',
    '  </div>',
    '  <div class="cardhv profile-menu"><h3>通用</h3>',
    '    <button class="menu-row" id="pf-about" type="button"><span>关于拾效工具箱</span><em>›</em></button>',
    '  </div>',
    '  <div class="cardhv profile-menu"><h3>数据管理</h3>',
    '    <button class="menu-row" data-clear="todo" type="button"><span>清空待办数据</span><em>›</em></button>',
    '    <button class="menu-row" data-clear="checkin" type="button"><span>清空打卡数据</span><em>›</em></button>',
    '    <p class="tips-muted">清空后不可恢复。数据仅保存在当前浏览器。</p>',
    '  </div>',
    '</div>',
    '<div class="modal-mask" id="pf-modal" hidden><div class="modal modal-sm">',
    '  <div class="modal-head"><h3>编辑个人资料</h3><button class="modal-x" id="pf-close" type="button">×</button></div>',
    '  <div class="modal-body">',
    '    <div class="conv-field"><label>昵称</label><input type="text" id="pf-f-nick" placeholder="怎么称呼你"></div>',
    '    <div class="conv-field"><label>简介</label><textarea id="pf-f-intro" rows="3" placeholder="一句话介绍自己"></textarea></div>',
    '  </div>',
    '  <div class="modal-foot"><button class="btn-ghost" id="pf-cancel" type="button">取消</button><button class="btn-primary" id="pf-save" type="button">保存</button></div>',
    '</div></div>',
    '<div class="modal-mask" id="pf-aboutModal" hidden><div class="modal modal-sm">',
    '  <div class="modal-head"><h3>关于拾效工具箱</h3><button class="modal-x" id="pf-aboutClose" type="button">×</button></div>',
    '  <div class="modal-body about-body"><div class="about-logo">拾效</div><h3>拾效工具箱 · Web 版</h3><p class="about-ver">v0.4.0</p>',
    '    <p>一个纯本地、无广告的效率工具集。所有数据都保存在你的浏览器本地，不上传、不追踪、免登录。</p>',
    '    <p>由微信小程序版迁移而来，为电脑和浏览器重新设计。</p></div>',
    '  <div class="modal-foot"><button class="btn-primary" id="pf-aboutOk" type="button">知道了</button></div>',
    '</div></div>',
  ].join('');

  function mount(root) {
    root.innerHTML = tpl;
    var $ = function (id) { return root.querySelector(id); };
    function load() {
      var p = { nickname: '', intro: '' };
      try { var s = JSON.parse(global.localStorage.getItem(PROFILE_KEY) || 'null'); if (s && typeof s === 'object' && !Array.isArray(s)) p = s; } catch (e) {}
      apply(p);
    }
    function apply(p) {
      var nick = typeof p.nickname === 'string' ? p.nickname.trim() : '';
      var intro = typeof p.intro === 'string' ? p.intro.trim() : '';
      $('#pf-nick').textContent = nick || '未设置昵称';
      $('#pf-intro').textContent = intro || '这个人很低调，还没有留下简介';
      $('#pf-avatar').textContent = nick ? Array.from(nick)[0] : '?';
    }
    function openEditor() {
      var p = { nickname: '', intro: '' };
      try { var s = JSON.parse(global.localStorage.getItem(PROFILE_KEY) || 'null'); if (s && typeof s === 'object') p = s; } catch (e) {}
      $('#pf-f-nick').value = p.nickname || '';
      $('#pf-f-intro').value = p.intro || '';
      $('#pf-modal').hidden = false;
    }
    function save() {
      var p = { nickname: $('#pf-f-nick').value.trim(), intro: $('#pf-f-intro').value.trim() };
      try { global.localStorage.setItem(PROFILE_KEY, JSON.stringify(p)); } catch (e) {}
      $('#pf-modal').hidden = true;
      apply(p);
      global.App.toast('保存成功');
    }
    function clearData(key, label) {
      if (!global.confirm('将清空所有' + label + '数据，且不可恢复。确定继续吗？')) return;
      try { global.localStorage.removeItem(key); } catch (e) {}
      global.App.toast('已清空' + label + '数据');
      if (global.App.refreshOverview) global.App.refreshOverview();
    }

    root.querySelector('#pf-edit').addEventListener('click', openEditor);
    root.querySelector('#pf-close').addEventListener('click', function () { $('#pf-modal').hidden = true; });
    root.querySelector('#pf-cancel').addEventListener('click', function () { $('#pf-modal').hidden = true; });
    root.querySelector('#pf-save').addEventListener('click', save);
    $('#pf-modal').addEventListener('click', function (e) { if (e.target === $('#pf-modal')) $('#pf-modal').hidden = true; });
    root.querySelector('#pf-about').addEventListener('click', function () { $('#pf-aboutModal').hidden = false; });
    root.querySelector('#pf-aboutClose').addEventListener('click', function () { $('#pf-aboutModal').hidden = true; });
    root.querySelector('#pf-aboutOk').addEventListener('click', function () { $('#pf-aboutModal').hidden = true; });
    $('#pf-aboutModal').addEventListener('click', function (e) { if (e.target === $('#pf-aboutModal')) $('#pf-aboutModal').hidden = true; });
    root.querySelectorAll('[data-clear]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var key = btn.getAttribute('data-clear');
        clearData(key === 'todo' ? TODO_KEY : CHECKIN_KEY, key === 'todo' ? '待办' : '打卡');
      });
    });

    load();
  }

  global.Tools = global.Tools || {};
  global.Tools.profile = { mount: mount };
})(window);
