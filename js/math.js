/**
 * Flip Calculator — pure math. Works in the browser and in Node.
 * Comp values are AUD. Card Hobby bids and shipping are USD.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.FlipMath = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var FALLBACK_FX = 1.5206;

  var DEFAULTS = {
    fx: FALLBACK_FX,
    chShipUsd: 2.72,
    chIntlUsd: 1.75,
    chFeePct: 5,
    targetProfitPct: 10,
    minProfitAud: 2,
    slowProfitAddPct: 10,
    deadProfitPct: 35,
    flawDiscountPct: 25,
    platforms: {
      whatnot: { id: 'whatnot', name: 'Whatnot', feePct: 10.9, fixed: 0.3 },
      ebay: { id: 'ebay', name: 'eBay', feePct: 13, fixed: 3 },
      facebook: { id: 'facebook', name: 'Facebook', feePct: 0, fixed: 0 },
      cardshow: { id: 'cardshow', name: 'Card show (cash)', feePct: 0, fixed: 0 },
      paypal: { id: 'paypal', name: 'PayPal G&S', feePct: 2.6, fixed: 0.3 }
    }
  };

  var PLATFORM_ORDER = ['whatnot', 'ebay', 'facebook', 'cardshow', 'paypal'];

  function num(v, fallback) {
    var n = typeof v === 'number' ? v : parseFloat(v);
    return Number.isFinite(n) ? n : fallback;
  }

  function round2(x) {
    return Math.round((x + Number.EPSILON) * 100) / 100;
  }

  function usdToAud(usd, fx) {
    return usd * fx;
  }

  function audToUsd(aud, fx) {
    if (!(fx > 0)) return 0;
    return aud / fx;
  }

  function ceilDollar(x) {
    return Math.ceil(x - 1e-10);
  }

  function median(values) {
    var nums = [];
    for (var i = 0; i < values.length; i++) {
      var n = num(values[i], NaN);
      if (Number.isFinite(n) && n > 0) nums.push(n);
    }
    if (!nums.length) return null;
    nums.sort(function (a, b) { return a - b; });
    var mid = Math.floor(nums.length / 2);
    if (nums.length % 2) return nums[mid];
    return (nums[mid - 1] + nums[mid]) / 2;
  }

  function cloneDefaults() {
    return JSON.parse(JSON.stringify(DEFAULTS));
  }

  function platformById(settings, id) {
    var platforms = (settings && settings.platforms) || DEFAULTS.platforms;
    return platforms[id] || DEFAULTS.platforms.whatnot;
  }

  function feeRate(platform) {
    return num(platform.feePct, 0) / 100;
  }

  function netFromSale(compUsed, platform) {
    return compUsed * (1 - feeRate(platform)) - num(platform.fixed, 0);
  }

  function grossFromNet(net, platform) {
    var amount = num(net, null);
    if (amount == null) return null;
    var pct = feeRate(platform || {});
    if (pct >= 1) return null;
    return (amount + num(platform && platform.fixed, 0)) / (1 - pct);
  }

  function compUsedFrom(comps, flawed, flawDiscountPct) {
    var med = median(comps);
    if (med == null) return null;
    if (!flawed) return med;
    var disc = num(flawDiscountPct, DEFAULTS.flawDiscountPct) / 100;
    return med * (1 - disc);
  }

  function verdictForBid(amount, maxAmount, breakEvenAmount) {
    if (amount <= maxAmount + 1e-9) return 'PROFIT';
    if (amount <= breakEvenAmount + 1e-9) return 'THIN';
    return 'LOSS';
  }

  function extraShare(parcelAud, parcelCards) {
    var parcel = num(parcelAud, 0);
    var cards = num(parcelCards, 0);
    if (!(parcel > 0) || !(cards > 0)) return 0;
    return parcel / cards;
  }

  function shipPerCard(chShipUsd, cardsInOrder) {
    var ship = num(chShipUsd, DEFAULTS.chShipUsd);
    var cards = num(cardsInOrder, 1);
    if (!(cards > 0)) cards = 1;
    return ship / cards;
  }

  function intlPerCard(settings) {
    var n = num(settings && settings.chIntlUsd, DEFAULTS.chIntlUsd);
    if (!(n >= 0)) return DEFAULTS.chIntlUsd;
    return n;
  }

  /**
   * Card Hobby landed AUD.
   * ((bid + domestic ship) * fee + intl per card) * FX + parcel extra.
   * International shipping is not subject to the Card Hobby fee.
   */
  function chLandedAud(bidUsd, shipUsd, intlUsd, chFee, fx, extraAud) {
    return ((num(bidUsd, 0) + num(shipUsd, 0)) * num(chFee, 1.05) + num(intlUsd, 0)) * num(fx, FALLBACK_FX) + num(extraAud, 0);
  }

  function bidFromLanded(targetLanded, extraAud, fx, intlUsd, chFee, shipUsd) {
    var rate = num(fx, 0);
    var fee = num(chFee, 0);
    if (!(rate > 0) || !(fee > 0)) return 0;
    return ((num(targetLanded, 0) - num(extraAud, 0)) / rate - num(intlUsd, 0)) / fee - num(shipUsd, 0);
  }

  function soldCountFrom(value) {
    if (value === '' || value == null) return null;
    var n = num(value, NaN);
    if (!Number.isFinite(n) || n < 0) return null;
    return n;
  }

  function liquidityBand(sold) {
    var n = soldCountFrom(sold);
    if (n == null) return null;
    if (n >= 8) return 'HOT';
    if (n >= 3) return 'OK';
    if (n >= 1) return 'SLOW';
    return 'DEAD';
  }

  function liquidityLabel(band) {
    if (band === 'HOT') return 'HOT (sells fast)';
    if (band === 'OK') return 'OK';
    if (band === 'SLOW') return 'SLOW';
    if (band === 'DEAD') return 'DEAD (risky)';
    return '';
  }

  function targetProfitPctFor(settings, sold) {
    var base = num(settings && settings.targetProfitPct, DEFAULTS.targetProfitPct);
    var band = liquidityBand(sold);
    if (band === 'SLOW') {
      return base + num(settings && settings.slowProfitAddPct, DEFAULTS.slowProfitAddPct);
    }
    if (band === 'DEAD') {
      return num(settings && settings.deadProfitPct, DEFAULTS.deadProfitPct);
    }
    return base;
  }

  function targetProfitFor(compUsed, settings, sold) {
    var pct = targetProfitPctFor(settings, sold);
    var minProfit = num(settings && settings.minProfitAud, DEFAULTS.minProfitAud);
    return Math.max(minProfit, compUsed * pct / 100);
  }

  /**
   * Max Bid (Card Hobby, USD).
   * input: comps[], flawed, platformId, cardsInOrder, parcelAud, parcelCards, bidUsd?, settings
   */
  function calcMaxBid(input) {
    var settings = input.settings || DEFAULTS;
    var platform = platformById(settings, input.platformId || 'whatnot');
    var fx = num(input.fx, num(settings.fx, FALLBACK_FX));
    var chFee = 1 + num(settings.chFeePct, DEFAULTS.chFeePct) / 100;
    var sold = soldCountFrom(input.soldLast30);
    var band = liquidityBand(sold);
    var flawPct = num(settings.flawDiscountPct, DEFAULTS.flawDiscountPct);
    var compUsed = compUsedFrom(input.comps || [], !!input.flawed, flawPct);
    if (compUsed == null) {
      return { ok: false, reason: 'no-comp' };
    }

    var shipCard = shipPerCard(settings.chShipUsd, input.cardsInOrder);
    var intlCard = intlPerCard(settings);
    var extra = extraShare(input.parcelAud, input.parcelCards);
    var net = netFromSale(compUsed, platform);
    var breakEvenLanded = net - extra;
    var breakEvenBid = bidFromLanded(breakEvenLanded, extra, fx, intlCard, chFee, shipCard);
    if (breakEvenBid < 0) breakEvenBid = 0;
    var targetProfitPct = targetProfitPctFor(settings, sold);
    var targetProfit = targetProfitFor(compUsed, settings, sold);
    var targetLanded = breakEvenLanded - targetProfit;
    var maxBid = bidFromLanded(targetLanded, extra, fx, intlCard, chFee, shipCard);
    if (maxBid < 0) maxBid = 0;
    var profitAtMax = net - extra - targetLanded;
    var dontBuy = !(maxBid > 0);

    var landedAtMax = chLandedAud(maxBid, shipCard, intlCard, chFee, fx, extra);
    var result = {
      ok: true,
      compUsed: compUsed,
      median: median(input.comps || []),
      flawed: !!input.flawed,
      platform: platform,
      shipPerCard: shipCard,
      intlPerCard: intlCard,
      extra: extra,
      net: net,
      breakEvenLanded: breakEvenLanded,
      breakEvenBid: breakEvenBid,
      targetLanded: targetLanded,
      maxBid: maxBid,
      dontBuy: dontBuy,
      profitAtMax: profitAtMax,
      landedAtMax: landedAtMax,
      fx: fx,
      soldLast30: sold,
      liquidity: band,
      liquidityLabel: liquidityLabel(band),
      targetProfitPct: targetProfitPct,
      targetProfit: targetProfit,
      minProfitAud: num(settings.minProfitAud, DEFAULTS.minProfitAud),
      deadWarning: band === 'DEAD' ? 'Hard to resell: only buy very cheap' : '',
      bid: null
    };

    var bid = num(input.bidUsd, NaN);
    var landedForSafe = landedAtMax;
    if (Number.isFinite(bid)) {
      var landed = chLandedAud(bid, shipCard, intlCard, chFee, fx, extra);
      var profit = net - landed;
      var roi = landed !== 0 ? profit / landed : 0;
      result.bid = {
        bidUsd: bid,
        landed: landed,
        profit: profit,
        roi: roi,
        verdict: verdictForBid(bid, maxBid, breakEvenBid)
      };
      landedForSafe = landed;
    }

    var wn = platformById(settings, 'whatnot');
    var wnFee = feeRate(wn);
    var wnFixed = num(wn.fixed, 0.3);
    result.whatnotSafeStart = wnFee < 1
      ? Math.ceil((landedForSafe + wnFixed) / (1 - wnFee) - 1e-10)
      : null;
    result.whatnotSafeLanded = landedForSafe;
    return result;
  }

  /**
   * In-person cash buy. No Card Hobby shipping or fees.
   * max cash offer = break-even cash - target profit
   */
  function calcShow(input) {
    var settings = input.settings || DEFAULTS;
    var platform = platformById(settings, input.platformId || 'whatnot');
    var sold = soldCountFrom(input.soldLast30);
    var band = liquidityBand(sold);
    var flawPct = num(settings.flawDiscountPct, DEFAULTS.flawDiscountPct);
    var compUsed = compUsedFrom(input.comps || [], !!input.flawed, flawPct);
    if (compUsed == null) {
      return { ok: false, reason: 'no-comp' };
    }

    var net = netFromSale(compUsed, platform);
    var breakEvenCash = net;
    var targetProfitPct = targetProfitPctFor(settings, sold);
    var targetProfit = targetProfitFor(compUsed, settings, sold);
    var maxCashOffer = breakEvenCash - targetProfit;
    var dontBuy = !(maxCashOffer > 0);

    function rowFor(cash) {
      var profit = net - cash;
      var roi = cash !== 0 ? profit / cash : 0;
      return {
        cash: cash,
        profit: profit,
        roi: roi,
        verdict: verdictForBid(cash, maxCashOffer, breakEvenCash)
      };
    }

    var percents = [0.5, 0.6, 0.7, 0.8];
    var offers = percents.map(function (p) {
      var row = rowFor(compUsed * p);
      row.pct = p;
      return row;
    });

    var result = {
      ok: true,
      compUsed: compUsed,
      median: median(input.comps || []),
      flawed: !!input.flawed,
      platform: platform,
      net: net,
      breakEvenCash: breakEvenCash,
      maxCashOffer: maxCashOffer,
      dontBuy: dontBuy,
      offers: offers,
      soldLast30: sold,
      liquidity: band,
      liquidityLabel: liquidityLabel(band),
      targetProfitPct: targetProfitPct,
      targetProfit: targetProfit,
      minProfitAud: num(settings.minProfitAud, DEFAULTS.minProfitAud),
      deadWarning: band === 'DEAD' ? 'Hard to resell: only buy very cheap' : '',
      ask: null
    };

    var ask = num(input.askAud, NaN);
    if (Number.isFinite(ask)) {
      result.ask = rowFor(ask);
      result.ask.askAud = ask;
    }
    return result;
  }

  /**
   * Sell Price list prices, rounded up to whole dollars.
   * break-even = (paid + fixed) / (1 - fee%)
   */
  function listPrice(paid, platform, extraProfit) {
    var denom = 1 - feeRate(platform);
    if (!(denom > 0)) return null;
    var raw = (paid + num(extraProfit, 0) + num(platform.fixed, 0)) / denom;
    return ceilDollar(raw);
  }

  function calcSellPrice(input) {
    var settings = input.settings || DEFAULTS;
    var paid = num(input.paidAud, NaN);
    var targetProfit = num(input.targetProfit, 10);
    var targetRoi = num(input.targetRoiPct, 20) / 100;
    if (!Number.isFinite(paid)) {
      return { ok: false, reason: 'no-paid' };
    }
    var rows = PLATFORM_ORDER.map(function (id) {
      var platform = platformById(settings, id);
      return {
        platform: platform,
        breakEven: listPrice(paid, platform, 0),
        forProfit: listPrice(paid, platform, targetProfit),
        forRoi: listPrice(paid, platform, paid * targetRoi)
      };
    });
    return {
      ok: true,
      paid: paid,
      targetProfit: targetProfit,
      targetRoiPct: targetRoi * 100,
      rows: rows
    };
  }

  function calcLot(input) {
    var settings = input.settings || DEFAULTS;
    var platform = platformById(settings, input.platformId || 'whatnot');
    var fx = num(input.fx, num(settings.fx, FALLBACK_FX));
    var lot = num(input.lotPrice, NaN);
    if (!Number.isFinite(lot) || lot < 0) return { ok: false, reason: 'no-lot' };
    var lotAud = input.currency === 'USD' ? lot * fx : lot;
    var cards = (input.cards || []).map(function (card) {
      return { name: card.name || '', comp: num(card.comp, 0) };
    }).filter(function (card) { return card.comp > 0; });
    if (!cards.length) return { ok: false, reason: 'no-cards' };
    var totalComp = cards.reduce(function (sum, card) { return sum + card.comp; }, 0);
    var rows = cards.map(function (card) {
      var share = card.comp / totalComp;
      var cost = lotAud * share;
      var net = netFromSale(card.comp, platform);
      return {
        name: card.name,
        comp: card.comp,
        share: share,
        cost: cost,
        net: net,
        profit: net - cost,
        paysBackLot: net >= lotAud
      };
    });
    var totalNet = rows.reduce(function (sum, row) { return sum + row.net; }, 0);
    var profit = totalNet - lotAud;
    return {
      ok: true,
      lotAud: lotAud,
      lotUsd: fx > 0 ? lotAud / fx : 0,
      totalComp: totalComp,
      totalNet: totalNet,
      profit: profit,
      roi: lotAud > 0 ? profit / lotAud : 0,
      rows: rows,
      paybackCards: rows.filter(function (row) { return row.paysBackLot; })
    };
  }

  function calcGrade(input) {
    var settings = input.settings || DEFAULTS;
    var platform = platformById(settings, input.platformId || 'whatnot');
    var raw = num(input.rawComp, NaN);
    var psa9 = num(input.psa9Comp, NaN);
    var psa10 = num(input.psa10Comp, NaN);
    if (!(raw > 0) || !(psa9 > 0) || !(psa10 > 0)) return { ok: false, reason: 'no-comps' };
    var fee = num(input.gradeFee, 40);
    var ship = num(input.shipBoth, 30);
    var chance = num(input.psa10ChancePct, 30) / 100;
    if (chance < 0) chance = 0;
    if (chance > 1) chance = 1;
    var gradeCost = fee + ship;
    var expectedSale = chance * psa10 + (1 - chance) * psa9;
    var expectedNet = netFromSale(expectedSale, platform) - gradeCost;
    var rawNet = netFromSale(raw, platform);
    return {
      ok: true,
      gradeCost: gradeCost,
      expectedSale: expectedSale,
      expectedNet: expectedNet,
      rawNet: rawNet,
      edge: expectedNet - rawNet,
      verdict: expectedNet > rawNet ? 'GRADE' : 'SELL RAW'
    };
  }

  function calcEbayUs(input) {
    var settings = input.settings || DEFAULTS;
    var platform = platformById(settings, input.platformId || 'ebay');
    var fx = num(input.fx, num(settings.fx, FALLBACK_FX));
    var item = num(input.itemUsd, NaN);
    if (!Number.isFinite(item) || item < 0) return { ok: false, reason: 'no-item' };
    var ship = num(input.shipUsd, 0);
    var forwarder = num(input.forwarderUsd, 0);
    var subtotal = item + ship + forwarder;
    var gst = input.gstOn === false ? 0 : subtotal * 0.10;
    var landedUsd = subtotal + gst;
    var landedAud = landedUsd * fx;
    var comp = num(input.compAud, NaN);
    var result = {
      ok: true,
      subtotalUsd: subtotal,
      gstUsd: gst,
      landedUsd: landedUsd,
      landedAud: landedAud,
      compAud: Number.isFinite(comp) ? comp : null,
      net: null,
      profit: null
    };
    if (comp > 0) {
      result.net = netFromSale(comp, platform);
      result.profit = result.net - landedAud;
    }
    return result;
  }

  function calcOffer(input) {
    var settings = input.settings || DEFAULTS;
    var platform = platformById(settings, input.platformId || 'whatnot');
    var asking = num(input.askingAud, NaN);
    var comp = num(input.compAud, NaN);
    if (!(asking > 0) || !(comp > 0)) return { ok: false, reason: 'need-prices' };
    var net = netFromSale(comp, platform);
    var minProfit = num(settings.minProfitAud, DEFAULTS.minProfitAud);
    var walkAway = net - minProfit;
    var opening = Math.min(asking, walkAway) * 0.85;
    if (opening > walkAway) opening = walkAway;
    var counter = Math.min(walkAway, (opening + walkAway) / 2);
    return {
      ok: true,
      net: net,
      opening: opening,
      counter: counter,
      walkAway: walkAway
    };
  }

  function stackVerdict(askAud, compAud, settings, platformId) {
    var platform = platformById(settings || DEFAULTS, platformId || 'cardshow');
    var ask = num(askAud, NaN);
    var comp = num(compAud, NaN);
    if (!(ask > 0) || !(comp > 0)) return null;
    var net = netFromSale(comp, platform);
    var target = targetProfitFor(comp, settings || DEFAULTS, null);
    var maxOffer = net - target;
    var verdict = 'Pass';
    if (ask <= maxOffer + 1e-9) verdict = 'Buy';
    else if (ask <= net + 1e-9) verdict = 'Thin';
    return { ask: ask, comp: comp, net: net, maxOffer: maxOffer, verdict: verdict };
  }

  function summarizeFlips(rows) {
    var byPerson = {};
    var byMonth = {};
    var bought = 0;
    var soldProfit = 0;
    (rows || []).forEach(function (row) {
      var person = row.person || 'Jason';
      if (person === 'H' || person === 'h' || person === 'Sun' || person === 'sun') person = 'Sun';
      var month = String(row.date || '').slice(0, 7) || 'unknown';
      if (!byPerson[person]) byPerson[person] = { spent: 0, sales: 0, profit: 0, count: 0 };
      if (!byMonth[month]) byMonth[month] = { spent: 0, sales: 0, profit: 0, count: 0 };
      var cost = num(row.buyAud, 0);
      var sale = num(row.saleAud, 0);
      byPerson[person].spent += cost;
      byPerson[person].count += 1;
      byMonth[month].spent += cost;
      byMonth[month].count += 1;
      bought += cost;
      if (row.status === 'Sold') {
        var profit = sale - cost;
        byPerson[person].sales += sale;
        byPerson[person].profit += profit;
        byMonth[month].sales += sale;
        byMonth[month].profit += profit;
        soldProfit += profit;
      }
    });
    return { byPerson: byPerson, byMonth: byMonth, spent: bought, soldProfit: soldProfit };
  }

  function searchUrls(query) {
    var q = encodeURIComponent(String(query || '').trim());
    return {
      cardladder: 'https://www.cardladder.com/search?q=' + q,
      ebay: 'https://www.ebay.com.au/sch/i.html?_nkw=' + q + '&LH_Sold=1&LH_Complete=1',
      point130: 'https://130point.com/sales/?q=' + q
    };
  }

  return {
    FALLBACK_FX: FALLBACK_FX,
    DEFAULTS: DEFAULTS,
    PLATFORM_ORDER: PLATFORM_ORDER,
    cloneDefaults: cloneDefaults,
    median: median,
    round2: round2,
    usdToAud: usdToAud,
    audToUsd: audToUsd,
    ceilDollar: ceilDollar,
    compUsedFrom: compUsedFrom,
    netFromSale: netFromSale,
    grossFromNet: grossFromNet,
    verdictForBid: verdictForBid,
    soldCountFrom: soldCountFrom,
    liquidityBand: liquidityBand,
    liquidityLabel: liquidityLabel,
    targetProfitPctFor: targetProfitPctFor,
    targetProfitFor: targetProfitFor,
    intlPerCard: intlPerCard,
    chLandedAud: chLandedAud,
    bidFromLanded: bidFromLanded,
    calcMaxBid: calcMaxBid,
    calcShow: calcShow,
    calcSellPrice: calcSellPrice,
    listPrice: listPrice,
    platformById: platformById,
    calcLot: calcLot,
    calcGrade: calcGrade,
    calcEbayUs: calcEbayUs,
    calcOffer: calcOffer,
    stackVerdict: stackVerdict,
    summarizeFlips: summarizeFlips,
    searchUrls: searchUrls
  };
});
