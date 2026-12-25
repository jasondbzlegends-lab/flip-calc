(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FlipLadder = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var SHIP = 2.72;
  var FEE = 1.05;
  var FX = 1.5206;

  function landedAud(bidUsd, fx) {
    return (Number(bidUsd) + SHIP) * FEE * (Number(fx) || FX);
  }

  function maxBidUsd(compAud, fx) {
    var rate = Number(fx) || FX;
    return (Number(compAud) * 0.87 - 3) / rate / FEE - SHIP;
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

  function bidLadder(compAud, fx) {
    var comp = Number(compAud);
    var rate = Number(fx) || FX;
    var maxBid = maxBidUsd(comp, rate);
    if (!(comp > 0) || !(maxBid > 0)) return [];
    var step = niceStep(maxBid);
    var center = Math.max(step, Math.round(maxBid / step) * step);
    var rows = [];
    for (var i = -3; i <= 3; i++) {
      var bid = center + i * step;
      if (bid <= 0) continue;
      var landed = landedAud(bid, rate);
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
    var landed = bid > 0 ? landedAud(bid, fx) : 0;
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
      verdict: verdict
    };
  }

  return {
    SHIP: SHIP,
    landedAud: landedAud,
    maxBidUsd: maxBidUsd,
    bidLadder: bidLadder,
    tagFor: tagFor,
    staleLevel: staleLevel,
    gradeUpside: gradeUpside
  };
});
