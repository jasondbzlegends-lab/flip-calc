(function () {
  'use strict';

  var C = window.FlipCards;
  var $ = function (id) { return document.getElementById(id); };
  var selectMode = false;
  var selected = {};
  var publicCards = [];
  var size = '4x6';

  var SIZES = {
    '4x6': { page: '101.6mm 152.4mm', tagH: '50.8mm', perPage: 3, label: '4×6 (3 tags per label)' },
    '50x30': { page: '50mm 30mm', tagH: '30mm', perPage: 1, label: '50×30 mm (1 per label)' },
    '62x29': { page: '62mm 29mm', tagH: '29mm', perPage: 1, label: '62×29 mm (1 per label)' }
  };

  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function stockRows() {
    try { return JSON.parse(localStorage.getItem('fc_feed_stock') || '[]') || []; }
    catch (e) { return []; }
  }

  function askOf(row) {
    var n = parseFloat(String(row.Ask_AUD || '').replace(/[^0-9.-]/g, ''));
    return isFinite(n) && n > 0 ? n : null;
  }

  function loadPublic() {
    return fetch(C.cardsUrl(), { cache: 'no-store' }).then(function (res) {
      if (!res.ok) throw new Error('cards');
      return res.json();
    }).then(function (json) {
      localStorage.setItem(C.CACHE_KEY, JSON.stringify(json));
      publicCards = (json.cards || []).map(C.publicCard);
    }).catch(function () {
      try {
        var cached = JSON.parse(localStorage.getItem(C.CACHE_KEY) || 'null');
        publicCards = cached && cached.cards ? cached.cards.map(C.publicCard) : [];
      } catch (e) {
        publicCards = [];
      }
    });
  }

  function qrSvg(text) {
    if (typeof qrcode !== 'function') return '';
    var qr = qrcode(0, 'M');
    qr.addData(text);
    qr.make();
    return qr.createSvgTag(2, 0);
  }

  function refFor(row, index) {
    var loc = String(row.Location || 'TAG').replace(/\s+/g, '');
    var nn = String(index + 1).padStart(2, '0');
    return loc + '-' + nn;
  }

  function tagHtml(row, index) {
    var match = C.matchPublicCard(row, publicCards);
    var ask = askOf(row);
    var setLine = row['Year/Set'] || row.YearSet || row.Set || '';
    var qr = match ? qrSvg(C.publicUrl(match.id)) : '';
    return '<article class="tag tag-' + size + '">' +
      '<div class="tag-bar">FlipCalc</div>' +
      '<div class="tag-body">' +
      '<div class="tag-copy">' +
      '<div class="tag-player">' + escapeHtml(String(row.Player || '').toUpperCase()) + '</div>' +
      '<div class="tag-set">' + escapeHtml(setLine) + '</div>' +
      '<div class="tag-set">' + escapeHtml(row.Card || '') + '</div>' +
      '<div class="tag-ask">A$' + Math.round(ask) + '</div>' +
      '<div class="tag-offers">Offers welcome</div>' +
      '<div class="tag-ref">Ref ' + escapeHtml(refFor(row, index)) + '</div>' +
      '</div>' +
      (qr ? '<div class="tag-qr">' + qr + '<div>Scan for details</div></div>' : '') +
      '</div></article>';
  }

  function pagesHtml(rows) {
    var spec = SIZES[size];
    var html = '';
    for (var i = 0; i < rows.length; i += spec.perPage) {
      var chunk = rows.slice(i, i + spec.perPage);
      html += '<section class="label-page label-' + size + '">';
      chunk.forEach(function (item, idx) {
        html += tagHtml(item.row, item.index);
        if (spec.perPage > 1 && idx < chunk.length - 1) html += '<div class="cut-line"></div>';
      });
      html += '</section>';
    }
    return html;
  }

  function chosenRows() {
    return stockRows().map(function (row, index) { return { row: row, index: index }; }).filter(function (item) {
      return selected[item.index] && askOf(item.row) != null;
    });
  }

  function renderPreview() {
    var rows = chosenRows();
    var spec = SIZES[size];
    $('printPageStyle').textContent = '@page { size: ' + spec.page + '; margin: 0; }';
    $('printPreview').innerHTML = rows.length ? pagesHtml(rows) : '<p class="hint">Select at least one card with an ask price.</p>';
    $('printSheet').classList.remove('hidden');
    document.body.classList.add('printing-tags');
  }

  function renderSelect() {
    var list = $('stockList');
    if (!selectMode || !list) return;
    var rows = stockRows();
    list.innerHTML = rows.map(function (row, index) {
      var ask = askOf(row);
      if (ask == null) return '';
      var match = C.matchPublicCard(row, publicCards);
      return '<label class="stock-row tag-pick">' +
        '<input type="checkbox" data-tag="' + index + '"' + (selected[index] ? ' checked' : '') + '>' +
        '<span><span class="stock-name">' + escapeHtml(row.Card || row.Player || 'Card') + '</span>' +
        '<span class="stock-meta">' + escapeHtml(row.Player || '') + ' · A$' + ask.toFixed(2) + '</span>' +
        (match ? '' : '<span class="chip-warn">No public match</span>') +
        '</span></label>';
    }).join('') || '<div class="empty-card">No cards with an ask price.</div>';
    list.querySelectorAll('[data-tag]').forEach(function (box) {
      box.addEventListener('change', function () {
        selected[Number(box.dataset.tag)] = box.checked;
      });
    });
  }

  function setSelectMode(on) {
    selectMode = on;
    $('tagTools').classList.toggle('hidden', !on);
    $('printTags').textContent = on ? 'Cancel tags' : 'Print tags';
    if (on) {
      loadPublic().then(renderSelect);
    } else if (window.FlipPrivateRefresh) {
      window.FlipPrivateRefresh();
    }
  }

  window.FlipTags = {
    isSelecting: function () { return selectMode; },
    refresh: function () { if (selectMode) renderSelect(); }
  };

  $('printTags').addEventListener('click', function () { setSelectMode(!selectMode); });
  $('tagSelectAll').addEventListener('click', function () {
    stockRows().forEach(function (row, index) {
      if (askOf(row) != null) selected[index] = true;
    });
    renderSelect();
  });
  document.querySelectorAll('[data-label-size]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      size = btn.dataset.labelSize;
      document.querySelectorAll('[data-label-size]').forEach(function (b) {
        b.classList.toggle('on', b === btn);
      });
    });
  });
  $('tagPreview').addEventListener('click', renderPreview);
  $('printNow').addEventListener('click', function () { window.print(); });
  $('printClose').addEventListener('click', function () {
    $('printSheet').classList.add('hidden');
    document.body.classList.remove('printing-tags');
  });
})();
