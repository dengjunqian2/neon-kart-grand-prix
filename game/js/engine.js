'use strict';
/* Race simulation: grip physics, drift mini-turbos, off-road/wall/
   shove/ramp/glide, start rules, 11 AI (4 personalities, rubber-band),
   10 items with trailing defence, and all mode rules. Pure sim;
   render.js/ui.js consume race.events. */
(function () {
var N = NK.TRACK_N;
NK.kartStats = function (racerIdx, bodyIdx, tireIdx, gliderIdx) {
  var r = NK.RACERS[racerIdx].stats, b = NK.KART_BODIES[bodyIdx];
  var t = NK.TIRES[tireIdx], g = NK.GLIDERS[gliderIdx];
  var s = [0, 1, 2, 3].map(function (i) {
    return NK.clamp(r[i] + b.stats[i] + t.stats[i] + g.stats[i], 1, 14);
  });
  return { spd: s[0], acc: s[1], hnd: s[2], wgt: s[3],
    offroad: (b.offroad || 1) * (t.offroad || 1), glide: g.glide };
};
function makeKart(racerIdx, isPlayer, setup) {
  return { racer: racerIdx, isPlayer: isPlayer,
    stats: NK.kartStats(racerIdx, setup.body, setup.tires, setup.glider),
    body: setup.body, x: 0, y: 0, a: 0, vx: 0, vy: 0, speed: 0,
    idx: 0, prog: 0, lap: 1, rank: 1, prevRank: 1, surface: 'road',
    item: null, itemCount: 0, roulette: 0, boostT: 0, boostPow: 0,
    driftDir: 0, driftT: 0, driftTier: 0, spinT: 0, shrinkT: 0,
    starT: 0, magnetT: 0, missileT: 0, airT: 0, gliding: false,
    iframeT: 0, stallT: 0, coins: 0, finished: false, finishTime: 0,
    lapStart: 0, lapTimes: [], bestLap: Infinity, eliminated: false,
    elimOrder: 0, balloons: 3, popped: 0, lost: 0, respawnT: 0,
    throttleHeld: 0, perfectStart: false, shortcutting: false,
    ai: null, ghost: false, wobble: 0, itemTimer: 0, stuckT: 0 };
}
NK.createRace = function (opts) {
  var rand = NK.rng(opts.seed || 12345);
  var mode = opts.mode;
  var race = { mode: mode, def: opts.trackDef, mirror: !!opts.mirror,
    diff: NK.DIFFS[opts.difficulty || 1], diffIdx: opts.difficulty || 1,
    laps: opts.laps || (mode === 'elimination' ? 6 : 3),
    karts: [], projectiles: [], traps: [], events: [], time: 0,
    countdown: 3.4, state: 'countdown', rand: rand, finished: false,
    elimLap: 1, elimCount: 0, battleT: 120, gate: 0, gates: [],
    ghostSamples: opts.ghostSamples || null, record: [], recordT: 0,
    player: null, seed: opts.seed || 12345, cupIdx: opts.cupIdx,
    raceIdx: opts.raceIdx || 0, raceCount: opts.raceCount || 1,
    standings: opts.standings || null, daily: !!opts.daily };
  race.track = mode === 'balloon' ? null : NK.buildTrack(opts.trackDef, race.mirror);
  race.arena = mode === 'balloon' ? NK.buildArena(opts.trackDef) : null;
  var solo = mode === 'timeTrial' || mode === 'practice' || mode === 'tutorial';
  var lineup = opts.lineup || null;
  var racers = [];
  if (solo) racers = [opts.playerRacer];
  else if (lineup) racers = lineup.slice();
  else {
    racers = [opts.playerRacer];
    var pool = NK.RACERS.map(function (_, i) { return i; })
      .filter(function (i) { return i !== opts.playerRacer; });
    for (var i = pool.length - 1; i > 0; i--) {
      var j = (rand() * (i + 1)) | 0, tmp = pool[i]; pool[i] = pool[j]; pool[j] = tmp;
    }
    racers = racers.concat(pool.slice(0, 11));
  }
  racers.forEach(function (racerIdx, slot) {
    var isPlayer = racerIdx === opts.playerRacer && slot === racers.indexOf(opts.playerRacer);
    var setup = isPlayer
      ? { body: opts.body || 0, tires: opts.tires || 0, glider: opts.glider || 0 }
      : { body: (rand() * 8) | 0, tires: (rand() * 4) | 0, glider: (rand() * 4) | 0 };
    var kart = makeKart(racerIdx, isPlayer, setup);
    if (!isPlayer) {
      kart.ai = { personality: NK.PERSONALITIES[slot % 4],
        lateral: (rand() - 0.5) * 0.55, skill: 0.94 + rand() * 0.1,
        aggression: rand(), startDelay: rand() * 0.25 };
      kart.itemTimer = 2 + rand() * 4;
    }
    race.karts.push(kart);
    if (isPlayer) race.player = kart;
  });
  placeOnGrid(race);
  if (mode === 'tutorial') {
    [0.08, 0.2, 0.36, 0.55, 0.75, 0.95].forEach(function (f) {
      var g = NK.trackAt(race.track, f, 0); race.gates.push(g);
    });
  }
  updateRanks(race);
  return race;
};
function placeOnGrid(race) {
  race.karts.forEach(function (kart, slot) {
    if (race.arena) {
      var ang = (slot / race.karts.length) * Math.PI * 2;
      kart.x = Math.cos(ang) * 440; kart.y = Math.sin(ang) * 440;
      kart.a = ang + Math.PI / 2; kart.rank = slot + 1;
      return;
    }
    var row = (slot / 2) | 0, col = slot % 2;
    var frac = 1 - 0.012 - row * 0.009;
    var pos = NK.trackAt(race.track, frac, (col ? 1 : -1) * race.track.width * 0.22);
    kart.x = pos.x; kart.y = pos.y; kart.a = pos.ang; kart.idx = pos.idx;
    kart.prog = pos.idx - N; kart.rank = slot + 1; kart.prevRank = slot + 1;
  });
}
function emit(race, type, kart, extra) {
  var e = { type: type, kart: kart };
  if (extra) for (var k in extra) e[k] = extra[k];
  race.events.push(e);
}
NK.emitEvent = emit;
/* items */
function giveItem(race, kart, id) {
  kart.item = id;
  kart.itemCount = (id === 'tripleMushroom' || id === 'tripleBanana') ? 3 : 1;
  emit(race, 'itemGet', kart, { item: id });
}
NK.useItem = function (race, kart) {
  if (!kart.item || kart.spinT > 0 || kart.finished || kart.eliminated) return;
  var id = kart.item;
  kart.itemCount--;
  if (kart.itemCount <= 0) kart.item = null;
  if (kart.isPlayer) emit(race, 'itemUsed', kart, { item: id });
  var fx = Math.cos(kart.a), fy = Math.sin(kart.a);
  if (id === 'mushroom' || id === 'tripleMushroom') {
    kart.boostT = Math.max(kart.boostT, 1.5); kart.boostPow = 1.45;
    emit(race, 'boost', kart, { big: false });
  } else if (id === 'banana' || id === 'tripleBanana') {
    race.traps.push({ x: kart.x - fx * 34, y: kart.y - fy * 34, owner: kart, armT: 0.8, life: 45 });
    emit(race, 'bananaDrop', kart);
  } else if (id === 'greenShell' || id === 'redShell') {
    var target = null;
    if (id === 'redShell') {
      var best = Infinity;
      race.karts.forEach(function (o) {
        if (o !== kart && !o.finished && !o.eliminated && o.prog > kart.prog && o.prog < best) {
          best = o.prog; target = o;
        }
      });
    }
    race.projectiles.push({ kind: id, x: kart.x + fx * 34, y: kart.y + fy * 34,
      vx: fx * 640 + kart.vx * 0.4, vy: fy * 640 + kart.vy * 0.4,
      owner: kart, target: target, life: 9, idx: kart.idx, bounces: 0 });
    emit(race, 'shellFire', kart, { item: id });
  } else if (id === 'missile') {
    kart.missileT = 4.5; emit(race, 'missile', kart);
  } else if (id === 'lightning') {
    race.karts.forEach(function (o) {
      if (o !== kart && !o.finished && !o.eliminated && o.starT <= 0 && o.missileT <= 0) {
        o.shrinkT = 6; o.spinT = Math.max(o.spinT, 0.7); o.item = null; o.itemCount = 0;
        o.coins = Math.max(0, o.coins - 3);
      }
    });
    emit(race, 'lightning', kart);
  } else if (id === 'star') {
    kart.starT = 8; emit(race, 'star', kart);
  } else if (id === 'magnet') {
    kart.magnetT = 8; emit(race, 'magnet', kart);
  }
};
/* A held banana/shell trails behind and absorbs one hit. */
function trailingBlocks(kart) {
  if (!kart.item) return false;
  if (['banana', 'tripleBanana', 'greenShell', 'redShell'].indexOf(kart.item) < 0) return false;
  kart.itemCount--;
  if (kart.itemCount <= 0) kart.item = null;
  return true;
}
function hitKart(race, kart, attacker, kind) {
  if (kart.iframeT > 0 || kart.starT > 0 || kart.missileT > 0 ||
      kart.airT > 0.25 || kart.finished || kart.eliminated) return false;
  if (kind !== 'lightning' && trailingBlocks(kart)) {
    kart.iframeT = 1; emit(race, 'blocked', kart); return true;
  }
  kart.spinT = 1.25; kart.iframeT = 2.2; kart.driftDir = 0; kart.driftT = 0;
  kart.vx *= 0.25; kart.vy *= 0.25;
  kart.coins = Math.max(0, kart.coins - 3);
  emit(race, 'hit', kart, { by: attacker, kind: kind });
  if (race.mode === 'balloon') loseBalloon(race, kart, attacker);
  return true;
}
function loseBalloon(race, kart, attacker) {
  if (kart.respawnT > 0) return;
  kart.balloons--; kart.lost++;
  if (attacker && attacker !== kart) attacker.popped++;
  emit(race, 'balloonPop', kart, { by: attacker });
  if (kart.balloons <= 0) { kart.respawnT = 3; kart.balloons = 3; }
}
/* AI */
function aiInput(race, kart, dt) {
  var input = { throttle: 1, steer: 0, drift: false, item: false };
  if (kart.spinT > 0 || kart.stallT > 0 || kart.eliminated || kart.finished) {
    input.throttle = 0; return input;
  }
  if (race.arena) return aiArenaInput(race, kart, dt, input);
  var track = race.track;
  var look = 26 + Math.abs(kart.speed) * 0.14;
  var targetIdx = ((kart.idx + Math.round(look)) % N + N) % N;
  var p = track.pts[targetIdx];
  var lat = kart.ai.lateral * track.width * 0.42;
  /* weave around banana traps near the target point */
  for (var i = 0; i < race.traps.length; i++) {
    var tr = race.traps[i];
    if (Math.hypot(tr.x - p.x, tr.y - p.y) < 90) lat += (lat >= 0 ? -1 : 1) * 46;
  }
  var tx = p.x + p.nx * lat, ty = p.y + p.ny * lat;
  var want = Math.atan2(ty - kart.y, tx - kart.x);
  var diff = NK.angDiff(want, kart.a);
  input.steer = NK.clamp(diff * 2.1, -1, 1);
  var curveAhead = track.pts[((kart.idx + 42) % N + N) % N].curve;
  var pers = kart.ai.personality;
  var brave = pers === 'aggressive' ? 1.15 : pers === 'steady' ? 0.85 : 1;
  if (curveAhead > 0.55 * brave && kart.speed > 300) input.throttle = 0.25;
  else if (curveAhead > 0.38 * brave && kart.speed > 380) input.throttle = 0.6;
  if (Math.abs(diff) > 2.4) input.throttle = -0.7; /* facing backwards: reverse out */
  /* stuck recovery: if barely moving while racing, back out and re-aim */
  if (Math.abs(kart.speed) < 45 && race.time > 3) kart.stuckT += dt;
  else kart.stuckT = 0;
  if (kart.stuckT > 1.1) {
    input.throttle = -0.85;
    input.steer = diff > 0 ? -0.8 : 0.8;
    if (kart.stuckT > 2.0) kart.stuckT = 0;
  }
  var driftChance = race.diff.driftRate * (pers === 'drifter' ? 1.5 : 0.8);
  if (curveAhead > 0.3 && kart.speed > 260 && Math.abs(input.steer) > 0.45 &&
      race.rand() < driftChance) input.drift = true;
  if (kart.driftDir !== 0 && kart.driftT < 0.75) input.drift = true;
  /* mistakes: brief wobble, rarer on higher classes */
  if (race.rand() < race.diff.mistake * dt * 2) kart.wobble = 0.7;
  if (kart.wobble > 0) { kart.wobble -= dt; input.steer += Math.sin(race.time * 17 + kart.racer) * 0.55; }
  /* item use */
  kart.itemTimer -= dt * race.diff.itemRate * (pers === 'item' ? 1.7 : 1);
  if (kart.item && kart.itemTimer <= 0) {
    input.item = true;
    kart.itemTimer = 1.5 + race.rand() * 4;
    if (kart.item === 'redShell' || kart.item === 'greenShell') {
      var someoneAhead = race.karts.some(function (o) {
        return o !== kart && o.prog > kart.prog && o.prog - kart.prog < N * 0.08;
      });
      if (!someoneAhead && kart.item === 'redShell') input.item = false;
    }
  }
  return input;
}
function aiArenaInput(race, kart, dt, input) {
  var target = null, best = Infinity;
  race.karts.forEach(function (o) {
    if (o === kart || o.respawnT > 0) return;
    var d = Math.hypot(o.x - kart.x, o.y - kart.y);
    if (d < best) { best = d; target = o; }
  });
  if (!kart.item) { /* head for a box */
    var bb = Infinity;
    race.arena.boxes.forEach(function (b) {
      if (!b.active) return;
      var d = Math.hypot(b.x - kart.x, b.y - kart.y);
      if (d < bb) { bb = d; target = b; }
    });
  }
  if (target) {
    var want = Math.atan2(target.y - kart.y, target.x - kart.x);
    input.steer = NK.clamp(NK.angDiff(want, kart.a) * 2.2, -1, 1);
  }
  kart.itemTimer -= dt * race.diff.itemRate;
  if (kart.item && kart.itemTimer <= 0) { input.item = true; kart.itemTimer = 2 + race.rand() * 4; }
  return input;
}
/* physics */
function topSpeed(race, kart) {
  var base = 392 + kart.stats.spd * 11;               /* 403..546 */
  base *= 1 + kart.coins * 0.006;                      /* coin bonus */
  if (kart.shrinkT > 0) base *= 0.62;
  if (!kart.isPlayer && race.mode !== 'balloon') {
    base *= race.diff.aiSpeed * kart.ai.skill;
    var gap = (race.player.prog - kart.prog) / N;      /* rubber band */
    base *= 1 + NK.clamp(gap, -0.6, 0.6) * 0.14 * race.diff.rubber;
  }
  if (kart.boostT > 0) base *= kart.boostPow;
  if (kart.missileT > 0) base = 760;
  return base;
}
function stepKart(race, kart, input, dt) {
  var st = kart.stats;
  ['boostT','spinT','shrinkT','starT','magnetT','missileT','iframeT','stallT','respawnT']
    .forEach(function (k) { if (kart[k] > 0) kart[k] -= dt; });
  if (kart.roulette > 0) {
    kart.roulette -= dt;
    if (kart.roulette <= 0) giveItem(race, kart, NK.rollItem(kart.rank, race.karts.length, race.rand));
  }
  var fx = Math.cos(kart.a), fy = Math.sin(kart.a);
  var fwd = kart.vx * fx + kart.vy * fy;
  var lat = -kart.vx * fy + kart.vy * fx;
  kart.speed = fwd;
  var offroad = kart.surface !== 'road' && kart.surface !== 'shortcut' && !race.arena;
  var top = topSpeed(race, kart);
  if (offroad && kart.airT <= 0 && kart.missileT <= 0)
    top *= (kart.surface === 'snow' ? 0.52 : 0.46) / Math.max(0.3, st.offroad) * 0.9 + 0.1;
  var canDrive = kart.spinT <= 0 && kart.stallT <= 0 && kart.respawnT <= 0 &&
    !kart.eliminated && race.state === 'racing';
  if (kart.missileT > 0 && race.track) { /* autopilot along the line */
    var p = race.track.pts[((kart.idx + 30) % N + N) % N];
    var want = Math.atan2(p.y - kart.y, p.x - kart.x);
    kart.a += NK.clamp(NK.angDiff(want, kart.a), -2.6 * dt, 2.6 * dt);
    input = { throttle: 1, steer: 0, drift: false };
    fx = Math.cos(kart.a); fy = Math.sin(kart.a);
  }
  /* steering: authority grows with speed, fades near top speed */
  var steerAuthority = NK.clamp(Math.abs(fwd) / 130, 0, 1) *
    (1.9 + st.hnd * 0.09) * (fwd < 0 ? -1 : 1);
  var drifting = kart.driftDir !== 0;
  if (canDrive && input.drift && !drifting && Math.abs(input.steer) > 0.25 &&
      fwd > 240 && kart.airT <= 0) {
    kart.driftDir = input.steer > 0 ? 1 : -1; kart.driftT = 0; kart.driftTier = 0;
    if (kart.isPlayer) emit(race, 'driftStart', kart);
  }
  if (drifting) {
    if (!input.drift || fwd < 150 || kart.spinT > 0) {
      if (kart.driftTier >= 1 && kart.spinT <= 0) {
        kart.boostT = Math.max(kart.boostT, kart.driftTier === 2 ? 1.5 : 0.85);
        kart.boostPow = kart.driftTier === 2 ? 1.5 : 1.38;
        emit(race, 'driftBoost', kart, { tier: kart.driftTier });
      }
      kart.driftDir = 0; kart.driftT = 0; kart.driftTier = 0;
    } else {
      kart.driftT += dt * (0.95 + Math.abs(input.steer) * 0.55);
      var tier = kart.driftT > 1.45 ? 2 : kart.driftT > 0.65 ? 1 : 0;
      if (tier > kart.driftTier) { kart.driftTier = tier; emit(race, 'driftTier', kart, { tier: tier }); }
      kart.a += kart.driftDir * (1.55 + st.hnd * 0.05) * dt *
        (1 + input.steer * kart.driftDir * 0.35);
    }
  } else if (canDrive) {
    kart.a += input.steer * steerAuthority * dt;
  }
  if (kart.spinT > 0) kart.a += 11 * dt;
  fx = Math.cos(kart.a); fy = Math.sin(kart.a);
  fwd = kart.vx * fx + kart.vy * fy;
  lat = -kart.vx * fy + kart.vy * fx;
  /* throttle / brake / reverse */
  var accel = 205 + st.acc * 17;
  if (canDrive) {
    if (input.throttle > 0) fwd += accel * input.throttle * dt * (fwd < top ? 1 : 0.15);
    else if (input.throttle < 0) fwd += (fwd > 12 ? -430 : -150) * dt;
  }
  /* drag toward the (possibly boosted / off-road) top speed */
  if (drifting && canDrive && input.throttle > 0) fwd += 120 * dt; /* drift keeps pace */
  var dragK = kart.airT > 0 ? 0.12 : offroad ? 1.5 : drifting ? 0.3 : 0.55;
  if (fwd > top) fwd -= (fwd - top) * Math.min(1, dragK * 2.2 * dt);
  fwd -= fwd * 0.16 * dt;
  if (Math.abs(fwd) < 2 && (!canDrive || input.throttle === 0)) fwd = 0;
  /* lateral grip: drift keeps the slide, normal driving kills it */
  var grip = kart.airT > 0 ? 0.4 : drifting ? 2.1 : 7.5 + st.hnd * 0.35;
  lat -= lat * Math.min(1, grip * dt);
  kart.vx = fx * fwd - fy * lat;
  kart.vy = fy * fwd + fx * lat;
  kart.x += kart.vx * dt; kart.y += kart.vy * dt;
  kart.speed = fwd;
  /* air / glide */
  if (kart.airT > 0) {
    kart.airT -= dt;
    if (kart.airT <= 0) {
      kart.gliding = false;
      kart.boostT = Math.max(kart.boostT, 0.55); kart.boostPow = Math.max(kart.boostPow, 1.32);
      emit(race, 'land', kart);
    }
  }
  if (input.item && canDrive) NK.useItem(race, kart);
}
function collideKarts(race) {
  var ks = race.karts;
  for (var i = 0; i < ks.length; i++) for (var j = i + 1; j < ks.length; j++) {
    var a = ks[i], b = ks[j];
    if (a.eliminated || b.eliminated || a.respawnT > 0 || b.respawnT > 0) continue;
    var dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
    var min = 34 * ((a.shrinkT > 0 ? 0.65 : 1) + (b.shrinkT > 0 ? 0.65 : 1)) / 2 + 8;
    if (d === 0 || d >= min) continue;
    var nx = dx / d, ny = dy / d, overlap = min - d;
    var wa = a.stats.wgt, wb = b.stats.wgt;
    a.x -= nx * overlap * (wb / (wa + wb)); a.y -= ny * overlap * (wb / (wa + wb));
    b.x += nx * overlap * (wa / (wa + wb)); b.y += ny * overlap * (wa / (wa + wb));
    var push = 60;
    a.vx -= nx * push * (wb / (wa + wb)); a.vy -= ny * push * (wb / (wa + wb));
    b.vx += nx * push * (wa / (wa + wb)); b.vy += ny * push * (wa / (wa + wb));
    if (a.starT > 0 || a.missileT > 0) hitKart(race, b, a, 'star');
    else if (b.starT > 0 || b.missileT > 0) hitKart(race, a, b, 'star');
    else if ((a.isPlayer || b.isPlayer) && Math.abs(a.speed - b.speed) > 90)
      emit(race, 'bump', a.isPlayer ? a : b);
  }
}
function updateProgress(race, kart) {
  if (!race.track) return;
  var surf = NK.surfaceAt(race.track, kart.x, kart.y, kart.idx);
  if (surf.kind === 'shortcut') {
    var full = NK.fullNearestIdx(race.track, kart.x, kart.y);
    surf.idx = full.idx;
    if (!kart.shortcutting) {
      kart.shortcutting = true;
      if (kart.isPlayer) emit(race, 'shortcut', kart);
    }
  } else kart.shortcutting = false;
  kart.surface = surf.kind;
  var delta = surf.idx - kart.idx;
  if (delta > N / 2) delta -= N;
  if (delta < -N / 2) delta += N;
  kart.prog += delta; kart.idx = surf.idx;
  var newLap = Math.floor(kart.prog / N) + 1;
  if (newLap > kart.lap && race.state === 'racing' && !kart.finished) {
    var lapTime = race.time - kart.lapStart;
    if (kart.lap >= 1 && lapTime > 5) {
      kart.lapTimes.push(lapTime);
      if (lapTime < kart.bestLap) kart.bestLap = lapTime;
      if (kart.isPlayer) {
        emit(race, 'lap', kart, { lap: newLap, lapTime: lapTime });
        NK.recordBestLap(race.def.id, lapTime);
      }
    }
    kart.lapStart = race.time;
    kart.lap = newLap;
    /* refill some track coins each lap */
    if (kart.isPlayer) race.track.coins.forEach(function (c) { c.taken = false; });
  }
  if (!kart.finished && kart.prog >= race.laps * N &&
      race.mode !== 'practice' && race.mode !== 'tutorial') {
    kart.finished = true; kart.finishTime = race.time;
    emit(race, 'finish', kart);
  }
  /* walls: soft boundary beyond the off-road margin */
  var p = race.track.pts[kart.idx];
  var dx = kart.x - p.x, dy = kart.y - p.y, d = Math.hypot(dx, dy);
  var limit = race.track.width / 2 + 185;
  if (d > limit && surf.kind !== 'shortcut') {
    kart.x = p.x + dx / d * limit; kart.y = p.y + dy / d * limit;
    var nx = dx / d, ny = dy / d;
    var vn = kart.vx * nx + kart.vy * ny;
    if (vn > 0) {
      kart.vx -= 1.65 * vn * nx; kart.vy -= 1.65 * vn * ny;
      kart.vx *= 0.72; kart.vy *= 0.72;
      if (kart.isPlayer && vn > 90) emit(race, 'wallHit', kart, { x: kart.x, y: kart.y });
    }
  }
}
function updatePickups(race, kart, dt) {
  var boxes = race.arena ? race.arena.boxes : race.track.boxes;
  var coins = race.arena ? race.arena.coins : race.track.coins;
  boxes.forEach(function (b) {
    if (b.active && !kart.item && kart.roulette <= 0 && !kart.finished &&
        Math.hypot(b.x - kart.x, b.y - kart.y) < 34) {
      b.active = false; b.timer = 4; kart.roulette = 0.9;
      emit(race, 'boxPickup', kart);
    }
  });
  coins.forEach(function (c) {
    if (c.taken) return;
    var d = Math.hypot(c.x - kart.x, c.y - kart.y);
    if (kart.magnetT > 0 && d < 210 && d > 4) {
      c.x += (kart.x - c.x) / d * 430 * dt;
      c.y += (kart.y - c.y) / d * 430 * dt;
    }
    if (d < 30) {
      c.taken = true;
      if (kart.coins < 10) kart.coins++;
      emit(race, 'coin', kart);
    }
  });
  if (!race.track) return;
  race.track.pads.forEach(function (pad) {
    if (Math.hypot(pad.x - kart.x, pad.y - kart.y) < 40 && kart.airT <= 0) {
      if (kart.boostT < 0.4) emit(race, 'padBoost', kart);
      kart.boostT = Math.max(kart.boostT, 0.9); kart.boostPow = Math.max(kart.boostPow, 1.5);
    }
  });
  race.track.ramps.forEach(function (ramp) {
    if (kart.airT <= 0 && kart.speed > 210 &&
        Math.hypot(ramp.x - kart.x, ramp.y - kart.y) < 38) {
      kart.airT = 0.85; kart.gliding = false;
      emit(race, 'jump', kart);
    }
  });
  var glide = race.track.glide;
  if (glide && kart.airT <= 0 && kart.speed > 250) {
    var inZone = glide.from <= glide.to
      ? (kart.idx >= glide.from && kart.idx <= glide.from + 12)
      : (kart.idx >= glide.from || kart.idx <= glide.from + 12 - N);
    if (inZone) {
      kart.airT = 1.7 * kart.stats.glide; kart.gliding = true;
      emit(race, 'glide', kart);
    }
  }
  race.track.obstacles.forEach(function (o) {
    if (Math.hypot(o.x - kart.x, o.y - kart.y) < o.r + 16 && kart.airT <= 0) {
      if (kart.starT > 0 || kart.missileT > 0) return;
      if (hitKart(race, kart, null, 'obstacle')) emit(race, 'obstacleHit', kart);
    }
  });
}
function updateProjectiles(race, dt) {
  race.projectiles = race.projectiles.filter(function (pr) {
    pr.life -= dt;
    if (pr.life <= 0) return false;
    if (pr.kind === 'redShell' && pr.target && !pr.target.finished) {
      var want = Math.atan2(pr.target.y - pr.y, pr.target.x - pr.x);
      var cur = Math.atan2(pr.vy, pr.vx);
      var turn = NK.clamp(NK.angDiff(want, cur), -3.4 * dt, 3.4 * dt);
      var sp = Math.hypot(pr.vx, pr.vy);
      pr.vx = Math.cos(cur + turn) * sp; pr.vy = Math.sin(cur + turn) * sp;
    }
    pr.x += pr.vx * dt; pr.y += pr.vy * dt;
    /* bounce off the track boundary */
    if (race.track) {
      var near = NK.nearestIdx(race.track, pr.x, pr.y, pr.idx);
      pr.idx = near.idx;
      if (near.dist > race.track.width / 2 + 60) {
        var p = race.track.pts[pr.idx];
        var nx = (pr.x - p.x) / (near.dist || 1), ny = (pr.y - p.y) / (near.dist || 1);
        var vn = pr.vx * nx + pr.vy * ny;
        if (vn > 0) {
          pr.vx -= 2 * vn * nx; pr.vy -= 2 * vn * ny; pr.bounces++;
          if (pr.bounces > 6) return false;
        }
      }
    } else if (Math.hypot(pr.x, pr.y) > race.arena.radius) {
      var m = Math.hypot(pr.x, pr.y), ax = pr.x / m, ay = pr.y / m;
      var avn = pr.vx * ax + pr.vy * ay;
      pr.vx -= 2 * avn * ax; pr.vy -= 2 * avn * ay;
    }
    for (var i = 0; i < race.karts.length; i++) {
      var kart = race.karts[i];
      if (kart === pr.owner && pr.life > 8.4) continue;
      if (Math.hypot(kart.x - pr.x, kart.y - pr.y) < 30) {
        if (hitKart(race, kart, pr.owner, pr.kind)) return false;
      }
    }
    return true;
  });
  race.traps = race.traps.filter(function (tr) {
    tr.life -= dt; tr.armT -= dt;
    if (tr.life <= 0) return false;
    for (var i = 0; i < race.karts.length; i++) {
      var kart = race.karts[i];
      if (tr.armT > 0 && kart === tr.owner) continue;
      if (Math.hypot(kart.x - tr.x, kart.y - tr.y) < 28) {
        if (hitKart(race, kart, tr.owner, 'banana')) return false;
      }
    }
    return true;
  });
}
function updateRanks(race) {
  var sorted = race.karts.slice().sort(function (a, b) {
    if (race.mode === 'balloon')
      return (b.popped - a.popped) || (a.lost - b.lost);
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    if (a.eliminated && b.eliminated) return b.elimOrder - a.elimOrder;
    if (a.eliminated) return 1;
    if (b.eliminated) return -1;
    return b.prog - a.prog;
  });
  sorted.forEach(function (kart, i) {
    kart.prevRank = kart.rank; kart.rank = i + 1;
  });
  race.standingsNow = sorted;
  return sorted;
}
NK.raceStandings = updateRanks;
function checkElimination(race) {
  if (race.mode !== 'elimination') return;
  var alive = race.karts.filter(function (k) { return !k.eliminated; });
  var leaderLap = Math.max.apply(null, alive.map(function (k) { return k.lap; }));
  if (leaderLap > race.elimLap && alive.length > 2) {
    race.elimLap = leaderLap;
    var sorted = updateRanks(race);
    var victims = sorted.filter(function (k) { return !k.eliminated; }).slice(-2);
    victims.forEach(function (v) {
      v.eliminated = true; v.elimOrder = ++race.elimCount;
      emit(race, 'eliminated', v);
    });
    alive = race.karts.filter(function (k) { return !k.eliminated; });
    if (race.player.eliminated || alive.length <= 1) endRace(race);
  }
}
function endRace(race) {
  if (race.finished) return;
  race.finished = true; race.state = 'finished';
  updateRanks(race);
  emit(race, 'raceEnd', race.player);
}
NK.endRace = endRace;
/* Main step. playerInput: {throttle, steer, drift, item}. */
NK.stepRace = function (race, playerInput, dt) {
  var sub = 2, sdt = dt / sub;
  for (var s = 0; s < sub; s++) stepOnce(race, playerInput, sdt);
};
function stepOnce(race, playerInput, dt) {
  if (race.state === 'countdown') {
    race.countdown -= dt;
    var p = race.player;
    if (playerInput.throttle > 0) p.throttleHeld += dt; else p.throttleHeld = 0;
    race.karts.forEach(function (k) {
      if (!k.isPlayer && race.rand() < dt * 2) k.throttleHeld += dt;
    });
    if (race.countdown <= 0) {
      race.state = 'racing'; race.time = 0;
      race.karts.forEach(function (k) {
        k.lapStart = 0;
        var held = k.isPlayer ? p.throttleHeld : k.throttleHeld;
        if (held > 0.85) { k.stallT = 1.6; emit(race, 'falseStart', k); }
        else if (held > 0.08) {
          k.boostT = 1.3; k.boostPow = 1.42; k.perfectStart = true;
          emit(race, 'perfectStart', k);
        }
      });
      emit(race, 'go', race.player);
    }
    return;
  }
  if (race.state !== 'racing') return;
  race.time += dt;
  /* moving obstacles patrol across the road */
  if (race.track) race.track.obstacles.forEach(function (o) {
    var pt = race.track.pts[o.idx];
    var lat = Math.sin(race.time * o.speed + o.phase) * race.track.width * 0.34;
    o.x = pt.x + pt.nx * lat; o.y = pt.y + pt.ny * lat;
  });
  var boxes = race.arena ? race.arena.boxes : race.track.boxes;
  boxes.forEach(function (b) {
    if (!b.active) { b.timer -= dt; if (b.timer <= 0) b.active = true; }
  });
  race.karts.forEach(function (kart) {
    var input = kart.isPlayer ? playerInput : aiInput(race, kart, dt);
    if (kart.finished) input = aiInput(race, kart, dt); /* victory lap */
    stepKart(race, kart, input, dt);
    if (race.arena) {
      var d = Math.hypot(kart.x, kart.y);
      if (d > race.arena.radius - 24) {
        var nx = kart.x / d, ny = kart.y / d;
        kart.x = nx * (race.arena.radius - 24); kart.y = ny * (race.arena.radius - 24);
        var vn = kart.vx * nx + kart.vy * ny;
        if (vn > 0) { kart.vx -= 1.7 * vn * nx; kart.vy -= 1.7 * vn * ny; }
      }
    }
    updateProgress(race, kart);
    updatePickups(race, kart, dt);
  });
  collideKarts(race);
  updateProjectiles(race, dt);
  updateRanks(race);
  checkElimination(race);
  if (race.mode === 'balloon') {
    race.battleT -= dt;
    if (race.battleT <= 0) endRace(race);
  }
  if (race.mode === 'timeTrial') {
    race.recordT += dt;
    if (race.recordT >= 0.15) {
      race.recordT = 0;
      var pl = race.player;
      race.record.push([+race.time.toFixed(2), Math.round(pl.x), Math.round(pl.y),
        +pl.a.toFixed(2)]);
    }
    if (race.player.finished) endRace(race);
  }
  if ((race.mode === 'gp' || race.mode === 'single' || race.mode === 'daily') &&
      race.player.finished) {
    /* let AI finish times settle briefly, then close */
    race.settleT = (race.settleT || 0) + dt;
    var allDone = race.karts.every(function (k) { return k.finished; });
    if (allDone || race.settleT > 6) {
      race.karts.forEach(function (k) {
        if (!k.finished) { k.finished = true; k.finishTime = race.time + (race.laps * N - k.prog) / 320; }
      });
      endRace(race);
    }
  }
  if (race.mode === 'tutorial' && race.gate < race.gates.length) {
    var g = race.gates[race.gate];
    if (Math.hypot(g.x - race.player.x, g.y - race.player.y) < 90) {
      race.gate++; emit(race, 'gate', race.player, { gate: race.gate });
      if (race.gate >= race.gates.length) endRace(race);
    }
  }
  if (race.mode === 'elimination') {
    var alive = race.karts.filter(function (k) { return !k.eliminated; });
    if (alive.length <= 1 || race.player.finished) endRace(race);
  }
}
/* Headless helper: run a race with an autopilot player (the AI brain
   drives the player's kart) — used by the built-in self-test. */
NK.autopilotInput = function (race) {
  var fake = race.player;
  var saved = fake.ai;
  if (!fake.ai) fake.ai = { personality: 'drifter', lateral: 0, skill: 1, aggression: .5 };
  var input = aiInput(race, fake, 1 / 60);
  fake.ai = saved;
  return input;
};
})();
