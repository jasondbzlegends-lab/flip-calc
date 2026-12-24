#!/usr/bin/env node
'use strict';

const assert = require('assert');
const M = require('../js/math.js');
const H = require('../js/home.js');

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log('ok  ' + name);
}

check('quick bid matches the Max Bid tab math', () => {
  const settings = M.cloneDefaults();
  settings.fx = 1.5206;
  const home = H.quickBid(45, { fx: 1.5206, settings: settings, platformId: 'whatnot' });
  const tab = M.calcMaxBid({
    comps: [45],
    platformId: 'whatnot',
    cardsInOrder: 1,
    parcelCards: 1,
    parcelAud: 0,
    fx: 1.5206,
    settings: settings
  });
  assert.strictEqual(home.ok, true);
  assert.strictEqual(home.maxBidUsd, M.round2(tab.maxBid));
  assert.strictEqual(home.maxBidAud, M.round2(M.usdToAud(M.round2(tab.maxBid), 1.5206)));
  assert.strictEqual(home.openAtAud, Math.round(home.maxBidAud * 0.8));
});

check('alerts parse, sort newest first, and hide expired ones', () => {
  const parsed = H.parseAlerts({
    updated: '2026-12-24T10:00:00+11:00',
    alerts: [
      { id: 'a', ts: '2026-12-23T10:00:00+11:00', type: 'news', title: 'Older' },
      { id: 'b', ts: '2026-12-24T09:00:00+11:00', type: 'steal', title: 'Newer', expires: '2026-12-24T08:00:00+11:00' },
      { id: 'c', ts: '2026-12-24T11:00:00+11:00', type: 'deal', title: 'Live' }
    ]
  });
  assert.strictEqual(parsed.ok, true);
  assert.deepStrictEqual(parsed.alerts.map((item) => item.id), ['c', 'b', 'a']);
  const visible = H.visibleAlerts(parsed.alerts, {}, new Date('2026-12-24T12:00:00+11:00'));
  assert.deepStrictEqual(visible.map((item) => item.id), ['c', 'a']);
  assert.strictEqual(H.parseAlerts('nope').ok, false);
});

console.log(passed + ' passed');
