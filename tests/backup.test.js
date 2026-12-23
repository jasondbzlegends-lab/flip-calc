#!/usr/bin/env node
'use strict';

const assert = require('assert');
const B = require('../js/backup.js');

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log('ok  ' + name);
}

function memoryStorage(seed) {
  const data = Object.assign({}, seed || {});
  return {
    getItem(key) { return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null; },
    setItem(key, value) { data[key] = String(value); },
    removeItem(key) { delete data[key]; },
    data
  };
}

check('backup names use the date', () => {
  assert.strictEqual(B.backupName(new Date(2026, 11, 23)), 'flipcalc-backup-2026-12-23.json');
});

check('a valid backup restores known keys', () => {
  const storage = memoryStorage({
    fc_theme: 'dark',
    fc_feed_key: 'a1b2c3d4e5f60718293a4b5c6d7e8f90',
    fc_history: '[]',
    fc_settings: '{"fxMode":"auto"}',
    fc_flips: '[]'
  });
  const backup = B.collect(storage);
  const checked = B.validateBackup(JSON.stringify(backup));
  assert.strictEqual(checked.ok, true);
  const next = memoryStorage({ fc_theme: 'light' });
  assert.strictEqual(B.applyBackup(checked.backup, next).ok, true);
  assert.strictEqual(next.getItem('fc_theme'), 'dark');
  assert.strictEqual(next.getItem('fc_feed_key'), 'a1b2c3d4e5f60718293a4b5c6d7e8f90');
});

check('backup validation rejects junk, unknown keys and bad feed keys', () => {
  assert.strictEqual(B.validateBackup('not json').ok, false);
  assert.strictEqual(B.validateBackup({ app: 'Other', version: 1, data: {} }).ok, false);
  assert.strictEqual(B.validateBackup({ app: 'FlipCalc', version: 1, data: { fc_secret: 'x' } }).ok, false);
  assert.strictEqual(B.validateBackup({ app: 'FlipCalc', version: 1, data: { fc_feed_key: 'short' } }).ok, false);
  assert.strictEqual(B.validateBackup({ app: 'FlipCalc', version: 1, data: { fc_theme: 'blue' } }).ok, false);
  assert.strictEqual(B.validateBackup({ app: 'FlipCalc', version: 1, data: { fc_history: '{bad' } }).ok, false);
});

console.log(passed + ' passed');
