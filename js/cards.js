(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.FlipCards = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var CARDS_URL = 'https://gist.githubusercontent.com/jasondbzlegends-lab/1bd008f6c524f3eb33658cc0b60a33bd/raw/cards.json';
  var CACHE_KEY = 'fc_public_cards';
  var PUBLIC_BASE = 'https://jasondbzlegends-lab.github.io/flip-calc/';

  function cacheBustHour(now) {
    var d = now || new Date();
    function pad(n) { return String(n).padStart(2, '0'); }
    return String(d.getFullYear()) + pad(d.getMonth() + 1) + pad(d.getDate()) + pad(d.getHours());
  }

  function cardsUrl(now) {
    return CARDS_URL + '?h=' + cacheBustHour(now);
  }

  function cardIdFromLocation(loc) {
    var search = '';
    var hash = '';
    if (typeof loc === 'string') {
      var q = loc.indexOf('?');
      var h = loc.indexOf('#');
      if (q !== -1) search = loc.slice(q + 1, h === -1 ? undefined : h);
      if (h !== -1) hash = loc.slice(h + 1);
    } else if (loc) {
      search = String(loc.search || '').replace(/^\?/, '');
      hash = String(loc.hash || '').replace(/^#/, '');
    }
    var fromQuery = new URLSearchParams(search).get('card');
    var fromHash = new URLSearchParams(hash.indexOf('=') !== -1 ? hash : '').get('card');
    if (!fromHash && hash.indexOf('card=') === 0) fromHash = decodeURIComponent(hash.slice(5));
    var id = (fromHash || fromQuery || '').trim();
    return id || '';
  }

  function publicCard(raw) {
    raw = raw || {};
    var solds = Array.isArray(raw.recentSolds) ? raw.recentSolds.slice(0, 3).map(function (sold) {
      sold = sold || {};
      return {
        priceAUD: sold.priceAUD,
        date: sold.date || '',
        source: sold.source || 'Sold',
        url: sold.url || ''
      };
    }) : [];
    var photos = Array.isArray(raw.photos) ? raw.photos.filter(function (url) {
      return /^https?:\/\//i.test(String(url || ''));
    }) : [];
    return {
      id: raw.id || '',
      player: raw.player || '',
      set: raw.set || '',
      card: raw.card || '',
      parallel: raw.parallel || '',
      grade: raw.grade || '',
      askAUD: raw.askAUD,
      recentSolds: solds,
      photos: photos,
      updated: raw.updated || ''
    };
  }

  function norm(value) {
    return String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  }

  function matchPublicCard(row, cards) {
    row = row || {};
    var player = norm(row.Player);
    var hay = norm([row.Card, row['Year/Set'], row.YearSet, row.Set, row.Parallel].filter(Boolean).join(' '));
    if (!player || !Array.isArray(cards)) return null;
    var best = null;
    var bestScore = 0;
    cards.forEach(function (card) {
      if (norm(card.player) !== player) return;
      var score = 1;
      var set = norm(card.set);
      var parallel = norm(card.parallel);
      var name = norm(card.card);
      if (set && hay.indexOf(set) !== -1) score += 3;
      if (parallel && hay.indexOf(parallel) !== -1) score += 3;
      if (name && (hay.indexOf(name) !== -1 || name.indexOf(hay) !== -1)) score += 2;
      if (score > bestScore) {
        bestScore = score;
        best = card;
      }
    });
    return bestScore >= 4 ? best : null;
  }

  function publicUrl(id) {
    return PUBLIC_BASE + '#card=' + encodeURIComponent(id);
  }

  return {
    CARDS_URL: CARDS_URL,
    CACHE_KEY: CACHE_KEY,
    cardsUrl: cardsUrl,
    cardIdFromLocation: cardIdFromLocation,
    publicCard: publicCard,
    matchPublicCard: matchPublicCard,
    publicUrl: publicUrl
  };
});
