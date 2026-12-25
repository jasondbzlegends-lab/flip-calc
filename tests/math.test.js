#!/usr/bin/env node
'use strict';

const assert = require('assert');
const M = require('../js/math.js');

const FX = 1.5206;
const settings = M.cloneDefaults();
settings.fx = FX;

function r2(x) {
  return M.round2(x);
}

function maxBid(overrides) {
  return M.calcMaxBid(Object.assign({
    comps: [45],
    flawed: false,
    platformId: 'whatnot',
    cardsInOrder: 1,
    parcelAud: 0,
    parcelCards: 1,
    fx: FX,
    settings: settings
  }, overrides));
}

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log('ok  ' + name);
}

check('Whatnot, comp 45, FX 1.5206, 1 card: max bid US$17.72 and profit A$4.50', () => {
  const r = maxBid();
  assert.strictEqual(r2(r.maxBid), 17.72);
  assert.strictEqual(r2(r.profitAtMax), 4.50);
  assert.strictEqual(r2(r.targetProfit), 4.50);
});

check('Card Hobby landed adds intl shipping after the 5% fee', () => {
  const r = maxBid({ bidUsd: 20 });
  const landed = ((20 + 2.72) * 1.05 + 1.75) * FX;
  assert.ok(Math.abs(r.bid.landed - landed) < 1e-9);
  assert.strictEqual(r.intlPerCard, 1.75);
  const noIntl = M.cloneDefaults();
  noIntl.fx = FX;
  noIntl.chIntlUsd = 0;
  const plain = maxBid({ bidUsd: 20, settings: noIntl });
  assert.ok(Math.abs((r.bid.landed - plain.bid.landed) - 1.75 * FX) < 1e-9);
});

check('max bid formula floors at 0 and matches the Card Hobby inversion', () => {
  const r = maxBid();
  const expected = ((r.targetLanded / FX) - 1.75) / 1.05 - 2.72;
  assert.ok(Math.abs(r.maxBid - expected) < 1e-9);
  const cheap = maxBid({ comps: [4] });
  assert.strictEqual(cheap.maxBid, 0);
  assert.strictEqual(cheap.dontBuy, true);
});

check('US$19.39 at FX 1.5206 is about A$29.48', () => {
  assert.strictEqual(r2(M.usdToAud(19.39, FX)), 29.48);
});

check('eBay max bid is lower than Whatnot for the same A$45 comp', () => {
  const wn = maxBid({ platformId: 'whatnot' });
  const eb = maxBid({ platformId: 'ebay' });
  assert.strictEqual(r2(eb.maxBid), 15.44);
  assert.strictEqual(r2(eb.profitAtMax), 4.50);
  assert.ok(eb.maxBid < wn.maxBid);
});

check('each platform gets its own max bid', () => {
  const ids = ['whatnot', 'ebay', 'facebook', 'cardshow', 'paypal'];
  const bids = ids.map((id) => r2(maxBid({ platformId: id }).maxBid));
  assert.deepStrictEqual(bids, [17.72, 15.44, 20.98, 20.98, 20.06]);
});

check('Whatnot break-even US$20.54', () => {
  const r = maxBid();
  assert.strictEqual(r2(r.breakEvenBid), 20.54);
});

check('Whatnot net A$39.80', () => {
  const r = maxBid();
  assert.strictEqual(r2(r.net), 39.80);
});

check('US$20 bid profit A$0.86 THIN', () => {
  const r = maxBid({ bidUsd: 20 });
  assert.strictEqual(r2(r.bid.profit), 0.86);
  assert.strictEqual(r.bid.verdict, 'THIN');
});

check('bid at max is PROFIT and bid above break-even is LOSS', () => {
  const base = maxBid();
  const profit = maxBid({ bidUsd: base.maxBid });
  const loss = maxBid({ bidUsd: base.breakEvenBid + 0.5 });
  assert.strictEqual(profit.bid.verdict, 'PROFIT');
  assert.strictEqual(loss.bid.verdict, 'LOSS');
});

check('eBay break-even US$18.25', () => {
  const r = maxBid({ platformId: 'ebay' });
  assert.strictEqual(r2(r.breakEvenBid), 18.25);
});

check('Facebook break-even US$23.80', () => {
  const r = maxBid({ platformId: 'facebook' });
  assert.strictEqual(r2(r.breakEvenBid), 23.80);
});

check('comps 40, 45 and 90 give comp used 45', () => {
  const r = maxBid({ comps: [40, 45, 90] });
  assert.strictEqual(r.compUsed, 45);
});

check('flawed gives comp used 33.75', () => {
  const r = maxBid({ flawed: true });
  assert.strictEqual(r2(r.compUsed), 33.75);
});

check('2 cards in the order gives a max bid US$1.36 higher', () => {
  const one = maxBid({ cardsInOrder: 1 });
  const two = maxBid({ cardsInOrder: 2 });
  assert.strictEqual(r2(two.maxBid - one.maxBid), 1.36);
});

check('Show: comp 45 Whatnot max cash offer A$35.30', () => {
  const r = M.calcShow({
    comps: [45],
    flawed: false,
    platformId: 'whatnot',
    settings: settings
  });
  assert.strictEqual(r2(r.maxCashOffer), 35.30);
  assert.strictEqual(r2(r.targetProfit), 4.50);
});

check('Show: eBay max cash offer is lower than Whatnot', () => {
  const wn = M.calcShow({ comps: [45], platformId: 'whatnot', settings: settings });
  const eb = M.calcShow({ comps: [45], platformId: 'ebay', settings: settings });
  assert.strictEqual(r2(eb.maxCashOffer), 31.65);
  assert.ok(eb.maxCashOffer < wn.maxCashOffer);
});

check('Show: comp 45 Whatnot break-even A$39.80', () => {
  const r = M.calcShow({
    comps: [45],
    flawed: false,
    platformId: 'whatnot',
    settings: settings
  });
  assert.strictEqual(r2(r.breakEvenCash), 39.80);
});

check('Show: ask of A$30 gives profit A$9.80 and PROFIT', () => {
  const r = M.calcShow({
    comps: [45],
    flawed: false,
    platformId: 'whatnot',
    askAud: 30,
    settings: settings
  });
  assert.strictEqual(r2(r.ask.profit), 9.80);
  assert.strictEqual(r.ask.verdict, 'PROFIT');
});

check('blank liquidity keeps the 10% target profit', () => {
  const r = maxBid();
  assert.strictEqual(r.targetProfitPct, 10);
  assert.strictEqual(r.liquidity, null);
});

check('SLOW raises target profit to 20%', () => {
  const r = maxBid({ soldLast30: 2 });
  assert.strictEqual(r.liquidity, 'SLOW');
  assert.strictEqual(r.targetProfitPct, 20);
  assert.strictEqual(r2(r.targetProfit), 9.00);
});

check('DEAD uses 35% target profit', () => {
  const r = maxBid({ soldLast30: 0 });
  assert.strictEqual(r.liquidity, 'DEAD');
  assert.strictEqual(r.targetProfitPct, 35);
  assert.strictEqual(r2(r.targetProfit), 15.75);
});

check('min profit floor applies when 10% is under A$2', () => {
  const r = maxBid({ comps: [15] });
  assert.strictEqual(r2(r.targetProfit), 2.00);
});

console.log('\n' + passed + ' tests passed');
