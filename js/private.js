(function () {
  'use strict';

  var F = window.FlipFeed;
  var M = window.FlipMath;
  var KEY_STORE = 'fc_feed_key';
  var STOCK_STORE = 'fc_feed_stock';
  var DEALS_STORE = 'fc_feed_deals';
  var TIME_STORE = 'fc_feed_updated';
  var $ = function (id) { return document.getElementById(id); };
  var stockSort = 'player';
  var stockFilter = 'all';
  var stockPlatform = 'cardshow';
  var stockRows = [];
  var dealRows = [];

  function loadJson(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function storedKey() {
    return localStorage.getItem(KEY_STORE) || '';
  }

  function feedKey() {
    return F.cleanKey(storedKey());
  }

  function dropLegacyKey() {
    var raw = storedKey();
    if (!raw || F.cleanKey(raw)) return false;
    localStorage.removeItem(KEY_STORE);
    return true;
  }

  function settings() {
    var saved = loadJson('fc_settings', {}) || {};
    var base = M.cloneDefaults();
    base.fx = Number(saved.fxMode === 'manual' ? saved.fxManual : saved.fxLast) || M.FALLBACK_FX;
    base.platforms = Object.assign(base.platforms, saved.platforms || {});
    return base;
  }

  function aud(x) {
    var n = M.round2(x);
    return 'A$' + n.toFixed(2);
  }

  function platformGross(net) {
    var platform = M.platformById(settings(), stockPlatform);
    var gross = M.grossFromNet(net, platform);
    return gross == null ? null : M.round2(gross);
  }

  function usdAud(usd) {
    var n = M.round2(usd);
    var fx = settings().fx;
    return 'US$' + n.toFixed(2) + ' (≈ ' + aud(M.usdToAud(n, fx)) + ')';
  }

  function setPrivateVisible(on) {
    document.querySelectorAll('.private-tab').forEach(function (btn) {
      btn.classList.toggle('hidden', !on);
    });
    document.querySelector('.nav').classList.toggle('with-private', on);
  }

  function updatedLabel() {
    var t = localStorage.getItem(TIME_STORE);
    if (!t) return 'Not loaded yet';
    return 'Updated ' + new Date(t).toLocaleString('en-AU');
  }

  function showMsg(id, text) {
    var el = $(id);
    el.textContent = text || '';
    el.classList.toggle('hidden', !text);
  }

  function remapPerson(row) {
    return window.FlipWho ? window.FlipWho.remapRecord(row) : row;
  }

  function personMeta(row) {
    var name = window.FlipWho ? window.FlipWho.personFrom(row) : '';
    return name ? '<div class="stock-meta">' + escapeHtml(name) + '</div>' : '';
  }

  function fetchFeed(name) {
    var key = feedKey();
    return fetch(F.feedUrl(key, name), { cache: 'no-store' }).then(function (res) {
      return res.text().then(function (text) {
        if (!res.ok || F.looksLikeHtml(text)) {
          throw new Error('Could not load feed, check your key');
        }
        return F.rowsToObjects(F.parseCsv(text)).map(remapPerson);
      });
    });
  }

  function refreshFeeds() {
    if (!feedKey()) return Promise.resolve();
    showMsg('stockMsg', '');
    showMsg('dealsMsg', '');
    if (!stockRows.length) $('stockList').innerHTML = '<div class="skeleton"></div><div class="skeleton"></div>';
    if (!dealRows.length) $('dealsList').innerHTML = '<div class="skeleton"></div><div class="skeleton"></div>';
    return Promise.all([fetchFeed('forsale'), fetchFeed('deals')]).then(function (pair) {
      stockRows = pair[0];
      dealRows = pair[1];
      localStorage.setItem(STOCK_STORE, JSON.stringify(stockRows));
      localStorage.setItem(DEALS_STORE, JSON.stringify(dealRows));
      localStorage.setItem(TIME_STORE, new Date().toISOString());
      renderStock();
      renderDeals();
    }).catch(function (err) {
      var cachedStock = loadJson(STOCK_STORE, null);
      var cachedDeals = loadJson(DEALS_STORE, null);
      if (cachedStock) stockRows = cachedStock.map(remapPerson);
      if (cachedDeals) dealRows = cachedDeals.map(remapPerson);
      var savedAt = localStorage.getItem(TIME_STORE);
      var msg = 'Could not load feed, check your key';
      if ((cachedStock || cachedDeals) && savedAt) {
        msg = 'Offline, using saved data from ' + new Date(savedAt).toLocaleString('en-AU');
      }
      showMsg('stockMsg', msg);
      showMsg('dealsMsg', msg);
      renderStock();
      renderDeals();
    });
  }

  function renderStock() {
    $('stockUpdated').textContent = updatedLabel();
    var q = ($('stockSearch').value || '').trim().toLowerCase();
    var rows = stockRows.filter(function (row) {
      var flags = F.notesFlags(row.Notes);
      if (stockFilter === 'dead' && !flags.dead) return false;
      if (stockFilter === 'above' && !(flags.aboveMarket || flags.underCost)) return false;
      if (!q) return true;
      return String(row.Player || '').toLowerCase().indexOf(q) !== -1 ||
        String(row.Card || '').toLowerCase().indexOf(q) !== -1;
    });
    rows.sort(function (a, b) {
      if (stockSort === 'mv') return (F.num(b.MV_AUD) || 0) - (F.num(a.MV_AUD) || 0);
      return String(a.Player || '').localeCompare(String(b.Player || ''));
    });
    $('stockDetail').classList.add('hidden');
    $('stockList').classList.remove('hidden');
    if (!rows.length) {
      $('stockList').innerHTML = '<div class="empty-card">' + (feedKey() ? 'No cards match.' : 'Add your key in Settings to load My Stock.') + '</div>';
      return;
    }
    $('stockList').innerHTML = rows.map(function (row, idx) {
      var flags = F.notesFlags(row.Notes);
      var prices = flags.unverified
        ? '<div class="stock-meta">No MV, check comps</div>'
        : '<div class="price-row"><span class="price-ask">' + aud(platformGross(row.Ask_AUD) || 0) +
          '</span><span class="price-haggle">' + aud(platformGross(row.HaggleTo_AUD) || 0) +
          '</span><span class="price-floor">' + aud(platformGross(row.Floor_AUD) || 0) + '</span></div>';
      return '<button type="button" class="stock-row' + (flags.unverified ? ' unverified' : '') + '" data-stock="' + idx + '">' +
        '<div class="stock-name">' + escapeHtml(row.Card || row.Player || 'Card') + '</div>' +
        '<div class="stock-meta">' + escapeHtml(row.Player || '') + ' · ' + escapeHtml(row.Location || '') + '</div>' +
        personMeta(row) +
        prices +
        stockChips(flags) +
        stockStale(row) +
        '</button>';
    }).join('');
    $('stockList').querySelectorAll('[data-stock]').forEach(function (btn) {
      btn.addEventListener('click', function () { openStock(rows[Number(btn.dataset.stock)]); });
    });
    if (window.FlipTags && window.FlipTags.isSelecting()) window.FlipTags.refresh();
  }

  function stockStale(row) {
    if (!window.FlipLadder) return '';
    var level = window.FlipLadder.staleLevel(row.MV_As_Of, new Date());
    if (!row.MV_As_Of) level = 'amber';
    if (level === 'red') return '<span class="stale stale-red">Stale/unsourced comp - verify</span>';
    if (level === 'amber') return '<span class="stale stale-amber">Stale/unsourced comp - verify</span>';
    return '';
  }

  function stockChips(flags) {
    var html = '';
    if (flags.dead) html += '<span class="chip-dead" title="Unsold 30+ days – small loss OK to free cash">DEAD 30+d</span>';
    if (flags.aboveMarket || flags.underCost) html += '<span class="chip-market" title="Priced over market to protect profit – may sit">ABOVE MARKET</span>';
    if (flags.smallLossOk) html += '<span class="chip-loss">SMALL LOSS OK</span>';
    return html;
  }

  function openStock(row) {
    var flags = F.notesFlags(row.Notes);
    $('stockList').classList.add('hidden');
    var detail = $('stockDetail');
    detail.classList.remove('hidden');
    detail.innerHTML = '<button type="button" class="text-btn" id="stockBack">Back to stock</button>' +
      '<div class="stock-name">' + escapeHtml(row.Card || '') + '</div>' +
      '<div class="stock-meta">' + escapeHtml([row.Player, row.YearSet || row['Year/Set'], row.Grade, row.Location].filter(Boolean).join(' · ')) + '</div>' +
      personMeta(row) +
      (flags.unverified ? '<p class="hint">No MV, check comps</p>' :
        '<div class="price-row"><span class="price-ask">Ask ' + aud(platformGross(row.Ask_AUD) || 0) +
        '</span><span class="price-haggle">Haggle ' + aud(platformGross(row.HaggleTo_AUD) || 0) +
        '</span><span class="price-floor">Floor ' + aud(platformGross(row.Floor_AUD) || 0) + '</span></div>' +
        stockChips(flags) +
        '<label class="field" for="haggleOffer">Buyer offer (AUD)</label>' +
        '<input id="haggleOffer" type="number" inputmode="decimal">' +
        '<div id="haggleOut" class="tool-out"></div>') +
      (row.Notes ? '<p class="hint">' + escapeHtml(row.Notes) + '</p>' : '');
    $('stockBack').addEventListener('click', function () {
      detail.classList.add('hidden');
      $('stockList').classList.remove('hidden');
    });
    if (!flags.unverified) {
      $('haggleOffer').addEventListener('input', function () { renderHaggle(row); });
    }
  }

  function renderHaggle(row) {
    var offer = F.num($('haggleOffer').value);
    var flags = F.notesFlags(row.Notes);
    var floor = platformGross(row.Floor_AUD);
    var haggleTo = platformGross(row.HaggleTo_AUD);
    var result = F.haggleVerdict(offer, floor, haggleTo, flags.smallLossOk);
    if (!result) {
      $('haggleOut').innerHTML = '';
      return;
    }
    var platform = M.platformById(settings(), stockPlatform);
    var price = result.verdict === 'COUNTER' ? result.counter : offer;
    var net = M.netFromSale(price, platform);
    var label = result.smallLoss ? 'ACCEPT (small loss)' : result.verdict;
    $('haggleOut').innerHTML = '<div class="big">' + label + '</div>' +
      (result.counter != null ? '<div class="hero-sub">Counter at ' + aud(result.counter) + '</div>' : '') +
      '<div class="stat"><span>Net after fees</span><span class="v">' + aud(net) + '</span></div>';
    if (window.FlipHaptics) {
      var key = 'haggle:' + result.verdict + ':' + offer;
      if (result.verdict === 'ACCEPT') window.FlipHaptics.good($('haggleOut'), key);
      if (result.verdict === 'DECLINE') window.FlipHaptics.warn($('haggleOut'), key);
    }
  }

  function platformIdFromName(name) {
    var text = String(name || '').toLowerCase();
    if (text.indexOf('ebay') !== -1) return 'ebay';
    if (text.indexOf('face') !== -1) return 'facebook';
    if (text.indexOf('paypal') !== -1) return 'paypal';
    if (text.indexOf('show') !== -1) return 'cardshow';
    return 'whatnot';
  }

  function renderDeals() {
    $('dealsUpdated').textContent = updatedLabel();
    var rows = dealRows.slice().sort(function (a, b) {
      return String(b.Date || '').localeCompare(String(a.Date || ''));
    });
    if (!rows.length) {
      $('dealsList').innerHTML = '<div class="empty-card">No deals today</div>';
      return;
    }
    $('dealsList').innerHTML = rows.map(function (row, idx) {
      var current = F.num(row.Current_USD);
      var maxBid = F.num(row.MaxBid_USD);
      var link = String(row.Link || '');
      var safeLink = /^https?:\/\//i.test(link) ? link : '';
      return '<article class="deal-card">' +
        '<div class="stock-name">' + escapeHtml(row.Card || row.Player || 'Deal') + '</div>' +
        personMeta(row) +
        '<div class="stock-meta">' + escapeHtml(row.Date || '') + ' · ' + escapeHtml(row.Platform || '') +
        (row.Ends_AEDT ? ' · ends ' + escapeHtml(row.Ends_AEDT) : '') + '</div>' +
        '<div class="stock-meta">Now ' + (current == null ? '–' : usdAud(current)) +
        ' · max ' + (maxBid == null ? '–' : usdAud(maxBid)) + '</div>' +
        '<div class="stock-meta">Comp ' + (F.num(row.Comp_AUD) == null ? '–' : aud(F.num(row.Comp_AUD))) +
        (row.Comp_Date ? ' · ' + escapeHtml(row.Comp_Date) : '') +
        (row.Comp_Grade ? ' · ' + escapeHtml(row.Comp_Grade) : '') + '</div>' +
        (row.Verdict ? '<div class="stock-meta">' + escapeHtml(row.Verdict) + '</div>' : '') +
        (safeLink ? ((window.FlipHobby && window.FlipHobby.itemIdFrom(safeLink)) ? window.FlipHobby.linksHtml(safeLink, safeLink) : '<a href="' + escapeHtml(safeLink) + '" target="_blank" rel="noopener">Open</a>') + ' ' : '') +
        '<button type="button" class="btn secondary" data-calc="' + idx + '">Calc</button>' +
        '</article>';
    }).join('');
    $('dealsList').querySelectorAll('[data-calc]').forEach(function (btn) {
      btn.addEventListener('click', function () { prefillCalc(rows[Number(btn.dataset.calc)]); });
    });
  }

  function prefillCalc(row) {
    var comp = F.num(row.Comp_AUD);
    var name = row.Card || row.Player || '';
    var bidTab = document.querySelector('[data-tab="bid"]');
    if (bidTab) bidTab.click();
    var comp1 = document.getElementById('comp1');
    if (comp1 && comp != null) {
      comp1.value = String(comp);
      comp1.dispatchEvent(new Event('input', { bubbles: true }));
    }
    var nameField = document.getElementById('bidCardName');
    if (nameField) {
      nameField.value = name;
      nameField.dispatchEvent(new Event('input', { bubbles: true }));
    }
    var plat = platformIdFromName(row.Platform);
    var platBtn = document.querySelector('#bidPlat [data-p="' + plat + '"]');
    if (platBtn) platBtn.click();
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function applyKeyFromField() {
    var raw = $('feedKey').value;
    var key = F.cleanKey(raw);
    if (!key) {
      if (String(raw || '').trim()) showMsg('feedKeyHint', 'Enter the 32-character gist key.');
      return;
    }
    showMsg('feedKeyHint', '');
    localStorage.setItem(KEY_STORE, key);
    setPrivateVisible(true);
    refreshFeeds();
    if (window.FlipScanRefresh) window.FlipScanRefresh();
  }

  function removeKey() {
    localStorage.removeItem(KEY_STORE);
    localStorage.removeItem(STOCK_STORE);
    localStorage.removeItem(DEALS_STORE);
    localStorage.removeItem(TIME_STORE);
    localStorage.removeItem('fc_feed_scan');
    localStorage.removeItem('fc_feed_bids');
    $('feedKey').value = '';
    stockRows = [];
    dealRows = [];
    setPrivateVisible(false);
    var settingsTab = document.querySelector('[data-tab="settings"]');
    if (settingsTab) settingsTab.click();
  }

  var legacy = dropLegacyKey();
  $('feedKey').value = feedKey();
  if (legacy) showMsg('feedKeyHint', 'Enter the new gist key.');
  $('feedKey').addEventListener('change', applyKeyFromField);
  $('removeFeedKey').addEventListener('click', removeKey);
  $('stockRefresh').addEventListener('click', function () {
    refreshFeeds();
    if (window.FlipScanRefresh) window.FlipScanRefresh();
  });
  $('dealsRefresh').addEventListener('click', function () {
    refreshFeeds();
    if (window.FlipScanRefresh) window.FlipScanRefresh();
  });
  $('stockSearch').addEventListener('input', renderStock);
  document.querySelectorAll('[data-stock-filter]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      stockFilter = btn.dataset.stockFilter;
      document.querySelectorAll('[data-stock-filter]').forEach(function (b) {
        b.classList.toggle('on', b === btn);
      });
      renderStock();
    });
  });
  document.querySelectorAll('[data-stock-plat]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      stockPlatform = btn.dataset.stockPlat;
      document.querySelectorAll('[data-stock-plat]').forEach(function (b) {
        b.classList.toggle('on', b === btn);
      });
      renderStock();
    });
  });
  document.querySelectorAll('[data-stock-sort]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      stockSort = btn.dataset.stockSort;
      document.querySelectorAll('[data-stock-sort]').forEach(function (b) {
        b.classList.toggle('on', b === btn);
      });
      renderStock();
    });
  });

  window.FlipPrivateRefresh = function () {
    renderStock();
    renderDeals();
  };

  stockRows = (loadJson(STOCK_STORE, []) || []).map(remapPerson);
  dealRows = (loadJson(DEALS_STORE, []) || []).map(remapPerson);
  setPrivateVisible(!!feedKey());
  if (feedKey()) {
    renderStock();
    renderDeals();
    refreshFeeds();
  }
})();
