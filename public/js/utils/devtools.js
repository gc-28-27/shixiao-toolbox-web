/* ============================================================
   开发者工具纯函数库
   从小程序 utils/devtools.js 移植：JSON 格式化 / Base64/Base58/URL 编解码 / UUID / 时间戳。
   全部本地实现，不依赖第三方库、不联网。挂到 window.DevTools。
   ============================================================ */
(function (global) {
  'use strict';

  var BASE58_ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
  var B64_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

  // ---------- UTF-8 ----------
  function utf8Encode(str) {
    var bytes = [];
    for (var i = 0; i < str.length; i += 1) {
      var code = str.charCodeAt(i);
      if (code < 0x80) {
        bytes.push(code);
      } else if (code < 0x800) {
        bytes.push(0xC0 | (code >> 6), 0x80 | (code & 0x3F));
      } else if (code >= 0xD800 && code <= 0xDBFF && i + 1 < str.length) {
        var low = str.charCodeAt(i + 1);
        if (low >= 0xDC00 && low <= 0xDFFF) {
          i += 1;
          code = 0x10000 + ((code - 0xD800) << 10) + (low - 0xDC00);
          bytes.push(0xF0 | (code >> 18), 0x80 | ((code >> 12) & 0x3F),
            0x80 | ((code >> 6) & 0x3F), 0x80 | (code & 0x3F));
        } else {
          bytes.push(0xE0 | (code >> 12), 0x80 | ((code >> 6) & 0x3F), 0x80 | (code & 0x3F));
        }
      } else {
        bytes.push(0xE0 | (code >> 12), 0x80 | ((code >> 6) & 0x3F), 0x80 | (code & 0x3F));
      }
    }
    return bytes;
  }

  function utf8Decode(bytes) {
    var out = '';
    for (var i = 0; i < bytes.length; i += 1) {
      var b = bytes[i];
      if (b < 0x80) { out += String.fromCharCode(b); continue; }
      var code, extra;
      if ((b & 0xE0) === 0xC0) { code = b & 0x1F; extra = 1; }
      else if ((b & 0xF0) === 0xE0) { code = b & 0x0F; extra = 2; }
      else if ((b & 0xF8) === 0xF0) { code = b & 0x07; extra = 3; }
      else { throw new Error('无效的 UTF-8 字节'); }
      if (i + extra >= bytes.length) throw new Error('UTF-8 序列不完整');
      for (var j = 1; j <= extra; j += 1) {
        var next = bytes[i + j];
        if ((next & 0xC0) !== 0x80) throw new Error('无效的 UTF-8 字节');
        code = (code << 6) | (next & 0x3F);
      }
      i += extra;
      if (code <= 0xFFFF) {
        out += String.fromCharCode(code);
      } else {
        code -= 0x10000;
        out += String.fromCharCode(0xD800 | (code >> 10), 0xDC00 | (code & 0x3FF));
      }
    }
    return out;
  }

  // ---------- JSON ----------
  function sortKeysDeep(value) {
    if (Array.isArray(value)) return value.map(sortKeysDeep);
    if (value && typeof value === 'object') {
      var result = {};
      Object.keys(value).sort().forEach(function (key) { result[key] = sortKeysDeep(value[key]); });
      return result;
    }
    return value;
  }

  function formatJson(text, indent, sortKeys) {
    try {
      var parsed = JSON.parse(text);
      var value = sortKeys ? sortKeysDeep(parsed) : parsed;
      return { ok: true, text: JSON.stringify(value, null, indent || 2) };
    } catch (error) { return { ok: false, error: error.message }; }
  }

  function compactJson(text) {
    try { return { ok: true, text: JSON.stringify(JSON.parse(text)) }; }
    catch (error) { return { ok: false, error: error.message }; }
  }

  function validateJson(text) {
    try {
      var value = JSON.parse(text);
      var type = Array.isArray(value) ? '数组' : value === null ? 'null' : typeof value;
      return { ok: true, type: type };
    } catch (error) { return { ok: false, error: error.message }; }
  }

  // ---------- Base64 ----------
  function base64Encode(text) {
    var bytes = utf8Encode(String(text || ''));
    var out = '';
    for (var i = 0; i < bytes.length; i += 3) {
      var b0 = bytes[i], b1 = bytes[i + 1], b2 = bytes[i + 2];
      out += B64_ALPHABET[b0 >> 2];
      out += B64_ALPHABET[((b0 & 0x03) << 4) | ((b1 === undefined ? 0 : b1) >> 4)];
      out += b1 === undefined ? '=' : B64_ALPHABET[((b1 & 0x0F) << 2) | ((b2 === undefined ? 0 : b2) >> 6)];
      out += b2 === undefined ? '=' : B64_ALPHABET[b2 & 0x3F];
    }
    return out;
  }

  function base64Decode(text) {
    var clean = String(text || '').replace(/[\s\r\n]/g, '');
    if (clean.length === 0) return '';
    if (clean.length % 4 !== 0) throw new Error('Base64 长度必须是 4 的倍数');
    var bytes = [];
    for (var i = 0; i < clean.length; i += 4) {
      var chunk = clean.substr(i, 4);
      var pads = (chunk.match(/=/g) || []).length;
      if (pads > 0 && i !== clean.length - 4) throw new Error('填充符 = 只能出现在末尾');
      var values = [];
      for (var j = 0; j < 4; j += 1) {
        var ch = chunk.charAt(j);
        if (ch === '=') { values.push(-1); continue; }
        var index = B64_ALPHABET.indexOf(ch);
        if (index < 0) throw new Error('包含非法 Base64 字符：' + ch);
        values.push(index);
      }
      bytes.push((values[0] << 2) | (values[1] >> 4));
      if (pads < 2) bytes.push(((values[1] & 0x0F) << 4) | (values[2] >> 2));
      if (pads < 1) bytes.push(((values[2] & 0x03) << 6) | values[3]);
    }
    return utf8Decode(bytes);
  }

  // ---------- Base58 ----------
  function base58Encode(text) {
    var bytes = utf8Encode(String(text || ''));
    if (bytes.length === 0) return '';
    var zeros = 0;
    while (zeros < bytes.length && bytes[zeros] === 0) zeros += 1;
    if (zeros === bytes.length) return new Array(zeros + 1).join('1');
    var digits = [0];
    for (var i = zeros; i < bytes.length; i += 1) {
      var carry = bytes[i];
      for (var j = 0; j < digits.length; j += 1) {
        carry += digits[j] * 256;
        digits[j] = carry % 58;
        carry = Math.floor(carry / 58);
      }
      while (carry > 0) { digits.push(carry % 58); carry = Math.floor(carry / 58); }
    }
    var out = '';
    for (var z = 0; z < zeros; z += 1) out += '1';
    for (var k = digits.length - 1; k >= 0; k -= 1) out += BASE58_ALPHABET[digits[k]];
    return out;
  }

  function base58Decode(text) {
    var input = String(text || '');
    if (input.length === 0) return '';
    var bytes = [0];
    for (var i = 0; i < input.length; i += 1) {
      var index = BASE58_ALPHABET.indexOf(input.charAt(i));
      if (index < 0) throw new Error('包含非法 Base58 字符：' + input.charAt(i));
      var carry = index;
      for (var j = 0; j < bytes.length; j += 1) {
        carry += bytes[j] * 58;
        bytes[j] = carry & 0xFF;
        carry = Math.floor(carry / 256);
      }
      while (carry > 0) { bytes.push(carry & 0xFF); carry = Math.floor(carry / 256); }
    }
    var zeros = 0;
    while (zeros < input.length && input.charAt(zeros) === '1') zeros += 1;
    var reversed = bytes.slice().reverse();
    if (reversed.length > 1 && reversed[0] === 0) reversed.shift();
    var result = [], r = 0;
    for (r = 0; r < zeros; r += 1) result.push(0);
    for (var m = 0; m < reversed.length; m += 1) result.push(reversed[m]);
    return utf8Decode(result);
  }

  // ---------- URL ----------
  function urlEncode(text) { return encodeURIComponent(String(text || '')); }
  function urlDecode(text) {
    try { return decodeURIComponent(String(text || '')); }
    catch (error) { throw new Error('URL 编码不合法'); }
  }

  var CODEC_TYPES = [
    { key: 'base64', label: 'Base64' },
    { key: 'base58', label: 'Base58' },
    { key: 'url', label: 'URL' },
  ];

  function encodeText(type, text) {
    if (type === 'base64') return base64Encode(text);
    if (type === 'base58') return base58Encode(text);
    if (type === 'url') return urlEncode(text);
    throw new Error('未知编码类型');
  }
  function decodeText(type, text) {
    if (type === 'base64') return base64Decode(text);
    if (type === 'base58') return base58Decode(text);
    if (type === 'url') return urlDecode(text);
    throw new Error('未知编码类型');
  }

  // ---------- UUID ----------
  function uuidv4(count, format) {
    var size = Math.max(1, Math.min(50, Number(count) || 1));
    var list = [];
    for (var i = 0; i < size; i += 1) {
      var hex = [];
      for (var j = 0; j < 32; j += 1) hex.push(Math.floor(Math.random() * 16).toString(16));
      hex[12] = '4';
      hex[16] = ((parseInt(hex[16], 16) & 0x03) | 0x08).toString(16);
      var value = hex.join('');
      if (format !== 'plain') {
        value = value.slice(0, 8) + '-' + value.slice(8, 12) + '-' + value.slice(12, 16)
          + '-' + value.slice(16, 20) + '-' + value.slice(20);
      }
      if (format === 'upper') value = value.toUpperCase();
      list.push(value);
    }
    return list;
  }

  // ---------- 时间戳 ----------
  function padNumber(value) { return value < 10 ? '0' + String(value) : String(value); }
  function formatLocalDate(date) {
    return date.getFullYear() + '-' + padNumber(date.getMonth() + 1) + '-' + padNumber(date.getDate())
      + ' ' + padNumber(date.getHours()) + ':' + padNumber(date.getMinutes()) + ':' + padNumber(date.getSeconds());
  }
  function formatUtcDate(date) {
    return date.getUTCFullYear() + '-' + padNumber(date.getUTCMonth() + 1) + '-' + padNumber(date.getUTCDate())
      + ' ' + padNumber(date.getUTCHours()) + ':' + padNumber(date.getUTCMinutes()) + ':' + padNumber(date.getUTCSeconds());
  }
  function timestampToDate(input, unit) {
    var number = Number(input);
    if (input === '' || input === null || input === undefined || !isFinite(number)) {
      throw new Error('请输入有效的时间戳');
    }
    var millis = unit === 's' ? number * 1000 : number;
    var date = new Date(millis);
    if (isNaN(date.getTime())) throw new Error('时间戳超出可表示范围');
    return { local: formatLocalDate(date), utc: formatUtcDate(date), iso: date.toISOString() };
  }
  function dateToTimestamp(input) {
    var text = String(input || '').trim();
    if (!text) throw new Error('请输入日期');
    var normalized = text.replace(/-/g, '/').replace('T', ' ');
    var date = new Date(normalized);
    if (isNaN(date.getTime())) throw new Error('日期格式不正确');
    return { seconds: Math.floor(date.getTime() / 1000), millis: date.getTime() };
  }

  global.DevTools = {
    formatJson: formatJson, compactJson: compactJson, validateJson: validateJson,
    base64Encode: base64Encode, base64Decode: base64Decode,
    base58Encode: base58Encode, base58Decode: base58Decode,
    urlEncode: urlEncode, urlDecode: urlDecode,
    CODEC_TYPES: CODEC_TYPES, encodeText: encodeText, decodeText: decodeText,
    uuidv4: uuidv4, timestampToDate: timestampToDate, dateToTimestamp: dateToTimestamp,
  };
})(window);
