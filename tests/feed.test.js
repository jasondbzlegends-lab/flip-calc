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

check('feed key rejects junk and builds no hardcoded id', () => {
  assert.strictEqual(F.cleanKey('short'), '');
  assert.strictEqual(F.cleanKey('abc<script>'), '');
  const key = 'A'.repeat(24);
  assert.strictEqual(F.cleanKey(key), key);
  assert.ok(F.feedUrl(key, 'ForSale').includes('/spreadsheets/d/' + key + '/'));
  assert.ok(F.feedUrl(key, 'Deals').includes('sheet=Deals'));
});

check('haggle helper accepts, counters, or declines', () => {
  assert.strictEqual(F.haggleVerdict(50, 30, 45).verdict, 'ACCEPT');
  const counter = F.haggleVerdict(35, 30, 45);
  assert.strictEqual(counter.verdict, 'COUNTER');
  assert.strictEqual(counter.counter, 37.5);
  assert.strictEqual(F.haggleVerdict(20, 30, 45).verdict, 'DECLINE');
});

check('notes flags catch UNVERIFIED and UNDER COST', () => {
  assert.strictEqual(F.notesFlags('UNVERIFIED comp').unverified, true);
  assert.strictEqual(F.notesFlags('UNDER COST').underCost, true);
  assert.strictEqual(F.notesFlags('fine').unverified, false);
});

console.log('\n' + passed + ' tests passed');
