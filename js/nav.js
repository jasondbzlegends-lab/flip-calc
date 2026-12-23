(function () {
  'use strict';

  var STORE = 'fc_nav_collapsed';
  var dock = document.getElementById('navDock');
  var nav = document.getElementById('mainNav');
  var handle = document.getElementById('navHandle');
  var pill = document.getElementById('navPill');
  var collapsed = localStorage.getItem(STORE) === '1';
  var autoHidden = false;
  var lastY = window.scrollY || 0;
  var ticking = false;

  function away() {
    return collapsed || autoHidden;
  }

  function measure() {
    var height = (nav ? nav.offsetHeight : 72) + 18;
    document.documentElement.style.setProperty('--nav-h', height + 'px');
  }

  function render() {
    var hidden = away();
    dock.classList.toggle('away', hidden);
    document.body.classList.toggle('nav-away', hidden);
    pill.classList.toggle('hidden', !hidden);
    handle.setAttribute('aria-expanded', hidden ? 'false' : 'true');
    handle.setAttribute('aria-label', hidden ? 'Show tab bar' : 'Hide tab bar');
    measure();
  }

  function setCollapsed(on) {
    collapsed = !!on;
    localStorage.setItem(STORE, collapsed ? '1' : '0');
    if (!collapsed) autoHidden = false;
    render();
  }

  handle.addEventListener('click', function () {
    setCollapsed(true);
  });
  pill.addEventListener('click', function () {
    setCollapsed(false);
  });

  window.addEventListener('scroll', function () {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(function () {
      var y = window.scrollY || 0;
      var delta = y - lastY;
      if (!collapsed) {
        if (delta > 8 && y > 24) autoHidden = true;
        else if (delta < -8) autoHidden = false;
        render();
      }
      lastY = y;
      ticking = false;
    });
  }, { passive: true });

  function isField(el) {
    if (!el || !el.tagName) return false;
    var tag = el.tagName.toLowerCase();
    return tag === 'input' || tag === 'textarea' || tag === 'select';
  }

  document.addEventListener('focusin', function (ev) {
    if (!isField(ev.target) || collapsed) return;
    autoHidden = true;
    render();
  });
  document.addEventListener('focusout', function (ev) {
    if (!isField(ev.target) || collapsed) return;
    window.setTimeout(function () {
      if (isField(document.activeElement)) return;
      autoHidden = false;
      render();
    }, 80);
  });

  window.addEventListener('resize', measure);
  if (window.ResizeObserver) {
    new ResizeObserver(measure).observe(nav);
  }

  render();
})();
