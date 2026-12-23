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

check('Whatnot, comp 45, FX 1.5206, 1 card: max bid US$14.90', () => {
  const r = maxBid();
  assert.strictEqual(r2(r.maxBid), 14.90);
});

check('Whatnot break-even US$22.20', () => {
  const r = maxBid();
  assert.strictEqual(r2(r.breakEvenBid), 22.20);
});

check('Whatnot net A$39.80', () => {
  const r = maxBid();
  assert.strictEqual(r2(r.net), 39.80);
});

check('US$20 bid profit A$3.52 THIN', () => {
  const r = maxBid({ bidUsd: 20 });
  assert.strictEqual(r2(r.bid.profit), 3.52);
  assert.strictEqual(r.bid.verdict, 'THIN');
});

check('eBay break-even US$19.92', () => {
  const r = maxBid({ platformId: 'ebay' });
  assert.strictEqual(r2(r.breakEvenBid), 19.92);
});

check('Facebook break-even US$25.46', () => {
  const r = maxBid({ platformId: 'facebook' });
  assert.strictEqual(r2(r.breakEvenBid), 25.46);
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

check('Show: comp 45 Whatnot max cash offer A$28.13', () => {
  const r = M.calcShow({
    comps: [45],
    flawed: false,
    platformId: 'whatnot',
    settings: settings
  });
  assert.strictEqual(r2(r.maxCashOffer), 28.13);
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

check('Show: ask of A$30 gives profit A$9.80', () => {
  const r = M.calcShow({
    comps: [45],
    flawed: false,
    platformId: 'whatnot',
    askAud: 30,
    settings: settings
  });
  assert.strictEqual(r2(r.ask.profit), 9.80);
});

check('blank liquidity keeps the normal 1.6 multiple', () => {
  const r = maxBid();
  assert.strictEqual(r.multiple, 1.6);
  assert.strictEqual(r.liquidity, null);
});

check('SLOW: comp 45 Whatnot target landed 22.50 and max bid about US$11.37', () => {
  const r = maxBid({ soldLast30: 2 });
  assert.strictEqual(r.liquidity, 'SLOW');
  assert.strictEqual(r.multiple, 2);
  assert.strictEqual(r2(r.targetLanded), 22.50);
  assert.strictEqual(r2(r.maxBid), 11.37);
});

console.log('\n' + passed + ' tests passed');
