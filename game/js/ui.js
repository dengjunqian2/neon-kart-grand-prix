'use strict';
/* Interface: screens (title/menu/garage/select/settings/achievements/
   stats/howto/race/results/podium/cup), input, camera, event wiring,
   ?shot= scenes and the ?test=1 autopilot self-test. */
(function () {
var canvas = document.getElementById('game');
var ctx = canvas.getContext('2d');
var W = 1280, H = 720;
var params = new URLSearchParams(location.search);
var S = { screen: 'title', time: 0, buttons: [], mouse: { x: 0, y: 0 },
  pendingMode: 'gp', cupIdx: 0, trackIdx: 0, mirror: false,
  race: null, cam: { x: 0, y: 0, zoom: 0.9 }, shake: 0, msg: null,
  paused: false, toast: null, toastQueue: [], demo: null,
  cup: null, resultsAt: 0, recorded: false, countdownShown: 4,
  finalLapShown: false, slowmo: 0, confetti: [], garageTab: 0 };
NK.ui = S;
var keys = {};
addEventListener('keydown', function (e) {
  keys[e.key.toLowerCase()] = true;
  if (['arrowup','arrowdown','arrowleft','arrowright',' '].indexOf(e.key.toLowerCase()) >= 0)
    e.preventDefault();
  NK.audio.unlock();
  if (e.key === 'Enter' && S.screen === 'title') { S.screen = 'menu'; NK.audio.click(); }
  if (e.key === 'Escape') {
    if (S.screen === 'race') S.paused = !S.paused;
    else if (S.screen !== 'title' && S.screen !== 'menu') S.screen = 'menu';
  }
  if ((e.key === 'p' || e.key === 'P') && S.screen === 'race') S.paused = !S.paused;
});
addEventListener('keyup', function (e) { keys[e.key.toLowerCase()] = false; });
canvas.addEventListener('mousemove', function (e) {
  var r = canvas.getBoundingClientRect();
  S.mouse.x = (e.clientX - r.left) / r.width * W;
  S.mouse.y = (e.clientY - r.top) / r.height * H;
});
canvas.addEventListener('click', function () {
  NK.audio.unlock();
  if (S.screen === 'title') { S.screen = 'menu'; NK.audio.click(); return; }
  for (var i = S.buttons.length - 1; i >= 0; i--) {
    var b = S.buttons[i];
    if (S.mouse.x >= b.x && S.mouse.x <= b.x + b.w &&
        S.mouse.y >= b.y && S.mouse.y <= b.y + b.h) {
      NK.audio.click(); b.fn(); return;
    }
  }
});
function button(x, y, w, h, label, fn, opts) {
  opts = opts || {};
  var hover = S.mouse.x >= x && S.mouse.x <= x + w && S.mouse.y >= y && S.mouse.y <= y + h;
  ctx.fillStyle = opts.disabled ? 'rgba(70,64,96,.75)'
    : hover ? 'rgba(255,45,149,.92)' : (opts.color || 'rgba(24,14,64,.85)');
  NK.rr(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = opts.selected ? '#ffd740' : 'rgba(255,255,255,.55)';
  ctx.lineWidth = opts.selected ? 4 : 2;
  NK.rr(ctx, x, y, w, h, 14); ctx.stroke();
  NK.text(ctx, label, x + w / 2, y + h / 2 + 1, opts.size || 23,
    opts.disabled ? '#9a94b8' : '#fff');
  if (!opts.disabled) S.buttons.push({ x: x, y: y, w: w, h: h, fn: fn });
  return hover;
}
function panel(x, y, w, h) {
  ctx.fillStyle = 'rgba(14,8,44,.88)'; NK.rr(ctx, x, y, w, h, 20); ctx.fill();
  ctx.strokeStyle = 'rgba(0,229,255,.65)'; ctx.lineWidth = 3;
  NK.rr(ctx, x, y, w, h, 20); ctx.stroke();
}
function backdrop(themeIdx) {
  var grad = ctx.createLinearGradient(0, 0, 0, H);
  var skies = [['#12082e', '#3b0f4f'], ['#0b3d24', '#14532d'],
    ['#2b0f08', '#4a1a08'], ['#05071a', '#101b4d']];
  var sky = skies[themeIdx || 0];
  grad.addColorStop(0, sky[0]); grad.addColorStop(1, sky[1]);
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  for (var i = 0; i < 70; i++) {
    var sx = (i * 173) % W, sy = (i * 97) % 380;
    ctx.fillStyle = 'rgba(255,255,255,' + (0.25 + ((i * 37) % 10) / 14) + ')';
    ctx.beginPath(); ctx.arc(sx, sy, 1.6, 0, 7); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,45,149,.16)';
  ctx.beginPath(); ctx.ellipse(W * .18, H * 1.02, 520, 210, 0, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(0,229,255,.14)';
  ctx.beginPath(); ctx.ellipse(W * .86, H * 1.04, 520, 220, 0, 0, 7); ctx.fill();
}
function toast(text) { S.toastQueue.push({ text: text, until: 0 }); }
function showMsg(text, color, dur) {
  S.msg = { text: text, color: color || '#ffd740', until: S.time + (dur || 2.2) };
}
/* title & menu */
function ensureDemo() {
  if (S.demo) return;
  S.demo = NK.createRace({ mode: 'single', trackDef: NK.TRACKS[0],
    playerRacer: 0, difficulty: 1, seed: 777, laps: 99 });
  S.demo.state = 'racing'; S.demo.countdown = 0;
  S.demo.karts.forEach(function (k) { k.isPlayer = false; });
  S.demo.player = S.demo.karts[0];
  if (!S.demo.player.ai)
    S.demo.player.ai = { personality: 'drifter', lateral: 0, skill: 1, aggression: .5 };
}
function drawTitle(dt) {
  ensureDemo();
  NK.stepRace(S.demo, NK.autopilotInput(S.demo), dt);
  S.demo.events.length = 0;
  var lead = S.demo.standingsNow[0];
  S.cam.x = NK.lerp(S.cam.x || lead.x, lead.x, 0.04);
  S.cam.y = NK.lerp(S.cam.y || lead.y, lead.y, 0.04);
  S.cam.zoom = 0.62;
  NK.drawWorld(ctx, S.demo, S.cam, W, H, S.time);
  ctx.fillStyle = 'rgba(8,3,28,.42)'; ctx.fillRect(0, 0, W, H);
  var bob = Math.sin(S.time * 2.2) * 7;
  NK.text(ctx, '🏎️', W / 2, 128 + bob, 74, '#fff');
  NK.text(ctx, NK.T('title'), W / 2, 218 + bob, NK.lang === 'zh' ? 76 : 58, '#ffd740');
  NK.text(ctx, NK.T('subtitle'), W / 2, 282 + bob, 27, '#80deea');
  if (Math.sin(S.time * 3.4) > -0.25)
    NK.text(ctx, NK.T('pressStart'), W / 2, 540, 30, '#fff');
  NK.text(ctx, NK.T('controlsLine'), W / 2, 640, 19, 'rgba(255,255,255,.85)');
  NK.text(ctx, '12 🏁 · 12 🏎️ · 10 🎁 · 6 🎮', W / 2, 352, 24, '#ff80ab');
}
var MENU = [
  ['gp', '🏆'], ['single', '🏁'], ['timeTrial', '⏱️'], ['elimination', '💀'],
  ['balloon', '🎈'], ['daily', '📅'], ['practice', '🌤️'], ['tutorial', '🎓']
];
function drawMenu() {
  backdrop(0);
  NK.text(ctx, NK.T('title'), W / 2, 66, NK.lang === 'zh' ? 52 : 42, '#ffd740');
  NK.text(ctx, NK.T('subtitle'), W / 2, 112, 21, '#80deea');
  MENU.forEach(function (m, i) {
    var col = i % 4, row = (i / 4) | 0;
    button(86 + col * 282, 158 + row * 104, 262, 84,
      m[1] + ' ' + NK.T(m[0]), function () {
        S.pendingMode = m[0]; S.screen = 'garage';
      }, { size: 25 });
  });
  var extras = [['garage', '🔧'], ['achievements', '🏅'], ['stats', '📊'],
    ['settings', '⚙️'], ['howto', '📖']];
  extras.forEach(function (m, i) {
    button(86 + i * 226, 404, 206, 62, m[1] + ' ' + NK.T(m[0]), function () {
      S.pendingMode = null; S.screen = m[0];
    }, { size: 21 });
  });
  /* cup grade shelf */
  NK.text(ctx, '🏆', 120, 540, 34, '#fff');
  NK.CUPS.forEach(function (cup, i) {
    var grade = NK.save.cupGrades[i];
    var x = 190 + i * 250;
    ctx.fillStyle = 'rgba(14,8,44,.8)'; NK.rr(ctx, x, 500, 226, 84, 16); ctx.fill();
    ctx.strokeStyle = cup.color; ctx.lineWidth = 3;
    NK.rr(ctx, x, 500, 226, 84, 16); ctx.stroke();
    NK.text(ctx, cup.icon + ' ' + NK.L(cup.name), x + 113, 528, 21, '#fff');
    NK.text(ctx, grade ? '★ ' + grade : '—', x + 113, 560, 24,
      grade === 'S' ? '#ffd740' : '#b3e5fc');
  });
  var done = Object.keys(NK.save.achievements).length;
  NK.text(ctx, '🏅 ' + done + ' / 36 · 🏁 ' + NK.save.stats.races +
    ' · 🏆 ' + NK.save.stats.wins, W / 2, 646, 20, '#cfc6ff');
}
/* garage */
function statBars(x, y, stats, w) {
  var labels = ['speed', 'accel', 'handling', 'weight'];
  var vals = [stats.spd, stats.acc, stats.hnd, stats.wgt];
  labels.forEach(function (key, i) {
    var yy = y + i * 34;
    NK.text(ctx, NK.T(key), x, yy, 18, '#cfc6ff', 'left');
    ctx.fillStyle = 'rgba(255,255,255,.16)';
    NK.rr(ctx, x + 86, yy - 9, w, 18, 9); ctx.fill();
    var grad = ctx.createLinearGradient(x + 86, 0, x + 86 + w, 0);
    grad.addColorStop(0, '#00e5ff'); grad.addColorStop(1, '#ff2d95');
    ctx.fillStyle = grad;
    NK.rr(ctx, x + 86, yy - 9, w * NK.clamp(vals[i] / 14, 0, 1), 18, 9); ctx.fill();
    NK.text(ctx, String(vals[i]), x + 96 + w, yy, 17, '#ffd740', 'left');
  });
}
function drawGarage() {
  backdrop(0);
  NK.text(ctx, NK.T('chooseRacer') + ' · ' + NK.T('chooseKart'), W / 2, 52, 38, '#ffd740');
  /* racer grid 6x2 */
  NK.RACERS.forEach(function (racer, i) {
    var col = i % 6, row = (i / 6) | 0;
    var x = 52 + col * 132, y = 92 + row * 148;
    var locked = !NK.isUnlocked(racer.unlock);
    ctx.fillStyle = NK.save.racer === i ? 'rgba(255,45,149,.4)' : 'rgba(14,8,44,.82)';
    NK.rr(ctx, x, y, 120, 136, 16); ctx.fill();
    ctx.strokeStyle = NK.save.racer === i ? '#ffd740' : racer.suit;
    ctx.lineWidth = NK.save.racer === i ? 4 : 2.5;
    NK.rr(ctx, x, y, 120, 136, 16); ctx.stroke();
    var preview = { racer: i, body: i % 8, x: x + 60, y: y + 56,
      a: -0.5 + Math.sin(S.time * 2 + i) * 0.14, shrinkT: 0, airT: 0,
      boostT: 0, starT: 0, magnetT: 0, missileT: 0, item: null, balloons: 0 };
    if (locked) ctx.globalAlpha = 0.35;
    NK.drawKart(ctx, preview, S.time, { scale: 0.92 });
    ctx.globalAlpha = 1;
    NK.text(ctx, locked ? '🔒 ' + NK.T('locked') : NK.L(racer.name),
      x + 60, y + 112, 18, locked ? '#9a94b8' : '#fff');
    if (!locked) S.buttons.push({ x: x, y: y, w: 120, h: 136, fn: (function (idx) {
      return function () { NK.save.racer = idx; NK.storeSave(); };
    })(i) });
  });
  var racer = NK.RACERS[NK.save.racer];
  NK.text(ctx, '“' + NK.L(racer.line) + '”', 452, 408, 21, '#80deea');
  var stats = NK.kartStats(NK.save.racer, NK.save.body, NK.save.tires, NK.save.glider);
  statBars(120, 452, stats, 220);
  /* tuning columns: body / tires / glider */
  var cols = [
    { key: 'body', label: 'body', list: NK.KART_BODIES, x: 516, w: 148, per: 4 },
    { key: 'tires', label: 'tires', list: NK.TIRES, x: 848, w: 190, per: 4 },
    { key: 'glider', label: 'glider', list: NK.GLIDERS, x: 1062, w: 190, per: 4 }
  ];
  cols.forEach(function (col) {
    var labelX = col.key === 'body' ? col.x + 152 : col.x + col.w / 2;
    NK.text(ctx, NK.T(col.label), labelX, 408, 21, '#ffd740');
    col.list.forEach(function (part, i) {
      var locked = !NK.isUnlocked(part.unlock);
      var bx = col.x + ((i / col.per) | 0) * (col.w + 8);
      var by = 432 + (i % col.per) * 46;
      button(bx, by, col.w, 40,
        (locked ? '🔒 ' : '') + NK.L(part.name),
        (function (c, idx) {
          return function () { NK.save[c.key] = idx; NK.storeSave(); };
        })(col, i),
        { size: 16, disabled: locked, selected: NK.save[col.key] === i });
    });
  });
  button(52, 636, 170, 56, '← ' + NK.T('back'), function () { S.screen = 'menu'; });
  if (S.pendingMode) {
    button(980, 636, 248, 56, NK.T(S.pendingMode) + ' →', function () {
      if (S.pendingMode === 'daily') startDaily();
      else if (S.pendingMode === 'gp') S.screen = 'cupSelect';
      else S.screen = 'trackSelect';
    }, { color: 'rgba(0,150,90,.9)', size: 23 });
  }
}
/* cup / track select */
function diffButtons(y) {
  NK.text(ctx, NK.T('difficulty'), 120, y + 26, 21, '#cfc6ff', 'left');
  NK.DIFFS.forEach(function (d, i) {
    var locked = i === 3 && !NK.save.unlocked.mirror;
    button(250 + i * 216, y, 200, 52, (locked ? '🔒 ' : '') + NK.L(d.name),
      (function (idx) {
        return function () {
          NK.save.difficulty = idx; NK.storeSave();
          if (idx === 3) S.mirror = true;
        };
      })(i),
      { size: 19, disabled: locked, selected: NK.save.difficulty === i });
  });
  if (NK.save.unlocked.mirror) {
    button(250, y + 66, 240, 48,
      '🪞 ' + NK.T('mirror') + ': ' + NK.T(S.mirror ? 'on' : 'off'),
      function () { S.mirror = !S.mirror; }, { size: 19, selected: S.mirror });
  }
}
function drawCupSelect() {
  backdrop(3);
  NK.text(ctx, NK.T('chooseCup'), W / 2, 58, 40, '#ffd740');
  NK.CUPS.forEach(function (cup, i) {
    var x = 62 + i * 302;
    ctx.fillStyle = 'rgba(14,8,44,.88)'; NK.rr(ctx, x, 110, 282, 380, 20); ctx.fill();
    ctx.strokeStyle = cup.color; ctx.lineWidth = 4;
    NK.rr(ctx, x, 110, 282, 380, 20); ctx.stroke();
    NK.text(ctx, cup.icon, x + 141, 168, 56, '#fff');
    NK.text(ctx, NK.L(cup.name), x + 141, 224, 30, cup.color);
    NK.TRACKS.filter(function (t) { return t.cup === i; })
      .forEach(function (t, j) {
        NK.text(ctx, (j + 1) + '. ' + NK.L(t.name), x + 141, 276 + j * 44, 21, '#fff');
        var best = NK.save.bestLaps[t.id];
        NK.text(ctx, best ? '⏱ ' + NK.fmtTime(best) : NK.T('noRecord'),
          x + 141, 298 + j * 44, 15, '#9fb7d8');
      });
    var grade = NK.save.cupGrades[i];
    NK.text(ctx, grade ? '★ ' + grade : '☆', x + 141, 452, 26, '#ffd740');
    S.buttons.push({ x: x, y: 110, w: 282, h: 380, fn: (function (idx) {
      return function () { startCup(idx); };
    })(i) });
  });
  diffButtons(530);
  button(52, 636, 170, 56, '← ' + NK.T('back'), function () { S.screen = 'garage'; });
}
function drawTrackSelect() {
  backdrop(1);
  NK.text(ctx, NK.T('chooseTrack') + ' · ' + NK.T(S.pendingMode || 'single'),
    W / 2, 50, 38, '#ffd740');
  NK.TRACKS.forEach(function (track, i) {
    var col = i % 4, row = (i / 4) | 0;
    var x = 52 + col * 302, y = 92 + row * 128;
    var cup = NK.CUPS[track.cup];
    ctx.fillStyle = 'rgba(14,8,44,.88)'; NK.rr(ctx, x, y, 282, 112, 16); ctx.fill();
    ctx.strokeStyle = cup.color; ctx.lineWidth = 3;
    NK.rr(ctx, x, y, 282, 112, 16); ctx.stroke();
    NK.text(ctx, cup.icon + ' ' + NK.L(track.name), x + 141, y + 34, 21, '#fff');
    NK.text(ctx, NK.L(cup.name), x + 141, y + 66, 16, cup.color);
    var best = NK.save.bestLaps[track.id];
    NK.text(ctx, best ? '⏱ ' + NK.fmtTime(best) : NK.T('noRecord'),
      x + 141, y + 92, 15, '#9fb7d8');
    S.buttons.push({ x: x, y: y, w: 282, h: 112, fn: (function (idx) {
      return function () { startSingle(idx); };
    })(i) });
  });
  diffButtons(500);
  button(52, 636, 170, 56, '← ' + NK.T('back'), function () { S.screen = 'garage'; });
}
/* settings / achievements / stats / howto */
function drawSettings() {
  backdrop(0);
  NK.text(ctx, '⚙️ ' + NK.T('settings'), W / 2, 70, 40, '#ffd740');
  panel(340, 120, 600, 470);
  var rows = [
    [NK.T('language'), NK.lang === 'zh' ? '中文' : 'English', function () {
      NK.lang = NK.lang === 'zh' ? 'en' : 'zh'; NK.storeSave();
    }],
    [NK.T('volume'), '🔊 ' + Math.round(NK.save.volume * 100) + '%', function () {
      NK.save.volume = NK.save.volume >= 1 ? 0 : +(NK.save.volume + 0.2).toFixed(1);
      NK.audio.setVolume(NK.save.volume); NK.storeSave();
    }],
    [NK.T('shake'), NK.T(NK.save.shake ? 'on' : 'off'), function () {
      NK.save.shake = !NK.save.shake; NK.storeSave();
    }],
    [NK.T('keyHints'), NK.T(NK.save.keyHints ? 'on' : 'off'), function () {
      NK.save.keyHints = !NK.save.keyHints; NK.storeSave();
    }],
    [NK.T('difficulty'), NK.L(NK.DIFFS[NK.save.difficulty].name), function () {
      NK.save.difficulty = (NK.save.difficulty + 1) % 4; NK.storeSave();
    }]
  ];
  rows.forEach(function (row, i) {
    NK.text(ctx, row[0], 400, 190 + i * 82, 24, '#fff', 'left');
    button(640, 162 + i * 82, 240, 56, row[1], row[2], { size: 21 });
  });
  button(52, 636, 170, 56, '← ' + NK.T('back'), function () { S.screen = 'menu'; });
}
function drawAchievements() {
  backdrop(3);
  var done = Object.keys(NK.save.achievements).length;
  NK.text(ctx, '🏅 ' + NK.T('achievements') + ' ' + done + ' / 36',
    W / 2, 54, 38, '#ffd740');
  NK.ACHIEVEMENTS.forEach(function (a, i) {
    var col = i % 4, row = (i / 4) | 0;
    var x = 52 + col * 302, y = 96 + row * 62;
    var got = !!NK.save.achievements[a.id];
    ctx.fillStyle = got ? 'rgba(255,193,7,.22)' : 'rgba(14,8,44,.8)';
    NK.rr(ctx, x, y, 282, 52, 12); ctx.fill();
    ctx.strokeStyle = got ? '#ffd740' : 'rgba(255,255,255,.25)';
    ctx.lineWidth = 2; NK.rr(ctx, x, y, 282, 52, 12); ctx.stroke();
    NK.text(ctx, (got ? '🏅 ' : '🔒 ') + NK.L(a.name), x + 18, y + 26, 18,
      got ? '#ffd740' : '#9a94b8', 'left');
    var cur = Math.min(NK.save.stats[a.stat] || 0, a.need);
    NK.text(ctx, cur + '/' + a.need, x + 264, y + 26, 15, '#b3e5fc', 'right');
  });
  button(52, 660, 170, 48, '← ' + NK.T('back'), function () { S.screen = 'menu'; });
}
function drawStats() {
  backdrop(1);
  NK.text(ctx, '📊 ' + NK.T('stats'), W / 2, 60, 40, '#ffd740');
  panel(90, 104, 520, 520);
  var st = NK.save.stats;
  var rows = [['totalRaces', st.races], ['wins', st.wins], ['podiums', st.podiums],
    ['itemsUsed', st.itemsUsed], ['drifts', st.drifts],
    ['coinsGot', st.coins], ['balloonsPopped', st.balloons]];
  rows.forEach(function (row, i) {
    NK.text(ctx, NK.T(row[0]), 140, 160 + i * 62, 23, '#cfc6ff', 'left');
    NK.text(ctx, String(row[1]), 550, 160 + i * 62, 25, '#ffd740', 'right');
  });
  panel(660, 104, 530, 520);
  NK.text(ctx, NK.T('bestLaps'), 925, 140, 24, '#80deea');
  NK.TRACKS.forEach(function (track, i) {
    var y = 182 + i * 37;
    NK.text(ctx, NK.CUPS[track.cup].icon + ' ' + NK.L(track.name),
      700, y, 18, '#fff', 'left');
    var best = NK.save.bestLaps[track.id];
    NK.text(ctx, best ? NK.fmtTime(best) : NK.T('noRecord'),
      1150, y, 18, best ? '#ffd740' : '#7d76a0', 'right');
  });
  button(52, 660, 170, 48, '← ' + NK.T('back'), function () { S.screen = 'menu'; });
}
function drawHowto() {
  backdrop(2);
  NK.text(ctx, '📖 ' + NK.T('howto'), W / 2, 70, 40, '#ffd740');
  panel(140, 120, 1000, 470);
  var body = NK.lang === 'zh' ? NK.STR.howtoBody : NK.STR.howtoBodyEn;
  body.forEach(function (para, i) {
    wrapText(para, 200, 190 + i * 108, 880, 23, 34, '#f4f1ff');
  });
  NK.text(ctx, NK.ITEMS.map(function (it) { return it.icon; }).join(' '),
    W / 2, 640, 30, '#fff');
  button(52, 636, 170, 56, '← ' + NK.T('back'), function () { S.screen = 'menu'; });
}
function wrapText(s, x, y, maxW, size, lineH, color) {
  ctx.font = NK.font(size, 600); ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  var line = '', yy = y;
  var units = NK.lang === 'zh' ? s.split('') : s.split(' ');
  units.forEach(function (u) {
    var trial = NK.lang === 'zh' ? line + u : (line ? line + ' ' + u : u);
    if (ctx.measureText(trial).width > maxW && line) {
      ctx.fillText(line, x, yy); yy += lineH; line = u;
    } else line = trial;
  });
  if (line) ctx.fillText(line, x, yy);
}
/* race flow */
function baseOpts(mode, trackDef) {
  return { mode: mode, trackDef: trackDef, mirror: S.mirror,
    difficulty: NK.save.difficulty, playerRacer: NK.save.racer,
    body: NK.save.body, tires: NK.save.tires, glider: NK.save.glider,
    seed: (Math.random() * 1e9) | 0 };
}
function launchRace(opts) {
  S.race = NK.createRace(opts);
  if (opts.mode === 'balloon')
    S.race.karts.forEach(function (k) { k.showBalloons = true; });
  S.screen = 'race'; S.paused = false; S.recorded = false;
  S.countdownShown = 4; S.finalLapShown = false; S.slowmo = 0;
  S.cam.x = S.race.player.x; S.cam.y = S.race.player.y; S.cam.zoom = 0.92;
  NK.audio.engineStart();
  NK.audio.bgmStart(opts.trackDef.cup);
  showMsg(NK.L(NK.CUPS[opts.trackDef.cup].name) + ' · ' +
    NK.L(opts.trackDef.name), '#80deea', 3);
}
function startCup(cupIdx) {
  S.cup = { cupIdx: cupIdx, raceIdx: 0, points: {}, lineup: null, daily: false };
  var tracks = NK.TRACKS.filter(function (t) { return t.cup === cupIdx; });
  var opts = baseOpts('gp', tracks[0]);
  opts.cupIdx = cupIdx; opts.raceIdx = 0; opts.raceCount = 3;
  launchRace(opts);
  S.cup.lineup = S.race.karts.map(function (k) { return k.racer; });
  S.cup.tracks = tracks;
}
function startDaily() {
  var now = new Date();
  var seed = now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
  var rand = NK.rng(seed);
  var cupIdx = (rand() * 4) | 0;
  var tracks = NK.TRACKS.filter(function (t) { return t.cup === cupIdx; }).slice();
  for (var i = tracks.length - 1; i > 0; i--) {
    var j = (rand() * (i + 1)) | 0, tmp = tracks[i]; tracks[i] = tracks[j]; tracks[j] = tmp;
  }
  var lineup = [NK.save.racer];
  var pool = NK.RACERS.map(function (_, k) { return k; })
    .filter(function (k) { return k !== NK.save.racer; });
  for (var a = pool.length - 1; a > 0; a--) {
    var b = (rand() * (a + 1)) | 0, t2 = pool[a]; pool[a] = pool[b]; pool[b] = t2;
  }
  lineup = lineup.concat(pool.slice(0, 11));
  S.cup = { cupIdx: cupIdx, raceIdx: 0, points: {}, lineup: lineup,
    tracks: tracks, daily: true, seed: seed };
  NK.bumpStat('dailies').forEach(function (a) { toast('🏅 ' + NK.L(a.name)); });
  var opts = baseOpts('daily', tracks[0]);
  opts.seed = seed; opts.lineup = lineup; opts.cupIdx = cupIdx;
  opts.raceIdx = 0; opts.raceCount = 3; opts.daily = true;
  launchRace(opts);
  showMsg('📅 ' + NK.T('daily') + ' — ' + NK.T('dailyNote'), '#ffd740', 3.4);
}
function startSingle(trackIdx) {
  var mode = S.pendingMode || 'single';
  var trackDef = NK.TRACKS[trackIdx];
  var opts = baseOpts(mode, trackDef);
  if (mode === 'timeTrial') {
    var ghost = NK.save.ghosts[trackDef.id];
    if (ghost) opts.ghostSamples = ghost.samples;
  }
  S.cup = null;
  launchRace(opts);
}
function nextCupRace() {
  S.cup.raceIdx++;
  var opts = baseOpts(S.cup.daily ? 'daily' : 'gp', S.cup.tracks[S.cup.raceIdx]);
  opts.lineup = S.cup.lineup; opts.cupIdx = S.cup.cupIdx;
  opts.raceIdx = S.cup.raceIdx; opts.raceCount = 3;
  if (S.cup.daily) opts.seed = S.cup.seed + S.cup.raceIdx;
  launchRace(opts);
}
function cupGrade(playerPts, champion) {
  if (champion && playerPts >= 36) return 'S';
  if (champion || playerPts >= 30) return 'A';
  if (playerPts >= 21) return 'B';
  return 'C';
}
NK.cupGrade = cupGrade;
function recordRaceResults() {
  var race = S.race, p = race.player;
  if (S.recorded) return;
  S.recorded = true;
  var earned = [];
  function bump(stat, by) { earned = earned.concat(NK.bumpStat(stat, by)); }
  if (race.mode !== 'practice' && race.mode !== 'tutorial') bump('races');
  if (race.karts.length > 1 && p.rank === 1) bump('wins');
  if (race.karts.length > 1 && p.rank <= 3) bump('podiums');
  if (race.mirror && p.rank === 1) bump('mirrorWins');
  if (race.mode === 'elimination' && p.rank === 1) bump('elimWins');
  if (race.mode === 'timeTrial') {
    var prev = NK.save.ghosts[race.def.id];
    var wasBest = prev ? prev.total : Infinity;
    if (NK.storeGhost(race.def.id, p.finishTime, race.record)) {
      showMsg('👻 ' + NK.T('newRecord') + ' ' + NK.fmtTime(p.finishTime), '#80deea', 3);
      if (wasBest !== Infinity) bump('ghostWins');
    }
  }
  if (S.cup && (race.mode === 'gp' || race.mode === 'daily')) {
    race.standingsNow.forEach(function (kart, i) {
      S.cup.points[kart.racer] = (S.cup.points[kart.racer] || 0) + NK.POINTS[i];
    });
    if (S.cup.raceIdx >= 2) {
      var table = Object.keys(S.cup.points).map(function (r) {
        return { racer: +r, pts: S.cup.points[r] };
      }).sort(function (a, b) { return b.pts - a.pts; });
      S.cup.table = table;
      var playerPts = S.cup.points[p.racer] || 0;
      var champion = table[0].racer === p.racer;
      S.cup.grade = cupGrade(playerPts, champion);
      S.cup.champion = champion;
      var fresh = NK.recordCup(S.cup.cupIdx, S.cup.grade, champion);
      fresh.forEach(function (tag) {
        toast('🔓 ' + NK.T('unlockedNew') + ': ' +
          (tag === 'mirror' ? NK.T('mirror') : NK.L(NK.CUPS[S.cup.cupIdx].name)));
      });
      if (fresh.length) NK.audio.unlockJingle();
    }
  }
  earned.forEach(function (a) { toast('🏅 ' + NK.T('achievement') + ': ' + NK.L(a.name)); });
  NK.storeSave();
}
/* race events -> sound / messages / stats */
function handleEvents() {
  var race = S.race;
  race.events.forEach(function (e) {
    var mine = e.kart && e.kart.isPlayer;
    switch (e.type) {
      case 'go': NK.audio.beep(true); showMsg(NK.T('go'), '#69f0ae', 1.1); break;
      case 'perfectStart':
        if (mine) { showMsg('🚀 ' + NK.T('perfectStart'), '#69f0ae');
          NK.bumpStat('perfectStarts').forEach(function (a) { toast('🏅 ' + NK.L(a.name)); }); }
        break;
      case 'falseStart': if (mine) showMsg('💨 ' + NK.T('falseStart'), '#ff5252'); break;
      case 'boxPickup': if (mine) NK.audio.pickup(); break;
      case 'itemGet': if (mine) NK.audio.pickup(); break;
      case 'itemUsed':
        NK.bumpStat('itemsUsed').forEach(function (a) { toast('🏅 ' + NK.L(a.name)); });
        break;
      case 'coin':
        if (mine) {
          NK.audio.coin();
          NK.bumpStat('coins').forEach(function (a) { toast('🏅 ' + NK.L(a.name)); });
          if (race.player.coins >= 10)
            NK.bumpStat('coinMax').forEach(function (a) { toast('🏅 ' + NK.L(a.name)); });
        }
        break;
      case 'boost': if (mine) NK.audio.boost(e.big); break;
      case 'padBoost': if (mine) NK.audio.boost(false); break;
      case 'driftBoost':
        if (mine) {
          NK.audio.boost(e.tier === 2);
          showMsg(e.tier === 2 ? '🔥 ' + NK.T('superBoost') : '💨 ' + NK.T('driftBoost'),
            e.tier === 2 ? '#ff9100' : '#40c4ff', 1.2);
          NK.bumpStat('drifts').forEach(function (a) { toast('🏅 ' + NK.L(a.name)); });
          if (e.tier === 2)
            NK.bumpStat('superTurbos').forEach(function (a) { toast('🏅 ' + NK.L(a.name)); });
        }
        break;
      case 'shellFire': if (mine) NK.audio.shell(); break;
      case 'bananaDrop': if (mine) NK.audio.click(); break;
      case 'lightning':
        NK.audio.lightning();
        if (!mine) showMsg('⚡ ' + NK.T('lightningHit'), '#ffee58');
        else NK.bumpStat('lightnings').forEach(function (a) { toast('🏅 ' + NK.L(a.name)); });
        break;
      case 'star': if (mine) { NK.audio.star(); showMsg('⭐ ' + NK.T('starPower'), '#ffee58'); } break;
      case 'magnet': if (mine) showMsg('🧲 ' + NK.T('magnetOn'), '#ce93d8'); break;
      case 'missile': if (mine) { NK.audio.boost(true); showMsg('🚀 ' + NK.T('missileOn'), '#ff9100'); } break;
      case 'hit':
        if (mine) {
          NK.audio.hit(); if (NK.save.shake) S.shake = 9;
          NK.spawnFx(e.kart.x, e.kart.y, 22, '#ffd740', 260, 5, .6);
        }
        if (e.by && e.by.isPlayer) {
          if (e.kind === 'greenShell' || e.kind === 'redShell')
            NK.bumpStat('shellHits').forEach(function (a) { toast('🏅 ' + NK.L(a.name)); });
          if (e.kind === 'banana')
            NK.bumpStat('bananaHits').forEach(function (a) { toast('🏅 ' + NK.L(a.name)); });
          if (e.kind === 'star')
            NK.bumpStat('starKOs').forEach(function (a) { toast('🏅 ' + NK.L(a.name)); });
        }
        break;
      case 'blocked': if (mine) { NK.audio.bump(); showMsg('🛡️', '#80deea', 1); } break;
      case 'bump': NK.audio.bump(); if (NK.save.shake) S.shake = Math.max(S.shake, 4); break;
      case 'wallHit':
        NK.audio.bump(); if (NK.save.shake) S.shake = Math.max(S.shake, 5);
        NK.spawnFx(e.x, e.y, 14, '#ffe082', 200, 4, .45);
        break;
      case 'shortcut':
        showMsg('🛣️ ' + NK.T('shortcut'), '#69f0ae');
        NK.bumpStat('shortcuts').forEach(function (a) { toast('🏅 ' + NK.L(a.name)); });
        break;
      case 'lap':
        NK.audio.lap();
        if (e.lap === race.laps && race.laps > 1) {
          showMsg('🔔 ' + NK.T('finalLap'), '#ff5252', 2.6);
          NK.audio.bgmTempoUp(); S.finalLapShown = true;
        } else showMsg(NK.T('lap') + ' ' + e.lap + ' · ' + NK.fmtTime(e.lapTime),
          '#80deea', 1.8);
        break;
      case 'eliminated':
        showMsg('💀 ' + NK.L(NK.RACERS[e.kart.racer].name) + ' ' +
          NK.T('eliminated'), mine ? '#ff5252' : '#cfc6ff', 2);
        if (mine) NK.audio.hit();
        break;
      case 'balloonPop':
        NK.audio.hit();
        NK.spawnFx(e.kart.x, e.kart.y, 26, '#ff80ab', 300, 6, .7);
        if (e.by && e.by.isPlayer)
          NK.bumpStat('balloons').forEach(function (a) { toast('🏅 ' + NK.L(a.name)); });
        break;
      case 'gate':
        NK.audio.lap();
        var prompts = ['tut2', 'tut3', 'tut4', 'tut4', 'tut4', 'tutDone'];
        showMsg(NK.T(prompts[Math.min(e.gate - 1, 5)]), '#ffd740', 3);
        break;
      case 'finish':
        if (mine) {
          NK.audio.fanfare(); S.slowmo = 1.4;
          showMsg('🏁 ' + NK.T('finished') + ' ' + NK.ordinal(e.kart.rank), '#ffd740', 3);
          for (var i = 0; i < 90; i++)
            S.confetti.push({ x: Math.random() * W, y: -20 - Math.random() * 200,
              vx: (Math.random() - .5) * 60, vy: 90 + Math.random() * 130,
              rot: Math.random() * 6, color: ['#ff2d95','#00e5ff','#ffd740','#69f0ae'][i % 4] });
        }
        break;
      case 'raceEnd':
        recordRaceResults();
        S.resultsAt = S.time + 1.6;
        break;
    }
  });
  race.events.length = 0;
}
/* input & race screen */
var itemKeyWasDown = false;
function playerInput() {
  var input = { throttle: 0, steer: 0, drift: false, item: false };
  if (keys['arrowup'] || keys['w']) input.throttle = 1;
  if (keys['arrowdown'] || keys['s']) input.throttle = -1;
  if (keys['arrowleft'] || keys['a']) input.steer = -1;
  if (keys['arrowright'] || keys['d']) input.steer = 1;
  if (keys[' ']) input.drift = true;
  var itemDown = !!(keys['shift'] || keys['e'] || keys['x']);
  if (itemDown && !itemKeyWasDown) input.item = true;
  itemKeyWasDown = itemDown;
  var pads = navigator.getGamepads ? navigator.getGamepads() : [];
  for (var i = 0; i < pads.length; i++) {
    var gp = pads[i];
    if (!gp) continue;
    if (Math.abs(gp.axes[0]) > 0.18) input.steer = gp.axes[0];
    if (gp.buttons[7] && gp.buttons[7].value > 0.1) input.throttle = gp.buttons[7].value;
    if (gp.buttons[6] && gp.buttons[6].value > 0.1) input.throttle = -gp.buttons[6].value;
    if (gp.buttons[0] && gp.buttons[0].pressed) input.drift = true;
    if (gp.buttons[1] && gp.buttons[1].pressed && !itemKeyWasDown) {
      input.item = true; itemKeyWasDown = true;
    }
    break;
  }
  return input;
}
function updateRace(dt) {
  var race = S.race;
  if (S.paused || S.freeze) return;
  var scale = S.slowmo > 0 ? 0.35 : 1;
  if (S.slowmo > 0) S.slowmo -= dt;
  var input = params.get('auto') ? NK.autopilotInput(race) : playerInput();
  NK.stepRace(race, input, dt * scale);
  handleEvents();
  var p = race.player;
  /* continuous particles: drift sparks + boost trail */
  race.karts.forEach(function (kart) {
    if (Math.abs(kart.x - S.cam.x) > 900 || Math.abs(kart.y - S.cam.y) > 700) return;
    if (kart.driftDir !== 0) {
      var color = kart.driftTier === 2 ? '#ff9100' : kart.driftTier === 1 ? '#40c4ff' : '#e0e0e0';
      NK.spawnFx(kart.x - Math.cos(kart.a) * 22, kart.y - Math.sin(kart.a) * 22,
        2, color, 90, 4, .4);
    }
    if (kart.starT > 0)
      NK.spawnFx(kart.x, kart.y, 1, 'hsl(' + ((S.time * 360) % 360) + ',95%,65%)', 40, 5, .5);
  });
  NK.stepFx(dt);
  /* camera: follow with lookahead, zoom out at speed */
  var look = 0.32;
  var tx = p.x + p.vx * look, ty = p.y + p.vy * look;
  S.cam.x = NK.lerp(S.cam.x, tx, 1 - Math.pow(0.0015, dt));
  S.cam.y = NK.lerp(S.cam.y, ty, 1 - Math.pow(0.0015, dt));
  var targetZoom = 0.94 - NK.clamp(Math.abs(p.speed) / 700, 0, 1) * 0.17;
  S.cam.zoom = NK.lerp(S.cam.zoom, targetZoom, dt * 2);
  NK.audio.engineUpdate(NK.clamp(Math.abs(p.speed) / 560, 0, 1),
    p.driftDir !== 0, p.boostT > 0);
  if (p.roulette > 0 && Math.random() < 0.5) NK.audio.roulette();
  if (race.state === 'countdown') {
    var shown = Math.ceil(race.countdown - 0.4);
    if (shown !== S.countdownShown && shown >= 1 && shown <= 3) {
      S.countdownShown = shown; NK.audio.beep(false);
    }
  }
  if (race.finished && S.time >= S.resultsAt && S.screen === 'race') {
    NK.audio.engineStop(); NK.audio.bgmStop();
    S.screen = 'results';
  }
}
function drawRace() {
  var race = S.race;
  var cam = { x: S.cam.x, y: S.cam.y, zoom: S.cam.zoom };
  if (S.shake > 0) {
    cam.x += (Math.random() - .5) * S.shake * 2;
    cam.y += (Math.random() - .5) * S.shake * 2;
    S.shake *= 0.86; if (S.shake < 0.2) S.shake = 0;
  }
  NK.drawWorld(ctx, race, cam, W, H, S.time);
  NK.drawHUD(ctx, race, W, H, S.time, S.msg);
  if (S.cup && (race.mode === 'gp' || race.mode === 'daily'))
    NK.text(ctx, NK.T('raceOf', { a: S.cup.raceIdx + 1, b: 3 }),
      W / 2, 96, 19, '#ffd740');
  if (race.mode === 'tutorial' && race.state === 'racing' && race.time < 8)
    NK.text(ctx, NK.T('tut1'), W / 2, 196, 26, '#ffd740');
  if (race.state === 'countdown') {
    var n = Math.ceil(race.countdown - 0.4);
    ctx.fillStyle = 'rgba(8,3,28,.35)'; ctx.fillRect(0, 0, W, H);
    if (n >= 1 && n <= 3) {
      var frac = (race.countdown - 0.4) % 1;
      var size = 150 + (1 - frac) * 60;
      NK.text(ctx, String(n), W / 2, H / 2 - 40, size,
        ['#ff5252', '#ffd740', '#69f0ae'][3 - n]);
    }
    NK.text(ctx, NK.T('ready'), W / 2, H / 2 + 90, 30, '#fff');
    NK.text(ctx, NK.L(NK.RACERS[race.player.racer].name) + ' · ' +
      NK.L(race.def.name), W / 2, H / 2 + 138, 24, '#80deea');
  }
  drawConfetti();
  if (S.paused) {
    ctx.fillStyle = 'rgba(8,3,28,.66)'; ctx.fillRect(0, 0, W, H);
    NK.text(ctx, '⏸ ' + NK.T('paused'), W / 2, 200, 52, '#ffd740');
    button(W / 2 - 160, 270, 320, 64, '▶ ' + NK.T('resume'),
      function () { S.paused = false; });
    button(W / 2 - 160, 356, 320, 64, '↻ ' + NK.T('restart'), function () {
      S.paused = false;
      var opts = baseOpts(race.mode, race.def);
      if (S.cup) { opts.lineup = S.cup.lineup; opts.raceIdx = S.cup.raceIdx; }
      launchRace(opts);
    });
    button(W / 2 - 160, 442, 320, 64, '✕ ' + NK.T('quit'), function () {
      NK.audio.engineStop(); NK.audio.bgmStop();
      S.paused = false; S.cup = null; S.screen = 'menu';
    });
  }
}
function drawConfetti() {
  S.confetti = S.confetti.filter(function (c) { return c.y < H + 30; });
  S.confetti.forEach(function (c) {
    c.x += c.vx / 60; c.y += c.vy / 60; c.rot += 0.08;
    ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.rot);
    ctx.fillStyle = c.color; ctx.fillRect(-6, -3, 12, 6);
    ctx.restore();
  });
}
/* results / podium / cup ceremony */
function resultsRows() {
  var race = S.race;
  return race.standingsNow.map(function (kart, i) {
    var detail;
    if (race.mode === 'balloon')
      detail = '🎈 ' + kart.popped + ' · ' + NK.T('balloonsLeft') + ' ' + kart.balloons;
    else if (kart.eliminated) detail = NK.T('eliminated');
    else if (race.karts.length === 1)
      detail = NK.fmtTime(kart.finishTime) + ' · ' + NK.T('bestLap') + ' ' +
        NK.fmtTime(kart.bestLap);
    else detail = NK.fmtTime(kart.finishTime) + ' · ' + NK.T('bestLap') + ' ' +
      NK.fmtTime(kart.bestLap);
    return { kart: kart, rank: i + 1, detail: detail,
      pts: (S.cup && (race.mode === 'gp' || race.mode === 'daily')) ? NK.POINTS[i] : null };
  });
}
function drawResults() {
  backdrop(S.race.def.cup);
  NK.text(ctx, '🏁 ' + NK.T('results'), W / 2, 58, 42, '#ffd740');
  NK.text(ctx, NK.L(S.race.def.name) + ' · ' +
    NK.L(NK.DIFFS[S.race.diffIdx].name), W / 2, 100, 21, '#80deea');
  var rows = resultsRows();
  var twoCol = rows.length > 6;
  rows.forEach(function (row, i) {
    var col = twoCol && i >= 6 ? 1 : 0;
    var idx = twoCol ? i % 6 : i;
    var x = twoCol ? 92 + col * 580 : 340;
    var y = 140 + idx * 66;
    var w = twoCol ? 540 : 600;
    ctx.fillStyle = row.kart.isPlayer ? 'rgba(255,45,149,.4)' : 'rgba(14,8,44,.85)';
    NK.rr(ctx, x, y, w, 56, 14); ctx.fill();
    ctx.strokeStyle = row.rank <= 3 ? '#ffd740' : 'rgba(255,255,255,.3)';
    ctx.lineWidth = row.rank <= 3 ? 3.5 : 2;
    NK.rr(ctx, x, y, w, 56, 14); ctx.stroke();
    var medal = ['🥇', '🥈', '🥉'][row.rank - 1] || (row.rank + '.');
    NK.text(ctx, medal, x + 40, y + 28, 26, '#fff');
    var racer = NK.RACERS[row.kart.racer];
    ctx.fillStyle = racer.suit;
    ctx.beginPath(); ctx.arc(x + 88, y + 28, 13, 0, 7); ctx.fill();
    NK.text(ctx, NK.L(racer.name), x + 112, y + 28, 22,
      row.kart.isPlayer ? '#ffd740' : '#fff', 'left');
    NK.text(ctx, row.detail + (row.pts != null ? '  +' + row.pts + ' ' + NK.T('points') : ''),
      x + w - 18, y + 28, 18, '#b3e5fc', 'right');
  });
  var inCup = S.cup && (S.race.mode === 'gp' || S.race.mode === 'daily');
  var cupDone = inCup && S.cup.raceIdx >= 2;
  button(92, 636, 250, 56, '🏆 ' + NK.T('podium'),
    function () { S.screen = 'podium'; });
  if (inCup && !cupDone)
    button(512, 636, 280, 56, NK.T('nextRace') + ' →',
      function () { nextCupRace(); }, { color: 'rgba(0,150,90,.9)' });
  else if (cupDone)
    button(512, 636, 280, 56, '🏆 ' + NK.T('cupStandings'),
      function () { S.screen = 'cupResults'; }, { color: 'rgba(0,150,90,.9)' });
  else
    button(512, 636, 280, 56, '↻ ' + NK.T('retry'), function () {
      var opts = baseOpts(S.race.mode, S.race.def);
      if (S.race.mode === 'timeTrial') {
        var g = NK.save.ghosts[S.race.def.id];
        if (g) opts.ghostSamples = g.samples;
      }
      launchRace(opts);
    });
  button(940, 636, 250, 56, NK.T('mainMenu'), function () {
    S.cup = null; S.screen = 'menu';
  });
  drawConfetti();
}
function drawPodium() {
  backdrop(S.race ? S.race.def.cup : 0);
  NK.text(ctx, '🏆 ' + NK.T('podium'), W / 2, 66, 44, '#ffd740');
  var rows = resultsRows().slice(0, 3);
  var order = [rows[1], rows[0], rows[2]].filter(Boolean);
  var heights = [150, 215, 110];
  var labels = ['🥈', '🥇', '🥉'];
  order.forEach(function (row, i) {
    var x = W / 2 + (i - 1) * 300;
    var topY = 560 - heights[i];
    var rise = 1;
    ctx.fillStyle = ['#90a4ae', '#ffd740', '#b07a45'][i];
    NK.rr(ctx, x - 120, 560 - heights[i] * rise, 240, heights[i] * rise, 12); ctx.fill();
    NK.text(ctx, labels[i], x, 560 - heights[i] * rise / 2, 54, '#fff');
    var bounce = Math.abs(Math.sin(S.time * 3.4 + i)) * (i === 1 ? 16 : 8);
    var preview = { racer: row.kart.racer, body: row.kart.body,
      x: x, y: topY - 44 - bounce, a: -0.35, shrinkT: 0, airT: 0,
      boostT: i === 1 ? 1 : 0, starT: 0, magnetT: 0, missileT: 0,
      item: null, balloons: 0 };
    NK.drawKart(ctx, preview, S.time, { scale: 1.5 });
    NK.text(ctx, NK.L(NK.RACERS[row.kart.racer].name), x, topY - 118, 27,
      row.kart.isPlayer ? '#ffd740' : '#fff');
    NK.text(ctx, row.detail + (row.pts != null ? ' · +' + row.pts + ' ' + NK.T('points') : ''),
      x, topY - 86, 18, '#b3e5fc');
  });
  if (Math.random() < 0.25)
    S.confetti.push({ x: Math.random() * W, y: -16, vx: (Math.random() - .5) * 50,
      vy: 80 + Math.random() * 110, rot: Math.random() * 6,
      color: ['#ff2d95', '#00e5ff', '#ffd740', '#69f0ae'][(Math.random() * 4) | 0] });
  drawConfetti();
  button(92, 636, 250, 56, '← ' + NK.T('results'),
    function () { S.screen = 'results'; });
  button(940, 636, 250, 56, NK.T('mainMenu'), function () {
    S.cup = null; S.screen = 'menu';
  });
}
function drawCupResults() {
  backdrop(S.cup.cupIdx);
  var cup = NK.CUPS[S.cup.cupIdx];
  NK.text(ctx, cup.icon + ' ' + NK.L(cup.name) + ' · ' + NK.T('cupStandings'),
    W / 2, 58, 40, '#ffd740');
  if (S.cup.champion)
    NK.text(ctx, '👑 ' + NK.T('champion'), W / 2, 104, 28, '#69f0ae');
  S.cup.table.forEach(function (row, i) {
    var col = i >= 6 ? 1 : 0, idx = i % 6;
    var x = 92 + col * 580, y = 140 + idx * 62;
    var isPlayer = row.racer === NK.save.racer;
    ctx.fillStyle = isPlayer ? 'rgba(255,45,149,.4)' : 'rgba(14,8,44,.85)';
    NK.rr(ctx, x, y, 540, 52, 14); ctx.fill();
    ctx.strokeStyle = i === 0 ? '#ffd740' : 'rgba(255,255,255,.3)';
    ctx.lineWidth = i === 0 ? 3.5 : 2;
    NK.rr(ctx, x, y, 540, 52, 14); ctx.stroke();
    NK.text(ctx, (['🥇', '🥈', '🥉'][i] || (i + 1) + '.'), x + 40, y + 26, 24, '#fff');
    NK.text(ctx, NK.L(NK.RACERS[row.racer].name), x + 84, y + 26, 22,
      isPlayer ? '#ffd740' : '#fff', 'left');
    NK.text(ctx, row.pts + ' ' + NK.T('points'), x + 516, y + 26, 21, '#ffd740', 'right');
  });
  var grade = S.cup.grade;
  NK.text(ctx, NK.T('trophy') + ': ' + grade + ' — ' +
    NK.T('grade' + grade), W / 2, 560, 34,
    grade === 'S' ? '#ffd740' : '#80deea');
  button(512, 636, 280, 56, NK.T('mainMenu'), function () {
    S.cup = null; S.screen = 'menu';
  }, { color: 'rgba(0,150,90,.9)' });
  drawConfetti();
}
function drawToasts(dt) {
  if (!S.toast && S.toastQueue.length) {
    S.toast = S.toastQueue.shift();
    S.toast.until = S.time + 3;
    NK.audio.unlockJingle();
  }
  if (S.toast) {
    if (S.time > S.toast.until) S.toast = null;
    else {
      ctx.fillStyle = 'rgba(14,8,44,.92)';
      NK.rr(ctx, W / 2 - 280, 24, 560, 52, 16); ctx.fill();
      ctx.strokeStyle = '#ffd740'; ctx.lineWidth = 3;
      NK.rr(ctx, W / 2 - 280, 24, 560, 52, 16); ctx.stroke();
      NK.text(ctx, S.toast.text, W / 2, 50, 21, '#ffd740');
    }
  }
}
/* main loop */
var lastTs = 0;
function frame(ts) {
  requestAnimationFrame(frame);
  var dt = Math.min(0.05, (ts - lastTs) / 1000 || 0.016);
  lastTs = ts;
  S.time += dt;
  S.buttons = [];
  try { drawScreen(dt); } catch (err) {
    window.__frameError = String(err && err.stack || err);
    ctx.fillStyle = '#1a0b38'; ctx.fillRect(0, 0, W, H);
    NK.text(ctx, '⚠ ' + (err && err.message), W / 2, H / 2, 24, '#ff8a80');
  }
}
function drawScreen(dt) {
  if (S.screen === 'title') drawTitle(dt);
  else if (S.screen === 'menu') drawMenu();
  else if (S.screen === 'garage') drawGarage();
  else if (S.screen === 'cupSelect') drawCupSelect();
  else if (S.screen === 'trackSelect') drawTrackSelect();
  else if (S.screen === 'settings') drawSettings();
  else if (S.screen === 'achievements') drawAchievements();
  else if (S.screen === 'stats') drawStats();
  else if (S.screen === 'howto') drawHowto();
  else if (S.screen === 'race') { updateRace(dt); drawRace(); }
  else if (S.screen === 'results') drawResults();
  else if (S.screen === 'podium') drawPodium();
  else if (S.screen === 'cupResults') drawCupResults();
  drawToasts(dt);
}
/* ?shot=1..4: frozen fixed-seed scenes (race pack / drift / garage /
   podium) for reproducible screenshots of the real game. */
function stageKart(race, kart, frac, lateral, speed) {
  var pos = NK.trackAt(race.track, frac, lateral);
  kart.x = pos.x; kart.y = pos.y; kart.a = pos.ang; kart.idx = pos.idx;
  kart.prog = NK.TRACK_N + pos.idx; /* lap 2 */
  kart.lap = 2;
  kart.vx = Math.cos(pos.ang) * speed; kart.vy = Math.sin(pos.ang) * speed;
  kart.speed = speed;
}
function setupShot(n) {
  S.freeze = true;
  NK.save.racer = 0; NK.save.body = 5; NK.save.tires = 1; NK.save.glider = 1;
  NK.save.unlocked.cup1 = true;
  if (n === 3) { S.pendingMode = 'gp'; S.screen = 'garage'; return; }
  var opts = baseOpts('gp', NK.TRACKS[0]);
  opts.seed = 20261223; opts.difficulty = 2;
  S.cup = { cupIdx: 0, raceIdx: 0, points: {}, tracks: [NK.TRACKS[0]], daily: false };
  launchRace(opts);
  var race = S.race;
  race.state = 'racing'; race.countdown = 0; race.time = 47.382;
  var p = race.player;
  if (n === 4) {
    race.karts.forEach(function (kart, i) {
      kart.finished = true;
      kart.finishTime = 96.4 + i * 2.17;
      kart.bestLap = 31.208 + i * 0.64;
      kart.prog = 3 * NK.TRACK_N - i * 40;
      S.cup.points[kart.racer] = NK.POINTS[i];
    });
    race.standingsNow = race.karts.slice();
    race.karts.forEach(function (kart, i) { kart.rank = i + 1; });
    S.screen = 'podium';
    return;
  }
  var frac = 0.30;
  stageKart(race, p, frac, -14, 438);
  p.item = 'redShell'; p.itemCount = 1; p.coins = 7; p.boostT = 0.7; p.boostPow = 1.4;
  var offsets = [0.016, 0.011, 0.006, -0.004, -0.009, -0.015, -0.021,
    -0.028, 0.021, -0.036, 0.027];
  var laterals = [-34, 30, -6, 38, -40, 12, -24, 34, 4, -12, -30];
  var ai = race.karts.filter(function (k) { return !k.isPlayer; });
  ai.forEach(function (kart, i) {
    stageKart(race, kart, frac + offsets[i], laterals[i], 420 - i * 6);
    if (i === 1) { kart.item = 'banana'; kart.itemCount = 1; }
    if (i === 4) { kart.item = 'greenShell'; kart.itemCount = 1; }
    if (i === 0) kart.coins = 9;
  });
  /* a fresh item-box row and coins right ahead of the pack */
  for (var b = -2; b <= 2; b++) {
    var bp = NK.trackAt(race.track, frac + 0.035, b * race.track.width * 0.17);
    race.track.boxes.push({ x: bp.x, y: bp.y, idx: bp.idx, active: true, timer: 0, spin: b });
  }
  for (var c = 0; c < 6; c++) {
    var cp = NK.trackAt(race.track, frac + 0.012 + c * 0.004, 26 - c * 7);
    race.track.coins.push({ x: cp.x, y: cp.y, taken: false, spin: c });
  }
  NK.raceStandings(race);
  S.cam.x = p.x + Math.cos(p.a) * 90;
  S.cam.y = p.y + Math.sin(p.a) * 90;
  S.cam.zoom = 0.97;
  if (n === 2) {
    p.item = 'mushroom'; p.itemCount = 1;
    p.driftDir = 1; p.driftT = 1.9; p.driftTier = 2;
    p.a += 0.42; p.boostT = 1.2; p.boostPow = 1.5;
    for (var s = 0; s < 46; s++)
      NK.spawnFx(p.x - Math.cos(p.a) * 24 + (Math.random() - .5) * 30,
        p.y - Math.sin(p.a) * 24 + (Math.random() - .5) * 30,
        1, s % 3 ? '#ff9100' : '#ffd740', 150, 5, 0.9);
    var trapPos = NK.trackAt(race.track, frac + 0.018, -30);
    race.traps.push({ x: trapPos.x, y: trapPos.y, owner: ai[0], armT: 0, life: 40 });
    var shellPos = NK.trackAt(race.track, frac + 0.026, 18);
    race.projectiles.push({ kind: 'redShell', x: shellPos.x, y: shellPos.y,
      vx: Math.cos(shellPos.ang) * 500, vy: Math.sin(shellPos.ang) * 500,
      owner: ai[2], target: ai[0], life: 8, idx: shellPos.idx, bounces: 0 });
    showMsg('🔥 ' + NK.T('superBoost'), '#ff9100', 99);
  } else {
    showMsg(NK.T('lap') + ' 2 · ' + NK.fmtTime(31.208), '#80deea', 99);
  }
  S.screen = 'race';
}
/* ?test=1 headless self-test: drives the real simulation (full races,
   items, physics, AI classes, modes, i18n, save); results in title +
   <pre id="test-results">. */
function runTests() {
  var results = [];
  function check(name, pass, detail) {
    results.push({ name: name, pass: !!pass, detail: String(detail == null ? '' : detail) });
  }
  function sim(race, seconds, dt, inputFn) {
    var steps = Math.round(seconds / dt);
    for (var i = 0; i < steps && !race.finished; i++)
      NK.stepRace(race, inputFn ? inputFn(race) : NK.autopilotInput(race), dt);
    race.events.length = 0;
    return race;
  }
  function freshRace(mode, trackIdx, extra) {
    var opts = { mode: mode, trackDef: NK.TRACKS[trackIdx || 0], difficulty: 1,
      playerRacer: 0, body: 0, tires: 0, glider: 0, seed: 4242 };
    if (extra) for (var k in extra) opts[k] = extra[k];
    var race = NK.createRace(opts);
    race.state = 'racing'; race.countdown = 0;
    return race;
  }
  check('content-counts', NK.RACERS.length === 12 && NK.KART_BODIES.length === 8 &&
    NK.ITEMS.length === 10 && NK.TRACKS.length === 12 && NK.CUPS.length === 4 &&
    NK.ACHIEVEMENTS.length === 36 && NK.DIFFS.length === 4,
    '12 racers/8 karts/10 items/12 tracks/4 cups/36 achievements/4 classes');
  var rand = NK.rng(99), leadBad = 0, trailStrong = 0, i, id;
  for (i = 0; i < 4000; i++) {
    id = NK.rollItem(1, 12, rand);
    if (id === 'lightning' || id === 'missile' || id === 'star') leadBad++;
    id = NK.rollItem(12, 12, rand);
    if (id === 'lightning' || id === 'missile' || id === 'star') trailStrong++;
  }
  check('item-weighting', leadBad === 0 && trailStrong > 800,
    'leader strong items ' + leadBad + '/4000, trailer ' + trailStrong + '/4000');
  var full = sim(freshRace('single', 0), 420, 1 / 30);
  check('full-race-3-laps', full.finished && full.player.finished &&
    full.standingsNow.length === 12,
    'player P' + full.player.rank + ' time ' + NK.fmtTime(full.player.finishTime) +
    ' best lap ' + NK.fmtTime(full.player.bestLap));
  var drift = freshRace('single', 0);
  var dp = drift.player, dpos = NK.trackAt(drift.track, 0.3, 0);
  dp.x = dpos.x; dp.y = dpos.y; dp.a = dpos.ang; dp.idx = dpos.idx;
  dp.vx = Math.cos(dpos.ang) * 400; dp.vy = Math.sin(dpos.ang) * 400;
  var tier = 0;
  for (i = 0; i < 110; i++) {
    NK.stepRace(drift, { throttle: 1, steer: 0.72, drift: true, item: false }, 1 / 60);
    tier = Math.max(tier, dp.driftTier);
  }
  NK.stepRace(drift, { throttle: 1, steer: 0, drift: false, item: false }, 1 / 60);
  check('drift-mini-turbo', tier >= 1 && dp.boostT > 0,
    'tier ' + tier + ' boost ' + dp.boostT.toFixed(2) + 's');
  function topSpeedOn(lateral) {
    var race = freshRace('practice', 3);
    var kart = race.player, pos = NK.trackAt(race.track, 0.75, lateral);
    kart.x = pos.x; kart.y = pos.y; kart.a = pos.ang; kart.idx = pos.idx;
    kart.vx = Math.cos(pos.ang) * 200; kart.vy = Math.sin(pos.ang) * 200;
    /* treadmill: hold the kart on this surface patch so only the
       surface drag/top-speed differs between the two runs */
    for (var s = 0; s < 240; s++) {
      var keep = Math.max(0, kart.speed);
      kart.x = pos.x; kart.y = pos.y; kart.a = pos.ang; kart.idx = pos.idx;
      kart.vx = Math.cos(pos.ang) * keep; kart.vy = Math.sin(pos.ang) * keep;
      NK.stepRace(race, { throttle: 1, steer: 0, drift: false }, 1 / 60);
    }
    return kart.speed;
  }
  var roadSpeed = topSpeedOn(0), sandSpeed = topSpeedOn(105);
  check('offroad-slowdown', sandSpeed < roadSpeed * 0.85,
    'road ' + roadSpeed.toFixed(0) + ' vs sand ' + sandSpeed.toFixed(0));
  var wall = freshRace('practice', 0);
  var wp = wall.player, wpos = NK.trackAt(wall.track, 0.3, wall.track.width / 2 + 240);
  wp.x = wpos.x; wp.y = wpos.y; wp.a = wpos.ang; wp.idx = wpos.idx;
  wp.vx = Math.cos(wpos.ang + Math.PI / 2) * 300;
  wp.vy = Math.sin(wpos.ang + Math.PI / 2) * 300;
  NK.stepRace(wall, { throttle: 0, steer: 0, drift: false }, 1 / 60);
  var wallDist = Math.hypot(wp.x - wall.track.pts[wp.idx].x,
    wp.y - wall.track.pts[wp.idx].y);
  check('wall-bounce', wallDist <= wall.track.width / 2 + 190,
    'clamped at ' + wallDist.toFixed(0) + 'px from centreline');
  var shove = freshRace('single', 0);
  var heavy = shove.karts[1], light = shove.karts[2];
  heavy.stats.wgt = 14; light.stats.wgt = 2;
  var hx = heavy.x, lx = heavy.x + 18;
  light.x = lx; light.y = heavy.y; light.a = heavy.a;
  heavy.vx = heavy.vy = light.vx = light.vy = 0;
  NK.stepRace(shove, { throttle: 0, steer: 0, drift: false }, 1 / 60);
  check('weight-shove', Math.abs(light.x - lx) > Math.abs(heavy.x - hx),
    'light moved ' + Math.abs(light.x - lx).toFixed(1) +
    'px, heavy ' + Math.abs(heavy.x - hx).toFixed(1) + 'px');
  var rampRace = freshRace('practice', 1);
  var rp = rampRace.player, ramp = rampRace.track.ramps[0];
  rp.x = ramp.x - Math.cos(ramp.ang) * 30; rp.y = ramp.y - Math.sin(ramp.ang) * 30;
  rp.a = ramp.ang; rp.idx = ramp.idx;
  rp.vx = Math.cos(ramp.ang) * 420; rp.vy = Math.sin(ramp.ang) * 420; rp.speed = 420;
  for (i = 0; i < 20 && rp.airT <= 0; i++)
    NK.stepRace(rampRace, { throttle: 1, steer: 0, drift: false }, 1 / 60);
  check('jump-ramp', rp.airT > 0, 'airborne ' + rp.airT.toFixed(2) + 's');
  var glideRace = freshRace('practice', 1);
  var gp2 = glideRace.player, gIdx = glideRace.track.glide.from;
  var gpos = NK.trackAt(glideRace.track, gIdx / NK.TRACK_N, 0);
  gp2.x = gpos.x; gp2.y = gpos.y; gp2.a = gpos.ang; gp2.idx = gpos.idx;
  gp2.vx = Math.cos(gpos.ang) * 420; gp2.vy = Math.sin(gpos.ang) * 420; gp2.speed = 420;
  NK.stepRace(glideRace, { throttle: 1, steer: 0, drift: false }, 1 / 60);
  check('glide-section', gp2.gliding && gp2.airT > 0.8,
    'gliding ' + gp2.airT.toFixed(2) + 's');
  var itemResults = [];
  NK.ITEMS.forEach(function (item) {
    var race = freshRace('single', 0);
    var kart = race.player;
    kart.item = item.id;
    kart.itemCount = item.id.indexOf('triple') === 0 ? 3 : 1;
    var before = { traps: race.traps.length, proj: race.projectiles.length };
    NK.useItem(race, kart);
    var ok = false;
    if (item.id.indexOf('ushroom') > 0) ok = kart.boostT > 0;
    else if (item.id.indexOf('anana') > 0) ok = race.traps.length > before.traps;
    else if (item.id.indexOf('hell') > 0) ok = race.projectiles.length > before.proj;
    else if (item.id === 'missile') ok = kart.missileT > 0;
    else if (item.id === 'lightning')
      ok = race.karts.slice(1).every(function (k) { return k.shrinkT > 0; });
    else if (item.id === 'star') ok = kart.starT > 0;
    else if (item.id === 'magnet') ok = kart.magnetT > 0;
    itemResults.push(item.id + ':' + (ok ? 'ok' : 'FAIL'));
  });
  check('all-10-items', itemResults.every(function (r) { return r.indexOf('ok') > 0; }),
    itemResults.join(' '));
  var block = freshRace('single', 0);
  block.player.item = 'banana'; block.player.itemCount = 1;
  block.projectiles.push({ kind: 'redShell', x: block.player.x, y: block.player.y,
    vx: 10, vy: 0, owner: block.karts[1], target: block.player, life: 5,
    idx: block.player.idx, bounces: 0 });
  NK.stepRace(block, { throttle: 0, steer: 0, drift: false }, 1 / 60);
  check('trailing-defence', block.player.spinT <= 0 && !block.player.item,
    'banana absorbed the shell');
  function startTest(holdFrom) {
    var opts = { mode: 'single', trackDef: NK.TRACKS[0], difficulty: 1,
      playerRacer: 0, body: 0, tires: 0, glider: 0, seed: 5 };
    var race = NK.createRace(opts);
    var t = 0;
    while (race.state === 'countdown' && t < 6) {
      NK.stepRace(race, { throttle: t >= holdFrom ? 1 : 0, steer: 0, drift: false }, 0.05);
      t += 0.05;
    }
    return race.player;
  }
  var falseP = startTest(0), perfectP = startTest(3.05);
  check('start-rules', falseP.stallT > 0 && perfectP.boostT > 0,
    'false-start stall ' + falseP.stallT.toFixed(1) +
    's, perfect-start boost ' + perfectP.boostT.toFixed(1) + 's');
  var diffResults = [];
  for (var d = 0; d < 4; d++) {
    var dr = sim(freshRace('single', 2, { difficulty: d, laps: 1 }), 200, 1 / 30);
    var progressed = dr.karts.filter(function (k) {
      return k.prog > NK.TRACK_N * 0.85;
    }).length;
    diffResults.push(NK.DIFFS[d].id + ':' + progressed + '/12');
  }
  check('ai-four-classes', diffResults.every(function (r) {
    return parseInt(r.split(':')[1], 10) >= 11;
  }), diffResults.join(' '));
  check('cup-maths', NK.POINTS.reduce(function (a, b) { return a + b; }, 0) === 82 &&
    NK.cupGrade(40, true) === 'S' && NK.cupGrade(32, false) === 'A' &&
    NK.cupGrade(24, false) === 'B' && NK.cupGrade(10, false) === 'C',
    'points 15..1, grades S/A/B/C thresholds');
  var tt = sim(freshRace('timeTrial', 0), 420, 1 / 30);
  check('ghost-record', tt.finished && tt.record.length > 100,
    tt.record.length + ' samples, total ' + NK.fmtTime(tt.player.finishTime));
  var elim = sim(freshRace('elimination', 0), 700, 1 / 20);
  var elimCount = elim.karts.filter(function (k) { return k.eliminated; }).length;
  check('elimination', elim.finished && elimCount >= 2,
    elimCount + ' eliminated, player P' + elim.player.rank);
  var battle = sim(freshRace('balloon', 2), 140, 1 / 20);
  var popped = battle.karts.reduce(function (a, k) { return a + k.popped; }, 0);
  check('balloon-battle', battle.finished && popped > 0,
    popped + ' balloons popped, player P' + battle.player.rank);
  var dailyA = NK.createRace({ mode: 'daily', trackDef: NK.TRACKS[4],
    difficulty: 1, playerRacer: 0, seed: 20261223 });
  var dailyB = NK.createRace({ mode: 'daily', trackDef: NK.TRACKS[4],
    difficulty: 1, playerRacer: 0, seed: 20261223 });
  check('daily-seed-reproducible',
    dailyA.karts.map(function (k) { return k.racer; }).join() ===
    dailyB.karts.map(function (k) { return k.racer; }).join() &&
    dailyA.track.pts[100].x === dailyB.track.pts[100].x,
    'same seed, same lineup and geometry');
  var mirrorTrack = NK.buildTrack(NK.TRACKS[0], true);
  var normalTrack = NK.buildTrack(NK.TRACKS[0], false);
  check('mirror-mode', Math.abs(mirrorTrack.pts[50].x + normalTrack.pts[50].x) < 0.01,
    'geometry flipped');
  var i18nOk = Object.keys(NK.STR).every(function (key) {
    var row = NK.STR[key];
    if (key === 'howtoBody' || key === 'howtoBodyEn')
      return row.length === 4 && row.every(function (s) { return s.length > 10; });
    return Array.isArray(row) && row.length === 2 && !!row[0] && !!row[1];
  }) && NK.RACERS.concat(NK.TRACKS, NK.ITEMS).every(function (e) {
    return e.name[0] && e.name[1];
  });
  check('bilingual-complete', i18nOk, Object.keys(NK.STR).length + ' string keys zh+en');
  NK.save.stats.races = NK.save.stats.races || 0;
  NK.storeSave();
  var before = NK.save.lang;
  NK.loadSave();
  check('save-roundtrip', NK.save.lang === before, 'localStorage persist + reload');
  var passed = results.filter(function (r) { return r.pass; }).length;
  var summary = passed + '/' + results.length + ' passed';
  document.title = 'TEST ' + summary;
  var pre = document.createElement('pre');
  pre.id = 'test-results';
  pre.textContent = JSON.stringify({ summary: summary, results: results }, null, 1);
  document.body.appendChild(pre);
  window.__testDone = summary;
}
/* boot */
if (params.get('lang') === 'en') NK.lang = 'en';
if (params.get('test')) {
  try { runTests(); } catch (err) {
    document.title = 'TEST ERROR ' + err.message;
    var pre = document.createElement('pre');
    pre.id = 'test-results';
    pre.textContent = 'ERROR ' + err.stack;
    document.body.appendChild(pre);
  }
} else if (params.get('shot')) {
  setupShot(parseInt(params.get('shot'), 10) || 1);
  requestAnimationFrame(frame);
} else if (params.get('auto')) {
  S.pendingMode = 'single';
  startSingle(0);
  requestAnimationFrame(frame);
} else {
  requestAnimationFrame(frame);
}
})();
