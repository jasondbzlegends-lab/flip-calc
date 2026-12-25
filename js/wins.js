(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FlipWins = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function whoApi() {
    if (typeof module === 'object' && module.exports) return require('./who.js');
    return (typeof globalThis !== 'undefined' && globalThis.FlipWho) || null;
  }

  function buyerOf(value) {
    var Who = whoApi();
    var name = Who ? Who.normalizeWho(value, 'Jason') : String(value || '').trim();
    return name === 'Sun' ? 'Sun' : 'Jason';
  }

  function normalizeWin(raw) {
    raw = raw || {};
    return {
      ts: raw.ts || new Date().toISOString(),
      buyer: buyerOf(raw.buyer),
      player: String(raw.player || ''),
      card: String(raw.card || ''),
      bidUSD: Number(raw.bidUSD) || 0,
      shipUSD: raw.shipUSD == null || raw.shipUSD === '' ? 2.72 : Number(raw.shipUSD),
      feePct: 5,
      itemId: String(raw.itemId || ''),
      notes: String(raw.notes || ''),
      imported: false
    };
  }

  function parseWins(raw) {
    var data = raw;
    if (typeof raw === 'string') {
      try { data = JSON.parse(raw); }
      catch (e) { return []; }
    }
    if (!Array.isArray(data)) return [];
    return data.map(normalizeWin);
  }

  function landedAud(win, fx, intlUsd) {
    var rate = Number(fx) || 1.5206;
    var intl = intlUsd == null || intlUsd === '' ? 1.75 : Number(intlUsd);
    if (!Number.isFinite(intl) || intl < 0) intl = 1.75;
    return ((Number(win.bidUSD) + Number(win.shipUSD)) * 1.05 + intl) * rate;
  }

  return { normalizeWin: normalizeWin, parseWins: parseWins, landedAud: landedAud };
});
