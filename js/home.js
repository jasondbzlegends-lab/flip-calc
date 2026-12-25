(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./math.js'));
  } else {
    root.FlipHome = factory(root.FlipMath);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (M) {
  'use strict';

  var ALERT_TYPES = {
    news: { label: 'NEWS', cls: 'alert-news' },
    typo: { label: 'TYPO FIND', cls: 'alert-typo' },
    tag: { label: 'REPRINT TAG', cls: 'alert-tag' },
    steal: { label: 'ENDING/STEAL', cls: 'alert-steal' },
    deal: { label: 'DEAL', cls: 'alert-deal' },
    sellnow: { label: 'SELL NOW', cls: 'alert-sell' },
    dead: { label: 'DEAD', cls: 'alert-dead' },
    info: { label: 'INFO', cls: 'alert-info' }
  };

  function quickBid(mvAud, input) {
    input = input || {};
    var settings = input.settings || M.cloneDefaults();
    var fx = Number(input.fx || settings.fx || M.FALLBACK_FX);
    var result = M.calcMaxBid({
      comps: [mvAud],
      platformId: input.platformId || 'whatnot',
      cardsInOrder: 1,
      parcelCards: 1,
      parcelAud: 0,
      fx: fx,
      settings: settings
    });
    if (!result.ok || result.dontBuy) {
      return { ok: false, maxBidUsd: 0, maxBidAud: 0, openAtAud: 0 };
    }
    var maxBidUsd = M.round2(result.maxBid);
    var maxBidAud = M.round2(M.usdToAud(maxBidUsd, fx));
    return {
      ok: true,
      maxBidUsd: maxBidUsd,
      maxBidAud: maxBidAud,
      openAtAud: Math.round(maxBidAud * 0.8),
      result: result
    };
  }

  function whoApi() {
    if (typeof module === 'object' && module.exports) return require('./who.js');
    return (typeof globalThis !== 'undefined' && globalThis.FlipWho) || null;
  }

  function alertBuyer(item) {
    var Who = whoApi();
    return Who ? Who.personFrom(item) : '';
  }

  function parseAlerts(raw) {
    var data = raw;
    if (typeof raw === 'string') {
      try { data = JSON.parse(raw); }
      catch (e) { return { ok: false, alerts: [] }; }
    }
    if (!data || typeof data !== 'object' || !Array.isArray(data.alerts)) {
      return { ok: false, alerts: [] };
    }
    var alerts = data.alerts.map(function (item) {
      item = item || {};
      return {
        id: String(item.id || ''),
        ts: item.ts || '',
        type: ALERT_TYPES[item.type] ? item.type : 'info',
        title: String(item.title || ''),
        detail: String(item.detail || ''),
        buyer: alertBuyer(item),
        link: item.link || '',
        card: item.card || '',
        expires: item.expires || ''
      };
    }).filter(function (item) { return item.id && item.title; });
    alerts.sort(function (a, b) { return String(b.ts).localeCompare(String(a.ts)); });
    return { ok: true, updated: data.updated || '', alerts: alerts };
  }

  function isExpired(alert, now) {
    if (!alert || !alert.expires) return false;
    var end = Date.parse(alert.expires);
    if (!isFinite(end)) return false;
    return end <= (now || new Date()).getTime();
  }

  function visibleAlerts(alerts, dismissed, now) {
    var skip = dismissed || {};
    return (alerts || []).filter(function (alert) {
      return !skip[alert.id] && !isExpired(alert, now);
    });
  }

  function timeAgo(ts, now) {
    var then = Date.parse(ts);
    if (!isFinite(then)) return '';
    var mins = Math.max(0, Math.round(((now || new Date()).getTime() - then) / 60000));
    if (mins < 60) return mins + 'm ago';
    var hours = Math.round(mins / 60);
    if (hours < 48) return hours + 'h ago';
    return Math.round(hours / 24) + 'd ago';
  }

  function stockSummary(rows) {
    var list = rows || [];
    var value = 0;
    var dead = 0;
    var above = 0;
    list.forEach(function (row) {
      var ask = parseFloat(String(row.Ask_AUD || '').replace(/[^0-9.-]/g, ''));
      var qty = parseFloat(String(row.Qty || '1').replace(/[^0-9.-]/g, ''));
      if (!isFinite(qty) || qty <= 0) qty = 1;
      if (isFinite(ask)) value += ask * qty;
      var notes = String(row.Notes || '').toUpperCase();
      if (notes.indexOf('DEAD 30+D') !== -1) dead += 1;
      if (notes.indexOf('ABOVE MARKET') !== -1 || notes.indexOf('UNDER COST') !== -1) above += 1;
    });
    return { count: list.length, value: Math.round(value * 100) / 100, dead: dead, above: above };
  }

  function profitWindows(rows, now) {
    var list = (rows || []).filter(function (row) { return row && row.status === 'Sold'; });
    if (!list.length) return null;
    var today = now || new Date();
    var weekStart = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6);
    var monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
    var week = 0;
    var month = 0;
    list.forEach(function (row) {
      var profit = (Number(row.saleAud) || 0) - (Number(row.buyAud) || 0);
      var date = row.date ? new Date(row.date + 'T00:00:00') : null;
      if (!date || isNaN(date.getTime())) return;
      if (date >= weekStart) week += profit;
      if (date >= monthStart) month += profit;
    });
    return { week: Math.round(week * 100) / 100, month: Math.round(month * 100) / 100 };
  }

  return {
    ALERT_TYPES: ALERT_TYPES,
    quickBid: quickBid,
    parseAlerts: parseAlerts,
    isExpired: isExpired,
    visibleAlerts: visibleAlerts,
    timeAgo: timeAgo,
    stockSummary: stockSummary,
    profitWindows: profitWindows
  };
});

if (typeof document !== 'undefined') {
  (function () {
    'use strict';

    var H = window.FlipHome;
    var M = window.FlipMath;
    var F = window.FlipFeed;
    var $ = function (id) { return document.getElementById(id); };
    var showAll = false;

    function escapeHtml(s) {
      return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
        return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
      });
    }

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

    function settingsBundle() {
      var saved = loadJson('fc_settings', {}) || {};
      var base = M.cloneDefaults();
      base.fx = Number(saved.fxMode === 'manual' ? saved.fxManual : saved.fxLast) || M.FALLBACK_FX;
      ['chShipUsd', 'chIntlUsd', 'chFeePct', 'targetProfitPct', 'minProfitAud', 'slowProfitAddPct', 'deadProfitPct', 'flawDiscountPct'].forEach(function (key) {
        if (saved[key] != null && saved[key] !== '') base[key] = Number(saved[key]);
      });
      base.platforms = Object.assign({}, base.platforms, saved.platforms || {});
      return base;
    }

    function dismissedMap() {
      return loadJson('fc_alerts_dismissed', {}) || {};
    }

    function renderQuick() {
      if (!$('homeMv') || !$('homeBidOut')) return;
      var mv = $('homeMv').value;
      var box = $('homeBidOut');
      if (!(parseFloat(mv) > 0)) {
        box.innerHTML = '<div class="home-bid">–</div><div class="hint">Type a market value</div>';
        return;
      }
      var settings = settingsBundle();
      var bid = H.quickBid(mv, { fx: settings.fx, settings: settings, platformId: 'whatnot' });
      if (!bid.ok) {
        box.innerHTML = '<div class="home-bid">Don\'t buy</div>';
        return;
      }
      box.innerHTML = '<div class="home-bid">A$' + Math.round(bid.maxBidAud) + '</div>' +
        '<div class="hint">US$' + bid.maxBidUsd.toFixed(2) + ' · Open at A$' + bid.openAtAud + '</div>';
    }

    function alertChip(type) {
      var meta = H.ALERT_TYPES[type] || H.ALERT_TYPES.info;
      return '<span class="alert-chip ' + meta.cls + '">' + meta.label + '</span>';
    }

    function renderAlerts() {
      var box = $('homeAlerts');
      if (!box) return;
      if (!feedKey()) {
        box.innerHTML = '<p class="hint">Add the private feed key in Settings to see today’s alerts.</p>';
        setUnread(false);
        return;
      }
      var parsed = H.parseAlerts(loadJson('fc_alerts', null));
      if (!parsed.ok) {
        box.innerHTML = '<div class="empty-card">No alerts yet</div>';
        setUnread(false);
        return;
      }
      var visible = H.visibleAlerts(parsed.alerts, dismissedMap(), new Date());
      var unread = visible.some(function (alert) { return !loadJson('fc_alerts_seen', {})[alert.id]; });
      setUnread(unread);
      if (!visible.length) {
        box.innerHTML = '<div class="empty-card">No alerts yet</div>';
        return;
      }
      var shown = showAll ? visible : visible.slice(0, 8);
      box.innerHTML = shown.map(function (alert) {
        return '<article class="alert-row" data-alert="' + escapeHtml(alert.id) + '">' +
          '<button type="button" class="alert-main" data-open-alert="' + escapeHtml(alert.id) + '">' +
          alertChip(alert.type) +
          '<span class="stock-name">' + escapeHtml(alert.title) + '</span>' +
          '<span class="stock-meta">' + escapeHtml(alert.detail) + '</span>' +
          (alert.buyer ? '<span class="stock-meta">' + escapeHtml(alert.buyer) + '</span>' : '') +
          '<span class="stock-meta">' + escapeHtml(H.timeAgo(alert.ts, new Date())) + '</span>' +
          '</button>' +
          '<button type="button" class="alert-dismiss" data-dismiss="' + escapeHtml(alert.id) + '" aria-label="Dismiss alert">×</button>' +
          '</article>';
      }).join('') + (visible.length > 8 && !showAll ? '<button type="button" class="text-btn" id="homeShowAll">Show all</button>' : '');
      var more = $('homeShowAll');
      if (more) more.addEventListener('click', function () { showAll = true; renderAlerts(); });
      box.querySelectorAll('[data-dismiss]').forEach(function (btn) {
        btn.addEventListener('click', function (ev) {
          ev.stopPropagation();
          var map = dismissedMap();
          map[btn.dataset.dismiss] = true;
          localStorage.setItem('fc_alerts_dismissed', JSON.stringify(map));
          renderAlerts();
        });
      });
      box.querySelectorAll('[data-open-alert]').forEach(function (btn) {
        btn.addEventListener('click', function () { openAlert(btn.dataset.openAlert, visible); });
      });
    }

    function openAlert(id, alerts) {
      var alert = alerts.find(function (item) { return item.id === id; });
      if (!alert) return;
      if ((alert.type === 'tag' || alert.type === 'dead') && alert.card) {
        var stockTab = document.querySelector('[data-tab="stock"]');
        if (stockTab && !stockTab.classList.contains('hidden')) {
          stockTab.click();
          var search = document.getElementById('stockSearch');
          if (search) {
            search.value = alert.card;
            search.dispatchEvent(new Event('input', { bubbles: true }));
          }
          return;
        }
      }
      if (window.FlipHobby && window.FlipHobby.itemIdFrom(alert.link)) {
        window.FlipHobby.openItem(alert.link, alert.link, {
          preferApp: window.FlipHobby.preferApp(loadJson('fc_settings', {}) || {})
        });
        return;
      }
      if (/^https?:\/\//i.test(alert.link)) window.open(alert.link, '_blank', 'noopener');
    }

    function setUnread(on) {
      var btn = document.querySelector('.nav [data-tab="more"]');
      if (btn) btn.classList.toggle('has-unread', !!on);
    }

    function markSeen() {
      var parsed = H.parseAlerts(loadJson('fc_alerts', null));
      var seen = loadJson('fc_alerts_seen', {}) || {};
      H.visibleAlerts(parsed.alerts, dismissedMap(), new Date()).forEach(function (alert) {
        seen[alert.id] = true;
      });
      localStorage.setItem('fc_alerts_seen', JSON.stringify(seen));
      setUnread(false);
    }

    function renderCotd() {
      var raw = loadJson('fc_cotd', null);
      var cotd = window.FlipCotd ? window.FlipCotd.normalizeCotd(raw) : null;
      var box = $('homeCotd');
      if (!box) return;
      if (!cotd || !window.FlipCotd.shouldShow(cotd, '', new Date())) {
        box.innerHTML = '<div class="empty-card">No card of the day right now.</div>';
        return;
      }
      box.innerHTML = '<button type="button" class="home-cotd-toggle" id="homeCotdToggle">' +
        '<span class="stock-name">' + escapeHtml(cotd.card || cotd.player) + '</span>' +
        (cotd.buyUnderAUD != null ? '<span class="stock-meta">Buy under A$' + Math.round(Number(cotd.buyUnderAUD)) + '</span>' : '') +
        '</button>' +
        '<div class="hidden" id="homeCotdBlurb"><p class="hint">' + escapeHtml(cotd.reason || '') + '</p>' +
        '<button type="button" class="btn" id="homeCotdCalc">Calc</button></div>';
      $('homeCotdToggle').addEventListener('click', function () {
        $('homeCotdBlurb').classList.toggle('hidden');
      });
      $('homeCotdCalc').addEventListener('click', function () {
        var bidTab = document.querySelector('[data-tab="bid"]');
        if (bidTab) bidTab.click();
        var name = document.getElementById('bidCardName');
        if (name) {
          name.value = cotd.card || cotd.player || '';
          name.dispatchEvent(new Event('input', { bubbles: true }));
        }
      });
    }

    function renderHot() {
      var data = window.FlipHotList ? window.FlipHotList.normalizeHotList(loadJson('fc_hotlist', null)) : null;
      var box = $('homeHot');
      if (!box) return;
      var players = data && data.players ? data.players.slice(0, 3) : [];
      if (!players.length) {
        box.innerHTML = '<div class="empty-card">Hot list will show here after it loads.</div>';
        return;
      }
      box.innerHTML = players.map(function (p) {
        var target = (p.targets && p.targets[0]) || null;
        return '<div class="home-hot-row"><span class="stock-name">' + escapeHtml(p.player) + '</span>' +
          (p.tag ? '<span class="hot-tag tag-hold">' + escapeHtml(p.tag) + '</span>' : '') +
          (target && target.buyUnderAud != null ? '<span class="stock-meta">Buy under A$' + Number(target.buyUnderAud).toFixed(2) + '</span>' : '') +
          '</div>';
      }).join('') + '<button type="button" class="text-btn" id="homeSeeHot">See all</button>';
      $('homeSeeHot').addEventListener('click', function () {
        var hotTab = document.querySelector('[data-tab="hot"]');
        if (hotTab) hotTab.click();
      });
    }

    function renderMoney() {
      var box = $('homeMoney');
      if (!box) return;
      if (!feedKey()) {
        box.innerHTML = '';
        box.classList.add('hidden');
        return;
      }
      box.classList.remove('hidden');
      var sum = H.stockSummary(loadJson('fc_feed_stock', []) || []);
      var profit = H.profitWindows(loadJson('fc_flips', []) || [], new Date());
      box.innerHTML = '<button type="button" class="money-tile" data-go="stock"><span>For sale</span><strong>' + sum.count + '</strong></button>' +
        '<button type="button" class="money-tile" data-go="stock"><span>Stock value</span><strong>A$' + sum.value.toFixed(2) + '</strong></button>' +
        '<button type="button" class="money-tile" data-go="stock"><span>Dead / above market</span><strong>' + sum.dead + ' / ' + sum.above + '</strong></button>' +
        (profit ? '<button type="button" class="money-tile" data-go="tools"><span>Profit week / month</span><strong>A$' + profit.week.toFixed(2) + ' / A$' + profit.month.toFixed(2) + '</strong></button>' : '');
      box.querySelectorAll('[data-go]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var tab = document.querySelector('[data-tab="' + btn.dataset.go + '"]');
          if (tab) tab.click();
        });
      });
    }

    function renderSellNow() {
      var box = $('homeSellNow');
      if (!box) return;
      var day = new Date().getDay();
      if (day !== 0 && day !== 1) {
        box.classList.add('hidden');
        box.innerHTML = '';
        return;
      }
      var parsed = H.parseAlerts(loadJson('fc_alerts', null));
      var picks = H.visibleAlerts(parsed.alerts, dismissedMap(), new Date()).filter(function (alert) {
        return alert.type === 'sellnow';
      });
      if (!picks.length) {
        box.classList.add('hidden');
        return;
      }
      box.classList.remove('hidden');
      box.innerHTML = '<div class="kicker">Sell-now picks</div>' + picks.map(function (alert) {
        return '<div class="stock-name">' + escapeHtml(alert.title) + '</div><div class="stock-meta">' + escapeHtml(alert.detail) + '</div>';
      }).join('');
    }

    function renderAll() {
      renderQuick();
      renderAlerts();
      renderCotd();
      renderHot();
      renderMoney();
      renderSellNow();
    }

    function refresh() {
      var jobs = [];
      if (window.FlipHotList) {
        jobs.push(window.FlipHotList.loadHotList().catch(function () {}));
      }
      if (window.FlipCotd) {
        jobs.push(fetch(window.FlipCotd.cotdUrl(), { cache: 'no-store' }).then(function (res) {
          return res.ok ? res.json() : null;
        }).then(function (json) {
          if (json) localStorage.setItem('fc_cotd', JSON.stringify(json));
        }).catch(function () {}));
      }
      var key = feedKey();
      if (key) {
        jobs.push(fetch(F.feedUrl(key, 'alerts'), { cache: 'no-store' }).then(function (res) {
          if (!res.ok) throw new Error('alerts');
          return res.json();
        }).then(function (json) {
          localStorage.setItem('fc_alerts', JSON.stringify(json));
        }).catch(function () {}));
        jobs.push(fetch(F.feedUrl(key, 'forsale'), { cache: 'no-store' }).then(function (res) {
          return res.text().then(function (text) {
            if (!res.ok || F.looksLikeHtml(text)) return;
            localStorage.setItem('fc_feed_stock', JSON.stringify(F.rowsToObjects(F.parseCsv(text))));
          });
        }).catch(function () {}));
      }
      return Promise.all(jobs).then(renderAll);
    }

    if ($('homeMv')) $('homeMv').addEventListener('input', renderQuick);
    if ($('homeFullCalc')) $('homeFullCalc').addEventListener('click', function () {
      var bidTab = document.querySelector('[data-tab="bid"]');
      if (bidTab) bidTab.click();
      var comp = document.getElementById('comp1');
      if (comp) {
        comp.value = $('homeMv').value;
        comp.dispatchEvent(new Event('input', { bubbles: true }));
      }
    });
    if ($('homeRefresh')) $('homeRefresh').addEventListener('click', function () { refresh(); });

    var startY = 0;
    var home = $('panel-home');
    if (home) {
      home.addEventListener('touchstart', function (ev) {
        startY = ev.touches[0].clientY;
      }, { passive: true });
      home.addEventListener('touchend', function (ev) {
        if (window.scrollY > 0) return;
        if (ev.changedTouches[0].clientY - startY > 70) refresh();
      }, { passive: true });
    }

    var moreTab = document.querySelector('.nav [data-tab="more"]');
    if (moreTab) moreTab.addEventListener('click', function () {
      markSeen();
    });

    window.FlipHomeRefresh = renderAll;
    renderAll();
    refresh();
  })();
}
