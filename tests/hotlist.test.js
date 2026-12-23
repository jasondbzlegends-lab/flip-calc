#!/usr/bin/env node
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log('ok  ' + name);
}

const data = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'hotlist.json'), 'utf8'));

check('hot list has the public update date and footnote', () => {
  assert.strictEqual(data.updated, '24 Dec 2026');
  assert.ok(data.footnote.includes('Check CardLadder before buying.'));
});

check('hot list has 10 ranked players with tags and liquidity', () => {
  assert.strictEqual(data.players.length, 10);
  const names = data.players.map((p) => p.player);
  assert.deepStrictEqual(names, [
    'Yaxel Lendeborg',
    'Kyshawn George',
    'Mikel Brown Jr.',
    'Scottie Barnes',
    'Cameron Boozer',
    'Kon Knueppel',
    'Jalen Johnson',
    'Cedric Coward',
    'Jaden McDaniels',
    'Dylan Harper'
  ]);
  data.players.forEach((p, i) => {
    assert.strictEqual(p.rank, i + 1);
    assert.ok(['FLIP NOW', 'DIP BUY', 'HOLD'].includes(p.tag));
    assert.ok(['FAST', 'OK'].includes(p.liquidity));
    assert.ok(p.why);
  });
});

check('buy targets keep the stated buy-under amounts', () => {
  const byName = Object.fromEntries(data.players.map((p) => [p.player, p]));
  assert.strictEqual(byName['Yaxel Lendeborg'].targets[0].buyUnderAud, 50.5);
  assert.strictEqual(byName['Yaxel Lendeborg'].targets[1].buyUnderAud, 19.5);
  assert.strictEqual(byName['Kyshawn George'].targets[0].buyUnderAud, 6);
  assert.strictEqual(byName['Kyshawn George'].targets[1].buyUnderAud, 16);
  assert.strictEqual(byName['Mikel Brown Jr.'].targets[0].buyUnderAud, 12);
  assert.strictEqual(byName['Scottie Barnes'].targets[0].buyUnderAud, 20);
  assert.strictEqual(byName['Cameron Boozer'].targets[0].buyUnderAud, 34.5);
  assert.strictEqual(byName['Kon Knueppel'].targets[0].buyUnderAud, 19.5);
  assert.strictEqual(byName['Jalen Johnson'].targets.length, 0);
});

console.log(passed + ' passed');
