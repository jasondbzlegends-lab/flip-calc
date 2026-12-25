#!/usr/bin/env node
'use strict';

const assert = require('assert');
const H = require('../js/hobby.js');

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log('ok  ' + name);
}

check('sharecard JS type 1 is used in the app URL', () => {
  assert.strictEqual(H.TYPE, '1');
  assert.strictEqual(H.appUrl('162944021'), 'cardhobby://h5/open?id=162944021&type=1');
});

check('item ids are read from Card Hobby web links', () => {
  assert.strictEqual(H.itemIdFrom('https://www.cardhobby.com.cn/market/item/162944021'), '162944021');
  assert.strictEqual(H.itemIdFrom('https://share.cardhobby.com/sharecard/162522134'), '162522134');
  assert.strictEqual(H.itemIdFrom('https://www.cardhobby.com/#/carddetails/99'), '99');
  assert.strictEqual(H.webUrl('162944021'), 'https://www.cardhobby.com.cn/market/item/162944021');
});

check('open-in-app defaults on and can be turned off', () => {
  assert.strictEqual(H.preferApp({}), true);
  assert.strictEqual(H.preferApp({ openCardHobbyApp: true }), true);
  assert.strictEqual(H.preferApp({ openCardHobbyApp: false }), false);
  const html = H.linksHtml('162944021');
  assert.ok(html.includes('Open in app'));
  assert.ok(html.includes('>Web</a>'));
  assert.ok(html.includes('class="hobby-web"'));
  assert.ok(html.includes('data-hobby-open="162944021"'));
});

console.log(passed + ' passed');
