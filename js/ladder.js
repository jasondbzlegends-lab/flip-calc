(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FlipLadder = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var SHIP = 2.72;
  var INTL = 1.75;
  var FEE = 1.05;
  var FX = 1.5206;

  function optsFrom(fx, extra) {
    extra = extra || {};
    var ship = extra.ship == null || extra.ship === '' ? SHIP : Number(extra.ship);
    var intl = extra.intl == null || extra.intl === '' ? INTL : Number(extra.intl);
    var fee = extra.fee == null || extra.fee === '' ? FEE : Number(extra.fee);
    if (!Number.isFinite(ship) || ship < 0) ship = SHIP;
    if (!Number.isFinite(intl) || intl < 0) intl = INTL;
    if (!Number.isFinite(fee) || fee <= 0) fee = FEE;
    return {
      fx: Number(fx) || FX,
      ship: ship,
      intl: intl,
      fee: fee
    };
  }

  function landedAud(bidUsd, fx, extra) {
    var o = optsFrom(fx, extra);
    return ((Number(bidUsd) + o.ship) * o.fee + o.intl) * o.fx;
  }

  function maxBidUsd(compAud, fx, extra) {
    var o = optsFrom(fx, extra);
    var bid = ((Number(compAud) * 0.87 - 3) / o.fx - o.intl) / o.fee - o.ship;
    return bid > 0 ? bid : 0;
  }

  function ebayNet(compAud) {
    return Number(compAud) * 0.87 - 3;
  }

  function tagFor(multiple) {
    if (multiple >= 1.6) return 'LOOK';
    if (multiple >= 1.3) return 'WATCH';
    return 'PASS';
  }

  function niceStep(maxBid) {
    if (maxBid < 15) return 1;
    if (maxBid < 40) return 2;
    if (maxBid < 80) return 5;
    if (maxBid < 200) return 10;
    if (maxBid < 500) return 25;
    return 50;
  }

  function bidLadder(compAud, fx, extra) {
    var comp = Number(compAud);
    var o = optsFrom(fx, extra);
    var maxBid = maxBidUsd(comp, o.fx, extra);
    if (!(comp > 0) || !(maxBid > 0)) return [];
    var step = niceStep(maxBid);
    var center = Math.max(step, Math.round(maxBid / step) * step);
    var rows = [];
    for (var i = -3; i <= 3; i++) {
      var bid = center + i * step;
      if (bid <= 0) continue;
      var landed = landedAud(bid, o.fx, extra);
      var multiple = landed > 0 ? comp / landed : 0;
      rows.push({
        bidUsd: bid,
        landedAud: Math.round(landed * 100) / 100,
        multiple: Math.round(multiple * 100) / 100,
        profitAud: Math.round((ebayNet(comp) - landed) * 100) / 100,
        tag: tagFor(multiple)
      });
    }
    return rows.slice(0, 7);
  }

  function staleLevel(dateStr, now) {
    if (!dateStr) return 'amber';
    var then = Date.parse(dateStr);
    if (!isFinite(then)) return 'amber';
    var days = ((now || new Date()).getTime() - then) / 86400000;
    if (days > 120) return 'red';
    if (days > 60) return 'amber';
    return '';
  }

  function gradeUpside(input) {
    var raw = Number(input.raw) || 0;
    var cost = input.cost == null || input.cost === '' ? 100 : Number(input.cost);
    var bid = Number(input.bid) || 0;
    var extra = { ship: input.ship, intl: input.intl, fee: input.fee };
    var fx = Number(input.fx) || FX;
    var grades = input.grades || [
      { name: 'PSA 10', comp: Number(input.psa10) || 0, chance: 10 },
      { name: 'PSA 9', comp: Number(input.psa9) || 0, chance: 40 },
      { name: 'Lower', comp: raw * 0.9, chance: 50 }
    ];
    var totalChance = grades.reduce(function (sum, g) { return sum + (Number(g.chance) || 0); }, 0) || 1;
    var ev = grades.reduce(function (sum, g) {
      return sum + (Number(g.comp) || 0) * ((Number(g.chance) || 0) / totalChance);
    }, 0);
    var landed = bid > 0 ? landedAud(bid, fx, extra) : 0;
    var worst = raw * 0.9;
    grades.forEach(function (g) {
      if ((Number(g.comp) || 0) < worst) worst = Number(g.comp) || 0;
    });
    var evProfit = ev - cost - landed;
    var worstProfit = worst - cost - landed;
    var verdict = 'Gamble estimate: the expected value does not clear the grading cost and bid.';
    if (evProfit > 0 && worstProfit >= 0) verdict = 'Gamble estimate: even the lower grade still clears the cost.';
    else if (evProfit > 0) verdict = 'Gamble estimate: expected profit is positive, but a lower grade can lose money.';
    return {
      ev: Math.round(ev * 100) / 100,
      evProfit: Math.round(evProfit * 100) / 100,
      worstProfit: Math.round(worstProfit * 100) / 100,
      landedAud: Math.round(landed * 100) / 100,
      intlUsd: optsFrom(fx, extra).intl,
      verdict: verdict
    };
  }

  return {
    SHIP: SHIP,
    INTL: INTL,
    landedAud: landedAud,
    maxBidUsd: maxBidUsd,
    bidLadder: bidLadder,
    tagFor: tagFor,
    staleLevel: staleLevel,
    gradeUpside: gradeUpside
  };
});
