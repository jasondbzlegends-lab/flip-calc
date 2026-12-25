(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.FlipScan = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var FX = 1.5206;
  var SHIP = 2.72;
  var FEE = 1.05;
  var INTL = 1.75;

  function num(value, fallback) {
    var n = typeof value === 'number' ? value : parseFloat(value);
    return Number.isFinite(n) ? n : fallback;
  }

  function parseFeed(raw) {
    var data = raw;
    if (typeof raw === 'string') {
      try { data = JSON.parse(raw); }
      catch (e) { return { ok: false, generated: '', items: [] }; }
    }
    if (!data || typeof data !== 'object' || !Array.isArray(data.items)) {
      return { ok: false, generated: '', items: [] };
    }
    return { ok: true, generated: data.generated || '', items: data.items };
  }

  function whoApi() {
    if (typeof module === 'object' && module.exports) return require('./who.js');
    return (typeof globalThis !== 'undefined' && globalThis.FlipWho) || null;
  }

  function buyerOf(raw) {
    var Who = whoApi();
    if (Who) return Who.personFrom(raw);
    var value = raw && (raw.buyer || raw.who || raw.person || raw.owner || raw.Buyer || raw.Who || raw.Person || raw.Owner);
    var text = String(value || '').trim();
    if (text === 'H' || text === 'h' || text === 'Sun' || text === 'sun') return 'Sun';
    return text;
  }

  function normalizeScanItem(raw) {
    raw = raw || {};
    var verdict = String(raw.verdict || '').toUpperCase();
    if (['LOOK', 'WATCH', 'PASS', 'UNVERIFIED'].indexOf(verdict) === -1) verdict = 'UNVERIFIED';
    return {
      id: String(raw.id || ''),
      title: String(raw.title || ''),
      player: String(raw.player || ''),
      buyer: buyerOf(raw),
      usd: num(raw.usd, 0),
      bids: num(raw.bids, 0),
      end: raw.end || '',
      landed_aud: num(raw.landed_aud, 0),
      comp_aud: num(raw.comp_aud, 0),
      comp_date: raw.comp_date || '',
      comp_type: String(raw.comp_type || ''),
      ratio: num(raw.ratio, 0),
      max_bid_usd: num(raw.max_bid_usd, 0),
      verdict: verdict,
      notes: String(raw.notes || '')
    };
  }

  function normalizeBidItem(raw) {
    raw = raw || {};
    var status = String(raw.status || '').toLowerCase() === 'outbid' ? 'outbid' : 'winning';
    return {
      id: String(raw.id || ''),
      title: String(raw.title || ''),
      buyer: buyerOf(raw),
      usd: num(raw.usd, 0),
      my_max_usd: num(raw.my_max_usd, 0),
      status: status,
      end: raw.end || ''
    };
  }

  function parseScan(raw) {
    var parsed = parseFeed(raw);
    if (!parsed.ok) return parsed;
    var items = parsed.items.map(normalizeScanItem).filter(function (item) { return item.id; });
    items.sort(function (a, b) { return (Date.parse(a.end) || 0) - (Date.parse(b.end) || 0); });
    return { ok: true, generated: parsed.generated, items: items };
  }

  function parseBids(raw) {
    var parsed = parseFeed(raw);
    if (!parsed.ok) return parsed;
    var items = parsed.items.map(normalizeBidItem).filter(function (item) { return item.id; });
    items.sort(function (a, b) {
      if (a.status !== b.status) return a.status === 'outbid' ? -1 : 1;
      return (Date.parse(a.end) || 0) - (Date.parse(b.end) || 0);
    });
    return { ok: true, generated: parsed.generated, items: items };
  }

  function ended(end, now) {
    var then = Date.parse(end);
    if (!isFinite(then)) return false;
    return then <= (now || new Date()).getTime();
  }

  function countdown(end, now) {
    var then = Date.parse(end);
    if (!isFinite(then)) return 'No end time';
    var ms = then - (now || new Date()).getTime();
    if (ms <= 0) return 'Ended';
    var secs = Math.floor(ms / 1000);
    var days = Math.floor(secs / 86400);
    var hours = Math.floor((secs % 86400) / 3600);
    var mins = Math.floor((secs % 3600) / 60);
    var rem = secs % 60;
    if (days > 0) return days + 'd ' + hours + 'h';
    if (hours > 0) return hours + 'h ' + mins + 'm';
    if (mins > 0) return mins + 'm ' + rem + 's';
    return rem + 's';
  }

  function generatedAgo(generated, now) {
    var then = Date.parse(generated);
    if (!isFinite(then)) return '';
    var mins = Math.max(0, Math.round(((now || new Date()).getTime() - then) / 60000));
    if (mins < 1) return 'generated just now';
    if (mins < 60) return 'generated ' + mins + 'm ago';
    var hours = Math.round(mins / 60);
    if (hours < 48) return 'generated ' + hours + 'h ago';
    return 'generated ' + Math.round(hours / 24) + 'd ago';
  }

  function lookWatchOnly(items) {
    return (items || []).filter(function (item) {
      return item.verdict === 'LOOK' || item.verdict === 'WATCH';
    });
  }

  function headroom(item) {
    return num(item && item.my_max_usd, 0) - num(item && item.usd, 0);
  }

  function scanMaxBid(compAud, intlUsd) {
    var comp = num(compAud, 0);
    var intl = intlUsd == null || intlUsd === '' ? INTL : num(intlUsd, INTL);
    if (!(intl >= 0)) intl = INTL;
    if (!(comp > 0)) return 0;
    var bid = ((comp * 0.87 - 3) / FX - intl) / FEE - SHIP;
    return bid > 0 ? bid : 0;
  }

  function itemUrl(id) {
    return 'https://www.cardhobby.com.cn/market/item/' + encodeURIComponent(String(id || ''));
  }

  function scanTitleParts(player, title) {
    var name = String(player || '').trim();
    var full = String(title || '').trim();
    if (!name) return { heading: full || 'Card', detail: '' };
    var detail = full;
    if (full && full.toLowerCase().indexOf(name.toLowerCase()) === 0) {
      detail = full.slice(name.length).replace(/^[\s,.:;\-–]+/, '');
    }
    if (!detail || detail.toLowerCase() === name.toLowerCase()) detail = '';
    return { heading: name, detail: detail };
  }

  return {
    parseScan: parseScan,
    parseBids: parseBids,
    ended: ended,
    countdown: countdown,
    generatedAgo: generatedAgo,
    lookWatchOnly: lookWatchOnly,
    headroom: headroom,
    scanMaxBid: scanMaxBid,
    itemUrl: itemUrl,
    scanTitleParts: scanTitleParts
  };
});

if (typeof document !== 'undefined') {
  (function () {
    'use strict';

    var S = window.FlipScan;
    var F = window.FlipFeed;
    var $ = function (id) { return document.getElementById(id); };
    var SCAN_STORE = 'fc_feed_scan';
    var BIDS_STORE = 'fc_feed_bids';
    var scanFilter = 'all';
    var scanData = { ok: false, generated: '', items: [] };
    var bidsData = { ok: false, generated: '', items: [] };
    var tickTimer = null;

    function loadJson(key, fallback) {
      try {
        var raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
      } catch (e) {
        return fallback;
      }
    }

    function feedKey() {
      return F.cleanKey(localStorage.getItem('fc_feed_key') || '');
    }

    function isLocal() {
      var host = location.hostname;
      return host === 'localhost' || host === '127.0.0.1';
    }

    function intlSetting() {
      var saved = loadJson('fc_settings', {}) || {};
      var n = Number(saved.chIntlUsd);
      return Number.isFinite(n) && n >= 0 ? n : 1.75;
    }

    function escapeHtml(s) {
      return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
        return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
      });
    }

    function moneyUsd(n) {
      return 'US$' + (Math.round((Number(n) || 0) * 100) / 100).toFixed(2);
    }

    function moneyAud(n) {
      return 'A$' + (Math.round((Number(n) || 0) * 100) / 100).toFixed(2);
    }

    function fetchText(url) {
      return fetch(url, { cache: 'no-store' }).then(function (res) {
        return res.text().then(function (text) {
          return { ok: res.ok, status: res.status, text: text };
        });
      });
    }

    function parseOrMissing(result) {
      if (!result || result.status === 404 || !result.ok || F.looksLikeHtml(result.text)) {
        return { missing: true, data: null };
      }
      try {
        return { missing: false, data: JSON.parse(result.text) };
      } catch (e) {
        return { missing: true, data: null };
      }
    }

    function loadNamed(gistName, sampleName) {
      var key = feedKey();
      var gistJob = key
        ? fetchText(F.feedUrl(key, gistName)).then(parseOrMissing).catch(function () {
          return { missing: true, data: null, failed: true };
        })
        : Promise.resolve({ missing: true, data: null });
      return gistJob.then(function (got) {
        if (!got.missing && got.data) return { source: 'gist', data: got.data };
        if (!isLocal()) return { source: got.failed ? 'error' : 'missing', data: null };
        return fetchText('./samples/' + sampleName).then(parseOrMissing).then(function (sample) {
          if (!sample.missing && sample.data) return { source: 'sample', data: sample.data };
          return { source: 'missing', data: null };
        }).catch(function () {
          return { source: 'missing', data: null };
        });
      });
    }

    function scanCards(now) {
      var items = scanFilter === 'look' ? S.lookWatchOnly(scanData.items) : scanData.items;
      if (!items.length) {
        return '<div class="empty-card">' + (scanData.items.length ? 'No LOOK or WATCH cards right now.' : 'No live scan yet.') + '</div>';
      }
      return items.map(function (item) {
        var over = S.ended(item.end, now);
        var parts = S.scanTitleParts(item.player, item.title);
        return '<article class="scan-card' + (over ? ' ended' : '') + '" data-scan-id="' + escapeHtml(item.id) + '">' +
          '<div class="scan-top">' +
          '<span class="scan-badge ' + escapeHtml(item.verdict) + '">' + escapeHtml(item.verdict) + '</span>' +
          '<span class="scan-count" data-end="' + escapeHtml(item.end) + '">' + escapeHtml(S.countdown(item.end, now)) + '</span>' +
          '</div>' +
          '<div class="stock-name">' + escapeHtml(parts.heading) + '</div>' +
          (parts.detail ? '<div class="stock-meta">' + escapeHtml(parts.detail) + '</div>' : '') +
          (item.buyer ? '<div class="stock-meta">' + escapeHtml(item.buyer) + '</div>' : '') +
          '<div class="stock-meta">Max bid</div>' +
          '<div class="scan-max">' + moneyUsd(item.max_bid_usd) + '</div>' +
          '<div class="stock-meta">Now ' + moneyUsd(item.usd) + ' · ' + item.bids + ' bids</div>' +
          '<div class="stock-meta">Landed ' + moneyAud(item.landed_aud) + ' · Comp ' + moneyAud(item.comp_aud) +
          (item.ratio ? ' · ' + item.ratio.toFixed(2) + 'x' : '') + '</div>' +
          (item.comp_type || item.comp_date ? '<div class="stock-meta">' + escapeHtml([item.comp_type, item.comp_date].filter(Boolean).join(' · ')) + '</div>' : '') +
          (item.notes ? '<div class="stock-meta">' + escapeHtml(item.notes) + '</div>' : '') +
          (window.FlipHobby ? window.FlipHobby.linksHtml(item.id, S.itemUrl(item.id)) : '<a href="' + escapeHtml(S.itemUrl(item.id)) + '" target="_blank" rel="noopener">Open on Card Hobby</a>') +
          '<details class="fold scan-fold"><summary>Recalc max bid</summary>' +
          '<label class="field" for="scanComp-' + escapeHtml(item.id) + '">Sold price (AUD)</label>' +
          '<input id="scanComp-' + escapeHtml(item.id) + '" class="scan-comp" data-scan-comp="' + escapeHtml(item.id) + '" type="number" inputmode="decimal" placeholder="e.g. 45" autocomplete="off">' +
          '<div class="stock-meta" data-scan-recalc="' + escapeHtml(item.id) + '">Type a sold price to recalc.</div>' +
          '</details>' +
          '</article>';
      }).join('');
    }

    function bidCards(now) {
      if (!bidsData.items.length) {
        return '<div class="empty-card">No bids yet.</div>';
      }
      return bidsData.items.map(function (item) {
        var over = S.ended(item.end, now);
        var outbid = item.status === 'outbid';
        var room = S.headroom(item);
        return '<article class="scan-card' + (over ? ' ended' : '') + '">' +
          '<div class="scan-top">' +
          (outbid ? '<span class="scan-badge OUTBID">OUTBID</span>' : '<span class="scan-badge WINNING">WINNING</span>') +
          '<span class="scan-count" data-end="' + escapeHtml(item.end) + '">' + escapeHtml(S.countdown(item.end, now)) + '</span>' +
          '</div>' +
          '<div class="stock-name">' + escapeHtml(item.title || 'Bid') + '</div>' +
          (item.buyer ? '<div class="stock-meta">' + escapeHtml(item.buyer) + '</div>' : '') +
          '<div class="stock-meta">Your max</div>' +
          '<div class="scan-max' + (outbid ? ' outbid' : '') + '">' + moneyUsd(item.my_max_usd) + '</div>' +
          '<div class="stock-meta">Current bid ' + moneyUsd(item.usd) + '</div>' +
          (outbid ? '' : '<div class="stock-meta">Headroom ' + moneyUsd(room) + '</div>') +
          (window.FlipHobby ? window.FlipHobby.linksHtml(item.id, S.itemUrl(item.id)) : '<a href="' + escapeHtml(S.itemUrl(item.id)) + '" target="_blank" rel="noopener">Open on Card Hobby</a>') +
          '<button type="button" class="btn secondary scan-won" data-won-bid="1" data-won-id="' + escapeHtml(item.id) + '" data-won-title="' + escapeHtml(item.title || '') + '" data-won-usd="' + escapeHtml(item.usd) + '">Won it</button>' +
          '</article>';
      }).join('');
    }

    function bindRecalc() {
      document.querySelectorAll('[data-scan-comp]').forEach(function (input) {
        input.addEventListener('input', function () {
          var out = document.querySelector('[data-scan-recalc="' + input.dataset.scanComp + '"]');
          if (!out) return;
          var bid = S.scanMaxBid(input.value, intlSetting());
          out.textContent = bid > 0 ? 'Recalc max bid ' + moneyUsd(bid) : 'Type a sold price to recalc.';
        });
      });
    }

    function renderScan() {
      var now = new Date();
      if ($('scanUpdated')) {
        $('scanUpdated').textContent = scanData.generated ? S.generatedAgo(scanData.generated, now) : 'Live Scan';
      }
      if ($('scanList')) $('scanList').innerHTML = scanCards(now);
      bindRecalc();
    }

    function renderBids() {
      var now = new Date();
      if ($('bidsUpdated')) {
        $('bidsUpdated').textContent = bidsData.generated ? S.generatedAgo(bidsData.generated, now) : 'My Bids';
      }
      if ($('bidsList')) $('bidsList').innerHTML = bidCards(now);
    }

    function tick() {
      var now = new Date();
      document.querySelectorAll('[data-end]').forEach(function (el) {
        el.textContent = S.countdown(el.dataset.end, now);
        var card = el.closest('.scan-card');
        if (card) card.classList.toggle('ended', S.ended(el.dataset.end, now));
      });
      if ($('scanUpdated') && scanData.generated) $('scanUpdated').textContent = S.generatedAgo(scanData.generated, now);
      if ($('bidsUpdated') && bidsData.generated) $('bidsUpdated').textContent = S.generatedAgo(bidsData.generated, now);
    }

    function startTick() {
      if (tickTimer) return;
      tickTimer = setInterval(tick, 1000);
    }

    function showNeedKey() {
      if (!feedKey() && !isLocal()) {
        if ($('scanList')) $('scanList').innerHTML = '<div class="empty-card">Add the private feed key in Settings to see the live scan.</div>';
        if ($('bidsList')) $('bidsList').innerHTML = '<div class="empty-card">Add the private feed key in Settings to see your bids.</div>';
        return true;
      }
      return false;
    }

    function refreshScan() {
      if (showNeedKey() && !isLocal()) return Promise.resolve();
      if ($('scanList') && !scanData.items.length) $('scanList').innerHTML = '<div class="skeleton"></div>';
      if ($('bidsList') && !bidsData.items.length) $('bidsList').innerHTML = '<div class="skeleton"></div>';
      return Promise.all([loadNamed('scan', 'scan.json'), loadNamed('bids', 'bids.json')]).then(function (pair) {
        if (pair[0].data) {
          scanData = S.parseScan(pair[0].data);
          localStorage.setItem(SCAN_STORE, JSON.stringify(pair[0].data));
        } else {
          var cachedScan = loadJson(SCAN_STORE, null);
          scanData = cachedScan ? S.parseScan(cachedScan) : { ok: false, generated: '', items: [] };
        }
        if (pair[1].data) {
          bidsData = S.parseBids(pair[1].data);
          localStorage.setItem(BIDS_STORE, JSON.stringify(pair[1].data));
        } else {
          var cachedBids = loadJson(BIDS_STORE, null);
          bidsData = cachedBids ? S.parseBids(cachedBids) : { ok: false, generated: '', items: [] };
        }
        if (!scanData.ok) scanData = { ok: false, generated: '', items: [] };
        if (!bidsData.ok) bidsData = { ok: false, generated: '', items: [] };
        renderScan();
        renderBids();
        startTick();
      });
    }

    document.querySelectorAll('[data-scan-filter]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        scanFilter = btn.dataset.scanFilter;
        document.querySelectorAll('[data-scan-filter]').forEach(function (other) {
          other.classList.toggle('on', other === btn);
        });
        renderScan();
      });
    });
    if ($('scanRefresh')) $('scanRefresh').addEventListener('click', refreshScan);
    if ($('bidsRefresh')) $('bidsRefresh').addEventListener('click', refreshScan);

    window.FlipScanRefresh = refreshScan;

    var cachedScan = loadJson(SCAN_STORE, null);
    var cachedBids = loadJson(BIDS_STORE, null);
    if (cachedScan) scanData = S.parseScan(cachedScan);
    if (cachedBids) bidsData = S.parseBids(cachedBids);
    if (feedKey() || isLocal()) {
      renderScan();
      renderBids();
      refreshScan();
    } else {
      showNeedKey();
    }
  })();
}
