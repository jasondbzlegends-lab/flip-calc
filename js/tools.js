(function () {
  'use strict';

  var M = window.FlipMath;
  var STORE_FLIPS = 'fc_flips';
  var STORE_STACK = 'fc_stack';
  var $ = function (id) { return document.getElementById(id); };

  var TOOLS = [
    { id: 'lot', name: 'Lot / bundle', blurb: 'Split a lot by card value' },
    { id: 'grade', name: 'Grading check', blurb: 'Grade or sell raw' },
    { id: 'upside', name: 'Grading upside', blurb: 'Gamble estimate' },
    { id: 'decode', name: 'Title decoder', blurb: 'Card Hobby titles' },
    { id: 'ebayus', name: 'eBay US buy', blurb: 'Landed cost with GST' },
    { id: 'tracker', name: 'Profit tracker', blurb: 'Jason and Sun totals' },
    { id: 'offer', name: 'Offer helper', blurb: 'Open, counter, walk away' },
    { id: 'stack', name: 'Show stack', blurb: 'Buy, Thin or Pass' },
    { id: 'breakeven', name: 'Break-even sell', blurb: 'Min list price' },
    { id: 'search', name: 'Quick search', blurb: 'CardLadder, eBay, 130point' }
  ];

  function loadJson(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function settings() {
    var saved = loadJson('fc_settings', {}) || {};
    var base = M.cloneDefaults();
    base.fx = Number(saved.fxMode === 'manual' ? saved.fxManual : saved.fxLast) || M.FALLBACK_FX;
    base.targetProfitPct = Number(saved.targetProfitPct) || base.targetProfitPct;
    base.minProfitAud = Number(saved.minProfitAud) || base.minProfitAud;
    if (saved.chShipUsd != null && saved.chShipUsd !== '') base.chShipUsd = Number(saved.chShipUsd);
    if (saved.chIntlUsd != null && saved.chIntlUsd !== '' && Number(saved.chIntlUsd) >= 0) base.chIntlUsd = Number(saved.chIntlUsd);
    if (saved.chFeePct != null && saved.chFeePct !== '') base.chFeePct = Number(saved.chFeePct);
    base.platforms = Object.assign(base.platforms, saved.platforms || {});
    return base;
  }

  function fx() { return settings().fx; }

  function aud(x) {
    var n = M.round2(x);
    return (n < 0 ? '-' : '') + 'A$' + Math.abs(n).toFixed(2);
  }

  function usd(x) {
    return 'US$' + M.round2(x).toFixed(2);
  }

  function bothUsd(usdAmount) {
    return usd(usdAmount) + ' (≈ ' + aud(M.usdToAud(M.round2(usdAmount), fx())) + ')';
  }

  function platformSelect(id, selected) {
    return '<label class="field" for="' + id + '">Sell on</label><select id="' + id + '">' +
      M.PLATFORM_ORDER.map(function (pid) {
        var p = settings().platforms[pid];
        return '<option value="' + pid + '"' + (pid === selected ? ' selected' : '') + '>' + p.name + '</option>';
      }).join('') + '</select>';
  }

  function renderMenu() {
    $('toolGrid').innerHTML = TOOLS.map(function (tool) {
      return '<button type="button" class="tool-card" data-tool="' + tool.id + '">' + tool.name +
        '<small>' + tool.blurb + '</small></button>';
    }).join('');
    $('toolGrid').querySelectorAll('[data-tool]').forEach(function (btn) {
      btn.addEventListener('click', function () { openTool(btn.dataset.tool); });
    });
  }

  function openTool(id) {
    $('toolsMenu').classList.add('hidden');
    $('toolView').classList.remove('hidden');
    var body = $('toolBody');
    if (id === 'lot') body.innerHTML = lotHtml();
    if (id === 'grade') body.innerHTML = gradeHtml();
    if (id === 'upside') body.innerHTML = upsideHtml();
    if (id === 'decode') body.innerHTML = decodeHtml();
    if (id === 'ebayus') body.innerHTML = ebayHtml();
    if (id === 'tracker') body.innerHTML = trackerHtml();
    if (id === 'offer') body.innerHTML = offerHtml();
    if (id === 'stack') body.innerHTML = stackHtml();
    if (id === 'breakeven') body.innerHTML = breakHtml();
    if (id === 'search') body.innerHTML = searchHtml();
    bindTool(id);
    if (window.FlipOnboard) window.FlipOnboard.addToolHelp(id);
    window.scrollTo(0, 0);
  }

  function lotHtml() {
    return '<h2>Lot / bundle</h2>' +
      '<label class="field">Lot price</label><input id="lotPrice" type="number" inputmode="decimal" placeholder="e.g. 40">' +
      '<div class="seg" style="margin-top:8px"><button type="button" class="chip on" data-cur="AUD">AUD</button><button type="button" class="chip" data-cur="USD">USD</button></div>' +
      platformSelect('lotPlat', 'whatnot') +
      '<div id="lotRows"></div>' +
      '<button type="button" class="btn secondary" id="lotAdd">Add card</button>' +
      '<div class="tool-out" id="lotOut"></div>';
  }

  function upsideHtml() {
    return '<h2>Grading upside</h2><p class="hint">Gamble estimate, not a guarantee.</p>' +
      '<label class="field">Raw comp (AUD)</label><input id="uRaw" type="number" inputmode="decimal">' +
      '<label class="field">PSA 10 comp (AUD)</label><input id="u10" type="number" inputmode="decimal">' +
      '<label class="field">PSA 9 / BGS 9.5 comp (AUD)</label><input id="u9" type="number" inputmode="decimal">' +
      '<label class="field">Grading cost (AUD)</label><input id="uCost" type="number" inputmode="decimal" value="100">' +
      '<label class="field">Current bid (USD)</label><input id="uBid" type="number" inputmode="decimal">' +
      '<label class="field">Chance of 10 (%)</label><input id="uC10" type="number" inputmode="decimal" value="10">' +
      '<label class="field">Chance of 9 (%)</label><input id="uC9" type="number" inputmode="decimal" value="40">' +
      '<label class="field">Chance of lower (%)</label><input id="uCLow" type="number" inputmode="decimal" value="50">' +
      '<div class="tool-out" id="uOut"></div>';
  }

  function decodeHtml() {
    return '<h2>Title decoder</h2>' +
      '<label class="field">Listing title</label><input id="dTitle" class="text-input" type="text">' +
      '<div id="dOut" class="hot-chips"></div>' +
      '<div id="dCheck"></div>';
  }

  function gradeHtml() {
    return '<h2>Grading check</h2>' +
      '<label class="field">Raw sold price (AUD)</label><input id="gRaw" type="number" inputmode="decimal">' +
      '<label class="field">PSA 9 sold price (AUD)</label><input id="g9" type="number" inputmode="decimal">' +
      '<label class="field">PSA 10 sold price (AUD)</label><input id="g10" type="number" inputmode="decimal">' +
      platformSelect('gPlat', 'whatnot') +
      '<details class="fold"><summary>More options</summary>' +
      '<label class="field">Grading fee (AUD)</label><input id="gFee" type="number" inputmode="decimal" value="40">' +
      '<label class="field">Shipping both ways (AUD)</label><input id="gShip" type="number" inputmode="decimal" value="30">' +
      '<label class="field">Chance of PSA 10 (%)</label><input id="gChance" type="number" inputmode="decimal" value="30">' +
      '</details><div class="tool-out" id="gOut"></div>';
  }

  function ebayHtml() {
    return '<h2>eBay US buy</h2>' +
      '<label class="field">Item (USD)</label><input id="eItem" type="number" inputmode="decimal">' +
      '<label class="field">US shipping (USD)</label><input id="eShip" type="number" inputmode="decimal" value="0">' +
      '<label class="field">Sold price in Australia (AUD)</label><input id="eComp" type="number" inputmode="decimal">' +
      platformSelect('ePlat', 'ebay') +
      '<details class="fold"><summary>More options</summary>' +
      '<label class="field">Forwarder or GSP (USD)</label><input id="eFwd" type="number" inputmode="decimal" value="0">' +
      '<button type="button" class="toggle" id="eGst" aria-pressed="true"><div><span>Add 10% GST</span><small>On for imports</small></div><span class="switch"></span></button>' +
      '</details><div class="tool-out" id="eOut"></div>';
  }

  function trackerHtml() {
    return '<h2>Profit tracker</h2>' +
      '<label class="field">Card name</label><input id="tName" class="text-input" type="text">' +
      '<label class="field">Buy cost (AUD)</label><input id="tBuy" type="number" inputmode="decimal">' +
      '<div class="seg" style="margin-top:8px"><button type="button" class="chip on" data-person="Jason">Jason</button><button type="button" class="chip" data-person="Sun">Sun</button></div>' +
      '<details class="fold"><summary>More options</summary>' +
      '<label class="field">Sale price (AUD)</label><input id="tSale" type="number" inputmode="decimal">' +
      platformSelect('tPlat', 'whatnot') +
      '<label class="field">Date</label><input id="tDate" type="date">' +
      '<div class="seg" style="margin-top:8px"><button type="button" class="chip on" data-status="Bought">Bought</button><button type="button" class="chip" data-status="Sold">Sold</button></div>' +
      '</details>' +
      '<button type="button" class="btn" id="tSave">Save flip</button>' +
      '<div class="tool-out" id="tOut"></div>' +
      '<button type="button" class="btn secondary" id="tExport">Export CSV</button>' +
      '<label class="field">Import CSV</label><input id="tImport" type="file" accept=".csv,text/csv">';
  }

  function offerHtml() {
    return '<h2>Offer helper</h2>' +
      '<label class="field">Asking price (AUD)</label><input id="oAsk" type="number" inputmode="decimal">' +
      '<label class="field">Sold price (AUD)</label><input id="oComp" type="number" inputmode="decimal">' +
      platformSelect('oPlat', 'cardshow') +
      '<div class="tool-out" id="oOut"></div>';
  }

  function stackHtml() {
    return '<h2>Show stack</h2>' +
      '<div id="stackRows"></div>' +
      '<button type="button" class="btn secondary" id="stackAdd">Add card</button>' +
      '<div class="tool-out" id="stackOut"></div>';
  }

  function breakHtml() {
    return '<h2>Break-even sell</h2>' +
      '<label class="field">Total cost (AUD)</label><input id="bCost" type="number" inputmode="decimal">' +
      '<details class="fold"><summary>More options</summary>' +
      '<label class="field">Target profit (AUD)</label><input id="bProfit" type="number" inputmode="decimal" value="10">' +
      '</details><div class="tool-out" id="bOut"></div>';
  }

  function searchHtml() {
    return '<h2>Quick search</h2>' +
      '<label class="field">Card name</label><input id="sName" class="text-input" type="text" placeholder="e.g. Coward Noir /49">' +
      '<div class="search-row" id="sRow">' +
      '<button type="button" class="chip" data-search="cardladder">CardLadder</button>' +
      '<button type="button" class="chip" data-search="ebay">eBay sold</button>' +
      '<button type="button" class="chip" data-search="point130">130point</button></div>';
  }

  function bindTool(id) {
    var body = $('toolBody');
    body.querySelectorAll('input, select').forEach(function (el) {
      el.addEventListener('input', function () { recalcTool(id); });
      el.addEventListener('change', function () { recalcTool(id); });
    });
    if (id === 'lot') {
      var currency = 'AUD';
      body.querySelectorAll('[data-cur]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          currency = btn.dataset.cur;
          body.querySelectorAll('[data-cur]').forEach(function (b) { b.classList.toggle('on', b === btn); });
          recalcTool('lot', currency);
        });
      });
      $('lotAdd').addEventListener('click', function () { addLotRow(); recalcTool('lot', currency); });
      addLotRow();
      addLotRow();
      body.dataset.currency = 'AUD';
    }
    if (id === 'ebayus') {
      $('eGst').addEventListener('click', function () {
        var on = $('eGst').getAttribute('aria-pressed') !== 'true';
        $('eGst').setAttribute('aria-pressed', on ? 'true' : 'false');
        recalcTool('ebayus');
      });
    }
    if (id === 'tracker') bindTracker();
    if (id === 'stack') {
      $('stackAdd').addEventListener('click', function () { addStackRow(); saveStack(); recalcTool('stack'); });
      var saved = loadJson(STORE_STACK, []);
      if (!saved.length) addStackRow();
      saved.forEach(function (row) { addStackRow(row); });
    }
    if (id === 'search') bindSearch($('sRow'), function () { return $('sName').value; });
    recalcTool(id);
  }

  function addLotRow() {
    var wrap = document.createElement('div');
    wrap.className = 'row-2 lot-row';
    wrap.innerHTML = '<div><label class="field">Card</label><input class="text-input lot-name" type="text"></div>' +
      '<div><label class="field">Sold price</label><input class="lot-comp" type="number" inputmode="decimal"></div>';
    $('lotRows').appendChild(wrap);
    wrap.querySelectorAll('input').forEach(function (el) {
      el.addEventListener('input', function () { recalcTool('lot'); });
    });
  }

  function addStackRow(row) {
    var wrap = document.createElement('div');
    wrap.className = 'stack-row';
    wrap.innerHTML = '<div><label class="field">Asking</label><input class="stack-ask" type="number" inputmode="decimal" value="' + (row && row.ask || '') + '"></div>' +
      '<div><label class="field">Sold price</label><input class="stack-comp" type="number" inputmode="decimal" value="' + (row && row.comp || '') + '"></div>' +
      '<div class="stack-verdict">–</div>';
    $('stackRows').appendChild(wrap);
    wrap.querySelectorAll('input').forEach(function (el) {
      el.addEventListener('input', function () { saveStack(); recalcTool('stack'); });
    });
  }

  function saveStack() {
    var rows = [];
    document.querySelectorAll('#stackRows .stack-row').forEach(function (row) {
      rows.push({
        ask: row.querySelector('.stack-ask').value,
        comp: row.querySelector('.stack-comp').value
      });
    });
    localStorage.setItem(STORE_STACK, JSON.stringify(rows));
  }

  function recalcTool(id, currency) {
    var s = settings();
    if (id === 'upside' && window.FlipLadder && $('uOut')) {
      var raw = parseFloat($('uRaw').value) || 0;
      var result = window.FlipLadder.gradeUpside({
        raw: raw,
        cost: $('uCost').value,
        bid: $('uBid').value,
        fx: s.fx,
        ship: s.chShipUsd,
        intl: s.chIntlUsd,
        fee: 1 + Number(s.chFeePct) / 100,
        grades: [
          { name: '10', comp: parseFloat($('u10').value) || 0, chance: parseFloat($('uC10').value) || 0 },
          { name: '9', comp: parseFloat($('u9').value) || 0, chance: parseFloat($('uC9').value) || 0 },
          { name: 'Lower', comp: raw * 0.9, chance: parseFloat($('uCLow').value) || 0 }
        ]
      });
      $('uOut').innerHTML = '<div class="stat"><span>Expected value</span><span class="v">' + aud(result.ev) + '</span></div>' +
        '<div class="stat"><span>Landed</span><span class="v">' + aud(result.landedAud) + '</span></div>' +
        '<div class="stat"><span>Intl ship</span><span class="v">~US$' + Number(result.intlUsd).toFixed(2) + '</span></div>' +
        '<div class="stat"><span>EV profit at this bid</span><span class="v">' + aud(result.evProfit) + '</span></div>' +
        '<div class="stat"><span>Worst-case profit</span><span class="v">' + aud(result.worstProfit) + '</span></div>' +
        '<p class="hint">' + result.verdict + '</p>';
      return;
    }
    if (id === 'decode' && window.FlipDecode && $('dOut')) {
      var decoded = window.FlipDecode.decodeTitle($('dTitle').value);
      $('dOut').innerHTML = decoded.chips.map(function (chip) {
        return '<span class="hot-tag tag-hold">' + chip + '</span>';
      }).join('') + (decoded.chips.length ? '<p class="hint">' + decoded.warning + '</p>' : '');
      return;
    }
    if (id === 'lot') {
      var cur = currency || ($('toolBody').querySelector('[data-cur].on') || {}).dataset.cur || 'AUD';
      var cards = [];
      document.querySelectorAll('.lot-row').forEach(function (row) {
        cards.push({ name: row.querySelector('.lot-name').value, comp: row.querySelector('.lot-comp').value });
      });
      var r = M.calcLot({ lotPrice: $('lotPrice').value, currency: cur, fx: s.fx, platformId: $('lotPlat').value, cards: cards, settings: s });
      if (!r.ok) { $('lotOut').innerHTML = ''; return; }
      var lotLine = cur === 'USD' ? bothUsd(Number($('lotPrice').value)) : aud(r.lotAud);
      $('lotOut').innerHTML = '<div class="hero-sub">Lot cost ' + lotLine + '</div>' +
        '<div class="big">' + aud(r.profit) + '</div>' +
        '<div class="hero-sub">Profit · return ' + (r.roi * 100).toFixed(1) + '%</div>' +
        r.rows.map(function (row) {
          return '<div class="stat"><span>' + (row.name || 'Card') + ' · cost ' + aud(row.cost) + '</span><span class="v">' + (row.paysBackLot ? 'Pays back the lot' : aud(row.profit)) + '</span></div>';
        }).join('') +
        '<div class="stat"><span>Total after fees</span><span class="v">' + aud(r.totalNet) + '</span></div>';
    }
    if (id === 'grade') {
      var g = M.calcGrade({
        rawComp: $('gRaw').value, psa9Comp: $('g9').value, psa10Comp: $('g10').value,
        gradeFee: $('gFee').value, shipBoth: $('gShip').value, psa10ChancePct: $('gChance').value,
        platformId: $('gPlat').value, settings: s
      });
      if (!g.ok) { $('gOut').innerHTML = ''; return; }
      $('gOut').innerHTML = '<div class="big">' + g.verdict + '</div>' +
        '<div class="stat"><span>Expected after grading costs</span><span class="v">' + aud(g.expectedNet) + '</span></div>' +
        '<div class="stat"><span>Sell raw after fees</span><span class="v">' + aud(g.rawNet) + '</span></div>';
    }
    if (id === 'ebayus') {
      var e = M.calcEbayUs({
        itemUsd: $('eItem').value, shipUsd: $('eShip').value, forwarderUsd: $('eFwd') ? $('eFwd').value : 0,
        gstOn: !$('eGst') || $('eGst').getAttribute('aria-pressed') === 'true',
        fx: s.fx, compAud: $('eComp').value, platformId: $('ePlat').value, settings: s
      });
      if (!e.ok) { $('eOut').innerHTML = ''; return; }
      $('eOut').innerHTML = '<div class="big">' + aud(e.landedAud) + '</div>' +
        '<div class="hero-sub">Landed · ' + bothUsd(e.landedUsd) + '</div>' +
        (e.profit == null ? '' : '<div class="stat"><span>Profit after fees</span><span class="v">' + aud(e.profit) + '</span></div>');
    }
    if (id === 'offer') {
      var o = M.calcOffer({ askingAud: $('oAsk').value, compAud: $('oComp').value, platformId: $('oPlat').value, settings: s });
      if (!o.ok) { $('oOut').innerHTML = ''; return; }
      $('oOut').innerHTML = '<div class="stat"><span>Opening offer</span><span class="v">' + aud(o.opening) + '</span></div>' +
        '<div class="stat"><span>Counter</span><span class="v">' + aud(o.counter) + '</span></div>' +
        '<div class="stat"><span>Walk away</span><span class="v">' + aud(o.walkAway) + '</span></div>';
    }
    if (id === 'stack') {
      var total = 0;
      document.querySelectorAll('#stackRows .stack-row').forEach(function (row) {
        var v = M.stackVerdict(row.querySelector('.stack-ask').value, row.querySelector('.stack-comp').value, s, 'cardshow');
        var badge = row.querySelector('.stack-verdict');
        badge.textContent = v ? v.verdict : '–';
        badge.className = 'stack-verdict' + (v ? ' ' + v.verdict : '');
        if (v && window.FlipHaptics) {
          var hapticKey = 'stack:' + v.verdict + ':' + row.querySelector('.stack-ask').value;
          if (v.verdict === 'Buy') window.FlipHaptics.good(badge, hapticKey);
          if (v.verdict === 'Pass') window.FlipHaptics.warn(badge, hapticKey);
        }
        if (v && v.verdict !== 'Pass') total += v.ask;
      });
      $('stackOut').innerHTML = '<div class="hero-sub">Stack total</div><div class="big">' + aud(total) + '</div>';
    }
    if (id === 'breakeven') {
      var b = M.calcSellPrice({ paidAud: $('bCost').value, targetProfit: $('bProfit') ? $('bProfit').value : 10, targetRoiPct: 20, settings: s });
      if (!b.ok) { $('bOut').innerHTML = ''; return; }
      $('bOut').innerHTML = b.rows.map(function (row) {
        return '<div class="stat"><span>' + row.platform.name + '</span><span class="v">A$' + row.breakEven + ' · target A$' + row.forProfit + '</span></div>';
      }).join('');
    }
    if (id === 'tracker') renderTracker();
  }

  function personName(value) {
    return window.FlipWho ? window.FlipWho.normalizeWho(value) : (value || 'Jason');
  }

  function flips() {
    var rows = loadJson(STORE_FLIPS, []);
    if (!Array.isArray(rows)) return [];
    return rows.map(function (row) {
      if (row && typeof row === 'object') row.person = personName(row.person);
      return row;
    });
  }

  function bindTracker() {
    var person = 'Jason';
    var status = 'Bought';
    $('tDate').value = new Date().toISOString().slice(0, 10);
    $('toolBody').querySelectorAll('[data-person]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        person = personName(btn.dataset.person);
        $('toolBody').querySelectorAll('[data-person]').forEach(function (b) { b.classList.toggle('on', b === btn); });
      });
    });
    $('toolBody').querySelectorAll('[data-status]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        status = btn.dataset.status;
        $('toolBody').querySelectorAll('[data-status]').forEach(function (b) { b.classList.toggle('on', b === btn); });
      });
    });
    $('tSave').addEventListener('click', function () {
      var rows = flips();
      rows.unshift({
        person: personName(person),
        name: $('tName').value.trim() || 'Untitled card',
        buyAud: parseFloat($('tBuy').value) || 0,
        saleAud: parseFloat($('tSale').value) || 0,
        platform: $('tPlat').value,
        date: $('tDate').value,
        status: status
      });
      localStorage.setItem(STORE_FLIPS, JSON.stringify(rows));
      renderTracker();
    });
    $('tExport').addEventListener('click', exportFlips);
    $('tImport').addEventListener('change', importFlips);
    renderTracker();
  }

  function renderTracker() {
    if (!$('tOut')) return;
    var rows = flips();
    var sum = M.summarizeFlips(rows);
    var html = '<div class="stat"><span>Sold profit</span><span class="v">' + aud(sum.soldProfit) + '</span></div>';
    Object.keys(sum.byPerson).forEach(function (person) {
      html += '<div class="stat"><span>' + personName(person) + '</span><span class="v">' + aud(sum.byPerson[person].profit) + '</span></div>';
    });
    Object.keys(sum.byMonth).sort().reverse().forEach(function (month) {
      html += '<div class="stat"><span>' + month + '</span><span class="v">' + aud(sum.byMonth[month].profit) + '</span></div>';
    });
    rows.slice(0, 12).forEach(function (row) {
      html += '<div class="stat"><span>' + row.name + ' · ' + personName(row.person) + ' · ' + row.status + '</span><span class="v">' + aud(row.buyAud) + '</span></div>';
    });
    $('tOut').innerHTML = html;
  }

  function exportFlips() {
    var lines = ['person,name,buyAud,saleAud,platform,date,status'];
    flips().forEach(function (row) {
      lines.push([personName(row.person), row.name, row.buyAud, row.saleAud, row.platform, row.date, row.status].join(','));
    });
    var blob = new Blob([lines.join('\n')], { type: 'text/csv' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'flip-tracker.csv';
    a.click();
  }

  function importFlips(ev) {
    var file = ev.target.files && ev.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      var lines = String(reader.result || '').split(/\r?\n/).slice(1);
      var rows = flips();
      lines.forEach(function (line) {
        if (!line.trim()) return;
        var p = line.split(',');
        rows.push({ person: personName(p[0]), name: p[1], buyAud: parseFloat(p[2]) || 0, saleAud: parseFloat(p[3]) || 0, platform: p[4], date: p[5], status: p[6] });
      });
      localStorage.setItem(STORE_FLIPS, JSON.stringify(rows));
      renderTracker();
    };
    reader.readAsText(file);
  }

  function bindSearch(row, getName) {
    row.querySelectorAll('[data-search]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var name = (getName() || '').trim();
        if (!name) return;
        var urls = M.searchUrls(name);
        window.open(urls[btn.dataset.search], '_blank', 'noopener');
      });
    });
  }

  function syncSearch() {
    var row = $('bidSearchRow');
    if (!row) return;
    var name = ($('bidCardName').value || '').trim();
    row.classList.toggle('hidden', !name);
  }

  function addFromBid() {
    var name = ($('bidCardName').value || '').trim() || 'Untitled card';
    var comp = parseFloat($('comp1').value) || 0;
    document.querySelector('[data-tab="tools"]').click();
    openTool('tracker');
    $('tName').value = name;
    $('tBuy').value = comp ? '' : '';
    var bid = parseFloat($('yourBid').value);
    if (bid > 0) $('tBuy').value = M.round2(M.usdToAud(bid, fx()));
  }

  renderMenu();
  $('toolBack').addEventListener('click', function () {
    $('toolView').classList.add('hidden');
    $('toolsMenu').classList.remove('hidden');
  });
  if ($('bidSearchRow')) bindSearch($('bidSearchRow'), function () { return $('bidCardName').value; });
  syncSearch();

  window.FlipTools = { syncSearch: syncSearch, addFromBid: addFromBid, openTool: openTool };
})();
