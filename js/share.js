/**
 * Encode and decode a shared calculator state in the URL hash.
 * No server: the hash is the whole payload.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.FlipShare = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var TABS = { bid: true, show: true, sell: true };
  var PLATFORMS = { whatnot: true, ebay: true, facebook: true, cardshow: true, paypal: true };

  function cleanText(value, max) {
    var s = String(value == null ? '' : value).replace(/[\u0000-\u001f]/g, '').trim();
    if (s.length > max) s = s.slice(0, max);
    return s;
  }

  function cleanNum(value) {
    if (value === '' || value == null) return '';
    var n = typeof value === 'number' ? value : parseFloat(value);
    if (!Number.isFinite(n)) return '';
    return String(n);
  }

  function cleanPlatform(value) {
    return PLATFORMS[value] ? value : 'whatnot';
  }

  function encodeState(state) {
    if (!state || !TABS[state.tab]) return '';
    var p = new URLSearchParams();
    p.set('v', '1');
    p.set('tab', state.tab);
    var name = cleanText(state.cardName, 80);
    if (name) p.set('name', name);
    if (state.tab === 'sell') {
      if (cleanNum(state.paidAud) !== '') p.set('paid', cleanNum(state.paidAud));
      if (cleanNum(state.targetProfit) !== '') p.set('tp', cleanNum(state.targetProfit));
      if (cleanNum(state.targetRoi) !== '') p.set('roi', cleanNum(state.targetRoi));
    } else {
      ['c1', 'c2', 'c3'].forEach(function (key) {
        var n = cleanNum(state[key]);
        if (n !== '') p.set(key, n);
      });
      if (state.flawed) p.set('flaw', '1');
      p.set('plat', cleanPlatform(state.platform));
      if (cleanNum(state.sold30) !== '') p.set('sold', cleanNum(state.sold30));
      if (state.tab === 'bid') {
        if (cleanNum(state.bid) !== '') p.set('bid', cleanNum(state.bid));
        if (cleanNum(state.cards) !== '') p.set('cards', cleanNum(state.cards));
        if (cleanNum(state.parcel) !== '') p.set('parcel', cleanNum(state.parcel));
        if (cleanNum(state.parcelCards) !== '') p.set('pcards', cleanNum(state.parcelCards));
      } else if (cleanNum(state.ask) !== '') {
        p.set('ask', cleanNum(state.ask));
      }
    }
    if (cleanNum(state.result) !== '') p.set('res', cleanNum(state.result));
    return p.toString();
  }

  function decodeState(hash) {
    try {
      var raw = String(hash || '');
      if (raw.charAt(0) === '#') raw = raw.slice(1);
      if (!raw || raw.length > 1500) return null;
      var p = new URLSearchParams(raw);
      if (p.get('v') !== '1') return null;
      var tab = p.get('tab');
      if (!TABS[tab]) return null;
      var state = {
        v: 1,
        tab: tab,
        cardName: cleanText(p.get('name') || '', 80),
        result: cleanNum(p.get('res'))
      };
      if (tab === 'sell') {
        state.paidAud = cleanNum(p.get('paid'));
        state.targetProfit = cleanNum(p.get('tp'));
        state.targetRoi = cleanNum(p.get('roi'));
        if (state.paidAud === '') return null;
        return state;
      }
      state.c1 = cleanNum(p.get('c1'));
      state.c2 = cleanNum(p.get('c2'));
      state.c3 = cleanNum(p.get('c3'));
      if (state.c1 === '' && state.c2 === '' && state.c3 === '') return null;
      state.flawed = p.get('flaw') === '1';
      state.platform = cleanPlatform(p.get('plat'));
      state.sold30 = cleanNum(p.get('sold'));
      if (tab === 'bid') {
        state.bid = cleanNum(p.get('bid'));
        state.cards = cleanNum(p.get('cards')) || '1';
        state.parcel = cleanNum(p.get('parcel'));
        state.parcelCards = cleanNum(p.get('pcards')) || '1';
      } else {
        state.ask = cleanNum(p.get('ask'));
      }
      return state;
    } catch (e) {
      return null;
    }
  }

  function sellerLabel(band) {
    if (band === 'HOT') return 'HOT seller';
    if (band === 'OK') return 'OK seller';
    if (band === 'SLOW') return 'SLOW seller';
    if (band === 'DEAD') return 'DEAD seller';
    return '';
  }

  return {
    encodeState: encodeState,
    decodeState: decodeState,
    sellerLabel: sellerLabel
  };
});
