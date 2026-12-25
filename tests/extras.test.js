#!/usr/bin/env node
'use strict';

const assert = require('assert');
const L = require('../js/ladder.js');
const D = require('../js/decode.js');
const W = require('../js/wins.js');

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log('ok  ' + name);
}

check('ladder uses Card Hobby landed cost and LOOK WATCH PASS bands', () => {
  const fx = 1.5206;
  const landed = L.landedAud(19.39, fx);
  assert.ok(Math.abs(landed - ((19.39 + 2.72) * 1.05 + 1.75) * fx) < 1e-9);
  const maxBid = L.maxBidUsd(45, fx);
  assert.ok(Math.abs(maxBid - (((45 * 0.87 - 3) / fx - 1.75) / 1.05 - 2.72)) < 1e-9);
  assert.strictEqual(L.maxBidUsd(4, fx), 0);
  const rows = L.bidLadder(45, fx);
  assert.ok(rows.length >= 5 && rows.length <= 7);
  assert.strictEqual(L.tagFor(1.6), 'LOOK');
  assert.strictEqual(L.tagFor(1.3), 'WATCH');
  assert.strictEqual(L.tagFor(1.29), 'PASS');
});

check('decoder finds auto, serial, team, parallel and ignores consignment', () => {
  const result = D.decodeTitle('代卖 马刺 新秀 签字 8/10编 银折 瑕疵');
  assert.ok(result.chips.includes('Signed'));
  assert.ok(result.chips.includes('8/10'));
  assert.ok(result.chips.includes('Spurs'));
  assert.ok(result.chips.includes('Silver'));
  assert.ok(result.chips.includes('RC'));
  assert.ok(result.chips.includes('Flaw warning'));
  assert.ok(result.warning.includes('EuroLeague'));
  assert.strictEqual(new Set(D.TEAMS.map(function (pair) { return pair[1]; })).size, 30);
});

check('stale comps and wins schema stay explicit', () => {
  const now = new Date('2026-12-25T00:00:00Z');
  assert.strictEqual(L.staleLevel('', now), 'amber');
  assert.strictEqual(L.staleLevel('2026-10-01', now), 'amber');
  assert.strictEqual(L.staleLevel('2026-07-01', now), 'red');
  assert.strictEqual(L.staleLevel('2026-12-01', now), '');
  const win = W.normalizeWin({ buyer: 'H', bidUSD: 20, shipUSD: 2.72, itemId: '123' });
  assert.strictEqual(win.feePct, 5);
  assert.strictEqual(win.imported, false);
  assert.strictEqual(win.buyer, 'Sun');
  assert.strictEqual(W.normalizeWin({ buyer: 'Sun' }).buyer, 'Sun');
  assert.ok(Math.abs(W.landedAud(win, 1.5206) - ((20 + 2.72) * 1.05 + 1.75) * 1.5206) < 1e-9);
});

check('grading upside landed includes intl shipping', () => {
  const fx = 1.5206;
  const result = L.gradeUpside({ raw: 40, cost: 100, bid: 20, fx: fx, psa10: 200, psa9: 80 });
  const landed = ((20 + 2.72) * 1.05 + 1.75) * fx;
  assert.ok(Math.abs(result.landedAud - Math.round(landed * 100) / 100) < 1e-9);
  assert.strictEqual(result.intlUsd, 1.75);
});

console.log(passed + ' passed');
