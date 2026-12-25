/**
 * Private feed helpers. No gist ID lives in this file.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.FlipFeed = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function parseCsv(text) {
    var rows = [];
    var row = [];
    var field = '';
    var quoted = false;
    var src = String(text || '').replace(/^\uFEFF/, '');
    for (var i = 0; i < src.length; i++) {
      var ch = src.charAt(i);
      if (quoted) {
        if (ch === '"') {
          if (src.charAt(i + 1) === '"') {
            field += '"';
            i += 1;
          } else {
            quoted = false;
          }
        } else {
          field += ch;
        }
      } else if (ch === '"') {
        quoted = true;
      } else if (ch === ',') {
        row.push(field);
        field = '';
      } else if (ch === '\n') {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
      } else if (ch !== '\r') {
        field += ch;
      }
    }
    if (field.length || row.length) {
      row.push(field);
      rows.push(row);
    }
    return rows.filter(function (r) {
      return r.some(function (cell) { return String(cell).trim() !== ''; });
    });
  }

  function rowsToObjects(rows) {
    if (!rows.length) return [];
    var headers = rows[0].map(function (h) { return String(h).trim(); });
    return rows.slice(1).map(function (row) {
      var obj = {};
      headers.forEach(function (header, i) {
        obj[header] = row[i] == null ? '' : String(row[i]).trim();
      });
      return obj;
    });
  }

  function looksLikeHtml(text) {
    var s = String(text || '').trim().slice(0, 200).toLowerCase();
    return s.indexOf('<!doctype') === 0 || s.indexOf('<html') === 0 || s.indexOf('<head') === 0;
  }

  function cleanKey(value) {
    var key = String(value || '').trim().toLowerCase();
    if (!/^[0-9a-f]{32}$/.test(key)) return '';
    return key;
  }

  function isLegacySheetKey(value) {
    return /^[A-Za-z0-9_-]{44}$/.test(String(value || '').trim());
  }

  function feedFile(name) {
    var text = String(name || '').toLowerCase();
    if (text.indexOf('alert') !== -1) return 'alerts.json';
    if (text.indexOf('win') !== -1) return 'wins.json';
    if (text.indexOf('scan') !== -1) return 'scan.json';
    if (text === 'bids' || text === 'bids.json' || text.indexOf('bids') !== -1) return 'bids.json';
    if (text.indexOf('deal') !== -1) return 'deals.csv';
    return 'forsale.csv';
  }

  function feedUrl(key, name, bust) {
    var stamp = bust == null ? Date.now() : bust;
    return 'https://gist.githubusercontent.com/jasondbzlegends-lab/' + encodeURIComponent(key) +
      '/raw/' + feedFile(name) + '?t=' + encodeURIComponent(stamp);
  }

  function num(value) {
    var n = parseFloat(String(value || '').replace(/[^0-9.-]/g, ''));
    return Number.isFinite(n) ? n : null;
  }

  function haggleVerdict(offer, floor, haggleTo, smallLossOk) {
    var bid = num(offer);
    var low = num(floor);
    var mid = num(haggleTo);
    if (bid == null || low == null || mid == null) return null;
    if (bid < low) return { verdict: 'DECLINE', counter: null, smallLoss: false };
    if (smallLossOk && bid < mid) return { verdict: 'ACCEPT', counter: null, smallLoss: true };
    if (bid >= mid) return { verdict: 'ACCEPT', counter: null, smallLoss: false };
    return { verdict: 'COUNTER', counter: (low + mid) / 2, smallLoss: false };
  }

  function notesFlags(notes) {
    var text = String(notes || '').toUpperCase();
    return {
      unverified: text.indexOf('UNVERIFIED') !== -1,
      underCost: text.indexOf('UNDER COST') !== -1,
      dead: text.indexOf('DEAD 30+D') !== -1,
      aboveMarket: text.indexOf('ABOVE MARKET') !== -1,
      smallLossOk: text.indexOf('SMALL LOSS OK') !== -1
    };
  }

  return {
    parseCsv: parseCsv,
    rowsToObjects: rowsToObjects,
    looksLikeHtml: looksLikeHtml,
    cleanKey: cleanKey,
    isLegacySheetKey: isLegacySheetKey,
    feedUrl: feedUrl,
    num: num,
    haggleVerdict: haggleVerdict,
    notesFlags: notesFlags
  };
});
