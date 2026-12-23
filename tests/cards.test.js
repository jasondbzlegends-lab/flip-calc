#!/usr/bin/env node
'use strict';

const assert = require('assert');
const C = require('../js/cards.js');

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log('ok  ' + name);
}

check('card id comes from the hash or the query', () => {
  assert.strictEqual(C.cardIdFromLocation('#card=MCC-TC-01'), 'MCC-TC-01');
  assert.strictEqual(C.cardIdFromLocation('?card=MCC-TC-02'), 'MCC-TC-02');
  assert.strictEqual(C.cardIdFromLocation({ search: '?card=MCC-01-05', hash: '' }), 'MCC-01-05');
  assert.strictEqual(C.cardIdFromLocation('#v=1&tab=bid'), '');
});

check('public cards keep ask and solds and drop private prices', () => {
  const card = C.publicCard({
    id: 'MCC-TC-01',
    player: 'Steve Nash',
    askAUD: '400',
    floorAUD: 300,
    haggleAUD: 350,
    costAUD: 200,
    recentSolds: [
      { priceAUD: 380, date: '2026-12-01', source: 'eBay', url: 'https://example.com/1' },
      { priceAUD: 370, date: '2026-11-01', source: 'eBay', url: 'https://example.com/2' },
      { priceAUD: 360, date: '2026-10-01', source: 'eBay', url: 'https://example.com/3' },
      { priceAUD: 350, date: '2026-09-01', source: 'eBay', url: 'https://example.com/4' }
    ]
  });
  assert.strictEqual(card.askAUD, '400');
  assert.strictEqual(card.recentSolds.length, 3);
  assert.strictEqual(card.floorAUD, undefined);
  assert.strictEqual(card.haggleAUD, undefined);
  assert.strictEqual(card.costAUD, undefined);
});

check('stock rows match a public card by player, set and parallel', () => {
  const cards = [{
    id: 'MCC-TC-01',
    player: 'Steve Nash',
    set: '2014-15 Panini Luxe',
    card: '2014-15 Panini Luxe Steve Nash #M-SN Memorabilia Auto /35',
    parallel: 'Memorabilia Auto /35'
  }];
  const match = C.matchPublicCard({
    Player: 'Steve Nash',
    Card: '2014-15 Panini Luxe Steve Nash Memorabilia Auto /35',
    'Year/Set': '2014-15 Panini Luxe'
  }, cards);
  assert.strictEqual(match.id, 'MCC-TC-01');
  assert.strictEqual(C.matchPublicCard({ Player: 'Other', Card: 'Nope' }, cards), null);
});

console.log(passed + ' passed');
