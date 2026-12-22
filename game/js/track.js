'use strict';
/* Track generation: closed Catmull-Rom splines from seeded control
   points, 720 centreline samples; boxes/coins/pads/ramps/glide/
   shortcut/obstacles/decor placed by lap fraction. Mirror flips x. */
(function () {
var N = 720; /* centreline samples per lap */
NK.TRACK_N = N;

function controlPoints(def, rand) {
  var pts = [], count = 14;
  var phase1 = rand() * Math.PI * 2, phase2 = rand() * Math.PI * 2;
  var base = 1050;
  for (var i = 0; i < count; i++) {
    var t = (i / count) * Math.PI * 2;
    var r = base * (def.shape[0]
      + def.shape[1] * Math.sin(def.shape[2] * t + phase1)
      + def.shape[3] * Math.sin(def.shape[4] * t + phase2)
      + def.shape[5] * Math.sin(9 * t + phase1 * 2));
    pts.push({ x: Math.cos(t) * r * def.elong, y: Math.sin(t) * r });
  }
  return pts;
}
function catmull(p0, p1, p2, p3, t) {
  var t2 = t * t, t3 = t2 * t;
  return {
    x: 0.5 * ((2 * p1.x) + (-p0.x + p2.x) * t +
      (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
      (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    y: 0.5 * ((2 * p1.y) + (-p0.y + p2.y) * t +
      (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
      (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3)
  };
}
NK.buildTrack = function (def, mirror) {
  var rand = NK.rng(def.seed);
  var ctrl = controlPoints(def, rand);
  var pts = [];
  var per = N / ctrl.length;
  for (var i = 0; i < ctrl.length; i++) {
    var p0 = ctrl[(i + ctrl.length - 1) % ctrl.length], p1 = ctrl[i];
    var p2 = ctrl[(i + 1) % ctrl.length], p3 = ctrl[(i + 2) % ctrl.length];
    for (var j = 0; j < per; j++) pts.push(catmull(p0, p1, p2, p3, j / per));
  }
  if (mirror) pts.forEach(function (p) { p.x = -p.x; });
  /* tangents, normals, curvature, cumulative length */
  var length = 0;
  for (var k = 0; k < N; k++) {
    var a = pts[k], b = pts[(k + 1) % N], c = pts[(k + N - 1) % N];
    var dx = b.x - c.x, dy = b.y - c.y, m = Math.hypot(dx, dy) || 1;
    a.tx = dx / m; a.ty = dy / m; a.nx = -a.ty; a.ny = a.tx;
    a.ang = Math.atan2(a.ty, a.tx);
    var seg = Math.hypot(b.x - a.x, b.y - a.y);
    a.seg = seg; length += seg; a.dist = length;
    var ahead = pts[(k + 14) % N];
    a.curve = Math.abs(NK.angDiff(Math.atan2(ahead.y - a.y, ahead.x - a.x), a.ang));
  }
  var track = { def: def, pts: pts, length: length, width: def.width,
    mirror: !!mirror, boxes: [], coins: [], pads: [], ramps: [],
    obstacles: [], decor: [], shortcut: null, glide: null };
  placeFeatures(track, rand);
  placeDecor(track, rand);
  return track;
};
function at(track, frac, lateral) {
  var idx = ((Math.floor(frac * N) % N) + N) % N;
  var p = track.pts[idx];
  return { x: p.x + p.nx * (lateral || 0), y: p.y + p.ny * (lateral || 0),
           idx: idx, ang: p.ang };
}
NK.trackAt = at;
function placeFeatures(track, rand) {
  var f = track.def.features, i, j;
  /* item-box rows: 5 boxes across the road, respawn handled by engine */
  for (i = 0; i < f.boxes; i++) {
    var frac = 0.14 + (i / f.boxes) * 0.8 + rand() * 0.03;
    for (j = -2; j <= 2; j++) {
      var b = at(track, frac, j * track.width * 0.17);
      track.boxes.push({ x: b.x, y: b.y, idx: b.idx, active: true, timer: 0, spin: rand() * 6 });
    }
  }
  /* coin arcs, some on the racing line, some tempting off-line */
  for (i = 0; i < 7; i++) {
    var cf = 0.06 + i * 0.135 + rand() * 0.04;
    var lat = (rand() - 0.5) * track.width * 0.7;
    for (j = 0; j < 6; j++) {
      var c = at(track, cf + j * 0.004, lat + Math.sin(j) * 8);
      track.coins.push({ x: c.x, y: c.y, taken: false, spin: rand() * 6 });
    }
  }
  for (i = 0; i < f.pads; i++) {
    var pf = 0.1 + (i + 0.5) / f.pads * 0.85;
    var pad = at(track, pf, (rand() - 0.5) * track.width * 0.4);
    track.pads.push({ x: pad.x, y: pad.y, idx: pad.idx, ang: pad.ang });
  }
  for (i = 0; i < f.ramps; i++) {
    var rf = 0.22 + (i + 0.3) / Math.max(1, f.ramps) * 0.7;
    var ramp = at(track, rf, (rand() - 0.5) * track.width * 0.35);
    track.ramps.push({ x: ramp.x, y: ramp.y, idx: ramp.idx, ang: ramp.ang });
  }
  if (f.glide) {
    var g0 = at(track, 0.52, 0), g1 = at(track, 0.60, 0);
    track.glide = { from: g0.idx, to: g1.idx, x: g0.x, y: g0.y, ang: g0.ang };
  }
  if (f.shortcut) {
    /* a drivable chord cutting one corner; entry needs speed/boost */
    var s0 = at(track, 0.34, track.width * 0.3), s1 = at(track, 0.44, -track.width * 0.3);
    var mid = { x: (s0.x + s1.x) / 2, y: (s0.y + s1.y) / 2 };
    var mx = mid.x, my = mid.y, cl = Math.hypot(mx, my) || 1;
    mid.x -= mx / cl * 90; mid.y -= my / cl * 90; /* bow inward */
    track.shortcut = { a: s0, b: s1, mid: mid, width: track.width * 0.62 };
  }
  /* moving obstacles patrol across the road at fixed lap fractions */
  for (i = 0; i < 3; i++) {
    var of = 0.2 + i * 0.27 + rand() * 0.05;
    var o = at(track, of, 0);
    track.obstacles.push({ idx: o.idx, phase: rand() * 6.28,
      speed: 0.5 + rand() * 0.5, kind: f.obstacle, x: o.x, y: o.y, r: 20 });
  }
}
function placeDecor(track, rand) {
  /* decorations sit outside the road ribbon, denser on the outside */
  for (var i = 0; i < 150; i++) {
    var frac = rand();
    var side = rand() < 0.72 ? 1 : -1;
    var lat = side * (track.width * (0.75 + rand() * 1.7));
    var p = at(track, frac, lat);
    track.decor.push({ x: p.x, y: p.y, kind: track.def.theme.decor,
      s: 0.7 + rand() * 0.9, phase: rand() * 6.28, hue: rand() });
  }
  /* start gantry + grandstand markers */
  var s = at(track, 0, 0);
  track.start = s;
}
/* Nearest centreline sample near a hint index (window search keeps
   progress stable and cheap at 60fps x 12 karts). */
NK.nearestIdx = function (track, x, y, hint) {
  var best = hint, bestD = Infinity;
  for (var d = -46; d <= 46; d++) {
    var idx = ((hint + d) % N + N) % N;
    var p = track.pts[idx];
    var dd = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
    if (dd < bestD) { bestD = dd; best = idx; }
  }
  return { idx: best, dist: Math.sqrt(bestD) };
};
NK.fullNearestIdx = function (track, x, y) {
  var best = 0, bestD = Infinity;
  for (var i = 0; i < N; i += 4) {
    var p = track.pts[i];
    var dd = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
    if (dd < bestD) { bestD = dd; best = i; }
  }
  return NK.nearestIdx(track, x, y, best);
};
/* Distance to the shortcut chord (two segments through the bowed mid). */
NK.shortcutDist = function (track, x, y) {
  var s = track.shortcut;
  if (!s) return Infinity;
  return Math.min(segDist(x, y, s.a, s.mid), segDist(x, y, s.mid, s.b));
};
function segDist(px, py, a, b) {
  var dx = b.x - a.x, dy = b.y - a.y;
  var t = NK.clamp(((px - a.x) * dx + (py - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(px - (a.x + dx * t), py - (a.y + dy * t));
}
/* Surface query: 'road' | 'shortcut' | off-road surface name. */
NK.surfaceAt = function (track, x, y, hint) {
  var near = NK.nearestIdx(track, x, y, hint || 0);
  if (near.dist <= track.width / 2) return { kind: 'road', idx: near.idx, dist: near.dist };
  if (NK.shortcutDist(track, x, y) <= track.shortcut.width / 2)
    return { kind: 'shortcut', idx: near.idx, dist: near.dist };
  return { kind: track.def.surface, idx: near.idx, dist: near.dist };
};
/* Balloon-battle arena: a round plaza with item boxes and coins. */
NK.buildArena = function (def) {
  var rand = NK.rng(def.seed + 77);
  var arena = { def: def, radius: 620, boxes: [], coins: [], decor: [] };
  for (var i = 0; i < 8; i++) {
    var a = (i / 8) * Math.PI * 2;
    arena.boxes.push({ x: Math.cos(a) * 330, y: Math.sin(a) * 330, active: true, timer: 0, spin: rand() * 6 });
    arena.boxes.push({ x: Math.cos(a + 0.4) * 130, y: Math.sin(a + 0.4) * 130, active: true, timer: 0, spin: rand() * 6 });
  }
  for (var j = 0; j < 24; j++) {
    var ca = rand() * Math.PI * 2, cr = 120 + rand() * 430;
    arena.coins.push({ x: Math.cos(ca) * cr, y: Math.sin(ca) * cr, taken: false, spin: rand() * 6 });
  }
  for (var k = 0; k < 90; k++) {
    var da = rand() * Math.PI * 2, dr = arena.radius + 60 + rand() * 420;
    arena.decor.push({ x: Math.cos(da) * dr, y: Math.sin(da) * dr,
      kind: def.theme.decor, s: 0.7 + rand(), phase: rand() * 6.28, hue: rand() });
  }
  return arena;
};
})();
