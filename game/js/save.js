'use strict';
/* localStorage progress: settings, unlocks, grades, best laps,
   ghosts, achievements, statistics. Guarded for private mode. */
(function () {
var KEY = 'neonKartGP.v1';
function defaults() {
  return {
    lang: 'zh', volume: 0.8, shake: true, keyHints: true, difficulty: 1,
    racer: 0, body: 0, tires: 0, glider: 0,
    unlocked: { cup1: false, cup2: false, cup3: false, cup4: false, mirror: false },
    cupGrades: {}, bestLaps: {}, ghosts: {}, achievements: {},
    stats: { races: 0, wins: 0, podiums: 0, cupsWon: 0, gradeS: 0,
      perfectStarts: 0, drifts: 0, superTurbos: 0, itemsUsed: 0,
      shellHits: 0, bananaHits: 0, lightnings: 0, starKOs: 0,
      coins: 0, coinMax: 0, shortcuts: 0, ghostWins: 0, elimWins: 0,
      balloons: 0, dailies: 0, mirrorWins: 0 }
  };
}
NK.save = defaults();
NK.loadSave = function () {
  try {
    var raw = localStorage.getItem(KEY);
    if (!raw) return;
    var data = JSON.parse(raw), d = defaults();
    for (var k in d) if (data[k] !== undefined) NK.save[k] = data[k];
    for (var s in d.stats) if (NK.save.stats[s] === undefined) NK.save.stats[s] = 0;
  } catch (e) { /* fresh save */ }
  NK.lang = NK.save.lang || 'zh';
  NK.audio.volume = NK.save.volume;
};
NK.storeSave = function () {
  NK.save.lang = NK.lang;
  try { localStorage.setItem(KEY, JSON.stringify(NK.save)); } catch (e) {}
};
NK.isUnlocked = function (tag) {
  return !tag || !!NK.save.unlocked[tag];
};
/* Bump a lifetime stat and return any achievements it just earned. */
NK.bumpStat = function (stat, by) {
  NK.save.stats[stat] = (NK.save.stats[stat] || 0) + (by || 1);
  var earned = [];
  NK.ACHIEVEMENTS.forEach(function (a) {
    if (a.stat === stat && !NK.save.achievements[a.id] &&
        NK.save.stats[stat] >= a.need) {
      NK.save.achievements[a.id] = Date.now();
      earned.push(a);
    }
  });
  if (earned.length) NK.storeSave();
  return earned;
};
/* Record a cup result: grade, unlock chain, mirror mode. Returns the
   list of newly unlocked tags for the celebration banner. */
NK.recordCup = function (cupIdx, grade, playerWon) {
  var fresh = [];
  var prev = NK.save.cupGrades[cupIdx];
  var order = { S: 4, A: 3, B: 2, C: 1 };
  if (!prev || order[grade] > order[prev]) NK.save.cupGrades[cupIdx] = grade;
  var tag = 'cup' + (cupIdx + 1);
  if ((grade === 'S' || grade === 'A' || grade === 'B') && !NK.save.unlocked[tag]) {
    NK.save.unlocked[tag] = true; fresh.push(tag);
  }
  if (playerWon) NK.bumpStat('cupsWon');
  if (grade === 'S') NK.bumpStat('gradeS');
  var allCups = [0, 1, 2, 3].every(function (i) { return NK.save.cupGrades[i]; });
  if (allCups && !NK.save.unlocked.mirror) {
    NK.save.unlocked.mirror = true; fresh.push('mirror');
  }
  NK.storeSave();
  return fresh;
};
NK.recordBestLap = function (trackId, lapSec) {
  var prev = NK.save.bestLaps[trackId];
  if (!prev || lapSec < prev) {
    NK.save.bestLaps[trackId] = lapSec; NK.storeSave(); return true;
  }
  return false;
};
/* Ghosts are stored as compact [t,x,y,a] samples every 0.15s. */
NK.storeGhost = function (trackId, totalSec, samples) {
  var prev = NK.save.ghosts[trackId];
  if (!prev || totalSec < prev.total) {
    NK.save.ghosts[trackId] = { total: totalSec, samples: samples };
    NK.storeSave(); return true;
  }
  return false;
};
NK.loadSave();
})();
