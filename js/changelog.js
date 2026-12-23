(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.FlipChangelog = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var APP_VERSION = '2.0.0';
  var CHANGELOG = [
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
