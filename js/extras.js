(function () {
  'use strict';

  var L = window.FlipLadder;
  var D = window.FlipDecode;
  var W = window.FlipWins;
  var F = window.FlipFeed;
  var $ = function (id) { return document.getElementById(id); };

  function savedSettings() {
    try {
      return JSON.parse(localStorage.getItem('fc_settings') || '{}') || {};
    } catch (e) {
      return {};
    }
  }

  function fx() {
    var saved = savedSettings();
    return Number(saved.fxMode === 'manual' ? saved.fxManual : saved.fxLast) || 1.5206;
  }

  function chOpts() {
    var saved = savedSettings();
    var ship = Number(saved.chShipUsd);
    var intl = Number(saved.chIntlUsd);
    var feePct = Number(saved.chFeePct);
    return {
      ship: Number.isFinite(ship) && ship >= 0 ? ship : 2.72,
      intl: Number.isFinite(intl) && intl >= 0 ? intl : 1.75,
      fee: 1 + ((Number.isFinite(feePct) ? feePct : 5) / 100)
    };
  }

  function feedKey() {
    return F.cleanKey(localStorage.getItem('fc_feed_key') || '');
  }

  function ladderHtml(comp) {
    var rows = L.bidLadder(comp, fx(), chOpts());
    if (!rows.length) return '';
    return '<table class="ladder"><thead><tr><th>Bid</th><th>Landed</th><th>x</th><th>Profit</th><th></th></tr></thead><tbody>' +
      rows.map(function (row) {
        return '<tr data-bid="' + row.bidUsd + '"><td>US$' + row.bidUsd + '</td><td>A$' + row.landedAud.toFixed(2) +
          '</td><td>' + row.multiple.toFixed(2) + '</td><td>A$' + row.profitAud.toFixed(2) +
          '</td><td><span class="ladder-tag ' + row.tag + '">' + row.tag + '</span></td></tr>';
      }).join('') + '</tbody></table>';
  }

  function bindLadder(box, onPick) {
    if (!box) return;
    box.querySelectorAll('[data-bid]').forEach(function (row) {
      row.addEventListener('click', function () { onPick(row.dataset.bid); });
    });
  }

  function renderBidLadder() {
    var box = $('bidLadder');
    if (!box) return;
    var comp = parseFloat($('comp1').value);
    box.innerHTML = comp > 0 ? ladderHtml(comp) : '';
    bindLadder(box, function (bid) {
      $('yourBid').value = bid;
      $('yourBid').dispatchEvent(new Event('input', { bubbles: true }));
      var more = $('bidMore');
      if (more) more.open = true;
    });
    renderStale();
    renderWon();
  }

  function renderHomeLadder() {
    var box = $('homeLadder');
    if (!box) return;
    var comp = parseFloat($('homeMv').value);
    box.innerHTML = comp > 0 ? ladderHtml(comp) : '';
    bindLadder(box, function (bid) {
      var full = $('homeFullCalc');
      if (full) full.click();
      var yourBid = $('yourBid');
      if (yourBid) {
        yourBid.value = bid;
        yourBid.dispatchEvent(new Event('input', { bubbles: true }));
      }
    });
  }

  function staleHtml(level) {
    if (level === 'red') return '<p class="stale stale-red">Stale/unsourced comp - verify</p>';
    if (level === 'amber') return '<p class="stale stale-amber">Stale/unsourced comp - verify</p>';
    return '';
  }

  function renderStale() {
    var line = $('bidVerdictLine');
    if (!line) return;
    var old = $('bidStale');
    if (old) old.remove();
    if (!(parseFloat($('comp1').value) > 0)) return;
    var level = L.staleLevel($('compDate') && $('compDate').value, new Date());
    if (!level) return;
    line.insertAdjacentHTML('afterend', '<div id="bidStale">' + staleHtml(level) + '</div>');
  }

  function renderWon() {
    var btn = $('wonItBtn');
    if (!btn) return;
    var show = parseFloat($('yourBid') && $('yourBid').value) > 0 || parseFloat($('comp1').value) > 0;
    btn.classList.toggle('hidden', !show);
  }

  function renderDecoder(targetId, title) {
    var box = $(targetId);
    if (!box) return;
    if (!title) {
      box.innerHTML = '';
      return;
    }
    var result = D.decodeTitle(title);
    box.innerHTML = result.chips.map(function (chip) {
      return '<span class="hot-tag tag-hold">' + chip + '</span>';
    }).join('') + '<p class="hint">' + result.warning + '</p>';
  }

  function checksHtml() {
    var items = [
      'Parallel exact, e.g. Gold Geometric vs Gold Refractor, Orange Geo vs Orange',
      'Serial run matches the card',
      'Raw vs graded, and the grade',
      'Sticker auto vs on-card auto',
      'League or version, e.g. EuroLeague vs NBA',
      'Base vs Prizm parallel, PRIZM stamp on the back'
    ];
    var saved = {};
    try { saved = JSON.parse(sessionStorage.getItem('fc_version_checks') || '{}'); } catch (e) {}
    var all = items.every(function (_, i) { return saved[i]; });
    return '<details class="fold" id="versionCheck"' + (all ? '' : ' open') + '><summary>Version check</summary>' +
      items.map(function (item, i) {
        return '<label class="check-row"><input type="checkbox" data-check="' + i + '"' + (saved[i] ? ' checked' : '') + '> ' + item + '</label>';
      }).join('') + '</details>';
  }

  function bindChecks() {
    document.querySelectorAll('[data-check]').forEach(function (box) {
      box.addEventListener('change', function () {
        var saved = {};
        document.querySelectorAll('[data-check]').forEach(function (item) {
          saved[item.dataset.check] = item.checked;
        });
        sessionStorage.setItem('fc_version_checks', JSON.stringify(saved));
        var all = Object.keys(saved).length === 6 && Object.keys(saved).every(function (k) { return saved[k]; });
        if (all && $('versionCheck')) $('versionCheck').open = false;
      });
    });
  }

  function toast(text) {
    var el = $('toast');
    if (!el) return;
    el.textContent = text;
    el.classList.remove('hidden');
    setTimeout(function () { el.classList.add('hidden'); }, 2200);
  }

  function queueWin(entry) {
    var queue = [];
    try { queue = JSON.parse(localStorage.getItem('fc_wins_queue') || '[]'); } catch (e) {}
    queue.push(entry);
    localStorage.setItem('fc_wins_queue', JSON.stringify(queue));
  }

  function syncWins() {
    var key = feedKey();
    var token = localStorage.getItem('fc_gist_token') || '';
    var queue = [];
    try { queue = JSON.parse(localStorage.getItem('fc_wins_queue') || '[]'); } catch (e) {}
    if (!key || !token || !queue.length || !navigator.onLine) return Promise.resolve(false);
    var rawUrl = 'https://gist.githubusercontent.com/jasondbzlegends-lab/' + key + '/raw/wins.json?t=' + Date.now();
    return fetch(rawUrl, { cache: 'no-store' }).then(function (res) {
      if (res.status === 404) return [];
      if (!res.ok) throw new Error('read');
      return res.text().then(function (text) { return W.parseWins(text); });
    }).then(function (existing) {
      var next = existing.concat(queue.map(W.normalizeWin));
      return fetch('https://api.github.com/gists/' + key, {
        method: 'PATCH',
        headers: {
          Authorization: 'Bearer ' + token,
          Accept: 'application/vnd.github+json',
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ files: { 'wins.json': { content: JSON.stringify(next, null, 2) } } })
      }).then(function (res) {
        if (!res.ok) throw new Error('write');
        localStorage.setItem('fc_wins_queue', '[]');
        return true;
      });
    }).catch(function () { return false; });
  }

  function openWon() {
    var sheet = $('wonSheet');
    $('wonCard').value = ($('bidCardName') && $('bidCardName').value) || ($('decodeTitle') && $('decodeTitle').value) || '';
    $('wonBid').value = ($('yourBid') && $('yourBid').value) || '';
    $('wonShip').value = String(chOpts().ship);
    $('wonBuyer').value = localStorage.getItem('fc_who') || 'Jason';
    sheet.classList.remove('hidden');
    renderWonLanded();
  }

  function renderWonLanded() {
    var line = $('wonLanded');
    if (!line) return;
    var opts = chOpts();
    var entry = W.normalizeWin({
      bidUSD: $('wonBid') && $('wonBid').value,
      shipUSD: $('wonShip') && $('wonShip').value
    });
    if (!(entry.bidUSD > 0)) {
      line.textContent = 'Landed includes Intl ship ~US$' + opts.intl.toFixed(2) + '.';
      return;
    }
    var landed = W.landedAud(entry, fx(), opts.intl);
    line.textContent = 'Landed A$' + landed.toFixed(2) + ' · Intl ship ~US$' + opts.intl.toFixed(2);
  }

  function saveWon() {
    var entry = W.normalizeWin({
      ts: new Date().toISOString(),
      buyer: $('wonBuyer').value,
      player: $('wonPlayer').value,
      card: $('wonCard').value,
      bidUSD: $('wonBid').value,
      shipUSD: $('wonShip').value,
      itemId: $('wonItem').value,
      notes: $('wonNotes').value
    });
    localStorage.setItem('fc_who', entry.buyer);
    queueWin(entry);
    var landed = W.landedAud(entry, fx(), chOpts().intl);
    $('wonSheet').classList.add('hidden');
    syncWins().then(function (ok) {
      toast((ok ? 'Win saved' : 'Win saved on this phone') + ' · landed A$' + landed.toFixed(2));
    });
  }

  if ($('comp1')) $('comp1').addEventListener('input', renderBidLadder);
  if ($('compDate')) $('compDate').addEventListener('input', renderStale);
  if ($('yourBid')) $('yourBid').addEventListener('input', renderWon);
  if ($('homeMv')) $('homeMv').addEventListener('input', renderHomeLadder);
  if ($('decodeTitle')) $('decodeTitle').addEventListener('input', function () {
    renderDecoder('decodeOut', $('decodeTitle').value);
  });
  if ($('wonItBtn')) $('wonItBtn').addEventListener('click', openWon);
  if ($('wonBid')) $('wonBid').addEventListener('input', renderWonLanded);
  if ($('wonShip')) $('wonShip').addEventListener('input', renderWonLanded);
  if ($('wonSave')) $('wonSave').addEventListener('click', saveWon);
  if ($('wonCancel')) $('wonCancel').addEventListener('click', function () { $('wonSheet').classList.add('hidden'); });
  if ($('gistToken')) {
    $('gistToken').value = localStorage.getItem('fc_gist_token') ? 'saved' : '';
    $('gistToken').addEventListener('change', function () {
      var value = $('gistToken').value.trim();
      if (value && value !== 'saved') localStorage.setItem('fc_gist_token', value);
      syncWins();
    });
  }

  var bidLine = $('bidVerdictLine');
  if (bidLine && !$('versionCheck')) {
    bidLine.insertAdjacentHTML('beforebegin', checksHtml());
    bindChecks();
  }

  window.FlipExtras = { renderBidLadder: renderBidLadder, renderHomeLadder: renderHomeLadder, staleHtml: staleHtml, syncWins: syncWins };
  renderBidLadder();
  renderHomeLadder();
  syncWins();
  window.addEventListener('online', function () { syncWins(); });
})();
