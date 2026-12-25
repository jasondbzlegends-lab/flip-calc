#!/usr/bin/env node
'use strict';

const assert = require('assert');
const M = require('../js/math.js');

const settings = M.cloneDefaults();
settings.fx = 1.5206;

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log('ok  ' + name);
}

check('lot weights cost by comp share and flags cards that pay back the lot', () => {
  const r = M.calcLot({
    lotPrice: 40,
    currency: 'AUD',
    platformId: 'facebook',
    cards: [
      { name: 'A', comp: 30 },
      { name: 'B', comp: 10 }
    ],
    settings
  });
  assert.strictEqual(M.round2(r.rows[0].cost), 30);
  assert.strictEqual(M.round2(r.rows[1].cost), 10);
  assert.strictEqual(M.round2(r.totalNet), 40);
  assert.strictEqual(M.round2(r.profit), 0);
  assert.strictEqual(r.paybackCards.length, 0);
  const rich = M.calcLot({
    lotPrice: 20,
    currency: 'AUD',
    platformId: 'facebook',
    cards: [{ name: 'A', comp: 30 }, { name: 'B', comp: 10 }],
    settings
  });
  assert.strictEqual(rich.paybackCards.length, 1);
  assert.strictEqual(rich.paybackCards[0].name, 'A');
});

check('grading check returns GRADE when expected net beats raw', () => {
  const r = M.calcGrade({
    rawComp: 40,
    psa9Comp: 70,
    psa10Comp: 160,
    gradeFee: 40,
    shipBoth: 30,
    psa10ChancePct: 30,
    platformId: 'facebook',
    settings
  });
  assert.strictEqual(M.round2(r.expectedSale), 97);
  assert.strictEqual(r.verdict, 'SELL RAW');
  const up = M.calcGrade({
    rawComp: 20,
    psa9Comp: 80,
    psa10Comp: 200,
    gradeFee: 40,
    shipBoth: 30,
    psa10ChancePct: 50,
    platformId: 'facebook',
    settings
  });
  assert.strictEqual(up.verdict, 'GRADE');
});

check('eBay US landed cost adds 10% GST and converts with FX', () => {
  const r = M.calcEbayUs({
    itemUsd: 20,
    shipUsd: 5,
    forwarderUsd: 5,
    gstOn: true,
    fx: 1.5206,
    compAud: 80,
    platformId: 'facebook',
    settings
  });
  assert.strictEqual(M.round2(r.gstUsd), 3);
  assert.strictEqual(M.round2(r.landedUsd), 33);
  assert.strictEqual(M.round2(r.landedAud), 50.18);
  assert.strictEqual(M.round2(r.profit), 29.82);
});

check('offer helper walk-away keeps the min profit', () => {
  const r = M.calcOffer({
    askingAud: 40,
    compAud: 45,
    platformId: 'facebook',
    settings
  });
  assert.strictEqual(M.round2(r.walkAway), 43);
  assert.ok(r.opening < r.counter);
  assert.ok(r.counter <= r.walkAway);
});

check('show stack marks Buy, Thin and Pass', () => {
  const buy = M.stackVerdict(20, 45, settings, 'facebook');
  const thin = M.stackVerdict(42, 45, settings, 'facebook');
  const pass = M.stackVerdict(50, 45, settings, 'facebook');
  assert.strictEqual(buy.verdict, 'Buy');
  assert.strictEqual(thin.verdict, 'Thin');
  assert.strictEqual(pass.verdict, 'Pass');
});

check('break-even list prices use platform fees', () => {
  const r = M.calcSellPrice({ paidAud: 30, targetProfit: 10, targetRoiPct: 20, settings });
  const wn = r.rows.find((row) => row.platform.id === 'whatnot');
  assert.strictEqual(wn.breakEven, Math.ceil((30 + 0.3) / (1 - 0.109) - 1e-10));
});

check('flip summary totals profit per person', () => {
  const s = M.summarizeFlips([
    { person: 'Jason', buyAud: 20, saleAud: 35, status: 'Sold', date: '2026-12-01' },
    { person: 'H', buyAud: 10, saleAud: 0, status: 'Bought', date: '2026-12-02' }
  ]);
  assert.strictEqual(s.byPerson.Jason.profit, 15);
  assert.strictEqual(s.byPerson.Sun.spent, 10);
  assert.strictEqual(s.byPerson.H, undefined);
  assert.strictEqual(s.soldProfit, 15);
});

check('search urls include sold filters', () => {
  const u = M.searchUrls('Coward Noir');
  assert.ok(u.ebay.includes('LH_Sold=1'));
  assert.ok(u.ebay.includes('LH_Complete=1'));
  assert.ok(u.cardladder.includes('Coward'));
  assert.ok(u.point130.includes('130point.com'));
});

console.log('\n' + passed + ' tests passed');
