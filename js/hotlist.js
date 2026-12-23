(function () {
  'use strict';

  var M = window.FlipMath;
  var $ = function (id) { return document.getElementById(id); };
  var filter = 'ALL';
  var data = null;

  function aud(x) {
    return 'A$' + M.round2(x).toFixed(2);
  }

  function tagClass(tag) {
    if (tag === 'FLIP NOW') return 'tag-flip';
    if (tag === 'DIP BUY') return 'tag-dip';
    return 'tag-hold';
  }

  function loadHotList() {
    return fetch('data/hotlist.json', { cache: 'no-store' }).then(function (res) {
      if (!res.ok) throw new Error('hotlist');
      return res.json();
    }).then(function (json) {
      data = json;
      localStorage.setItem('fc_hotlist', JSON.stringify(json));
      render();
    }).catch(function () {
      try {
        data = JSON.parse(localStorage.getItem('fc_hotlist') || 'null');
      } catch (e) {
        data = null;
      }
      render();
    });
  }

  function render() {
    var list = $('hotList');
    if (!data || !data.players) {
      list.innerHTML = '<p class="empty">Hot list unavailable.</p>';
      return;
    }
    $('hotUpdated').textContent = 'Updated ' + (data.updated || '');
    $('hotFootnote').textContent = data.footnote || '';
    var players = data.players.filter(function (p) {
      if (filter === 'ALL') return true;
      if (filter === 'FLIP') return p.tag === 'FLIP NOW';
      if (filter === 'DIP') return p.tag === 'DIP BUY';
      return p.tag === 'HOLD';
    });
    list.innerHTML = players.map(function (p) {
      var target = (p.targets && p.targets[0]) || null;
      return '<article class="hot-card" data-rank="' + p.rank + '">' +
        '<button type="button" class="hot-summary" data-expand="' + p.rank + '">' +
        '<div class="hot-top"><span class="hot-rank">' + p.rank + '</span>' +
        '<span class="stock-name">' + escapeHtml(p.player) + '</span>' +
        '<span class="stock-meta">' + escapeHtml(p.team) + '</span></div>' +
        '<div class="hot-chips"><span class="hot-tag ' + tagClass(p.tag) + '">' + escapeHtml(p.tag) + '</span>' +
        '<span class="hot-liq">' + escapeHtml(p.liquidity) + '</span></div>' +
        (target
          ? '<div class="stock-meta">' + escapeHtml(target.card) + '</div><div class="hot-buy">Buy under ' + aud(target.buyUnderAud) + '</div>'
          : '<div class="stock-meta">No buy target</div>') +
        '</button>' +
        '<div class="hot-detail hidden" id="hotDetail' + p.rank + '"></div>' +
        '</article>';
    }).join('');
    list.querySelectorAll('[data-expand]').forEach(function (btn) {
      btn.addEventListener('click', function () { toggle(Number(btn.dataset.expand)); });
    });
  }

  function toggle(rank) {
    var player = data.players.find(function (p) { return p.rank === rank; });
    var box = $('hotDetail' + rank);
    if (!box.classList.contains('hidden')) {
      box.classList.add('hidden');
      return;
    }
    var extras = (player.targets || []).slice(1).map(function (t) {
      return '<div class="stock-meta">' + escapeHtml(t.card) + ' · buy under ' + aud(t.buyUnderAud) + '</div>';
    }).join('');
    var solds = [];
    (player.targets || []).forEach(function (t) {
      (t.solds || []).forEach(function (s) {
        solds.push('<div class="stock-meta">' + escapeHtml(s.date || '') + ' · ' + aud(s.priceAud) +
          (s.url ? ' · <a href="' + escapeHtml(s.url) + '" target="_blank" rel="noopener">' + escapeHtml(s.source || 'Source') + '</a>' : '') +
          '</div>');
      });
    });
    var target = (player.targets && player.targets[0]) || null;
    box.innerHTML = '<p class="hint">' + escapeHtml(player.why || '') + '</p>' +
      (player.catalyst ? '<p class="hint">Catalyst: ' + escapeHtml(player.catalyst) + '</p>' : '') +
      (player.risk ? '<p class="hint">Risk: ' + escapeHtml(player.risk) + '</p>' : '') +
      extras +
      (solds.length ? solds.join('') : '<p class="hint">No recent solds listed.</p>') +
      (target ? '<button type="button" class="btn" data-calc="' + rank + '">Calc</button>' +
        '<button type="button" class="btn secondary" data-search="' + rank + '">Search</button>' : '');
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
    var comp = target.recentSoldAud || target.buyUnderAud;
    var bidTab = document.querySelector('[data-tab="bid"]');
    if (bidTab) bidTab.click();
    var comp1 = document.getElementById('comp1');
    if (comp1) {
      comp1.value = String(comp);
      comp1.dispatchEvent(new Event('input', { bubbles: true }));
    }
    var nameField = document.getElementById('bidCardName');
    if (nameField) {
      nameField.value = target.card;
      nameField.dispatchEvent(new Event('input', { bubbles: true }));
    }
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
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

  loadHotList();
})();
