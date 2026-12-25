(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.FlipBackup = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var KEYS = [
    'fc_settings',
    'fc_history',
    'fc_flips',
    'fc_feed_key',
    'fc_theme',
    'fc_haptics',
    'fc_who',
    'fc_form',
    'fc_stack',
    'fc_hotlist',
    'fc_cotd',
    'fc_feed_stock',
    'fc_feed_deals',
    'fc_feed_updated',
    'fc_nav_collapsed',
    'fc_alerts',
    'fc_alerts_dismissed',
    'fc_alerts_seen',
    'fc_feed_scan',
    'fc_feed_bids',
    'fc_tab'
  ];

  function backupName(now) {
    var d = now || new Date();
    function pad(n) { return String(n).padStart(2, '0'); }
    return 'flipcalc-backup-' + d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + '.json';
  }

  function collect(storage) {
    var data = {};
    KEYS.forEach(function (key) {
      var value = storage.getItem(key);
      if (value != null) data[key] = value;
    });
    return {
      app: 'FlipCalc',
      version: 1,
      exportedAt: new Date().toISOString(),
      data: data
    };
  }

  function validateBackup(raw) {
    var parsed = raw;
    if (typeof raw === 'string') {
      try { parsed = JSON.parse(raw); }
      catch (e) { return { ok: false, error: 'That file is not valid JSON.' }; }
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, error: 'That file is not a FlipCalc backup.' };
    }
    if (parsed.app !== 'FlipCalc' || parsed.version !== 1 || !parsed.data || typeof parsed.data !== 'object' || Array.isArray(parsed.data)) {
      return { ok: false, error: 'That file is not a FlipCalc backup.' };
    }
    var clean = {};
    var keys = Object.keys(parsed.data);
    for (var i = 0; i < keys.length; i++) {
      var key = keys[i];
      if (KEYS.indexOf(key) === -1) {
        return { ok: false, error: 'That backup has an unknown item.' };
      }
      if (typeof parsed.data[key] !== 'string') {
        return { ok: false, error: 'That backup has a damaged item.' };
      }
      clean[key] = parsed.data[key];
    }
    if (clean.fc_feed_key && !/^[0-9a-f]{32}$/.test(clean.fc_feed_key)) {
      return { ok: false, error: 'That backup has an invalid feed key.' };
    }
    if (clean.fc_theme && ['auto', 'light', 'dark'].indexOf(clean.fc_theme) === -1) {
      return { ok: false, error: 'That backup has an invalid theme.' };
    }
    var jsonKeys = ['fc_settings', 'fc_history', 'fc_flips', 'fc_stack', 'fc_form', 'fc_feed_stock', 'fc_feed_deals', 'fc_hotlist', 'fc_cotd', 'fc_feed_scan', 'fc_feed_bids'];
    for (var j = 0; j < jsonKeys.length; j++) {
      var jsonKey = jsonKeys[j];
      if (!clean[jsonKey]) continue;
      try { JSON.parse(clean[jsonKey]); }
      catch (e) { return { ok: false, error: 'That backup has damaged saved data.' }; }
    }
    return { ok: true, backup: { app: 'FlipCalc', version: 1, exportedAt: parsed.exportedAt || '', data: clean } };
  }

  function applyBackup(backup, storage) {
    var checked = validateBackup(backup);
    if (!checked.ok) return checked;
    KEYS.forEach(function (key) { storage.removeItem(key); });
    Object.keys(checked.backup.data).forEach(function (key) {
      storage.setItem(key, checked.backup.data[key]);
    });
    return { ok: true };
  }

  return {
    KEYS: KEYS,
    backupName: backupName,
    collect: collect,
    validateBackup: validateBackup,
    applyBackup: applyBackup
  };
});
