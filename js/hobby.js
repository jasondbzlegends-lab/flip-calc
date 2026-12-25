(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FlipHobby = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var TYPE = '1';

  function itemIdFrom(value) {
    var text = String(value || '').trim();
    if (/^\d+$/.test(text)) return text;
    var match = text.match(/(?:market\/item\/|sharecard\/|carddetails\/|item\/|[?&]id=)(\d+)/i);
    return match ? match[1] : '';
  }

  function webUrl(id, fallback) {
    var itemId = itemIdFrom(id) || itemIdFrom(fallback);
    if (fallback && /^https?:\/\//i.test(String(fallback))) return String(fallback);
    if (!itemId) return '';
    return 'https://www.cardhobby.com.cn/market/item/' + encodeURIComponent(itemId);
  }

  function appUrl(id) {
    var itemId = itemIdFrom(id);
    if (!itemId) return '';
    return 'cardhobby://h5/open?id=' + encodeURIComponent(itemId) + '&type=' + TYPE;
  }

  function preferApp(settings) {
    if (!settings || settings.openCardHobbyApp == null) return true;
    return settings.openCardHobbyApp !== false;
  }

  function escapeAttr(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch];
    });
  }

  function linksHtml(id, fallbackWeb) {
    var itemId = itemIdFrom(id) || itemIdFrom(fallbackWeb);
    var web = webUrl(itemId, fallbackWeb);
    if (!itemId || !web) {
      return web ? '<a href="' + escapeAttr(web) + '" target="_blank" rel="noopener">Web</a>' : '';
    }
    return '<span class="hobby-links">' +
      '<button type="button" class="hobby-app" data-hobby-open="' + escapeAttr(itemId) + '" data-hobby-web="' + escapeAttr(web) + '">Open in app</button>' +
      '<a class="hobby-web" href="' + escapeAttr(web) + '" target="_blank" rel="noopener noreferrer">Web</a>' +
      '</span>';
  }

  function openItem(id, fallbackWeb, options) {
    options = options || {};
    var web = webUrl(id, fallbackWeb);
    var app = appUrl(id);
    var useApp = options.preferApp !== false && !!app;
    if (!useApp) {
      if (web && typeof window !== 'undefined') window.open(web, '_blank', 'noopener,noreferrer');
      return { mode: 'web', web: web, app: app };
    }
    if (typeof window === 'undefined') return { mode: 'app', web: web, app: app };
    var done = false;
    var fallbackWin = null;
    try { fallbackWin = window.open('about:blank', '_blank'); } catch (e) { fallbackWin = null; }
    function cancel() {
      done = true;
    }
    function onHide() {
      if (document.hidden) cancel();
    }
    function closeFallback() {
      if (fallbackWin && !fallbackWin.closed) {
        try { fallbackWin.close(); } catch (e) {}
      }
    }
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', cancel);
    window.location.href = app;
    window.setTimeout(function () {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', cancel);
      if (done || document.hidden) {
        closeFallback();
        return;
      }
      if (!web) {
        closeFallback();
        return;
      }
      if (fallbackWin && !fallbackWin.closed) {
        try { fallbackWin.opener = null; } catch (e) {}
        fallbackWin.location.href = web;
        return;
      }
      window.open(web, '_blank', 'noopener,noreferrer');
    }, options.delayMs == null ? 1500 : options.delayMs);
    return { mode: 'app', web: web, app: app };
  }

  return {
    TYPE: TYPE,
    itemIdFrom: itemIdFrom,
    webUrl: webUrl,
    appUrl: appUrl,
    preferApp: preferApp,
    linksHtml: linksHtml,
    openItem: openItem
  };
});

if (typeof document !== 'undefined') {
  document.addEventListener('click', function (ev) {
    var btn = ev.target.closest && ev.target.closest('[data-hobby-open]');
    if (!btn) return;
    ev.preventDefault();
    var saved = {};
    try { saved = JSON.parse(localStorage.getItem('fc_settings') || '{}') || {}; } catch (e) {}
    window.FlipHobby.openItem(btn.dataset.hobbyOpen, btn.dataset.hobbyWeb, {
      preferApp: window.FlipHobby.preferApp(saved)
    });
  });
}
