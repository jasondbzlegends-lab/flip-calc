(function (root) {
  'use strict';

  var STORE = 'fc_theme';

  function current() {
    var theme = localStorage.getItem(STORE) || 'auto';
    if (theme !== 'light' && theme !== 'dark') return 'auto';
    return theme;
  }

  function resolved(theme) {
    var choice = theme || current();
    if (choice === 'light' || choice === 'dark') return choice;
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches) return 'light';
    return 'dark';
  }

  function apply(theme) {
    var choice = theme || current();
    document.documentElement.setAttribute('data-theme', choice);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', resolved(choice) === 'light' ? '#f3f6f4' : '#05070b');
  }

  function set(theme) {
    var choice = theme === 'light' || theme === 'dark' ? theme : 'auto';
    localStorage.setItem(STORE, choice);
    apply(choice);
  }

  root.FlipTheme = { current: current, resolved: resolved, apply: apply, set: set };

  if (window.matchMedia) {
    window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', function () {
      if (current() === 'auto') apply('auto');
    });
  }
})(typeof window !== 'undefined' ? window : this);
