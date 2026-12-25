(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.FlipCotd = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var COTD_URL = 'https://gist.githubusercontent.com/jasondbzlegends-lab/b6a1fa402fe909ceb523a68238745806/raw/cotd.json';
  var CACHE_KEY = 'fc_cotd';
  var DISMISS_KEY = 'fc_cotd_dismissed';

  function cacheBustHour(now) {
    var d = now || new Date();
    function pad(n) { return String(n).padStart(2, '0'); }
    return String(d.getFullYear()) + pad(d.getMonth() + 1) + pad(d.getDate()) + pad(d.getHours());
  }

  function cotdUrl(now) {
    return COTD_URL + '?h=' + cacheBustHour(now);
  }

  function daysOld(dateStr, now) {
    var match = String(dateStr || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!match) return 999;
    var then = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    var today = now || new Date();
    var local = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
    return Math.round((local - then) / 86400000);
  }

  function shouldShow(cotd, dismissedDate, now) {
    if (!cotd || cotd.player == null || String(cotd.player).trim() === '') return false;
    if (daysOld(cotd.date, now) > 2) return false;
    if (dismissedDate && dismissedDate === cotd.date) return false;
    return true;
  }

  function normalizeCotd(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var buy = Number(raw.buyUnderAUD != null ? raw.buyUnderAUD : raw.buyUnderAud);
    return {
      date: raw.date || '',
      player: raw.player == null ? null : String(raw.player),
      team: raw.team || '',
      card: raw.card || '',
      buyUnderAUD: isFinite(buy) ? buy : null,
      tag: raw.tag || '',
      darkHorse: raw.darkHorse === true,
      reason: raw.reason || ''
    };
  }

  function findHotComp(cotd, hotData) {
    if (!cotd || !hotData || !Array.isArray(hotData.players)) return null;
    var player = hotData.players.find(function (p) {
      return String(p.player || '').toLowerCase() === String(cotd.player || '').toLowerCase();
    });
    if (!player) return null;
    var card = String(cotd.card || '').toLowerCase();
    var targets = player.targets || [];
    var target = targets.find(function (t) {
      var name = String(t.card || '').toLowerCase();
      return card && (name.indexOf(card) !== -1 || card.indexOf(name) !== -1);
    }) || targets[0];
    if (!target) return null;
    if (target.recentSoldAud != null) return target.recentSoldAud;
    var sold = (target.solds || []).find(function (s) { return s.priceAud != null; });
    return sold ? sold.priceAud : null;
  }

  return {
    COTD_URL: COTD_URL,
    CACHE_KEY: CACHE_KEY,
    DISMISS_KEY: DISMISS_KEY,
    cacheBustHour: cacheBustHour,
    cotdUrl: cotdUrl,
    daysOld: daysOld,
    shouldShow: shouldShow,
    normalizeCotd: normalizeCotd,
    findHotComp: findHotComp
  };
});

if (typeof document !== 'undefined') {
  (function () {
    'use strict';

    var C = window.FlipCotd;
    var H = window.FlipHotList;
    var $ = function (id) { return document.getElementById(id); };
    var current = null;

    function escapeHtml(s) {
      return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
        return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
      });
    }

    function readCache() {
      try { return C.normalizeCotd(JSON.parse(localStorage.getItem(C.CACHE_KEY) || 'null')); }
      catch (e) { return null; }
    }

    function render(cotd) {
      current = cotd;
      var banner = $('cotdBanner');
      if (!banner) return;
      var dismissed = localStorage.getItem(C.DISMISS_KEY) || '';
      if (!C.shouldShow(cotd, dismissed, new Date())) {
        banner.classList.add('hidden');
        return;
      }
      $('cotdTitle').innerHTML = escapeHtml(cotd.player) +
        (cotd.team ? ' · ' + escapeHtml(cotd.team) : '') +
        (cotd.card ? '<div class="cotd-reason">' + escapeHtml(cotd.card) + '</div>' : '') +
        (cotd.darkHorse ? ' <span class="hot-tag tag-dark">DARK HORSE</span>' : '');
      $('cotdBuy').textContent = cotd.buyUnderAUD != null ? 'Buy under A$' + Number(cotd.buyUnderAUD).toFixed(2) : '';
      $('cotdReason').textContent = cotd.reason || '';
      banner.classList.remove('hidden');
    }

    function load() {
      return fetch(C.cotdUrl(), { cache: 'no-store' }).then(function (res) {
        if (!res.ok) throw new Error('cotd');
        return res.json();
      }).then(function (json) {
        localStorage.setItem(C.CACHE_KEY, JSON.stringify(json));
        render(C.normalizeCotd(json));
      }).catch(function () {
        render(readCache());
      });
    }

    function hotData() {
      try {
        return H && H.normalizeHotList(JSON.parse(localStorage.getItem('fc_hotlist') || 'null'));
      } catch (e) {
        return null;
      }
    }

    function openCard() {
      if (!current) return;
      var hotTab = document.querySelector('[data-tab="hot"]');
      var bidTab = document.querySelector('[data-tab="bid"]');
      var onBid = document.getElementById('panel-bid').classList.contains('active');
      if (onBid && hotTab) {
        hotTab.click();
        window.setTimeout(function () {
          var cards = document.querySelectorAll('.hot-card');
          cards.forEach(function (card) {
            var name = card.querySelector('.stock-name');
            if (name && name.textContent === current.player) {
              card.classList.add('cotd-hit');
              card.scrollIntoView({ block: 'center' });
              var expand = card.querySelector('[data-expand]');
              if (expand) expand.click();
            }
          });
        }, 50);
        return;
      }
      if (bidTab) bidTab.click();
      var comp = C.findHotComp(current, hotData());
      var nameField = document.getElementById('bidCardName');
      if (nameField) {
        nameField.value = current.card || current.player || '';
        nameField.dispatchEvent(new Event('input', { bubbles: true }));
      }
      var comp1 = document.getElementById('comp1');
      if (comp1 && comp != null) {
        comp1.value = String(comp);
        comp1.dispatchEvent(new Event('input', { bubbles: true }));
      }
    }

    if ($('cotdOpen')) $('cotdOpen').addEventListener('click', openCard);
    if ($('cotdDismiss')) $('cotdDismiss').addEventListener('click', function () {
      if (current && current.date) localStorage.setItem(C.DISMISS_KEY, current.date);
      if ($('cotdBanner')) $('cotdBanner').classList.add('hidden');
    });

    load();
  })();
}
