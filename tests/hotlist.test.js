#!/usr/bin/env node
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const H = require('../js/hotlist.js');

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

check('updated dates format for day-only and timed values', () => {
  assert.strictEqual(H.formatUpdated('2026-12-24'), 'Updated 24 Dec');
  assert.strictEqual(H.formatUpdated('2026-12-24T06:30:00'), 'Updated 24 Dec, 6:30 AM');
  assert.strictEqual(H.formatUpdated(''), '');
});

check('gist arrays and repo objects both normalize', () => {
  const gist = H.normalizeHotList([
    {
      player: 'Sample',
      updated: '2026-12-24T06:30:00',
      darkHorse: true,
      trend: 'up',
      new: true,
      targets: [{ card: 'Card', buyUnderAUD: 12, recentSolds: [{ date: '2026-12-22', priceAUD: 14.5, url: 'https://example.com' }] }]
    }
  ]);
  assert.strictEqual(gist.updated, '2026-12-24T06:30:00');
  assert.strictEqual(gist.players[0].darkHorse, true);
  assert.strictEqual(gist.players[0].trend, 'up');
  assert.strictEqual(gist.players[0].isNew, true);
  assert.strictEqual(gist.players[0].targets[0].buyUnderAud, 12);
  assert.strictEqual(gist.players[0].targets[0].recentSoldAud, 14.5);

  const repo = H.normalizeHotList(data);
  assert.strictEqual(repo.players.length, 10);
  assert.strictEqual(repo.players[0].targets[0].buyUnderAud, 50.5);
});

check('missing fields stay usable', () => {
  const sparse = H.normalizeHotList([{ player: 'Only name' }, {}]);
  assert.strictEqual(sparse.players[0].player, 'Only name');
  assert.strictEqual(sparse.players[0].darkHorse, false);
  assert.strictEqual(sparse.players[0].trend, '');
  assert.strictEqual(sparse.players[1].player, 'Unknown player');
  assert.deepStrictEqual(sparse.players[1].targets, []);
  assert.strictEqual(H.normalizeHotList(null), null);
});

check('gist url adds a date-hour cache buster', () => {
  const url = H.gistUrl(new Date(2026, 11, 24, 6, 30));
  assert.ok(url.startsWith(H.GIST_URL + '?h='));
  assert.ok(url.endsWith('2026122406'));
});

console.log(passed + ' passed');
