(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.FlipHotList = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var GIST_URL = 'https://gist.githubusercontent.com/jasondbzlegends-lab/b6a1fa402fe909ceb523a68238745806/raw/hotlist.json';
  var REPO_URL = 'data/hotlist.json';
  var CACHE_KEY = 'fc_hotlist';
  var DEFAULT_FOOTNOTE = 'Prices from eBay solds via SportsCardsPro, Dec 2026. Buy-under = keeps ≥A$5 and ≥15% profit after 13% eBay fees, excludes postage. Check CardLadder before buying.';
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function num(value) {
    var n = Number(value);
    return isFinite(n) ? n : null;
  }

  function cacheBustHour(now) {
    var d = now || new Date();
    function pad(n) { return String(n).padStart(2, '0'); }
    return String(d.getFullYear()) + pad(d.getMonth() + 1) + pad(d.getDate()) + pad(d.getHours());
  }

  function gistUrl(now) {
    return GIST_URL + '?h=' + cacheBustHour(now);
  }

  function formatUpdated(raw) {
    if (raw == null || raw === '') return '';
    var text = String(raw).trim();
    var dateOnly = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (dateOnly) {
      return 'Updated ' + Number(dateOnly[3]) + ' ' + MONTHS[Number(dateOnly[2]) - 1];
    }
    var parsed = new Date(text);
    if (isNaN(parsed.getTime())) return 'Updated ' + text;
    var hasTime = /T|\d{1,2}:\d{2}/.test(text);
    var label = 'Updated ' + parsed.getDate() + ' ' + MONTHS[parsed.getMonth()];
    if (!hasTime) return label;
    var hours = parsed.getHours();
    var minutes = String(parsed.getMinutes()).padStart(2, '0');
    var suffix = hours >= 12 ? 'PM' : 'AM';
    var hour12 = hours % 12 || 12;
    return label + ', ' + hour12 + ':' + minutes + ' ' + suffix;
  }

  function normalizeSold(sold) {
    sold = sold || {};
    return {
      date: sold.date || '',
      priceAud: num(sold.priceAud != null ? sold.priceAud : sold.priceAUD),
      priceUsd: num(sold.priceUsd != null ? sold.priceUsd : sold.priceUSD),
      url: sold.url || '',
      source: sold.source || 'SportsCardsPro'
    };
  }

  function normalizeTarget(target) {
    target = target || {};
    var solds = target.solds || target.recentSolds || [];
    var normalizedSolds = Array.isArray(solds) ? solds.map(normalizeSold) : [];
    var recent = normalizedSolds.find(function (s) { return s.priceAud != null; });
    return {
      card: target.card || '',
      buyUnderAud: num(target.buyUnderAud != null ? target.buyUnderAud : target.buyUnderAUD),
      recentSoldAud: num(target.recentSoldAud != null ? target.recentSoldAud : (recent && recent.priceAud)),
      solds: normalizedSolds
    };
  }

  function normalizePlayer(player, index) {
    player = player || {};
    var trend = String(player.trend || '').toLowerCase();
    return {
      rank: player.rank != null ? player.rank : index + 1,
      player: player.player || 'Unknown player',
      team: player.team || '',
      tag: player.tag || '',
      liquidity: player.liquidity || '',
      why: player.why || '',
      catalyst: player.catalyst || '',
      risk: player.risk || '',
      darkHorse: player.darkHorse === true,
      trend: trend === 'up' || trend === 'down' || trend === 'flat' ? trend : '',
      isNew: player.new === true,
      targets: Array.isArray(player.targets) ? player.targets.map(normalizeTarget) : []
    };
  }

  function normalizeHotList(raw) {
    var players = [];
    var updated = '';
    var footnote = '';
    if (Array.isArray(raw)) {
      players = raw;
      updated = (raw[0] && raw[0].updated) || '';
    } else if (raw && typeof raw === 'object') {
      players = Array.isArray(raw.players) ? raw.players : [];
      updated = raw.updated || (players[0] && players[0].updated) || '';
      footnote = raw.footnote || '';
    } else {
      return null;
    }
    return {
      updated: updated,
      footnote: footnote || DEFAULT_FOOTNOTE,
      players: players.map(normalizePlayer)
    };
  }

  function readCache() {
    try {
      return normalizeHotList(JSON.parse(localStorage.getItem(CACHE_KEY) || 'null'));
    } catch (e) {
      return null;
    }
  }

  function writeCache(raw) {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(raw));
    } catch (e) {}
  }

  function fetchJson(url) {
    return fetch(url, { cache: 'no-store' }).then(function (res) {
      if (!res.ok) throw new Error('hotlist');
      return res.json();
    }).then(function (json) {
      var normalized = normalizeHotList(json);
      if (!normalized || !normalized.players.length) throw new Error('hotlist');
      return { raw: json, data: normalized };
    });
  }

  function loadHotList() {
    return fetchJson(gistUrl()).catch(function () {
      var cached = readCache();
      if (cached && cached.players.length) return { raw: null, data: cached, cached: true };
      return fetchJson(REPO_URL);
    }).then(function (result) {
      if (result.raw) writeCache(result.raw);
      return result.data;
    });
  }

  return {
    GIST_URL: GIST_URL,
    cacheBustHour: cacheBustHour,
    gistUrl: gistUrl,
    formatUpdated: formatUpdated,
    normalizeHotList: normalizeHotList,
    loadHotList: loadHotList
  };
});

if (typeof document !== 'undefined') {
  (function () {
    'use strict';

    var M = window.FlipMath;
    var H = window.FlipHotList;
    var $ = function (id) { return document.getElementById(id); };
    var filter = 'ALL';
    var data = null;

    function aud(x) {
      if (x == null || !isFinite(x)) return '';
      return 'A$' + M.round2(x).toFixed(2);
    }

    function tagClass(tag) {
      if (tag === 'FLIP NOW') return 'tag-flip';
      if (tag === 'DIP BUY') return 'tag-dip';
      return 'tag-hold';
    }

    function trendArrow(trend) {
      if (trend === 'up') return '↑';
      if (trend === 'down') return '↓';
      if (trend === 'flat') return '→';
      return '';
    }

    function escapeHtml(s) {
      return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
        return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
      });
    }

    function render() {
      var list = $('hotList');
      if (!data || !data.players) {
        list.innerHTML = '<div class="empty-card">Hot list unavailable. Check the connection and try again.</div>';
        return;
      }
      $('hotUpdated').textContent = H.formatUpdated(data.updated) || 'Hot List';
      $('hotFootnote').textContent = data.footnote || '';
      var players = data.players.filter(function (p) {
        if (filter === 'ALL') return true;
        if (filter === 'FLIP') return p.tag === 'FLIP NOW';
        if (filter === 'DIP') return p.tag === 'DIP BUY';
        if (filter === 'DARK') return p.darkHorse === true;
        return p.tag === 'HOLD';
      });
      if (!players.length) {
        list.innerHTML = '<div class="empty-card">No players in this filter.</div>';
        return;
      }
      list.innerHTML = players.map(function (p, index) {
        var target = (p.targets && p.targets[0]) || null;
        var buy = target && target.buyUnderAud != null ? '<div class="hot-buy">Buy under ' + aud(target.buyUnderAud) + '</div>' : '';
        return '<article class="hot-card" data-index="' + index + '">' +
          '<button type="button" class="hot-summary" data-expand="' + index + '">' +
          '<div class="hot-top"><span class="hot-rank">' + escapeHtml(p.rank) + '</span>' +
          '<span class="stock-name">' + escapeHtml(p.player) + '</span>' +
          (p.trend ? '<span class="hot-trend" aria-label="Trend ' + escapeHtml(p.trend) + '">' + trendArrow(p.trend) + '</span>' : '') +
          '<span class="stock-meta">' + escapeHtml(p.team) + '</span></div>' +
          '<div class="hot-chips">' +
          (p.tag ? '<span class="hot-tag ' + tagClass(p.tag) + '">' + escapeHtml(p.tag) + '</span>' : '') +
          (p.liquidity ? '<span class="hot-liq">' + escapeHtml(p.liquidity) + '</span>' : '') +
          (p.darkHorse ? '<span class="hot-tag tag-dark">DARK HORSE</span>' : '') +
          (p.isNew ? '<span class="hot-tag tag-new">NEW</span>' : '') +
          '</div>' +
          (target && target.card ? '<div class="stock-meta">' + escapeHtml(target.card) + '</div>' + buy : '<div class="stock-meta">No buy target</div>') +
          '</button>' +
          '<div class="hot-detail hidden" id="hotDetail' + index + '"></div>' +
          '</article>';
      }).join('');
      list.querySelectorAll('[data-expand]').forEach(function (btn) {
        btn.addEventListener('click', function () { toggle(Number(btn.dataset.expand), players); });
      });
    }

    function toggle(index, players) {
      var player = players[index];
      var box = $('hotDetail' + index);
      if (!player || !box) return;
      if (!box.classList.contains('hidden')) {
        box.classList.add('hidden');
        return;
      }
      var extras = (player.targets || []).slice(1).map(function (t) {
        var under = t.buyUnderAud != null ? ' · buy under ' + aud(t.buyUnderAud) : '';
        return '<div class="stock-meta">' + escapeHtml(t.card) + under + '</div>';
      }).join('');
      var solds = [];
      (player.targets || []).forEach(function (t) {
        (t.solds || []).forEach(function (s) {
          var price = s.priceAud != null ? aud(s.priceAud) : (s.priceUsd != null ? 'US$' + M.round2(s.priceUsd).toFixed(2) : '');
          solds.push('<div class="stock-meta">' + escapeHtml(s.date || '') +
            (price ? ' · ' + price : '') +
            (s.url ? ' · ' + ((window.FlipHobby && window.FlipHobby.itemIdFrom(s.url)) ? window.FlipHobby.linksHtml(s.url, s.url) : '<a href="' + escapeHtml(s.url) + '" target="_blank" rel="noopener">' + escapeHtml(s.source || 'Source') + '</a>') : '') +
            '</div>');
        });
      });
      var target = (player.targets && player.targets[0]) || null;
      box.innerHTML = (player.why ? '<p class="hint">' + escapeHtml(player.why) + '</p>' : '') +
        (player.catalyst ? '<p class="hint">Catalyst: ' + escapeHtml(player.catalyst) + '</p>' : '') +
        (player.risk ? '<p class="hint">Risk: ' + escapeHtml(player.risk) + '</p>' : '') +
        extras +
        (solds.length ? solds.join('') : '') +
        (target && target.card ? '<button type="button" class="btn" data-calc="' + index + '">Calc</button>' +
          '<button type="button" class="btn secondary" data-search="' + index + '">Search</button>' : '');
      box.classList.remove('hidden');
      var calc = box.querySelector('[data-calc]');
      if (calc) calc.addEventListener('click', function (ev) {
        ev.stopPropagation();
        prefill(player);
      });
      var search = box.querySelector('[data-search]');
      if (search) search.addEventListener('click', function (ev) {
        ev.stopPropagation();
        var urls = M.searchUrls(target.card);
        window.open(urls.ebay, '_blank', 'noopener');
      });
    }

    function prefill(player) {
      var target = player.targets[0];
      if (!target) return;
      var comp = target.recentSoldAud != null ? target.recentSoldAud : target.buyUnderAud;
      var bidTab = document.querySelector('[data-tab="bid"]');
      if (bidTab) bidTab.click();
      var comp1 = document.getElementById('comp1');
      if (comp1 && comp != null) {
        comp1.value = String(comp);
        comp1.dispatchEvent(new Event('input', { bubbles: true }));
      }
      var nameField = document.getElementById('bidCardName');
      if (nameField) {
        nameField.value = target.card || '';
        nameField.dispatchEvent(new Event('input', { bubbles: true }));
      }
    }

    document.querySelectorAll('[data-hot-filter]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        filter = btn.dataset.hotFilter;
        document.querySelectorAll('[data-hot-filter]').forEach(function (b) {
          b.classList.toggle('on', b === btn);
        });
        render();
      });
    });

    H.loadHotList().then(function (loaded) {
      data = loaded;
      render();
    }).catch(function () {
      data = null;
      render();
    });
  })();
}
