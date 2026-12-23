#!/usr/bin/env node
'use strict';

const assert = require('assert');
const C = require('../js/cotd.js');

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log('ok  ' + name);
}

check('card of the day hides a null player, a stale date, and a dismissed date', () => {
  const now = new Date(2026, 11, 24);
  assert.strictEqual(C.shouldShow({ date: '2026-12-24', player: 'Scottie Barnes' }, '', now), true);
  assert.strictEqual(C.shouldShow({ date: '2026-12-24', player: null }, '', now), false);
  assert.strictEqual(C.shouldShow({ date: '2026-12-21', player: 'Scottie Barnes' }, '', now), false);
  assert.strictEqual(C.shouldShow({ date: '2026-12-22', player: 'Scottie Barnes' }, '', now), true);
  assert.strictEqual(C.shouldShow({ date: '2026-12-24', player: 'Scottie Barnes' }, '2026-12-24', now), false);
  assert.strictEqual(C.shouldShow({ date: '2026-12-25', player: 'Scottie Barnes' }, '2026-12-24', now), true);
});

check('card of the day url adds a date-hour cache buster', () => {
  const url = C.cotdUrl(new Date(2026, 11, 24, 6, 30));
  assert.ok(url.startsWith(C.COTD_URL + '?h='));
  assert.ok(url.endsWith('2026122406'));
});

check('hot list recent sold is used as the card of the day comp', () => {
  const comp = C.findHotComp(
    { player: 'Scottie Barnes', card: '2021-22 Panini Prizm #320 Scottie Barnes Silver Prizm RC (raw)' },
    { players: [{ player: 'Scottie Barnes', targets: [{ card: '2021-22 Prizm #320 Silver RC raw', recentSoldAud: 31.5, solds: [] }] }] }
  );
  assert.strictEqual(comp, 31.5);
});

console.log(passed + ' passed');
