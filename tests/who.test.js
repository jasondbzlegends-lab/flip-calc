#!/usr/bin/env node
'use strict';

const assert = require('assert');
const W = require('../js/who.js');
const Wins = require('../js/wins.js');
const M = require('../js/math.js');
const S = require('../js/scan.js');
const Home = require('../js/home.js');

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log('ok  ' + name);
}

check('H and Sun both display as Sun, Jason stays Jason', () => {
  assert.strictEqual(W.normalizeWho('H'), 'Sun');
  assert.strictEqual(W.normalizeWho('h'), 'Sun');
  assert.strictEqual(W.normalizeWho('Sun'), 'Sun');
  assert.strictEqual(W.normalizeWho('Jason'), 'Jason');
  assert.strictEqual(W.normalizeWho(''), 'Jason');
  assert.strictEqual(W.displayWho('H'), 'Sun');
  assert.strictEqual(W.displayWho('Harper'), 'Harper');
  assert.strictEqual(W.displayWho('SELL INTO HYPE'), 'SELL INTO HYPE');
});

check('gist person fields remap H to Sun and leave other words alone', () => {
  assert.strictEqual(W.personFrom({ buyer: 'H' }), 'Sun');
  assert.strictEqual(W.personFrom({ who: 'Jason' }), 'Jason');
  const row = W.remapRecord({ Buyer: 'H', Notes: 'SELL INTO HYPE', Player: 'Harper' });
  assert.strictEqual(row.Buyer, 'Sun');
  assert.strictEqual(row.Notes, 'SELL INTO HYPE');
  assert.strictEqual(row.Player, 'Harper');
});

check('wins treat buyer H as Sun and save Sun', () => {
  assert.strictEqual(Wins.normalizeWin({ buyer: 'H' }).buyer, 'Sun');
  assert.strictEqual(Wins.normalizeWin({ buyer: 'Sun' }).buyer, 'Sun');
  assert.strictEqual(Wins.normalizeWin({ buyer: 'Jason' }).buyer, 'Jason');
});

check('flip totals combine old H rows with Sun', () => {
  const s = M.summarizeFlips([
    { person: 'Jason', buyAud: 20, saleAud: 35, status: 'Sold', date: '2026-12-01' },
    { person: 'H', buyAud: 10, saleAud: 0, status: 'Bought', date: '2026-12-02' },
    { person: 'Sun', buyAud: 5, saleAud: 12, status: 'Sold', date: '2026-12-03' }
  ]);
  assert.strictEqual(s.byPerson.Jason.profit, 15);
  assert.strictEqual(s.byPerson.Sun.spent, 15);
  assert.strictEqual(s.byPerson.H, undefined);
});

check('alerts show gist buyer H as Sun and leave HYPE alone', () => {
  const parsed = Home.parseAlerts({
    alerts: [{ id: 'a1', title: 'LOOK card', detail: 'SELL INTO HYPE', buyer: 'H' }]
  });
  assert.strictEqual(parsed.alerts[0].buyer, 'Sun');
  assert.strictEqual(parsed.alerts[0].detail, 'SELL INTO HYPE');
});

check('scan and bids keep a gist buyer and show Sun', () => {
  const scan = S.parseScan({
    generated: 'x',
    items: [{ id: '1', title: 'Card', buyer: 'H', end: '2026-12-26T00:00:00+11:00' }]
  });
  assert.strictEqual(scan.items[0].buyer, 'Sun');
  const bids = S.parseBids({
    generated: 'x',
    items: [{ id: '2', title: 'Bid', owner: 'H', status: 'winning' }]
  });
  assert.strictEqual(bids.items[0].buyer, 'Sun');
});

console.log(passed + ' passed');
