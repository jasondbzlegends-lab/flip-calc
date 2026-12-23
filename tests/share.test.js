#!/usr/bin/env node
'use strict';

const assert = require('assert');
const S = require('../js/share.js');

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log('ok  ' + name);
}

check('Max Bid hash round-trips the full input state', () => {
  const state = {
    tab: 'bid',
    cardName: 'Coward Noir /49',
    c1: '40',
    c2: '46',
    c3: '90',
    flawed: true,
    platform: 'ebay',
    sold30: '2',
    bid: '18.5',
    cards: '3',
    parcel: '24',
    parcelCards: '4',
    result: '17.1'
  };
  const hash = S.encodeState(state);
  const decoded = S.decodeState('#' + hash);
  assert.deepStrictEqual(decoded, Object.assign({ v: 1 }, state));
});

check('Show hash round-trips comps, ask and liquidity', () => {
  const state = {
    tab: 'show',
    cardName: 'Coward Noir /49',
    c1: '46',
    c2: '',
    c3: '',
    flawed: false,
    platform: 'whatnot',
    sold30: '1',
    ask: '30',
    result: '35.30'
  };
  const decoded = S.decodeState(S.encodeState(state));
  assert.strictEqual(decoded.tab, 'show');
  assert.strictEqual(decoded.cardName, 'Coward Noir /49');
  assert.strictEqual(decoded.c1, '46');
  assert.strictEqual(decoded.ask, '30');
  assert.strictEqual(decoded.sold30, '1');
  assert.strictEqual(decoded.platform, 'whatnot');
  assert.strictEqual(decoded.result, '35.3');
});

check('Sell hash round-trips paid cost and targets', () => {
  const state = {
    tab: 'sell',
    cardName: 'Coward Noir /49',
    paidAud: '36.28',
    targetProfit: '10',
    targetRoi: '20',
    result: '52'
  };
  const decoded = S.decodeState('#' + S.encodeState(state));
  assert.strictEqual(decoded.tab, 'sell');
  assert.strictEqual(decoded.paidAud, '36.28');
  assert.strictEqual(decoded.targetProfit, '10');
  assert.strictEqual(decoded.cardName, 'Coward Noir /49');
});

check('bad or old links decode to null', () => {
  assert.strictEqual(S.decodeState(''), null);
  assert.strictEqual(S.decodeState('#v=0&tab=bid&c1=45'), null);
  assert.strictEqual(S.decodeState('#tab=bid&c1=45'), null);
  assert.strictEqual(S.decodeState('#v=1&tab=history&c1=45'), null);
  assert.strictEqual(S.decodeState('#v=1&tab=bid'), null);
  assert.strictEqual(S.decodeState('#%%%'), null);
  assert.strictEqual(S.decodeState('#v=1&tab=sell'), null);
});

check('unknown platform falls back to Whatnot', () => {
  const decoded = S.decodeState('#v=1&tab=bid&c1=45&plat=myspace');
  assert.strictEqual(decoded.platform, 'whatnot');
});

console.log('\n' + passed + ' tests passed');
