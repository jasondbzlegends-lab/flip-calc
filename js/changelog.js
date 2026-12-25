(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.FlipChangelog = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var APP_VERSION = '2.9.0';
  var CHANGELOG = [
    {
      version: '2.9.0',
      date: '25 Dec 2026',
      items: [
        'The tab bar stays steady at the bottom of a long list.',
        'If the Card Hobby app does not open, the website opens in a new tab and FlipCalc stays put.',
        'Scan cards keep Open in app and Web easy to tap, including after an auction ends.'
      ]
    },
    {
      version: '2.8.0',
      date: '25 Dec 2026',
      items: [
        'Won it now sits next to Save this check, and each My Bids card can open the same win sheet.',
        'Bid, Sell and Show start with the inputs and a compact result. Today lives on More.'
      ]
    },
    {
      version: '2.7.0',
      date: '25 Dec 2026',
      items: [
        'The second person label is now Sun. Older saved checks that said H still show as Sun.'
      ]
    },
    {
      version: '2.6.0',
      date: '25 Dec 2026',
      items: [
        'The bid calculator no longer asks for a version-check list before showing the max bid.'
      ]
    },
    {
      version: '2.5.0',
      date: '25 Dec 2026',
      items: [
        'Card Hobby item links can open the Card Hobby app, with a website fallback and a Settings switch.'
      ]
    },
    {
      version: '2.4.0',
      date: '25 Dec 2026',
      items: [
        'The bottom bar is now Bid, My Bids, Sell and More. Older tab names still open the same screens.'
      ]
    },
    {
      version: '2.3.0',
      date: '25 Dec 2026',
      items: [
        'Live Scan and My Bids tabs read scan.json and bids.json from the private gist.'
      ]
    },
    {
      version: '2.2.0',
      date: '25 Dec 2026',
      items: [
        'Card Hobby landed cost now includes international shipping per card, default US$1.75.'
      ]
    },
    {
      version: '2.1.0',
      date: '24 Dec 2026',
      items: [
        'Home is the first tab, with a quick bid, alerts, card of the day and stock totals.'
      ]
    },
    {
      version: '2.0.0',
      date: '23 Dec 2026',
      items: [
        'FlipCalc branding, a cleaner layout, and light and dark themes.',
        'A short walkthrough, help notes, and a What’s new sheet.',
        'Backup and restore for settings, history, the tracker and the feed key.'
      ]
    },
    {
      version: '1.8.0',
      date: '23 Dec 2026',
      items: [
        'The tab bar can hide, and each tab keeps space above it.'
      ]
    },
    {
      version: '1.7.0',
      date: '23 Dec 2026',
      items: [
        'Card of the day, theme choices and haptics.'
      ]
    }
  ];

  return { APP_VERSION: APP_VERSION, CHANGELOG: CHANGELOG };
});
