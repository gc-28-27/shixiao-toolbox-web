/* ============================================================
   本地存储数据层
   对应小程序 utils/item-store.js，把 wx.getStorageSync 换成 localStorage。
   四个方法 list / create / update / remove 都返回 { data, error }，不 throw。
   ============================================================ */
(function (global) {
  'use strict';

  var NOT_FOUND = {
    code: 'NOT_FOUND',
    message: '没有保存成功，这条记录可能已被删除',
  };
  var INVALID_ID = { code: 'INVALID_ID', message: '缺少记录 id' };
  var INVALID_PAYLOAD = { code: 'INVALID_PAYLOAD', message: '没有可提交的字段' };

  var idCounter = 0;

  function createLocalItemStore(options) {
    // 兼容两种传法：createLocalItemStore('key') 与 createLocalItemStore({ storageKey: 'key' })
    // 小程序版 item-store 用对象传法，Web 早期代码两种都出现过，这里统一兼容。
    var storageKey = typeof options === 'string' ? options : (options && options.storageKey);
    if (typeof storageKey !== 'string' || storageKey.trim() === '') {
      throw new TypeError('storageKey 不能为空');
    }

    return {
      list: function () {
        return resolveSafe(function () {
          return { data: readItems(storageKey), error: null };
        });
      },
      create: function (payload) {
        return resolveSafe(function () {
          var writable = toCreateRow(payload);
          if (!hasWritableFields(writable)) {
            return { data: null, error: INVALID_PAYLOAD };
          }
          var now = Date.now();
          var item = {
            id: createItemId(now),
            title: writable.title,
            note: writable.note,
            done: writable.done,
            dueDate: writable.dueDate || '',
            priority: writable.priority || 'medium',
            category: writable.category || '其他',
            createdAt: now,
            updatedAt: now,
          };
          var items = readItems(storageKey);
          items.unshift(item);
          writeItems(storageKey, items);
          return { data: item, error: null };
        });
      },
      update: function (id, patch) {
        if (isInvalidId(id)) {
          return Promise.resolve({ data: null, error: INVALID_ID });
        }
        return resolveSafe(function () {
          var writable = toUpdateRow(patch);
          if (!hasWritableFields(writable)) {
            return { data: null, error: INVALID_PAYLOAD };
          }
          var items = readItems(storageKey);
          var index = findIndexById(items, String(id));
          if (index === -1) {
            return { data: null, error: NOT_FOUND };
          }
          var current = items[index];
          var next = {
            id: current.id,
            title: writable.title === undefined ? current.title : writable.title,
            note: writable.note === undefined ? current.note : writable.note,
            done: writable.done === undefined ? current.done : writable.done,
            dueDate: writable.dueDate === undefined ? (current.dueDate || '') : writable.dueDate,
            priority: writable.priority === undefined ? (current.priority || 'medium') : writable.priority,
            category: writable.category === undefined ? (current.category || '其他') : writable.category,
            createdAt: current.createdAt,
            updatedAt: Date.now(),
          };
          items[index] = next;
          writeItems(storageKey, items);
          return { data: next, error: null };
        });
      },
      remove: function (id) {
        if (isInvalidId(id)) {
          return Promise.resolve({ data: null, error: INVALID_ID });
        }
        return resolveSafe(function () {
          var itemId = String(id);
          var items = readItems(storageKey);
          var filtered = items.filter(function (item) { return item.id !== itemId; });
          var removed = items.length - filtered.length;
          if (removed === 0) {
            return { data: null, error: NOT_FOUND };
          }
          writeItems(storageKey, filtered);
          return { data: { removed: removed }, error: null };
        });
      },
    };
  }

  function resolveSafe(executor) {
    return Promise.resolve().then(executor).catch(function (error) {
      var message = error && typeof error === 'object' && typeof error.message === 'string'
        ? error.message : '';
      return { data: null, error: { code: 'CLIENT_EXCEPTION', message: message } };
    });
  }

  function hasWritableFields(payload) {
    return payload !== null && typeof payload === 'object' && !Array.isArray(payload)
      && Object.keys(payload).length > 0;
  }

  function toCreateRow(payload) {
    var source = isPlainObject(payload) ? payload : {};
    var title = normalizeTitle(source.title);
    if (title === '') {
      return {};
    }
    return withExtraFields(source, {
      title: title,
      note: typeof source.note === 'string' ? source.note.trim() : '',
      done: source.done === true,
    });
  }

  function toUpdateRow(patch) {
    var source = isPlainObject(patch) ? patch : {};
    var row = {};
    if (Object.prototype.hasOwnProperty.call(source, 'title')) {
      var title = normalizeTitle(source.title);
      if (title !== '') {
        row.title = title;
      }
    }
    if (Object.prototype.hasOwnProperty.call(source, 'note') && typeof source.note === 'string') {
      row.note = source.note.trim();
    }
    if (Object.prototype.hasOwnProperty.call(source, 'done') && typeof source.done === 'boolean') {
      row.done = source.done;
    }
    return withExtraFields(source, row);
  }

  function withExtraFields(source, row) {
    var target = row || {};
    if (Object.prototype.hasOwnProperty.call(source, 'dueDate')) {
      target.dueDate = normalizeDueDate(source.dueDate);
    }
    if (Object.prototype.hasOwnProperty.call(source, 'priority')) {
      target.priority = normalizePriority(source.priority);
    }
    if (Object.prototype.hasOwnProperty.call(source, 'category')) {
      target.category = normalizeCategory(source.category);
    }
    return target;
  }

  function normalizeDueDate(value) {
    return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : '';
  }
  function normalizePriority(value) {
    return value === 'high' || value === 'low' || value === 'medium' ? value : 'medium';
  }
  function normalizeCategory(value) {
    if (typeof value !== 'string') return '其他';
    var trimmed = value.trim().slice(0, 12);
    return trimmed === '' ? '其他' : trimmed;
  }
  function normalizeTitle(value) {
    return typeof value === 'string' ? value.trim() : '';
  }
  function isPlainObject(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
  }
  function isInvalidId(id) {
    if (typeof id === 'string') return id.trim() === '';
    if (typeof id === 'number') return !Number.isFinite(id);
    return true;
  }

  function readItems(storageKey) {
    var value;
    try {
      value = JSON.parse(global.localStorage.getItem(storageKey) || 'null');
    } catch (e) {
      return [];
    }
    if (!Array.isArray(value)) return [];
    return value.filter(isStoredItem)
      .sort(function (a, b) { return b.updatedAt - a.updatedAt; })
      .map(function (item) {
        return {
          id: String(item.id),
          title: item.title,
          note: item.note,
          done: item.done === true,
          dueDate: normalizeDueDate(item.dueDate),
          priority: normalizePriority(item.priority),
          category: normalizeCategory(item.category),
          createdAt: item.createdAt,
          updatedAt: item.updatedAt,
        };
      });
  }

  function writeItems(storageKey, items) {
    global.localStorage.setItem(storageKey, JSON.stringify(items));
  }

  function findIndexById(items, itemId) {
    for (var i = 0; i < items.length; i += 1) {
      if (items[i].id === itemId) return i;
    }
    return -1;
  }

  function createItemId(timestamp) {
    idCounter = (idCounter + 1) % 1000000;
    return String(timestamp) + '-' + String(idCounter);
  }

  function isStoredItem(item) {
    return item !== null && typeof item === 'object'
      && (typeof item.id === 'string' || typeof item.id === 'number')
      && typeof item.title === 'string'
      && typeof item.note === 'string'
      && typeof item.createdAt === 'number'
      && typeof item.updatedAt === 'number';
  }

  global.Storage = {
    createLocalItemStore: createLocalItemStore,
  };
})(window);
