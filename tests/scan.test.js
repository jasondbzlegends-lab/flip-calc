#!/usr/bin/env node
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const S = require('../js/scan.js');
const F = require('../js/feed.js');

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log('ok  ' + name);
}

const scanSample = JSON.parse(fs.readFileSync(path.join(__dirname, '../samples/scan.json'), 'utf8'));
const bidsSample = JSON.parse(fs.readFileSync(path.join(__dirname, '../samples/bids.json'), 'utf8'));

check('scan feed sorts by end time and keeps verdicts', () => {
  const parsed = S.parseScan(scanSample);
  assert.strictEqual(parsed.ok, true);
  assert.deepStrictEqual(parsed.items.map((item) => item.id), ['10005', '10002', '10001', '10004', '10003']);
  assert.strictEqual(parsed.items[2].verdict, 'LOOK');
  assert.strictEqual(S.parseScan('nope').ok, false);
  assert.strictEqual(S.parseScan({ generated: 'x' }).ok, false);
});

check('LOOK/WATCH filter drops PASS and UNVERIFIED', () => {
  const parsed = S.parseScan(scanSample);
  const kept = S.lookWatchOnly(parsed.items).map((item) => item.verdict);
  assert.deepStrictEqual(kept, ['LOOK', 'WATCH', 'LOOK']);
});

check('countdown, ended state and generated-ago labels', () => {
  const now = new Date('2026-12-26T18:00:00+11:00');
  assert.strictEqual(S.countdown('2026-12-26T18:40:00+11:00', now), '40m 0s');
  assert.strictEqual(S.countdown('2026-12-24T20:00:00+11:00', now), 'Ended');
  assert.strictEqual(S.ended('2026-12-24T20:00:00+11:00', now), true);
  assert.strictEqual(S.generatedAgo('2026-12-26T16:00:00+11:00', now), 'generated 2h ago');
});

check('bids put outbid items first and compute winning headroom', () => {
  const parsed = S.parseBids(bidsSample);
  assert.deepStrictEqual(parsed.items.map((item) => item.id), ['20002', '20003', '20001']);
  assert.strictEqual(parsed.items[0].status, 'outbid');
  assert.strictEqual(S.headroom(parsed.items[2]), 13);
});

check('on-device scan max bid uses the stated Card Hobby formula', () => {
  const bid = S.scanMaxBid(45, 1.75);
  const expected = ((45 * 0.87 - 3) / 1.5206 - 1.75) / 1.05 - 2.72;
  assert.ok(Math.abs(bid - expected) < 1e-9);
  assert.strictEqual(S.scanMaxBid(4, 1.75), 0);
  assert.ok(S.itemUrl('10001').includes('/market/item/10001'));
});

check('scan titles drop a repeated player name', () => {
  const parts = S.scanTitleParts('Dylan Harper', 'Dylan Harper 2025-26 Stadium Club Chrome Members Only RC Auto Green /99');
  assert.strictEqual(parts.heading, 'Dylan Harper');
  assert.strictEqual(parts.detail, '2025-26 Stadium Club Chrome Members Only RC Auto Green /99');
  assert.strictEqual(S.scanTitleParts('', 'Just a title').heading, 'Just a title');
});

check('private gist urls point at scan.json and bids.json', () => {
  const key = 'a1b2c3d4e5f60718293a4b5c6d7e8f90';
  assert.ok(F.feedUrl(key, 'scan', '9').includes('/raw/scan.json?t=9'));
  assert.ok(F.feedUrl(key, 'bids', '9').includes('/raw/bids.json?t=9'));
});

console.log(passed + ' passed');
