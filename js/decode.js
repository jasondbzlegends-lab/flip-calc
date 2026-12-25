(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FlipDecode = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var TEAMS = [
    ['马刺', 'Spurs'], ['篮网', 'Nets'], ['奇才', 'Wizards'], ['凯尔特人', 'Celtics'],
    ['湖人', 'Lakers'], ['勇士', 'Warriors'], ['雷霆', 'Thunder'], ['火箭', 'Rockets'],
    ['独行侠', 'Mavericks'], ['小牛', 'Mavericks'], ['76人', '76ers'], ['魔术', 'Magic'],
    ['热火', 'Heat'], ['尼克斯', 'Knicks'], ['掘金', 'Nuggets'], ['森林狼', 'Timberwolves'],
    ['鹈鹕', 'Pelicans'], ['猛龙', 'Raptors'], ['国王', 'Kings'], ['开拓者', 'Blazers'],
    ['灰熊', 'Grizzlies'], ['老鹰', 'Hawks'], ['黄蜂', 'Hornets'], ['公牛', 'Bulls'],
    ['骑士', 'Cavaliers'], ['活塞', 'Pistons'], ['步行者', 'Pacers'], ['雄鹿', 'Bucks'],
    ['快船', 'Clippers'], ['太阳', 'Suns'], ['爵士', 'Jazz']
  ];

  var PARALLELS = [
    ['银折', 'Silver'], ['金折', 'Gold'], ['黑折', 'Black'], ['红折', 'Red'],
    ['蓝折', 'Blue'], ['绿折', 'Green'], ['橙折', 'Orange'], ['紫折', 'Purple'],
    ['碎冰', 'Cracked Ice'], ['碎点', 'Cracked Ice'], ['波点', 'Polka'],
    ['雪花', 'Snakeskin'], ['镭射', 'Refractor'], ['折射', 'Refractor'], ['原折', 'Base refractor']
  ];

  function decodeTitle(title) {
    var text = String(title || '');
    var chips = [];
    function add(label) {
      if (label && chips.indexOf(label) === -1) chips.push(label);
    }
    if (/代卖/.test(text)) text = text.replace(/代卖/g, ' ');
    if (/实卡签|卡面签/.test(text)) add('On-card auto');
    else if (/卡签|贴纸签/.test(text)) add('Sticker auto');
    else if (/签字|亲笔签/.test(text)) add('Signed');
    if (/瑕疵|有瑕/.test(text) || (/如图/.test(text) && /瑕/.test(text))) add('Flaw warning');
    var serial = text.match(/(\d+)\s*\/\s*(\d+)\s*编/) || text.match(/编号\s*(\d+)\s*\/\s*(\d+)/) || text.match(/(\d+)\s*\/\s*(\d+)/);
    if (serial) add(serial[1] + '/' + serial[2]);
    if (/低编/.test(text)) add('Low numbered');
    TEAMS.forEach(function (pair) {
      if (text.indexOf(pair[0]) !== -1) add(pair[1]);
    });
    PARALLELS.forEach(function (pair) {
      if (text.indexOf(pair[0]) !== -1) add(pair[1]);
    });
    if (/新秀/.test(text)) add('RC');
    if (/球衣|实物|RPA/i.test(text)) add('Patch');
    var grade = text.match(/\b(PSA|BGS|SGC|CGC|BGN)\s*([0-9]+(?:\.[0-9]+)?)/i);
    if (/BGN/.test(text) && /鉴真|\bAU\b/.test(text)) add('BGN authenticity only');
    else if (grade) add(grade[1].toUpperCase() + ' ' + grade[2]);
    return {
      chips: chips,
      warning: 'Titles can be wrong - check the photo for version (e.g. EuroLeague vs NBA)'
    };
  }

  return { TEAMS: TEAMS, PARALLELS: PARALLELS, decodeTitle: decodeTitle };
});
