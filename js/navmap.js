(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FlipNavMap = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var MAP = {
    home: { main: 'bid', panel: 'bid', group: 'bid', sub: 'calc' },
    bid: { main: 'bid', panel: 'bid', group: 'bid', sub: 'calc' },
    scan: { main: 'bid', panel: 'scan', group: 'bid', sub: 'scan' },
    hot: { main: 'bid', panel: 'hot', group: 'bid', sub: 'hot' },
    bids: { main: 'bids', panel: 'bids', group: 'bids' },
    sell: { main: 'sell', panel: 'sell', group: 'sell', sub: 'sell' },
    stock: { main: 'sell', panel: 'stock', group: 'sell', sub: 'stock' },
    show: { main: 'sell', panel: 'show', group: 'sell', sub: 'show' },
    more: { main: 'more', panel: 'more', group: 'more' },
    deals: { main: 'more', panel: 'deals', group: 'more', sub: 'deals' },
    history: { main: 'more', panel: 'history', group: 'more', sub: 'history' },
    tools: { main: 'more', panel: 'tools', group: 'more', sub: 'tools' },
    settings: { main: 'more', panel: 'settings', group: 'more', sub: 'settings' }
  };

  function resolveTab(name) {
    return MAP[name] || MAP.bid;
  }

  return { MAP: MAP, resolveTab: resolveTab };
});
