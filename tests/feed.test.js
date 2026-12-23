#!/usr/bin/env node
'use strict';

const assert = require('assert');
const F = require('../js/feed.js');

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log('ok  ' + name);
}

check('CSV parser keeps quoted commas and escaped quotes', () => {
  const rows = F.parseCsv('Card,Notes\n"Noir, /49","Says ""hot"""\nPlain,ok\n');
  assert.deepStrictEqual(rows[1], ['Noir, /49', 'Says "hot"']);
  assert.deepStrictEqual(rows[2], ['Plain', 'ok']);
});

check('rows become objects from the header', () => {
  const objs = F.rowsToObjects(F.parseCsv('Card,Player,Ask_AUD\nNoir,Sample,40\n'));
  assert.strictEqual(objs[0].Card, 'Noir');
  assert.strictEqual(objs[0].Ask_AUD, '40');
});

check('HTML login pages are detected', () => {
  assert.strictEqual(F.looksLikeHtml('<!DOCTYPE html><html><body>Sign in</body></html>'), true);
  assert.strictEqual(F.looksLikeHtml('Card,Player\nNoir,Sample\n'), false);
});

check('feed key accepts a 32-character gist id and ignores a sheet id', () => {
  assert.strictEqual(F.cleanKey('short'), '');
  assert.strictEqual(F.cleanKey('abc<script>'), '');
  const sheetId = 'A'.repeat(44);
  assert.strictEqual(F.cleanKey(sheetId), '');
  assert.strictEqual(F.isLegacySheetKey(sheetId), true);
  const key = 'a1b2c3d4e5f60718293a4b5c6d7e8f90';
  assert.strictEqual(F.cleanKey(key.toUpperCase()), key);
  const stock = F.feedUrl(key, 'forsale', '123');
  const deals = F.feedUrl(key, 'deals', '123');
  assert.ok(stock.includes('/gist.githubusercontent.com/jasondbzlegends-lab/' + key + '/raw/forsale.csv?t=123'));
  assert.ok(deals.includes('/raw/deals.csv?t=123'));
  assert.ok(!stock.includes('docs.google.com'));
  assert.ok(!stock.includes('gviz'));
});

check('haggle helper accepts, counters, or declines', () => {
  assert.strictEqual(F.haggleVerdict(50, 30, 45).verdict, 'ACCEPT');
  const counter = F.haggleVerdict(35, 30, 45);
  assert.strictEqual(counter.verdict, 'COUNTER');
  assert.strictEqual(counter.counter, 37.5);
  assert.strictEqual(F.haggleVerdict(20, 30, 45).verdict, 'DECLINE');
  assert.strictEqual(F.haggleVerdict(29, 30, 45, true).verdict, 'DECLINE');
  const small = F.haggleVerdict(32, 30, 45, true);
  assert.strictEqual(small.verdict, 'ACCEPT');
  assert.strictEqual(small.smallLoss, true);
});

check('notes flags catch the stock tokens', () => {
  assert.strictEqual(F.notesFlags('UNVERIFIED comp').unverified, true);
  assert.strictEqual(F.notesFlags('UNDER COST').underCost, true);
  assert.strictEqual(F.notesFlags('DEAD 30+d').dead, true);
  assert.strictEqual(F.notesFlags('ABOVE MARKET').aboveMarket, true);
  assert.strictEqual(F.notesFlags('SMALL LOSS OK').smallLossOk, true);
  assert.strictEqual(F.notesFlags('fine').unverified, false);
});

console.log('\n' + passed + ' tests passed');
