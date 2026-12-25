(function () {
  'use strict';

  var M = window.FlipMath;
  var STORE_SETTINGS = 'fc_settings';
  var STORE_HISTORY = 'fc_history';
  var STORE_WHO = 'fc_who';
  var STORE_FORM = 'fc_form';
  var STORE_TIP = 'fc_tip_seen';
  var FX_URL = 'https://open.er-api.com/v6/latest/USD';

  var $ = function (id) { return document.getElementById(id); };

  function loadJson(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function saveJson(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  function defaultSettings() {
    var d = M.cloneDefaults();
    return {
      fxMode: 'auto',
      fxManual: d.fx,
      fxLast: d.fx,
      fxSource: 'fallback',
      fxUpdated: null,
      chShipUsd: d.chShipUsd,
      chIntlUsd: d.chIntlUsd,
      chFeePct: d.chFeePct,
      targetProfitPct: d.targetProfitPct,
      minProfitAud: d.minProfitAud,
      slowProfitAddPct: d.slowProfitAddPct,
      deadProfitPct: d.deadProfitPct,
      settingsVersion: 3,
      flawDiscountPct: d.flawDiscountPct,
      openCardHobbyApp: true,
      platforms: d.platforms
    };
  }

  function mergeSettings(saved) {
    var base = defaultSettings();
    if (!saved || typeof saved !== 'object') return base;
    var out = Object.assign(base, saved);
    out.platforms = Object.assign({}, base.platforms, saved.platforms || {});
    M.PLATFORM_ORDER.forEach(function (id) {
      out.platforms[id] = Object.assign({}, base.platforms[id], (saved.platforms && saved.platforms[id]) || {});
      out.platforms[id].id = id;
    });
    if (!Number.isFinite(Number(saved.targetProfitPct))) out.targetProfitPct = base.targetProfitPct;
    if (!Number.isFinite(Number(saved.minProfitAud))) out.minProfitAud = base.minProfitAud;
    if (!Number.isFinite(Number(saved.slowProfitAddPct))) out.slowProfitAddPct = base.slowProfitAddPct;
    if (!Number.isFinite(Number(saved.deadProfitPct))) out.deadProfitPct = base.deadProfitPct;
    if (!Number.isFinite(Number(saved.chIntlUsd)) || Number(saved.chIntlUsd) < 0) out.chIntlUsd = base.chIntlUsd;
    if (saved.openCardHobbyApp == null) out.openCardHobbyApp = true;
    else out.openCardHobbyApp = saved.openCardHobbyApp !== false;
    delete out.goodFlipMultiple;
    delete out.slowMultipleAdd;
    delete out.deadMultiple;
    out.settingsVersion = 3;
    return out;
  }

  var settings = mergeSettings(loadJson(STORE_SETTINGS, null));
  var history = loadJson(STORE_HISTORY, []);
  if (!Array.isArray(history)) history = [];
  history = history.map(function (item) {
    if (item && typeof item === 'object' && item.who != null && window.FlipWho) {
      item.who = window.FlipWho.normalizeWho(item.who);
    }
    return item;
  });
  saveJson(STORE_HISTORY, history);
  var whoRaw = localStorage.getItem(STORE_WHO);
  var who = window.FlipWho ? window.FlipWho.normalizeWho(whoRaw || 'Jason') : (whoRaw || 'Jason');
  if (whoRaw && whoRaw !== who) localStorage.setItem(STORE_WHO, who);
  var form = loadJson(STORE_FORM, {});
  var bidPlatform = form.bidPlatform || 'whatnot';
  var showPlatform = form.showPlat || 'whatnot';
  var flawed = !!form.flawed;
  var showFlawed = !!form.showFlawed;
  var lastBidResult = null;
  var activeTab = 'home';

  function persistSettings() {
    saveJson(STORE_SETTINGS, settings);
  }

  function persistForm() {
    saveJson(STORE_FORM, {
      bidPlatform: bidPlatform,
      showPlat: showPlatform,
      flawed: flawed,
      showFlawed: showFlawed,
      comp1: $('comp1').value,
      comp2: $('comp2').value,
      comp3: $('comp3').value,
      cardsInOrder: $('cardsInOrder').value,
      parcelCards: $('parcelCards').value,
      parcelAud: $('parcelAud').value,
      yourBid: $('yourBid').value,
      cardName: $('bidCardName').value,
      paidAud: $('paidAud').value,
      targetProfit: $('targetProfit').value,
      targetRoi: $('targetRoi').value,
      showComp1: $('showComp1').value,
      showComp2: $('showComp2').value,
      showComp3: $('showComp3').value,
      askAud: $('askAud').value,
      sold30: $('sold30').value,
      showSold30: $('showSold30').value
    });
  }

  function currentFx() {
    if (settings.fxMode === 'manual' && Number(settings.fxManual) > 0) {
      return Number(settings.fxManual);
    }
    if (Number(settings.fxLast) > 0) return Number(settings.fxLast);
    return M.FALLBACK_FX;
  }

  function fxLabel() {
    if (settings.fxMode === 'manual' && Number(settings.fxManual) > 0) return 'typed in by you';
    if (settings.fxSource === 'live') return 'live';
    if (settings.fxSource === 'saved') return navigator.onLine ? 'last saved' : 'last saved, offline';
    return 'backup rate';
  }

  function renderFx() {
    var fx = currentFx();
    $('fxLine').textContent = 'A$' + fx.toFixed(4) + ' per US$1 · ' + fxLabel();
    $('fxHelp').textContent = 'Using A$' + fx.toFixed(4) + ' per US$1 (' + fxLabel() + '). Backup rate is 1.5206.';
  }

  function moneyAud(x) {
    var n = M.round2(x);
    var sign = n < 0 ? '-' : '';
    return sign + 'A$' + Math.abs(n).toFixed(2);
  }

  function moneyUsd(x) {
    if (!(x > 0)) return "Don't buy";
    return 'US$' + M.round2(x).toFixed(2);
  }

  function moneyUsdAud(x) {
    if (!(x > 0)) return "Don't buy";
    var usd = M.round2(x);
    var aud = M.round2(M.usdToAud(usd, currentFx()));
    return 'US$' + usd.toFixed(2) + ' (≈ ' + moneyAud(aud) + ')';
  }

  function moneyAudUsd(x) {
    var aud = M.round2(x);
    var usd = M.round2(M.audToUsd(aud, currentFx()));
    return moneyAud(aud) + ' (≈ US$' + usd.toFixed(2) + ')';
  }

  function pct(x) {
    return (x * 100).toFixed(1) + '%';
  }

  function verdictWord(v) {
    if (v === 'PROFIT') return 'Profit';
    if (v === 'THIN') return 'Thin profit';
    return 'Loss';
  }

  function verdictHtml(v) {
    var cls = v === 'PROFIT' ? 'good' : v === 'THIN' ? 'thin' : 'loss';
    return '<span class="verdict-pill ' + cls + '">' + verdictWord(v) + '</span>';
  }

  function setHeroState(hero, state) {
    hero.classList.remove('dont', 'thin', 'loss');
    if (state) hero.classList.add(state);
  }

  function hapticVerdict(kind, el, key) {
    if (!window.FlipHaptics) return;
    if (kind === 'good') window.FlipHaptics.good(el, key);
    if (kind === 'warn') window.FlipHaptics.warn(el, key);
  }

  function fillThemeControls() {
    var theme = window.FlipTheme ? window.FlipTheme.current() : 'auto';
    document.querySelectorAll('#themeSeg button').forEach(function (btn) {
      btn.classList.toggle('on', btn.dataset.themeChoice === theme);
    });
    var hapticsOn = !window.FlipHaptics || window.FlipHaptics.enabled();
    setToggle($('hapticsToggle'), hapticsOn);
    setToggle($('cardHobbyAppToggle'), settings.openCardHobbyApp !== false);
  }

  function compsFrom(a, b, c) {
    return [$(a).value, $(b).value, $(c).value];
  }

  function mathSettings() {
    return {
      fx: currentFx(),
      chShipUsd: Number(settings.chShipUsd),
      chIntlUsd: Number(settings.chIntlUsd),
      chFeePct: Number(settings.chFeePct),
      targetProfitPct: Number(settings.targetProfitPct),
      minProfitAud: Number(settings.minProfitAud),
      slowProfitAddPct: Number(settings.slowProfitAddPct),
      deadProfitPct: Number(settings.deadProfitPct),
      flawDiscountPct: Number(settings.flawDiscountPct),
      platforms: settings.platforms
    };
  }

  function platformButtons(wrapId, selected, onPick) {
    var wrap = $(wrapId);
    wrap.innerHTML = '';
    M.PLATFORM_ORDER.forEach(function (id) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.p = id;
      var name = settings.platforms[id].name;
      if (id === 'paypal') name = 'PayPal';
      if (id === 'cardshow') name = 'Card show';
      btn.textContent = name;
      btn.className = id === selected ? 'on' : '';
      btn.addEventListener('click', function () { onPick(id); });
      wrap.appendChild(btn);
    });
  }

  function fillPlatformButtons() {
    platformButtons('bidPlat', bidPlatform, function (id) {
      bidPlatform = id;
      fillPlatformButtons();
      calcBid();
      persistForm();
    });
    platformButtons('showPlat', showPlatform, function (id) {
      showPlatform = id;
      fillPlatformButtons();
      calcShow();
      persistForm();
    });
  }

  function fillFeeCards() {
    var body = $('feeBody');
    body.innerHTML = '';
    M.PLATFORM_ORDER.forEach(function (id) {
      var p = settings.platforms[id];
      var card = document.createElement('div');
      card.className = 'fee-card';
      card.innerHTML =
        '<h3>' + p.name + '</h3>' +
        '<div class="row-2">' +
        '<div><label class="field">Fee %</label><input data-fee="' + id + '" data-k="feePct" type="number" inputmode="decimal" step="0.1" value="' + p.feePct + '"></div>' +
        '<div><label class="field">Extra fee (AUD)</label><input data-fee="' + id + '" data-k="fixed" type="number" inputmode="decimal" step="0.01" value="' + p.fixed + '"></div>' +
        '</div>';
      body.appendChild(card);
    });
    body.querySelectorAll('input').forEach(function (inp) {
      inp.addEventListener('input', function () {
        settings.platforms[inp.dataset.fee][inp.dataset.k] = parseFloat(inp.value) || 0;
        persistSettings();
        recalcAll();
      });
    });
  }

  function fillSettingsFields() {
    $('chShip').value = settings.chShipUsd;
    $('chIntl').value = settings.chIntlUsd;
    $('chFee').value = settings.chFeePct;
    $('targetProfitPct').value = settings.targetProfitPct;
    $('minProfit').value = settings.minProfitAud;
    $('slowProfitAdd').value = settings.slowProfitAddPct;
    $('deadProfitPct').value = settings.deadProfitPct;
    $('flawPct').value = settings.flawDiscountPct;
    $('fxManual').value = settings.fxMode === 'manual' ? settings.fxManual : '';
    $('flawHint').textContent = 'Takes ' + settings.flawDiscountPct + '% off the sold price';
    fillFeeCards();
    fillThemeControls();
  }

  function restoreForm() {
    if (form.comp1 != null) $('comp1').value = form.comp1;
    if (form.comp2 != null) $('comp2').value = form.comp2;
    if (form.comp3 != null) $('comp3').value = form.comp3;
    if (form.cardsInOrder) $('cardsInOrder').value = form.cardsInOrder;
    if (form.parcelCards) $('parcelCards').value = form.parcelCards;
    if (form.parcelAud != null) $('parcelAud').value = form.parcelAud;
    if (form.yourBid != null) $('yourBid').value = form.yourBid;
    if (form.cardName != null) setCardName(form.cardName);
    if (form.paidAud != null) $('paidAud').value = form.paidAud;
    if (form.targetProfit != null) $('targetProfit').value = form.targetProfit;
    if (form.targetRoi != null) $('targetRoi').value = form.targetRoi;
    if (form.showComp1 != null) $('showComp1').value = form.showComp1;
    if (form.showComp2 != null) $('showComp2').value = form.showComp2;
    if (form.showComp3 != null) $('showComp3').value = form.showComp3;
    if (form.askAud != null) $('askAud').value = form.askAud;
    if (form.sold30 != null) $('sold30').value = form.sold30;
    if (form.showSold30 != null) $('showSold30').value = form.showSold30;
    if (form.comp2 || form.comp3) {
      $('moreComps').classList.remove('hidden');
      if ($('moreCompsBtn')) $('moreCompsBtn').classList.add('hidden');
      if ($('moreCompsFold')) $('moreCompsFold').open = true;
    }
    if (form.showComp2 || form.showComp3) {
      $('showMoreComps').classList.remove('hidden');
      if ($('showMoreCompsBtn')) $('showMoreCompsBtn').classList.add('hidden');
      if ($('showMoreCompsFold')) $('showMoreCompsFold').open = true;
    }
    setToggle($('flawed'), flawed);
    setToggle($('showFlawed'), showFlawed);
    document.querySelectorAll('#whoSeg button').forEach(function (b) {
      b.classList.toggle('on', b.dataset.who === who);
    });
  }

  function setToggle(btn, on) {
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  }

  var sharedNote = null;

  function cardNameValue() {
    return ($('bidCardName').value || '').trim();
  }

  function setCardName(value) {
    $('bidCardName').value = value;
    $('showCardName').value = value;
    $('sellCardName').value = value;
  }

  function platformName(id) {
    var p = settings.platforms[id] || settings.platforms.whatnot;
    return p.name.replace(' (cash)', '').replace(' G&S', ' G&S');
  }

  function showToast(text) {
    var toast = $('toast');
    toast.textContent = text;
    toast.classList.remove('hidden');
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(function () { toast.classList.add('hidden'); }, 1800);
  }

  function currentShareState(tab) {
    var S = window.FlipShare;
    if (tab === 'sell') {
      var sell = M.calcSellPrice({
        paidAud: $('paidAud').value,
        targetProfit: $('targetProfit').value,
        targetRoiPct: $('targetRoi').value,
        settings: mathSettings()
      });
      if (!sell.ok) return null;
      return {
        tab: 'sell',
        cardName: cardNameValue(),
        paidAud: $('paidAud').value,
        targetProfit: $('targetProfit').value,
        targetRoi: $('targetRoi').value,
        result: sell.rows[0] && sell.rows[0].forProfit
      };
    }
    if (tab === 'show') {
      var show = M.calcShow({
        comps: compsFrom('showComp1', 'showComp2', 'showComp3'),
        flawed: showFlawed,
        platformId: showPlatform,
        askAud: $('askAud').value,
        soldLast30: $('showSold30').value,
        settings: mathSettings()
      });
      if (!show.ok) return null;
      return {
        tab: 'show',
        cardName: cardNameValue(),
        c1: $('showComp1').value,
        c2: $('showComp2').value,
        c3: $('showComp3').value,
        flawed: showFlawed,
        platform: showPlatform,
        sold30: $('showSold30').value,
        ask: $('askAud').value,
        result: M.round2(show.maxCashOffer),
        band: show.liquidity,
        compUsed: show.compUsed,
        profit: show.targetProfit
      };
    }
    var bid = lastBidResult;
    if (!bid || !bid.ok) return null;
    return {
      tab: 'bid',
      cardName: cardNameValue(),
      c1: $('comp1').value,
      c2: $('comp2').value,
      c3: $('comp3').value,
      flawed: flawed,
      platform: bidPlatform,
      sold30: $('sold30').value,
      bid: $('yourBid').value,
      cards: $('cardsInOrder').value,
      parcel: $('parcelAud').value,
      parcelCards: $('parcelCards').value,
      result: M.round2(bid.maxBid),
      band: bid.liquidity,
      compUsed: bid.compUsed,
      profit: bid.profitAtMax
    };
  }

  function shareMessage(state) {
    var S = window.FlipShare;
    var parts = [];
    if (state.cardName) parts.push(state.cardName);
    if (state.tab === 'sell') {
      parts.push('paid A$' + state.paidAud);
      parts.push('list at A$' + state.result + ' on Whatnot');
    } else {
      parts.push('comp A$' + M.round2(state.compUsed));
      if (state.tab === 'show') {
        parts.push('offer up to ' + moneyAudUsd(state.result) + ' on ' + platformName(state.platform) + ' (A$' + M.round2(state.profit).toFixed(2) + ' profit)');
      } else if (state.result > 0) {
        parts.push('bid up to ' + moneyUsdAud(state.result) + ' on ' + platformName(state.platform) + ' (A$' + M.round2(state.profit).toFixed(2) + ' profit)');
      } else {
        parts.push("don't buy on " + platformName(state.platform));
      }
      var seller = S.sellerLabel(state.band);
      if (seller) parts.push(seller);
    }
    return parts.join(' - ');
  }

  function shareUrl(state) {
    var hash = window.FlipShare.encodeState(state);
    return location.origin + location.pathname + '#' + hash;
  }

  function shareTab(tab) {
    var state = currentShareState(tab);
    if (!state) return;
    var text = shareMessage(state);
    var url = shareUrl(state);
    var payload = text + '\n' + url;
    if (navigator.share) {
      navigator.share({ title: 'Flip Calculator', text: text, url: url }).catch(function () {});
      return;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(payload).then(function () {
        showToast('Link copied');
      }).catch(function () {
        showToast('Could not copy');
      });
      return;
    }
    showToast('Could not copy');
  }

  function updateShareButtons() {
    $('shareBid').classList.toggle('hidden', !(lastBidResult && lastBidResult.ok));
    var showOk = M.calcShow({
      comps: compsFrom('showComp1', 'showComp2', 'showComp3'),
      flawed: showFlawed,
      platformId: showPlatform,
      settings: mathSettings()
    }).ok;
    $('shareShow').classList.toggle('hidden', !showOk);
    var sellOk = M.calcSellPrice({
      paidAud: $('paidAud').value,
      targetProfit: $('targetProfit').value,
      targetRoiPct: $('targetRoi').value,
      settings: mathSettings()
    }).ok;
    $('shareSell').classList.toggle('hidden', !sellOk);
  }

  function renderShareBanner() {
    var banner = $('shareBanner');
    if (!sharedNote) {
      banner.classList.add('hidden');
      return;
    }
    var current = currentShareState(sharedNote.tab);
    var differs = current && sharedNote.result !== '' && Number(M.round2(current.result)) !== Number(sharedNote.result);
    banner.textContent = differs
      ? 'Shared calc - edit anything. Your result differs because of your settings.'
      : 'Shared calc - edit anything';
    banner.classList.remove('hidden');
  }

  function applySharedHash() {
    var state = window.FlipShare.decodeState(location.hash);
    if (!state) return;
    sharedNote = { tab: state.tab, result: state.result };
    if (state.cardName) setCardName(state.cardName);
    if (state.tab === 'sell') {
      $('paidAud').value = state.paidAud;
      if (state.targetProfit !== '') $('targetProfit').value = state.targetProfit;
      if (state.targetRoi !== '') $('targetRoi').value = state.targetRoi;
    } else if (state.tab === 'show') {
      $('showComp1').value = state.c1;
      $('showComp2').value = state.c2;
      $('showComp3').value = state.c3;
      if (state.c2 || state.c3) {
        $('showMoreComps').classList.remove('hidden');
        if ($('showMoreCompsBtn')) $('showMoreCompsBtn').classList.add('hidden');
        if ($('showMoreCompsFold')) $('showMoreCompsFold').open = true;
      }
      if (state.ask) $('showMore').open = true;
      showFlawed = !!state.flawed;
      showPlatform = state.platform;
      $('showSold30').value = state.sold30;
      $('askAud').value = state.ask;
      setToggle($('showFlawed'), showFlawed);
    } else {
      $('comp1').value = state.c1;
      $('comp2').value = state.c2;
      $('comp3').value = state.c3;
      if (state.c2 || state.c3) {
        $('moreComps').classList.remove('hidden');
        if ($('moreCompsBtn')) $('moreCompsBtn').classList.add('hidden');
        if ($('moreCompsFold')) $('moreCompsFold').open = true;
      }
      if (state.bid || (state.cards && state.cards !== '1') || state.parcel) $('bidMore').open = true;
      flawed = !!state.flawed;
      bidPlatform = state.platform;
      $('sold30').value = state.sold30;
      $('yourBid').value = state.bid;
      $('cardsInOrder').value = state.cards;
      $('parcelAud').value = state.parcel;
      $('parcelCards').value = state.parcelCards;
      setToggle($('flawed'), flawed);
    }
    fillPlatformButtons();
    setTab(state.tab);
    persistForm();
    recalcAll();
  }

  function chipValueFor(sold) {
    var band = M.liquidityBand(sold);
    if (band === 'DEAD') return '0';
    if (band === 'SLOW') return '1';
    if (band === 'OK') return '3';
    if (band === 'HOT') return '8';
    return '';
  }

  function renderLiquidity(soldId, chipsId, rowId, badgeId, warnId, result) {
    var sold = $(soldId).value;
    var selected = chipValueFor(sold);
    document.querySelectorAll('#' + chipsId + ' button').forEach(function (btn) {
      btn.classList.toggle('on', btn.dataset.sold === selected);
    });
    var row = $(rowId);
    var badge = $(badgeId);
    var warn = $(warnId);
    var band = (result && result.liquidity) || M.liquidityBand(sold);
    if (!band) {
      row.classList.add('hidden');
      warn.classList.add('hidden');
      badge.textContent = '';
      badge.className = 'liq-badge';
      return;
    }
    row.classList.remove('hidden');
    badge.textContent = M.liquidityLabel(band);
    badge.className = 'liq-badge ' + band.toLowerCase();
    warn.classList.toggle('hidden', band !== 'DEAD');
  }

  function calcBid() {
    persistForm();
    var result = M.calcMaxBid({
      comps: compsFrom('comp1', 'comp2', 'comp3'),
      flawed: flawed,
      platformId: bidPlatform,
      cardsInOrder: $('cardsInOrder').value,
      parcelAud: $('parcelAud').value,
      parcelCards: $('parcelCards').value,
      bidUsd: $('yourBid').value,
      soldLast30: $('sold30').value,
      fx: currentFx(),
      settings: mathSettings()
    });
    lastBidResult = result;
    var hero = $('bidHero');
    if (!result.ok) {
      setHeroState(hero, '');
      $('maxBidOut').textContent = '–';
      $('maxBidAud').textContent = '';
      $('yourBidAud').textContent = '';
      $('bidProfitHero').textContent = 'Enter a sold price';
      $('bidVerdictLine').textContent = 'Profit shows here';
      ['beBidOut', 'compUsedOut', 'netOut', 'profitMaxOut', 'safeStartOut', 'bidMultipleOut'].forEach(function (id) {
        $(id).textContent = '–';
      });
      $('bidResultCard').classList.add('hidden');
      renderLiquidity('sold30', 'sold30Chips', 'bidLiqRow', 'bidLiqBadge', 'bidDeadWarn', result);
      updateShareButtons();
      renderShareBanner();
      if (window.FlipExtras && window.FlipExtras.renderWon) window.FlipExtras.renderWon();
      return;
    }

    if (result.bid) {
      var v = result.bid.verdict;
      setHeroState(hero, v === 'PROFIT' ? '' : v === 'THIN' ? 'thin' : 'loss');
      if (v === 'PROFIT') hapticVerdict('good', hero, 'bid:' + v + ':' + result.bid.bidUsd);
      if (v === 'LOSS') hapticVerdict('warn', hero, 'bid:' + v + ':' + result.bid.bidUsd);
      $('maxBidOut').textContent = result.dontBuy ? "Don't buy" : moneyUsd(result.maxBid);
      $('maxBidAud').textContent = result.dontBuy ? '' : '≈ ' + moneyAud(M.usdToAud(M.round2(result.maxBid), currentFx()));
      if (v === 'PROFIT') {
        $('bidVerdictLine').textContent = 'Profit: bid up to ' + moneyUsdAud(result.maxBid);
      } else if (v === 'THIN') {
        $('bidVerdictLine').textContent = 'Thin profit at ' + moneyUsdAud(result.bid.bidUsd) + '. Max for the target profit is ' + moneyUsdAud(result.maxBid);
      } else {
        $('bidVerdictLine').textContent = 'Loss at ' + moneyUsdAud(result.bid.bidUsd) + '. Stay at or under ' + moneyUsdAud(result.breakEvenBid);
      }
    } else if (result.dontBuy) {
      setHeroState(hero, 'dont');
      $('maxBidOut').textContent = "Don't buy";
      $('maxBidAud').textContent = '';
      $('bidVerdictLine').textContent = "Don't buy: the sale would not cover the costs";
    } else if (result.liquidity === 'DEAD') {
      setHeroState(hero, 'thin');
      $('maxBidOut').textContent = moneyUsd(result.maxBid);
      $('maxBidAud').textContent = '≈ ' + moneyAud(M.usdToAud(M.round2(result.maxBid), currentFx()));
      $('bidVerdictLine').textContent = 'Hard to resell: only buy very cheap. Bid up to ' + moneyUsdAud(result.maxBid);
    } else {
      setHeroState(hero, '');
      $('maxBidOut').textContent = moneyUsd(result.maxBid);
      $('maxBidAud').textContent = '≈ ' + moneyAud(M.usdToAud(M.round2(result.maxBid), currentFx()));
      $('bidVerdictLine').textContent = 'Profit: bid up to ' + moneyUsdAud(result.maxBid);
    }

    $('beBidOut').textContent = moneyUsdAud(result.breakEvenBid);
    var typedBid = parseFloat($('yourBid').value);
    $('yourBidAud').textContent = typedBid > 0 ? moneyUsdAud(typedBid) : '';
    $('compUsedOut').textContent = moneyAud(result.compUsed);
    $('netOut').textContent = moneyAud(result.net);
    $('profitMaxOut').textContent = result.dontBuy ? '–' : moneyAud(result.profitAtMax);
    $('bidProfitHero').textContent = result.dontBuy ? 'Costs eat the sale' : 'Profit ' + moneyAud(result.profitAtMax);
    $('safeStartOut').textContent = result.whatnotSafeStart != null ? moneyAudUsd(result.whatnotSafeStart) : '–';
    $('bidMultipleOut').textContent = result.targetProfitPct + '% · ' + moneyAud(result.targetProfit);
    renderLiquidity('sold30', 'sold30Chips', 'bidLiqRow', 'bidLiqBadge', 'bidDeadWarn', result);

    if (result.bid) {
      var feeUsd = (result.bid.bidUsd + result.shipPerCard) * (Number(settings.chFeePct) / 100);
      $('bidResultCard').classList.remove('hidden');
      $('domShipOut').textContent = 'US$' + Number(result.shipPerCard).toFixed(2);
      $('chFeeOut').textContent = 'US$' + feeUsd.toFixed(2);
      $('intlShipOut').textContent = '~US$' + Number(result.intlPerCard).toFixed(2);
      $('landedOut').textContent = moneyAud(result.bid.landed);
      $('bidProfitOut').textContent = moneyAud(result.bid.profit);
      $('bidProfitOut').className = result.bid.profit > 0 ? 'v good' : 'v loss';
      $('bidRoiOut').textContent = pct(result.bid.roi);
      $('bidVerdictOut').innerHTML = verdictHtml(result.bid.verdict);
    } else {
      $('bidResultCard').classList.add('hidden');
    }
    updateShareButtons();
    renderShareBanner();
    if (window.FlipExtras && window.FlipExtras.renderWon) window.FlipExtras.renderWon();
  }

  function calcSell() {
    persistForm();
    var result = M.calcSellPrice({
      paidAud: $('paidAud').value,
      targetProfit: $('targetProfit').value,
      targetRoiPct: $('targetRoi').value,
      settings: mathSettings()
    });
    var body = $('sellBody');
    if (!result.ok) {
      $('sellHeroOut').textContent = '–';
      $('sellVerdictLine').textContent = 'Enter what you paid';
      body.innerHTML = '<tr><td colspan="4">Enter what you paid.</td></tr>';
      updateShareButtons();
      renderShareBanner();
      return;
    }
    var wn = result.rows[0];
    $('sellHeroOut').textContent = 'A$' + wn.forProfit;
    $('sellVerdictLine').textContent = 'On Whatnot, list at A$' + wn.forProfit + ' to make A$' + result.targetProfit + ' profit';
    body.innerHTML = result.rows.map(function (row) {
      return '<tr><td>' + row.platform.name + '</td><td>A$' + row.breakEven +
        '</td><td>A$' + row.forProfit + '</td><td>A$' + row.forRoi + '</td></tr>';
    }).join('');
    updateShareButtons();
    renderShareBanner();
  }

  function calcShow() {
    persistForm();
    var result = M.calcShow({
      comps: compsFrom('showComp1', 'showComp2', 'showComp3'),
      flawed: showFlawed,
      platformId: showPlatform,
      askAud: $('askAud').value,
      soldLast30: $('showSold30').value,
      settings: mathSettings()
    });
    var hero = $('showHero');
    if (!result.ok) {
      setHeroState(hero, '');
      $('maxCashOut').textContent = '–';
      $('maxCashUsd').textContent = '';
      $('showProfitHero').textContent = 'Enter a sold price';
      $('showVerdictLine').textContent = 'Profit shows here';
      $('showBeOut').textContent = '–';
      $('showCompUsed').textContent = '–';
      $('showNetOut').textContent = '–';
      $('showMultipleOut').textContent = '–';
      $('offerRows').innerHTML = '<p class="hint">Enter a CardLadder sold price.</p>';
      $('askCard').classList.add('hidden');
      renderLiquidity('showSold30', 'showSold30Chips', 'showLiqRow', 'showLiqBadge', 'showDeadWarn', result);
      updateShareButtons();
      renderShareBanner();
      return;
    }

    if (result.ask) {
      var v = result.ask.verdict;
      setHeroState(hero, v === 'PROFIT' ? '' : v === 'THIN' ? 'thin' : 'loss');
      if (v === 'PROFIT') hapticVerdict('good', hero, 'show:' + v + ':' + result.ask.askAud);
      if (v === 'LOSS') hapticVerdict('warn', hero, 'show:' + v + ':' + result.ask.askAud);
      $('maxCashOut').textContent = result.dontBuy ? "Don't buy" : moneyAud(result.maxCashOffer);
      $('maxCashUsd').textContent = result.dontBuy ? '' : '≈ US$' + M.round2(M.audToUsd(result.maxCashOffer, currentFx())).toFixed(2);
      if (v === 'PROFIT') {
        $('showVerdictLine').textContent = 'Profit: offer up to ' + moneyAudUsd(result.maxCashOffer);
      } else if (v === 'THIN') {
        $('showVerdictLine').textContent = 'Thin profit at ' + moneyAudUsd(result.ask.askAud) + '. Max for the target profit is ' + moneyAudUsd(result.maxCashOffer);
      } else {
        $('showVerdictLine').textContent = 'Loss at ' + moneyAudUsd(result.ask.askAud) + '. Stay at or under ' + moneyAudUsd(result.breakEvenCash);
      }
    } else if (result.dontBuy) {
      setHeroState(hero, 'dont');
      $('maxCashOut').textContent = "Don't buy";
      $('maxCashUsd').textContent = '';
      $('showVerdictLine').textContent = "Don't buy: the sale would not cover the fees";
    } else if (result.liquidity === 'DEAD') {
      setHeroState(hero, 'thin');
      $('maxCashOut').textContent = moneyAud(result.maxCashOffer);
      $('maxCashUsd').textContent = '≈ US$' + M.round2(M.audToUsd(result.maxCashOffer, currentFx())).toFixed(2);
      $('showVerdictLine').textContent = 'Hard to resell: only buy very cheap. Offer up to ' + moneyAudUsd(result.maxCashOffer);
    } else {
      setHeroState(hero, '');
      $('maxCashOut').textContent = moneyAud(result.maxCashOffer);
      $('maxCashUsd').textContent = '≈ US$' + M.round2(M.audToUsd(result.maxCashOffer, currentFx())).toFixed(2);
      $('showVerdictLine').textContent = 'Profit: offer up to ' + moneyAudUsd(result.maxCashOffer);
    }

    $('showBeOut').textContent = moneyAudUsd(result.breakEvenCash);
    $('showCompUsed').textContent = moneyAud(result.compUsed);
    $('showNetOut').textContent = moneyAud(result.net);
    $('showProfitHero').textContent = result.dontBuy ? 'Fees eat the sale' : 'Profit ' + moneyAud(result.targetProfit);
    $('showMultipleOut').textContent = result.targetProfitPct + '% · ' + moneyAud(result.targetProfit);
    renderLiquidity('showSold30', 'showSold30Chips', 'showLiqRow', 'showLiqBadge', 'showDeadWarn', result);
    $('offerRows').innerHTML = result.offers.map(function (row) {
      return '<div class="offer-row">' +
        '<div class="pct">' + Math.round(row.pct * 100) + '%</div>' +
        '<div><div class="cash">' + moneyAud(row.cash) + '</div>' +
        '<div class="meta">Profit ' + moneyAud(row.profit) + ' · Return ' + pct(row.roi) + '</div></div>' +
        '<div>' + verdictHtml(row.verdict) + '</div></div>';
    }).join('');
    if (result.ask) {
      $('askCard').classList.remove('hidden');
      $('askProfitOut').textContent = moneyAud(result.ask.profit);
      $('askProfitOut').className = result.ask.profit > 0 ? 'v good' : 'v loss';
      $('askRoiOut').textContent = pct(result.ask.roi);
      $('askVerdictOut').innerHTML = verdictHtml(result.ask.verdict);
    } else {
      $('askCard').classList.add('hidden');
    }
    updateShareButtons();
    renderShareBanner();
  }

  function recalcAll() {
    renderFx();
    calcBid();
    calcSell();
    calcShow();
    updateShareButtons();
    renderShareBanner();
    if (window.FlipExtras) {
      window.FlipExtras.renderBidLadder();
      window.FlipExtras.renderHomeLadder();
    }
    if (window.FlipHomeRefresh) window.FlipHomeRefresh();
  }

  function renderHistory() {
    var list = $('historyList');
    $('historyCount').textContent = history.length
      ? history.length + ' saved, newest first'
      : 'Nothing saved yet';
    if (!history.length) {
      list.innerHTML = '<p class="empty">No saved checks yet. On Max Bid, tap Save this check.</p>';
      return;
    }
    list.innerHTML = history.map(function (item, idx) {
      var r = item.results || {};
      var verdict = r.verdict ? ' · ' + verdictWord(r.verdict) : '';
      var fx = (item.inputs && item.inputs.fx) || currentFx();
      var maxText = r.maxBid > 0 ? ('US$' + M.round2(r.maxBid).toFixed(2) + ' (≈ ' + moneyAud(M.usdToAud(M.round2(r.maxBid), fx)) + ')') : (r.maxBidText || '–');
      var bidNum = item.inputs && parseFloat(item.inputs.yourBid);
      var bidLine = bidNum > 0 ? ('US$' + M.round2(bidNum).toFixed(2) + ' (≈ ' + moneyAud(M.usdToAud(M.round2(bidNum), fx)) + ')') : (r.bidText || '–');
      return '<article class="history-item">' +
        '<header><div><h3>' + escapeHtml(item.cardName || 'Untitled card') + '</h3>' +
        '<div class="when">' + escapeHtml(item.when) + '</div>' +
        '<span class="who">' + escapeHtml(window.FlipWho ? window.FlipWho.displayWho(item.who) : item.who) + '</span></div>' +
        '<button type="button" class="btn danger" data-del="' + idx + '">Delete</button></header>' +
        '<div class="stat"><span>Max bid</span><span class="v">' + escapeHtml(maxText) + '</span></div>' +
        '<div class="stat"><span>Sold price used</span><span class="v">' + escapeHtml(r.compUsedText || '–') + '</span></div>' +
        '<div class="stat"><span>Your bid</span><span class="v">' + escapeHtml(bidLine) + verdict + '</span></div>' +
        '</article>';
    }).join('');
    list.querySelectorAll('[data-del]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        history.splice(Number(btn.dataset.del), 1);
        saveJson(STORE_HISTORY, history);
        renderHistory();
      });
    });
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function csvEscape(v) {
    var s = v == null ? '' : String(v);
    if (/[",\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  }

  function exportCsv() {
    var headers = [
      'timestamp', 'who', 'card', 'sold1', 'sold2', 'sold3', 'flawed', 'platform',
      'cardsInOrder', 'parcelAud', 'parcelCards', 'yourBidUsd', 'fx',
      'maxBidUsd', 'breakEvenUsd', 'soldPriceUsedAud', 'netAud', 'profitAtMaxAud',
      'landedAud', 'profitAud', 'roi', 'verdict'
    ];
    var lines = [headers.join(',')];
    history.forEach(function (item) {
      var i = item.inputs || {};
      var r = item.results || {};
      lines.push([
        item.iso, window.FlipWho ? window.FlipWho.displayWho(item.who) : item.who, item.cardName, i.comp1, i.comp2, i.comp3, i.flawed, i.platform,
        i.cardsInOrder, i.parcelAud, i.parcelCards, i.yourBid, i.fx,
        r.maxBid, r.breakEvenBid, r.compUsed, r.net, r.profitAtMax,
        r.landed, r.profit, r.roi, r.verdict
      ].map(csvEscape).join(','));
    });
    var blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'flip-calculator-history.csv';
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  function saveCheck() {
    if (!lastBidResult || !lastBidResult.ok) {
      $('bidVerdictLine').textContent = 'Enter a CardLadder sold price before saving';
      return;
    }
    var now = new Date();
    var item = {
      iso: now.toISOString(),
      when: now.toLocaleString('en-AU'),
      who: window.FlipWho ? window.FlipWho.normalizeWho(who) : who,
      cardName: cardNameValue() || 'Untitled card',
      inputs: {
        comp1: $('comp1').value,
        comp2: $('comp2').value,
        comp3: $('comp3').value,
        flawed: flawed,
        platform: bidPlatform,
        cardsInOrder: $('cardsInOrder').value,
        parcelAud: $('parcelAud').value,
        parcelCards: $('parcelCards').value,
        yourBid: $('yourBid').value,
        soldLast30: $('sold30').value,
        fx: currentFx()
      },
      results: {
        maxBid: lastBidResult.dontBuy ? 0 : M.round2(lastBidResult.maxBid),
        maxBidText: lastBidResult.dontBuy ? "Don't buy" : moneyUsdAud(lastBidResult.maxBid),
        breakEvenBid: M.round2(lastBidResult.breakEvenBid),
        compUsed: M.round2(lastBidResult.compUsed),
        compUsedText: moneyAud(lastBidResult.compUsed),
        net: M.round2(lastBidResult.net),
        profitAtMax: M.round2(lastBidResult.profitAtMax),
        landed: lastBidResult.bid ? M.round2(lastBidResult.bid.landed) : '',
        profit: lastBidResult.bid ? M.round2(lastBidResult.bid.profit) : '',
        roi: lastBidResult.bid ? lastBidResult.bid.roi : '',
        verdict: lastBidResult.bid ? lastBidResult.bid.verdict : '',
        bidText: lastBidResult.bid ? moneyUsdAud(lastBidResult.bid.bidUsd) : '–'
      }
    };
    history.unshift(item);
    history = history.slice(0, 50);
    saveJson(STORE_HISTORY, history);
    $('saveCheck').textContent = 'Saved';
    setTimeout(function () { $('saveCheck').textContent = 'Save this check'; }, 1200);
    renderHistory();
  }

  function clearCurrent() {
    if (activeTab === 'show') {
      $('showComp1').value = '';
      $('showComp2').value = '';
      $('showComp3').value = '';
      $('askAud').value = '';
      $('showSold30').value = '';
      showFlawed = false;
      showPlatform = 'whatnot';
      setToggle($('showFlawed'), false);
      fillPlatformButtons();
      calcShow();
      return;
    }
    if (activeTab === 'sell') {
      $('paidAud').value = '';
      $('targetProfit').value = '10';
      $('targetRoi').value = '20';
      calcSell();
      return;
    }
    $('comp1').value = '';
    $('comp2').value = '';
    $('comp3').value = '';
    $('yourBid').value = '';
    $('sold30').value = '';
    setCardName('');
    $('cardsInOrder').value = '1';
    $('parcelCards').value = '1';
    $('parcelAud').value = '0';
    flawed = false;
    bidPlatform = 'whatnot';
    setToggle($('flawed'), false);
    fillPlatformButtons();
    calcBid();
  }

  function fetchFx() {
    return fetch(FX_URL, { cache: 'no-store' }).then(function (res) {
      if (!res.ok) throw new Error('fx http');
      return res.json();
    }).then(function (data) {
      var aud = data && data.rates && Number(data.rates.AUD);
      if (!(aud > 0)) throw new Error('fx missing');
      settings.fxLast = aud;
      settings.fxSource = 'live';
      settings.fxUpdated = new Date().toISOString();
      persistSettings();
      recalcAll();
    }).catch(function () {
      if (Number(settings.fxLast) > 0 && settings.fxLast !== M.FALLBACK_FX) settings.fxSource = 'saved';
      else if (settings.fxSource === 'live') settings.fxSource = 'saved';
      persistSettings();
      renderFx();
    });
  }

  function setTab(name) {
    var resolved = window.FlipNavMap ? window.FlipNavMap.resolveTab(name) : { main: name, panel: name, group: name, sub: name };
    activeTab = resolved.panel;
    localStorage.setItem('fc_tab', resolved.panel);
    document.querySelectorAll('.panel').forEach(function (p) {
      p.classList.toggle('active', p.dataset.panel === resolved.panel);
    });
    document.querySelectorAll('.nav button').forEach(function (b) {
      b.classList.toggle('on', b.dataset.tab === resolved.main);
    });
    if ($('bidSubnav')) {
      $('bidSubnav').classList.toggle('hidden', resolved.group !== 'bid');
      $('bidSubnav').querySelectorAll('[data-tab]').forEach(function (b) {
        var want = resolved.sub === 'calc' ? 'bid' : resolved.sub;
        b.classList.toggle('on', b.dataset.tab === want);
      });
    }
    if ($('sellSubnav')) {
      $('sellSubnav').classList.toggle('hidden', resolved.group !== 'sell');
      $('sellSubnav').querySelectorAll('[data-tab]').forEach(function (b) {
        b.classList.toggle('on', b.dataset.tab === resolved.panel);
      });
    }
    if ($('moreBack')) $('moreBack').classList.toggle('hidden', !(resolved.group === 'more' && resolved.panel !== 'more'));
    $('clearBtn').style.visibility = (resolved.panel === 'bid' || resolved.panel === 'sell' || resolved.panel === 'show') ? 'visible' : 'hidden';
    document.body.classList.remove('on-home');
    if ($('homeRefresh')) $('homeRefresh').hidden = resolved.panel !== 'more';
    if ($('homeHelp')) $('homeHelp').hidden = resolved.group !== 'bid' && resolved.panel !== 'more';
    if (resolved.panel === 'history') renderHistory();
    window.scrollTo(0, 0);
  }

  function bind() {
    document.querySelectorAll('[data-tab]').forEach(function (b) {
      b.addEventListener('click', function () { setTab(b.dataset.tab); });
    });
    if ($('moreBack')) $('moreBack').addEventListener('click', function () { setTab('more'); });

    ['comp1', 'comp2', 'comp3', 'cardsInOrder', 'parcelCards', 'parcelAud', 'yourBid', 'sold30'].forEach(function (id) {
      $(id).addEventListener('input', calcBid);
    });
    ['bidCardName', 'showCardName', 'sellCardName'].forEach(function (id) {
      $(id).addEventListener('input', function () {
        setCardName($(id).value);
        persistForm();
        if (window.FlipTools) window.FlipTools.syncSearch();
      });
    });
    var addTracker = $('addTrackerFromBid');
    if (addTracker) addTracker.addEventListener('click', function () {
      if (window.FlipTools) window.FlipTools.addFromBid();
    });
    $('shareBid').addEventListener('click', function () { shareTab('bid'); });
    $('shareShow').addEventListener('click', function () { shareTab('show'); });
    $('shareSell').addEventListener('click', function () { shareTab('sell'); });
    window.addEventListener('hashchange', function () { applySharedHash(); });
    $('moreCompsBtn').addEventListener('click', function () {
      $('moreComps').classList.remove('hidden');
      $('moreCompsBtn').classList.add('hidden');
    });
    $('showMoreCompsBtn').addEventListener('click', function () {
      $('showMoreComps').classList.remove('hidden');
      $('showMoreCompsBtn').classList.add('hidden');
    });
    document.querySelectorAll('details.fold').forEach(function (fold) {
      var key = 'fc_fold_' + fold.dataset.fold;
      fold.open = localStorage.getItem(key) === '1';
      fold.addEventListener('toggle', function () {
        localStorage.setItem(key, fold.open ? '1' : '0');
      });
    });
    document.querySelectorAll('#sold30Chips button').forEach(function (btn) {
      btn.addEventListener('click', function () {
        $('sold30').value = btn.dataset.sold;
        calcBid();
      });
    });
    ['paidAud', 'targetProfit', 'targetRoi'].forEach(function (id) {
      $(id).addEventListener('input', calcSell);
    });
    ['showComp1', 'showComp2', 'showComp3', 'askAud', 'showSold30'].forEach(function (id) {
      $(id).addEventListener('input', calcShow);
    });
    document.querySelectorAll('#showSold30Chips button').forEach(function (btn) {
      btn.addEventListener('click', function () {
        $('showSold30').value = btn.dataset.sold;
        calcShow();
      });
    });

    $('flawed').addEventListener('click', function () {
      flawed = !flawed;
      setToggle($('flawed'), flawed);
      calcBid();
    });
    $('showFlawed').addEventListener('click', function () {
      showFlawed = !showFlawed;
      setToggle($('showFlawed'), showFlawed);
      calcShow();
    });

    document.querySelectorAll('#whoSeg button').forEach(function (b) {
      b.addEventListener('click', function () {
        who = window.FlipWho ? window.FlipWho.normalizeWho(b.dataset.who) : b.dataset.who;
        localStorage.setItem(STORE_WHO, who);
        document.querySelectorAll('#whoSeg button').forEach(function (x) {
          x.classList.toggle('on', x === b);
        });
      });
    });

    $('saveCheck').addEventListener('click', saveCheck);
    $('exportCsv').addEventListener('click', exportCsv);
    $('clearBtn').addEventListener('click', clearCurrent);

    ['chShip', 'chIntl', 'chFee', 'targetProfitPct', 'minProfit', 'slowProfitAdd', 'deadProfitPct', 'flawPct'].forEach(function (id) {
      $(id).addEventListener('input', function () {
        settings.chShipUsd = parseFloat($('chShip').value) || 0;
        settings.chIntlUsd = parseFloat($('chIntl').value);
        if (!Number.isFinite(settings.chIntlUsd) || settings.chIntlUsd < 0) settings.chIntlUsd = 1.75;
        settings.chFeePct = parseFloat($('chFee').value) || 0;
        settings.targetProfitPct = parseFloat($('targetProfitPct').value);
        if (!Number.isFinite(settings.targetProfitPct)) settings.targetProfitPct = 10;
        settings.minProfitAud = parseFloat($('minProfit').value);
        if (!Number.isFinite(settings.minProfitAud)) settings.minProfitAud = 2;
        settings.slowProfitAddPct = parseFloat($('slowProfitAdd').value);
        if (!Number.isFinite(settings.slowProfitAddPct)) settings.slowProfitAddPct = 10;
        settings.deadProfitPct = parseFloat($('deadProfitPct').value);
        if (!Number.isFinite(settings.deadProfitPct)) settings.deadProfitPct = 35;
        settings.flawDiscountPct = parseFloat($('flawPct').value) || 0;
        settings.settingsVersion = 3;
        $('flawHint').textContent = 'Takes ' + settings.flawDiscountPct + '% off the sold price';
        persistSettings();
        recalcAll();
      });
    });

    $('fxManual').addEventListener('input', function () {
      var v = parseFloat($('fxManual').value);
      if (v > 0) {
        settings.fxMode = 'manual';
        settings.fxManual = v;
      } else {
        settings.fxMode = 'auto';
      }
      persistSettings();
      recalcAll();
    });
    $('useLiveFx').addEventListener('click', function () {
      settings.fxMode = 'auto';
      $('fxManual').value = '';
      persistSettings();
      recalcAll();
    });
    $('refreshFx').addEventListener('click', function () { fetchFx(); });
    document.querySelectorAll('#themeSeg button').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (window.FlipTheme) window.FlipTheme.set(btn.dataset.themeChoice);
        fillThemeControls();
      });
    });
    $('hapticsToggle').addEventListener('click', function () {
      var on = $('hapticsToggle').getAttribute('aria-pressed') !== 'true';
      if (window.FlipHaptics) window.FlipHaptics.setEnabled(on);
      setToggle($('hapticsToggle'), on);
    });
    $('cardHobbyAppToggle').addEventListener('click', function () {
      settings.openCardHobbyApp = settings.openCardHobbyApp === false;
      setToggle($('cardHobbyAppToggle'), settings.openCardHobbyApp !== false);
      persistSettings();
    });

    $('resetSettings').addEventListener('click', function () {
      var keepFx = {
        fxLast: settings.fxLast,
        fxSource: settings.fxSource,
        fxUpdated: settings.fxUpdated
      };
      settings = defaultSettings();
      settings.fxLast = keepFx.fxLast;
      settings.fxSource = keepFx.fxSource;
      settings.fxUpdated = keepFx.fxUpdated;
      persistSettings();
      if (window.FlipTheme) window.FlipTheme.set('auto');
      if (window.FlipHaptics) window.FlipHaptics.setEnabled(true);
      fillSettingsFields();
      fillPlatformButtons();
      recalcAll();
    });

    window.addEventListener('online', function () {
      document.body.classList.remove('is-offline');
      fetchFx();
    });
    window.addEventListener('offline', function () {
      document.body.classList.add('is-offline');
      if (settings.fxSource === 'live') settings.fxSource = 'saved';
      persistSettings();
      renderFx();
    });
  }

  function registerSw() {
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('./sw.js').catch(function () {});
  }

  if ($('clearBtn')) $('clearBtn').style.visibility = 'visible';
  document.body.classList.remove('on-home');
  if (window.FlipTheme) window.FlipTheme.apply();
  restoreForm();
  fillPlatformButtons();
  fillSettingsFields();
  bind();
  if (!navigator.onLine) document.body.classList.add('is-offline');
  if (settings.fxSource === 'live') settings.fxSource = 'saved';
  persistSettings();
  applySharedHash();
  if (!location.hash) setTab(localStorage.getItem('fc_tab') || 'bid');
  recalcAll();
  renderHistory();
  fetchFx();
  registerSw();
})();
