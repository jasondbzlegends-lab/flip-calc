(function () {
  'use strict';

  var B = window.FlipBackup;
  var pending = null;

  function $(id) { return document.getElementById(id); }

  function setMsg(text) {
    var el = $('backupMsg');
    el.textContent = text || '';
    el.classList.toggle('hidden', !text);
  }

  function download(name, text) {
    var blob = new Blob([text], { type: 'application/json' });
    var file = new File([blob], name, { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file], title: name }).catch(function () { saveFile(name, blob); });
      return;
    }
    saveFile(name, blob);
  }

  function saveFile(name, blob) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  $('exportBackup').addEventListener('click', function () {
    var backup = B.collect(localStorage);
    download(B.backupName(), JSON.stringify(backup, null, 2));
    setMsg('Backup ready.');
  });

  $('importBackup').addEventListener('change', function () {
    var file = $('importBackup').files && $('importBackup').files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      var checked = B.validateBackup(String(reader.result || ''));
      if (!checked.ok) {
        pending = null;
        $('backupConfirm').classList.add('hidden');
        setMsg(checked.error);
        return;
      }
      pending = checked.backup;
      $('backupConfirm').classList.remove('hidden');
      setMsg('This replaces the data on this phone.');
    };
    reader.readAsText(file);
  });

  $('backupConfirmYes').addEventListener('click', function () {
    if (!pending) return;
    var result = B.applyBackup(pending, localStorage);
    if (!result.ok) {
      setMsg(result.error);
      return;
    }
    location.reload();
  });
  $('backupConfirmNo').addEventListener('click', function () {
    pending = null;
    $('backupConfirm').classList.add('hidden');
    setMsg('');
    $('importBackup').value = '';
  });
})();
