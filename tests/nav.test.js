#!/usr/bin/env node
'use strict';

const assert = require('assert');
const N = require('../js/navmap.js');

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log('ok  ' + name);
}

check('old tab ids map onto the 4 main tabs', () => {
  assert.deepStrictEqual(N.resolveTab('home'), { main: 'bid', panel: 'bid', group: 'bid', sub: 'calc' });
  assert.strictEqual(N.resolveTab('scan').panel, 'scan');
  assert.strictEqual(N.resolveTab('hot').main, 'bid');
  assert.strictEqual(N.resolveTab('bids').main, 'bids');
  assert.strictEqual(N.resolveTab('stock').main, 'sell');
  assert.strictEqual(N.resolveTab('show').panel, 'show');
  assert.strictEqual(N.resolveTab('deals').main, 'more');
  assert.strictEqual(N.resolveTab('settings').panel, 'settings');
  assert.strictEqual(N.resolveTab('unknown').main, 'bid');
});

console.log(passed + ' passed');
