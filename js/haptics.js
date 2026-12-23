(function (root) {
  'use strict';

  var STORE = 'fc_haptics';
  var lastKey = '';

  function enabled() {
    return localStorage.getItem(STORE) !== '0';
  }

  function setEnabled(on) {
    localStorage.setItem(STORE, on ? '1' : '0');
  }

  function reducedMotion() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function flash(el, kind) {
    if (!el) return;
    el.classList.remove('flash-good', 'flash-warn');
    void el.offsetWidth;
    el.classList.add(kind === 'warn' ? 'flash-warn' : 'flash-good');
    window.setTimeout(function () {
      el.classList.remove('flash-good', 'flash-warn');
    }, reducedMotion() ? 180 : 480);
  }

  function pulse(kind, el, key) {
    if (!enabled()) return;
    if (key && key === lastKey) return;
    if (key) lastKey = key;
    var pattern = kind === 'warn' ? [20, 40, 20] : 30;
    var buzzed = false;
    if (typeof navigator.vibrate === 'function') {
      try { buzzed = navigator.vibrate(pattern); } catch (e) { buzzed = false; }
    }
    if (!buzzed) flash(el, kind);
  }

  root.FlipHaptics = {
    enabled: enabled,
    setEnabled: setEnabled,
    good: function (el, key) { pulse('good', el, key); },
    warn: function (el, key) { pulse('warn', el, key); }
  };
})(typeof window !== 'undefined' ? window : this);
