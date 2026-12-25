(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FlipWho = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var PERSON_KEYS = ['buyer', 'who', 'person', 'owner', 'Buyer', 'Who', 'Person', 'Owner'];

  function textOf(value) {
    return String(value == null ? '' : value).trim();
  }

  function isSun(value) {
    var text = textOf(value);
    return text === 'H' || text === 'h' || text === 'Sun' || text === 'sun';
  }

  function isJason(value) {
    var text = textOf(value);
    return text === 'Jason' || text === 'jason';
  }

  function normalizeWho(value, fallback) {
    if (isSun(value)) return 'Sun';
    if (isJason(value)) return 'Jason';
    var text = textOf(value);
    if (!text) return fallback == null ? 'Jason' : fallback;
    return text;
  }

  function displayWho(value) {
    var text = textOf(value);
    if (!text) return '';
    if (isSun(text)) return 'Sun';
    return text;
  }

  function personFrom(raw) {
    raw = raw || {};
    for (var i = 0; i < PERSON_KEYS.length; i++) {
      var key = PERSON_KEYS[i];
      if (raw[key] != null && textOf(raw[key])) return displayWho(raw[key]);
    }
    return '';
  }

  function remapRecord(raw) {
    if (!raw || typeof raw !== 'object') return raw;
    PERSON_KEYS.forEach(function (key) {
      if (raw[key] != null && textOf(raw[key])) raw[key] = displayWho(raw[key]);
    });
    return raw;
  }

  return {
    normalizeWho: normalizeWho,
    displayWho: displayWho,
    personFrom: personFrom,
    remapRecord: remapRecord,
    isSun: isSun
  };
});
