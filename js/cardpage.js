(function () {
  'use strict';

  var C = window.FlipCards;
  var id = C.cardIdFromLocation(location);
  if (!id) return;

  document.body.classList.add('public-card');
  var root = document.getElementById('publicCard');
  root.classList.remove('hidden');

  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function money(value) {
    var n = Number(value);
    if (!isFinite(n)) return '';
    return 'A$' + n.toFixed(2);
  }

  function render(card) {
    if (!card) {
      root.innerHTML = '<header class="public-head"><img src="icons/icon.svg" width="40" height="40" alt=""><strong>FlipCalc</strong></header>' +
        '<div class="empty-card">That card is not listed. Check the link and try again.</div>';
      return;
    }
    var lines = [card.set, card.card, card.parallel, card.grade].filter(Boolean);
    var photos = card.photos.length
      ? '<div class="public-photos">' + card.photos.map(function (url) {
        return '<img src="' + escapeHtml(url) + '" alt="">';
      }).join('') + '</div>'
      : '';
    var solds = card.recentSolds.length
      ? '<section class="public-block"><h2>Recent solds</h2>' + card.recentSolds.map(function (sold) {
        var price = money(sold.priceAUD);
        var link = sold.url ? ((window.FlipHobby && window.FlipHobby.itemIdFrom(sold.url)) ? window.FlipHobby.linksHtml(sold.url, sold.url) : '<a href="' + escapeHtml(sold.url) + '" target="_blank" rel="noopener">' + escapeHtml(sold.source || 'Source') + '</a>') : escapeHtml(sold.source || '');
        return '<div class="public-sold">' + escapeHtml(sold.date || '') + (price ? ' · ' + price : '') + (link ? ' · ' + link : '') + '</div>';
      }).join('') + '</section>'
      : '';
    root.innerHTML = '<header class="public-head"><img src="icons/icon.svg" width="40" height="40" alt=""><strong>Flip<span>Calc</span></strong>' +
      '<button type="button" class="help-btn public-help" data-help="publicCard" aria-label="Help">?</button></header>' +
      photos +
      '<p class="public-player">' + escapeHtml(card.player) + '</p>' +
      lines.map(function (line) { return '<p class="public-line">' + escapeHtml(line) + '</p>'; }).join('') +
      (money(card.askAUD) ? '<div class="public-ask">A$' + Math.round(Number(card.askAUD)) + '</div>' : '') +
      '<p class="public-offers">Offers welcome</p>' +
      solds +
      '<section class="public-block"><h2>How to buy</h2><p>Pay by PayID or cash at the table, or message us</p></section>';
  }

  function load() {
    return fetch(C.cardsUrl(), { cache: 'no-store' }).then(function (res) {
      if (!res.ok) throw new Error('cards');
      return res.json();
    }).then(function (json) {
      localStorage.setItem(C.CACHE_KEY, JSON.stringify(json));
      return json;
    }).catch(function () {
      try { return JSON.parse(localStorage.getItem(C.CACHE_KEY) || 'null'); }
      catch (e) { return null; }
    });
  }

  root.innerHTML = '<div class="skeleton"></div><div class="skeleton"></div>';
  load().then(function (json) {
    var cards = json && Array.isArray(json.cards) ? json.cards.map(C.publicCard) : [];
    var card = cards.find(function (item) { return item.id === id; }) || null;
    render(card);
  });
})();
