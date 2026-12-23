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
    var extra = extraShare(input.parcelAud, input.parcelCards);
    var net = netFromSale(compUsed, platform);
    var breakEvenLanded = net - extra;
    var denom = fx * chFee;
    var breakEvenBid = denom > 0 ? breakEvenLanded / denom - shipCard : 0;
    var targetProfitPct = targetProfitPctFor(settings, sold);
    var targetProfit = targetProfitFor(compUsed, settings, sold);
    var targetLanded = breakEvenLanded - targetProfit;
    var maxBid = denom > 0 ? targetLanded / denom - shipCard : 0;
    var profitAtMax = net - extra - targetLanded;
    var dontBuy = !(maxBid > 0);

    var landedAtMax = (maxBid + shipCard) * chFee * fx + extra;
    var result = {
      ok: true,
      compUsed: compUsed,
      median: median(input.comps || []),
      flawed: !!input.flawed,
      platform: platform,
      shipPerCard: shipCard,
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
      var landed = (bid + shipCard) * chFee * fx + extra;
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
    verdictForBid: verdictForBid,
    soldCountFrom: soldCountFrom,
    liquidityBand: liquidityBand,
    liquidityLabel: liquidityLabel,
    targetProfitPctFor: targetProfitPctFor,
    targetProfitFor: targetProfitFor,
    calcMaxBid: calcMaxBid,
    calcShow: calcShow,
    calcSellPrice: calcSellPrice,
    listPrice: listPrice,
    platformById: platformById
  };
});
