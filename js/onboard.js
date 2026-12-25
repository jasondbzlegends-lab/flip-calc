(function () {
  'use strict';

  var C = window.FlipChangelog;
  var WALK_KEY = 'fc_walkthrough_seen';
  var VERSION_KEY = 'fc_seen_version';
  var slide = 0;
  var startX = 0;

  var SLIDES = [
    { title: 'Bid', body: 'Start on Bid. Type a sold price for a max bid, then check Live Scan, Hot list and today’s alerts.' },
    { title: 'Max Bid', body: 'Type a sold price. The big number is the most you should bid, after fees.' },
    { title: 'Hot and Card of the day', body: 'Hot lists players worth a look. Card of the day sits at the top and opens that card.' },
    { title: 'Tools', body: 'Lot splits, grading, eBay US buys, the profit tracker and show tools live here.' },
    { title: 'My Stock and Deals', body: 'Add the private feed key in Settings to unlock My Stock and Deals on this phone.' }
  ];

  var HELP = {
    home: 'Home shows a quick max bid, alerts, card of the day, and stock totals.',
    bid: 'Type the sold price. FlipCalc works out a max bid that still leaves the target profit.',
    sell: 'Enter what you paid. The list price covers fees plus the profit you want.',
    show: 'Use this at a card show. It gives a cash offer with no Card Hobby costs.',
    hot: 'A daily player list with buy-under prices. Tap a card for solds, Calc and search.',
    tools: 'Extra calculators. Open one, then go back when you are done.',
    stock: 'Your cards for sale. Search, sort, and check a buyer offer against the floor.',
    printTags: 'Print tags makes black-and-white labels for the Munbyn printer. A QR code opens the public card page.',
    publicCard: 'This public page shows the asking price and recent solds. It never shows floor, haggle or cost.',
    deals: 'Today’s deals from the private feed. Calc fills Max Bid from the comp.',
    scan: 'Live Card Hobby scan from the private gist. LOOK and WATCH cards can be filtered, and you can recalc a max bid from a sold price.',
    bids: 'Your Card Hobby bids from the private gist. Outbid cards are listed first.',
    history: 'Saved Max Bid checks. Export them as a spreadsheet if you want a copy.',
    settings: 'Theme, backup, the feed key and the fee settings stay on this phone.',
    lot: 'Split a lot price across cards by their sold prices.',
    grade: 'Compare selling raw with the expected result after grading costs.',
    ebayus: 'Work out the landed cost of an eBay US buy, including GST.',
    tracker: 'Record buys and sales for Jason and Sun. CSV export stays here.',
    offer: 'Opening offer, counter and walk-away price from the sold price.',
    stack: 'Check a pile of show cards as Buy, Thin or Pass.',
    breakeven: 'The lowest list price that gets your money back after fees.',
    search: 'Open sold listings for the card name on CardLadder, eBay or 130point.'
  };

  function $(id) { return document.getElementById(id); }

  function helpButton(key) {
    return '<button type="button" class="help-btn" data-help="' + key + '" aria-label="Help">?</button>';
  }

  function addHelp() {
    document.querySelectorAll('.panel').forEach(function (panel) {
      var hero = panel.querySelector('.hero');
      if (!hero || hero.querySelector('.help-btn')) return;
      hero.insertAdjacentHTML('beforeend', helpButton(panel.dataset.panel));
    });
  }

  function showHelp(key, anchor) {
    var pop = $('helpPop');
    pop.textContent = HELP[key] || 'FlipCalc keeps this on your phone.';
    pop.classList.remove('hidden');
    var rect = anchor.getBoundingClientRect();
    var top = Math.min(window.innerHeight - 120, rect.bottom + 8);
    pop.style.top = top + 'px';
    pop.style.left = '12px';
    pop.style.right = '12px';
  }

  function renderWalk() {
    var item = SLIDES[slide];
    $('walkTitle').textContent = item.title;
    $('walkBody').textContent = item.body;
    $('walkDots').innerHTML = SLIDES.map(function (_, i) {
      return '<span class="' + (i === slide ? 'on' : '') + '"></span>';
    }).join('');
    $('walkNext').textContent = slide === SLIDES.length - 1 ? 'Done' : 'Next';
  }

  function openWalk() {
    slide = 0;
    renderWalk();
    $('walkthrough').classList.remove('hidden');
  }

  function closeWalk() {
    localStorage.setItem(WALK_KEY, '1');
    $('walkthrough').classList.add('hidden');
    maybeWhatsNew();
  }

  function maybeWhatsNew() {
    if (!C) return;
    if (localStorage.getItem(VERSION_KEY) === C.APP_VERSION) return;
    if (!localStorage.getItem(WALK_KEY)) return;
    var latest = C.CHANGELOG[0];
    $('newsBody').innerHTML = '<p class="hint">Version ' + latest.version + ' · ' + latest.date + '</p>' +
      latest.items.map(function (item) { return '<p>' + item + '</p>'; }).join('');
    $('whatsNew').classList.remove('hidden');
  }

  function closeNews() {
    if (C) localStorage.setItem(VERSION_KEY, C.APP_VERSION);
    $('whatsNew').classList.add('hidden');
  }

  document.addEventListener('click', function (ev) {
    var help = ev.target.closest('[data-help]');
    if (help) {
      ev.preventDefault();
      showHelp(help.dataset.help, help);
      return;
    }
    if (!ev.target.closest('#helpPop') && $('helpPop')) $('helpPop').classList.add('hidden');
  });

  $('walkSkip').addEventListener('click', closeWalk);
  $('walkNext').addEventListener('click', function () {
    if (slide >= SLIDES.length - 1) closeWalk();
    else { slide += 1; renderWalk(); }
  });
  $('walkthrough').addEventListener('touchstart', function (ev) {
    startX = ev.changedTouches[0].clientX;
  }, { passive: true });
  $('walkthrough').addEventListener('touchend', function (ev) {
    var dx = ev.changedTouches[0].clientX - startX;
    if (dx < -40 && slide < SLIDES.length - 1) { slide += 1; renderWalk(); }
    if (dx > 40 && slide > 0) { slide -= 1; renderWalk(); }
  }, { passive: true });
  $('newsClose').addEventListener('click', closeNews);
  $('howItWorks').addEventListener('click', openWalk);

  window.FlipOnboard = {
    addToolHelp: function (id) {
      var body = $('toolBody');
      if (!body || body.querySelector('.help-btn')) return;
      var heading = body.querySelector('h2');
      if (heading) heading.insertAdjacentHTML('afterend', helpButton(id));
    }
  };

  addHelp();
  if ($('appVersion') && C) $('appVersion').textContent = 'FlipCalc ' + C.APP_VERSION;
  var publicRoute = window.FlipCards && window.FlipCards.cardIdFromLocation(location);
  if (publicRoute) {
    $('walkthrough').classList.add('hidden');
    $('whatsNew').classList.add('hidden');
  } else if (!localStorage.getItem(WALK_KEY)) openWalk();
  else maybeWhatsNew();
})();
