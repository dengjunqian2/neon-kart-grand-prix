'use strict';
/* Canvas rendering: 2.5D world, procedural karts/drivers, items,
   particles and the full race HUD. Every pixel is drawn in code. */
(function () {
NK.fx = []; /* particles {x,y,vx,vy,life,max,color,size,grav} */
NK.spawnFx = function (x, y, n, color, speed, size, life) {
  for (var i = 0; i < n; i++) {
    var a = Math.random() * Math.PI * 2, v = (0.3 + Math.random() * 0.7) * speed;
    NK.fx.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: life * (0.6 + Math.random() * 0.7), max: life, color: color,
      size: size * (0.6 + Math.random() * 0.8) });
  }
  if (NK.fx.length > 900) NK.fx.splice(0, NK.fx.length - 900);
};
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
NK.rr = rr;
NK.font = function (size, weight) {
  return (weight || 700) + ' ' + size + 'px "Segoe UI","PingFang SC","Microsoft YaHei",sans-serif';
};
function text(ctx, s, x, y, size, color, align, weight) {
  ctx.font = NK.font(size, weight); ctx.textAlign = align || 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(3, size / 7); ctx.strokeStyle = 'rgba(10,4,32,.85)';
  ctx.strokeText(s, x, y); ctx.fillStyle = color || '#fff'; ctx.fillText(s, x, y);
}
NK.text = text;

function drawGround(ctx, race, cam, W, H) {
  var th = race.def.theme;
  ctx.fillStyle = th.ground; ctx.fillRect(0, 0, W, H);
  /* diamond checker in world space, only the visible patch */
  var step = 150;
  var x0 = Math.floor((cam.x - W / cam.zoom / 2) / step) * step;
  var y0 = Math.floor((cam.y - H / cam.zoom / 2) / step) * step;
  ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
  ctx.fillStyle = th.ground2;
  for (var x = x0; x < cam.x + W / cam.zoom / 2 + step; x += step)
    for (var y = y0; y < cam.y + H / cam.zoom / 2 + step; y += step)
      if (((x / step + y / step) & 1) === 0) ctx.fillRect(x, y, step, step);
  ctx.restore();
}
function ribbon(ctx, pts, width, color, dash) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (var i = 1; i < pts.length; i += 3) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.lineWidth = width; ctx.strokeStyle = color;
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  if (dash) ctx.setLineDash(dash);
  ctx.stroke(); ctx.setLineDash([]);
}
function drawTrack(ctx, race, time) {
  var track = race.track, th = race.def.theme;
  if (track.shortcut) {
    ctx.beginPath();
    ctx.moveTo(track.shortcut.a.x, track.shortcut.a.y);
    ctx.quadraticCurveTo(track.shortcut.mid.x, track.shortcut.mid.y,
      track.shortcut.b.x, track.shortcut.b.y);
    ctx.lineWidth = track.shortcut.width; ctx.strokeStyle = '#8a6d4b';
    ctx.lineCap = 'round'; ctx.stroke();
    ctx.lineWidth = track.shortcut.width - 14; ctx.strokeStyle = '#a5825a'; ctx.stroke();
  }
  ribbon(ctx, track.pts, track.width + 26, th.edge);
  ribbon(ctx, track.pts, track.width + 14, '#f5f5f5', [46, 46]);
  ribbon(ctx, track.pts, track.width, th.road);
  ribbon(ctx, track.pts, 5, 'rgba(255,255,255,.55)', [34, 44]);
  /* start/finish checker band */
  var s = track.pts[0];
  ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.ang);
  var cell = track.width / 8;
  for (var r = 0; r < 2; r++) for (var c = 0; c < 8; c++) {
    ctx.fillStyle = (r + c) % 2 ? '#111' : '#fff';
    ctx.fillRect(-cell / 2 + r * cell / 2, -track.width / 2 + c * cell, cell / 2, cell);
  }
  ctx.restore();
  /* gantry */
  ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.ang);
  ctx.fillStyle = '#263238';
  ctx.fillRect(-8, -track.width / 2 - 34, 16, 30);
  ctx.fillRect(-8, track.width / 2 + 4, 16, 30);
  ctx.fillStyle = th.edge;
  rr(ctx, -13, -track.width / 2 - 40, 26, track.width + 80, 10); ctx.globalAlpha = .18; ctx.fill();
  ctx.globalAlpha = 1; ctx.restore();
  if (track.glide) {
    ctx.beginPath();
    for (var gi = track.glide.from; gi !== track.glide.to; gi = (gi + 4) % NK.TRACK_N) {
      var gp = track.pts[gi];
      if (gi === track.glide.from) ctx.moveTo(gp.x, gp.y); else ctx.lineTo(gp.x, gp.y);
    }
    ctx.lineWidth = track.width * 0.8;
    ctx.strokeStyle = 'rgba(128,222,255,.30)'; ctx.stroke();
  }
  track.pads.forEach(function (pad) {
    ctx.save(); ctx.translate(pad.x, pad.y); ctx.rotate(pad.ang);
    var pulse = 0.65 + Math.sin(time * 6 + pad.idx) * 0.35;
    ctx.fillStyle = 'rgba(0,229,255,' + (0.35 + pulse * 0.4) + ')';
    rr(ctx, -30, -34, 60, 68, 10); ctx.fill();
    ctx.fillStyle = '#e0f7fa';
    for (var i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(-16 + i * 16, -22); ctx.lineTo(2 + i * 16, 0);
      ctx.lineTo(-16 + i * 16, 22); ctx.lineTo(-6 + i * 16, 0);
      ctx.closePath(); ctx.globalAlpha = pulse; ctx.fill(); ctx.globalAlpha = 1;
    }
    ctx.restore();
  });
  track.ramps.forEach(function (ramp) {
    ctx.save(); ctx.translate(ramp.x, ramp.y); ctx.rotate(ramp.ang);
    ctx.fillStyle = 'rgba(0,0,0,.35)'; rr(ctx, -26, -36, 58, 76, 8); ctx.fill();
    var grad = ctx.createLinearGradient(-28, 0, 30, 0);
    grad.addColorStop(0, '#ffb300'); grad.addColorStop(1, '#ff6f00');
    ctx.fillStyle = grad; rr(ctx, -30, -40, 60, 80, 8); ctx.fill();
    ctx.fillStyle = '#fff3e0';
    ctx.beginPath(); ctx.moveTo(6, -26); ctx.lineTo(26, 0); ctx.lineTo(6, 26);
    ctx.lineTo(6, 10); ctx.lineTo(-14, 10); ctx.lineTo(-14, -10); ctx.lineTo(6, -10);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  });
}
function drawArena(ctx, race, time) {
  var th = race.def.theme, R = race.arena.radius;
  ctx.beginPath(); ctx.arc(0, 0, R + 26, 0, 7); ctx.fillStyle = th.edge; ctx.fill();
  ctx.beginPath(); ctx.arc(0, 0, R + 12, 0, 7); ctx.fillStyle = '#f5f5f5'; ctx.fill();
  ctx.beginPath(); ctx.arc(0, 0, R, 0, 7); ctx.fillStyle = th.road; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 4;
  [0.33, 0.66].forEach(function (f) {
    ctx.beginPath(); ctx.arc(0, 0, R * f, 0, 7); ctx.stroke();
  });
  ctx.save(); ctx.rotate(time * 0.1);
  ctx.fillStyle = 'rgba(255,255,255,.12)';
  ctx.beginPath(); ctx.arc(0, 0, 70, 0, 7); ctx.fill(); ctx.restore();
}
function drawDecor(ctx, d, time) {
  ctx.save(); ctx.translate(d.x, d.y); ctx.scale(d.s, d.s);
  ctx.fillStyle = 'rgba(0,0,0,.28)';
  ctx.beginPath(); ctx.ellipse(10, 12, 30, 13, 0, 0, 7); ctx.fill();
  var bob = Math.sin(time * 2 + d.phase) * 2;
  switch (d.kind) {
    case 'lantern':
      ctx.strokeStyle = '#4a2c14'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(0, 16); ctx.lineTo(0, -34); ctx.stroke();
      var glow = ctx.createRadialGradient(0, -44 + bob, 2, 0, -44 + bob, 34);
      glow.addColorStop(0, 'rgba(255,213,79,.95)'); glow.addColorStop(1, 'rgba(255,45,149,0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, -44 + bob, 34, 0, 7); ctx.fill();
      ctx.fillStyle = d.hue > .5 ? '#ff2d95' : '#ffd740';
      ctx.beginPath(); ctx.ellipse(0, -44 + bob, 13, 17, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff8e1'; ctx.fillRect(-6, -50 + bob, 12, 4);
      break;
    case 'crane':
      ctx.fillStyle = '#ffb300'; ctx.fillRect(-6, -70, 12, 86);
      ctx.save(); ctx.rotate(Math.sin(time * .3 + d.phase) * .25);
      ctx.fillRect(-6, -76, 74, 9);
      ctx.strokeStyle = '#ffe082'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(58, -68); ctx.lineTo(58, -30 + bob * 3); ctx.stroke();
      ctx.fillStyle = '#29b6f6'; ctx.fillRect(42, -32 + bob * 3, 32, 20);
      ctx.restore(); break;
    case 'ferris':
      ctx.strokeStyle = '#ffd740'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(0, 18); ctx.lineTo(-26, -8); ctx.moveTo(0, 18);
      ctx.lineTo(26, -8); ctx.stroke();
      ctx.save(); ctx.translate(0, -34); ctx.rotate(time * .25 + d.phase);
      ctx.strokeStyle = '#ff80ab'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, 42, 0, 7); ctx.stroke();
      for (var i = 0; i < 8; i++) {
        var a = i / 8 * Math.PI * 2;
        ctx.beginPath(); ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * 42, Math.sin(a) * 42); ctx.stroke();
        ctx.fillStyle = ['#ff2d95','#00e5ff','#ffd740','#69f0ae'][i % 4];
        ctx.beginPath(); ctx.arc(Math.cos(a) * 42, Math.sin(a) * 42, 7, 0, 7); ctx.fill();
      }
      ctx.restore(); break;
    case 'palm':
      ctx.strokeStyle = '#8d6e63'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(0, 18); ctx.quadraticCurveTo(8, -16, 20, -38); ctx.stroke();
      ctx.strokeStyle = '#2e9e5b'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      for (var p = 0; p < 6; p++) {
        var pa = p / 6 * Math.PI * 2 + Math.sin(time + d.phase) * .08;
        ctx.beginPath(); ctx.moveTo(20, -38);
        ctx.quadraticCurveTo(20 + Math.cos(pa) * 26, -44 + Math.sin(pa) * 12,
          20 + Math.cos(pa) * 44, -30 + Math.sin(pa) * 24); ctx.stroke();
      }
      break;
    case 'jungle':
      ctx.fillStyle = '#5d4037'; ctx.fillRect(-5, -8, 10, 26);
      ['#1b7a43', '#27ae60', '#2ecc71'].forEach(function (c, i) {
        ctx.fillStyle = c; ctx.beginPath();
        ctx.arc((i - 1) * 16, -26 - i * 10 + bob, 26 - i * 4, 0, 7); ctx.fill();
      });
      break;
    case 'pine':
      ctx.fillStyle = '#5d4037'; ctx.fillRect(-4, 2, 8, 16);
      ['#1e6b4f', '#27855f', '#35a06f'].forEach(function (c, i) {
        ctx.fillStyle = c; ctx.beginPath();
        ctx.moveTo(0, -58 + i * 20); ctx.lineTo(24 - i * 4, -14 + i * 18);
        ctx.lineTo(-24 + i * 4, -14 + i * 18); ctx.closePath(); ctx.fill();
      });
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, -56, 7, 0, 7); ctx.fill();
      break;
    case 'cactus':
      ctx.fillStyle = '#2e9e5b';
      rr(ctx, -8, -46, 16, 62, 8); ctx.fill();
      rr(ctx, -26, -30, 12, 26, 6); ctx.fill(); rr(ctx, -26, -12, 20, 10, 5); ctx.fill();
      rr(ctx, 14, -38, 12, 30, 6); ctx.fill(); rr(ctx, 6, -16, 20, 10, 5); ctx.fill();
      ctx.fillStyle = '#ff80ab'; ctx.beginPath(); ctx.arc(0, -50, 6, 0, 7); ctx.fill();
      break;
    case 'lava':
      ctx.fillStyle = '#3e2723';
      ctx.beginPath(); ctx.moveTo(-30, 16); ctx.lineTo(-12, -30); ctx.lineTo(16, -38);
      ctx.lineTo(32, 16); ctx.closePath(); ctx.fill();
      var lg = ctx.createRadialGradient(2, -16, 2, 2, -16, 30);
      lg.addColorStop(0, 'rgba(255,160,0,' + (0.75 + Math.sin(time * 3 + d.phase) * .25) + ')');
      lg.addColorStop(1, 'rgba(255,60,0,0)');
      ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(2, -16, 30, 0, 7); ctx.fill();
      break;
    case 'crystal':
      ['#80deea', '#4dd0e1', '#b2ebf2'].forEach(function (c, i) {
        ctx.fillStyle = c; ctx.globalAlpha = .88;
        ctx.beginPath();
        var bx = (i - 1) * 15;
        ctx.moveTo(bx, 16); ctx.lineTo(bx + 8, -34 - i * 8 + bob);
        ctx.lineTo(bx + 17, 16); ctx.closePath(); ctx.fill();
      });
      ctx.globalAlpha = 1; break;
    case 'module':
      ctx.fillStyle = '#90a4ae'; rr(ctx, -30, -34, 60, 48, 8); ctx.fill();
      ctx.fillStyle = '#546e7a'; rr(ctx, -30, -34, 60, 14, 7); ctx.fill();
      ctx.fillStyle = Math.sin(time * 4 + d.phase) > 0 ? '#ff5252' : '#7f1d1d';
      ctx.beginPath(); ctx.arc(20, -42, 5, 0, 7); ctx.fill();
      ctx.fillStyle = '#b3e5fc';
      [-16, 0, 16].forEach(function (wx) { rr(ctx, wx - 6, -12, 12, 12, 3); ctx.fill(); });
      break;
    case 'moonrock':
      ctx.fillStyle = '#b0bec5';
      ctx.beginPath(); ctx.arc(0, 0, 26, 0, 7); ctx.fill();
      ctx.fillStyle = '#90a4ae';
      [[-9, -6, 7], [10, 4, 5], [2, -14, 4]].forEach(function (c) {
        ctx.beginPath(); ctx.arc(c[0], c[1], c[2], 0, 7); ctx.fill();
      });
      if (d.hue > .72) {
        ctx.strokeStyle = '#eceff1'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(0, -52); ctx.stroke();
        ctx.fillStyle = '#ff5252'; ctx.fillRect(0, -52, 22, 13);
      }
      break;
    case 'rainbow':
      ['#ff5252', '#ffb300', '#ffee58', '#69f0ae', '#40c4ff', '#b388ff']
        .forEach(function (c, i) {
          ctx.strokeStyle = c; ctx.lineWidth = 7;
          ctx.beginPath(); ctx.arc(0, 18, 46 - i * 7, Math.PI, 0); ctx.stroke();
        });
      break;
    default:
      ctx.fillStyle = '#2e9e5b'; ctx.beginPath(); ctx.arc(0, -20, 26, 0, 7); ctx.fill();
  }
  ctx.restore();
}
function drawBox(ctx, b, time) {
  if (!b.active) return;
  var bob = Math.sin(time * 3 + b.spin) * 4;
  ctx.save(); ctx.translate(b.x, b.y + bob); ctx.rotate(Math.sin(time * 2 + b.spin) * .35);
  var grad = ctx.createLinearGradient(-16, -16, 16, 16);
  grad.addColorStop(0, 'rgba(255,45,149,.92)'); grad.addColorStop(.5, 'rgba(124,77,255,.92)');
  grad.addColorStop(1, 'rgba(0,229,255,.92)');
  ctx.fillStyle = 'rgba(0,0,0,.3)'; rr(ctx, -14, -8, 32, 32, 8); ctx.fill();
  ctx.fillStyle = grad; rr(ctx, -17, -17, 34, 34, 9); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; rr(ctx, -17, -17, 34, 34, 9); ctx.stroke();
  text(ctx, '?', 0, 1, 26, '#fff');
  ctx.restore();
}
function drawCoin(ctx, c, time) {
  if (c.taken) return;
  var squish = Math.abs(Math.cos(time * 4 + c.spin));
  ctx.save(); ctx.translate(c.x, c.y);
  ctx.fillStyle = 'rgba(0,0,0,.25)';
  ctx.beginPath(); ctx.ellipse(3, 6, 11, 5, 0, 0, 7); ctx.fill();
  ctx.scale(0.25 + squish * 0.75, 1);
  ctx.fillStyle = '#ffd740'; ctx.beginPath(); ctx.arc(0, 0, 12, 0, 7); ctx.fill();
  ctx.strokeStyle = '#ff8f00'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#ff8f00'; text(ctx, '★', 0, 1, 13, '#ff8f00');
  ctx.restore();
}
function drawBanana(ctx, x, y, time) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(time * 2 + x) * .3);
  ctx.fillStyle = 'rgba(0,0,0,.3)';
  ctx.beginPath(); ctx.ellipse(3, 7, 15, 6, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = '#fdd835'; ctx.lineWidth = 8; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(0, -4, 13, 0.25, Math.PI - 0.25); ctx.stroke();
  ctx.strokeStyle = '#c17900'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, -4, 13, 0.5, Math.PI - 0.5); ctx.stroke();
  ctx.restore();
}
function drawShell(ctx, x, y, color, ang) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang || 0);
  ctx.fillStyle = 'rgba(0,0,0,.3)';
  ctx.beginPath(); ctx.ellipse(3, 7, 15, 6, 0, 0, 7); ctx.fill();
  ctx.fillStyle = color; ctx.beginPath(); ctx.arc(0, 0, 15, 0, 7); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.85)';
  ctx.beginPath(); ctx.arc(0, 0, 7, 0, 7); ctx.fill();
  ctx.fillStyle = color; ctx.beginPath(); ctx.arc(0, 0, 3.5, 0, 7); ctx.fill();
  ctx.restore();
}
function drawObstacle(ctx, o, time) {
  ctx.save(); ctx.translate(o.x, o.y);
  ctx.fillStyle = 'rgba(0,0,0,.32)';
  ctx.beginPath(); ctx.ellipse(6, 14, 26, 10, 0, 0, 7); ctx.fill();
  if (o.kind === 'snowball') {
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, 22, 0, 7); ctx.fill();
    ctx.fillStyle = '#cfd8dc'; ctx.beginPath(); ctx.arc(-7, -7, 8, 0, 7); ctx.fill();
  } else if (o.kind === 'ball') {
    var cols = ['#ff5252', '#ffd740', '#40c4ff', '#69f0ae'];
    for (var i = 0; i < 4; i++) {
      ctx.fillStyle = cols[i]; ctx.beginPath();
      ctx.moveTo(0, 0); ctx.arc(0, 0, 22, i * 1.57 + time, (i + 1) * 1.57 + time);
      ctx.closePath(); ctx.fill();
    }
  } else if (o.kind === 'crab') {
    ctx.fillStyle = '#e53935';
    ctx.beginPath(); ctx.ellipse(0, 0, 24, 16, 0, 0, 7); ctx.fill();
    [-1, 1].forEach(function (s) {
      ctx.beginPath(); ctx.arc(s * 26, -14 + Math.sin(time * 6) * 3, 10, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(s * 8, -14, 5, 0, 7); ctx.fill();
      ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(s * 8, -14, 2.5, 0, 7); ctx.fill();
      ctx.fillStyle = '#e53935';
    });
  } else if (o.kind === 'tumbleweed') {
    ctx.strokeStyle = '#a1887f'; ctx.lineWidth = 3;
    for (var t = 0; t < 7; t++) {
      ctx.beginPath(); ctx.arc(0, 0, 8 + t * 2.4, time * 2 + t, time * 2 + t + 4); ctx.stroke();
    }
  } else if (o.kind === 'cart') {
    ctx.fillStyle = '#8d6e63'; rr(ctx, -24, -16, 48, 32, 6); ctx.fill();
    ctx.fillStyle = '#ff7043'; rr(ctx, -24, -16, 48, 12, 6); ctx.fill();
    ctx.fillStyle = '#263238';
    [-15, 15].forEach(function (wx) {
      ctx.beginPath(); ctx.arc(wx, 18, 8, 0, 7); ctx.fill();
    });
    text(ctx, '🍜', 0, 2, 20, '#fff');
  } else { /* rock */
    ctx.fillStyle = '#78909c';
    ctx.beginPath(); ctx.moveTo(-24, 14); ctx.lineTo(-14, -18); ctx.lineTo(12, -24);
    ctx.lineTo(26, 10); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#90a4ae';
    ctx.beginPath(); ctx.moveTo(-14, -18); ctx.lineTo(12, -24); ctx.lineTo(6, 0);
    ctx.lineTo(-10, 2); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}
/* The kart + big-headed driver. Facing +x in local space. */
NK.drawKart = function (ctx, kart, time, opts) {
  opts = opts || {};
  var racer = NK.RACERS[kart.racer];
  var bodyDef = NK.KART_BODIES[kart.body];
  var scale = (opts.scale || 1) * (kart.shrinkT > 0 ? 0.62 : 1);
  var airLift = kart.airT > 0 ? Math.sin(Math.min(1, kart.airT) * Math.PI) * 26 : 0;
  ctx.save(); ctx.translate(kart.x, kart.y);
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.beginPath(); ctx.ellipse(6 + airLift * .4, 12 + airLift * .3,
    30 * scale, 13 * scale, 0, 0, 7); ctx.fill();
  ctx.translate(0, -airLift); ctx.rotate(kart.a); ctx.scale(scale, scale);
  if (kart.gliding || (kart.airT > 0.3 && opts.glider)) {
    ctx.fillStyle = '#80deea';
    ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(-34, -52); ctx.lineTo(-16, -54);
    ctx.lineTo(6, -8); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(-34, 52); ctx.lineTo(-16, 54);
    ctx.lineTo(6, 8); ctx.closePath(); ctx.fill();
  }
  if (kart.missileT > 0) {
    ctx.fillStyle = '#fb8c00';
    ctx.beginPath(); ctx.moveTo(44, 0); ctx.lineTo(8, -17); ctx.lineTo(-30, -13);
    ctx.lineTo(-38, 0); ctx.lineTo(-30, 13); ctx.lineTo(8, 17); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffe0b2'; ctx.beginPath(); ctx.arc(16, 0, 9, 0, 7); ctx.fill();
  }
  /* wheels */
  ctx.fillStyle = '#212121';
  [[16, -19], [16, 19], [-17, -20], [-17, 20]].forEach(function (w) {
    rr(ctx, w[0] - 8, w[1] - 6, 16, 12, 5); ctx.fill();
    ctx.fillStyle = '#bdbdbd'; ctx.beginPath(); ctx.arc(w[0], w[1], 3.4, 0, 7); ctx.fill();
    ctx.fillStyle = '#212121';
  });
  /* body */
  var bodyColor = kart.starT > 0
    ? 'hsl(' + ((time * 360) % 360) + ',95%,60%)' : bodyDef.color;
  ctx.fillStyle = bodyColor;
  rr(ctx, -26, -17, 52, 34, 13); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.35)'; rr(ctx, -26, -17, 52, 12, 10); ctx.fill();
  ctx.fillStyle = racer.suit;
  ctx.beginPath(); ctx.moveTo(26, 0); ctx.lineTo(8, -11); ctx.lineTo(8, 11);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#37474f'; rr(ctx, -30, -15, 9, 30, 4); ctx.fill(); /* spoiler */
  ctx.fillStyle = racer.suit; rr(ctx, -32, -17, 7, 34, 3); ctx.fill();
  /* exhaust flames when boosting */
  if (kart.boostT > 0 || kart.missileT > 0) {
    var fl = 16 + Math.random() * 16;
    var fg = ctx.createLinearGradient(-30, 0, -30 - fl, 0);
    fg.addColorStop(0, '#fff59d'); fg.addColorStop(.5, '#ff9100');
    fg.addColorStop(1, 'rgba(255,61,0,0)');
    ctx.fillStyle = fg;
    [-8, 8].forEach(function (ey) {
      ctx.beginPath(); ctx.moveTo(-30, ey - 5); ctx.lineTo(-30 - fl, ey);
      ctx.lineTo(-30, ey + 5); ctx.closePath(); ctx.fill();
    });
  }
  /* driver: suit torso + big head with species features */
  ctx.fillStyle = racer.suit; ctx.beginPath(); ctx.arc(-4, 0, 13, 0, 7); ctx.fill();
  ctx.fillStyle = racer.skin; ctx.beginPath(); ctx.arc(2, 0, 14, 0, 7); ctx.fill();
  ctx.fillStyle = racer.hair;
  ctx.beginPath(); ctx.arc(-3, 0, 13, Math.PI * .55, Math.PI * 1.45); ctx.fill();
  if (racer.kind === 'cat' || racer.kind === 'fox') {
    [-1, 1].forEach(function (s) {
      ctx.fillStyle = racer.hair; ctx.beginPath();
      ctx.moveTo(-6, s * 10); ctx.lineTo(-14, s * 20); ctx.lineTo(3, s * 13);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffc4d6'; ctx.beginPath();
      ctx.moveTo(-5, s * 11); ctx.lineTo(-10, s * 16); ctx.lineTo(1, s * 12);
      ctx.closePath(); ctx.fill();
    });
  } else if (racer.kind === 'rabbit') {
    [-1, 1].forEach(function (s) {
      ctx.fillStyle = racer.hair;
      ctx.save(); ctx.translate(-8, s * 7); ctx.rotate(s * .5);
      ctx.beginPath(); ctx.ellipse(-12, 0, 15, 5.5, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffc4d6';
      ctx.beginPath(); ctx.ellipse(-12, 0, 9, 2.6, 0, 0, 7); ctx.fill();
      ctx.restore();
    });
  } else if (racer.kind === 'bear') {
    [-1, 1].forEach(function (s) {
      ctx.fillStyle = racer.hair; ctx.beginPath();
      ctx.arc(-8, s * 11, 6.5, 0, 7); ctx.fill();
      ctx.fillStyle = '#d7a97c'; ctx.beginPath();
      ctx.arc(-8, s * 11, 3.2, 0, 7); ctx.fill();
    });
  } else if (racer.kind === 'ox') {
    [-1, 1].forEach(function (s) {
      ctx.strokeStyle = '#efebe9'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-4, s * 12);
      ctx.quadraticCurveTo(-12, s * 22, -4, s * 26); ctx.stroke();
    });
  } else if (racer.kind === 'alien') {
    ctx.strokeStyle = racer.hair; ctx.lineWidth = 3;
    [-1, 1].forEach(function (s) {
      ctx.beginPath(); ctx.moveTo(-2, s * 8); ctx.lineTo(-10, s * 18); ctx.stroke();
      ctx.fillStyle = '#69f0ae'; ctx.beginPath();
      ctx.arc(-10, s * 18, 4, 0, 7); ctx.fill();
    });
  } else if (racer.kind === 'ghost') {
    ctx.globalAlpha = .75;
    ctx.fillStyle = '#eceff1'; ctx.beginPath(); ctx.arc(2, 0, 15, 0, 7); ctx.fill();
    ctx.globalAlpha = 1;
  } else if (racer.kind === 'monkey') {
    [-1, 1].forEach(function (s) {
      ctx.fillStyle = racer.skin; ctx.beginPath();
      ctx.arc(-4, s * 14, 6, 0, 7); ctx.fill();
    });
  }
  /* face */
  ctx.fillStyle = '#263238';
  ctx.beginPath(); ctx.arc(9, -5, 2.2, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(9, 5, 2.2, 0, 7); ctx.fill();
  ctx.strokeStyle = '#263238'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(11, 0, 4, -0.9, 0.9); ctx.stroke();
  ctx.fillStyle = 'rgba(255,138,171,.8)';
  ctx.beginPath(); ctx.arc(6, -10, 3.4, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(6, 10, 3.4, 0, 7); ctx.fill();
  ctx.restore();
  /* trailing held item (defence) */
  if (kart.item && ['banana','tripleBanana','greenShell','redShell'].indexOf(kart.item) >= 0) {
    var tx = kart.x - Math.cos(kart.a) * 42, ty = kart.y - Math.sin(kart.a) * 42;
    if (kart.item.indexOf('anana') >= 0) drawBanana(ctx, tx, ty, time);
    else drawShell(ctx, tx, ty, kart.item === 'redShell' ? '#e53935' : '#43a047', kart.a);
  }
  if (kart.starT > 0) {
    ctx.save(); ctx.translate(kart.x, kart.y - airLift);
    ctx.strokeStyle = 'hsl(' + ((time * 360) % 360) + ',95%,65%)';
    ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, 40, time * 4, time * 4 + 4.4); ctx.stroke();
    ctx.restore();
  }
  if (kart.magnetT > 0) {
    ctx.save(); ctx.translate(kart.x, kart.y);
    ctx.strokeStyle = 'rgba(171,71,188,.55)'; ctx.lineWidth = 3;
    ctx.setLineDash([8, 10]); ctx.beginPath();
    ctx.arc(0, 0, 64 + Math.sin(time * 5) * 8, 0, 7); ctx.stroke();
    ctx.restore();
  }
  if (race2Balloons(kart)) drawBalloons(ctx, kart, time);
};
function race2Balloons(kart) { return kart.showBalloons; }
function drawBalloons(ctx, kart, time) {
  var cols = ['#ff5252', '#40c4ff', '#ffd740'];
  for (var i = 0; i < kart.balloons; i++) {
    var a = -0.7 + i * 0.7 + Math.sin(time * 3 + i) * .12;
    var bx = kart.x + Math.sin(a) * 30, by = kart.y - 52 - Math.cos(a) * 12;
    ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(kart.x, kart.y - 14); ctx.lineTo(bx, by + 14); ctx.stroke();
    ctx.fillStyle = cols[i % 3];
    ctx.beginPath(); ctx.ellipse(bx, by, 13, 16, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    ctx.beginPath(); ctx.ellipse(bx - 4, by - 6, 4, 6, -.5, 0, 7); ctx.fill();
  }
}
NK.drawWorld = function (ctx, race, cam, W, H, time) {
  drawGround(ctx, race, cam, W, H);
  ctx.save();
  ctx.translate(W / 2, H / 2); ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
  if (race.track) drawTrack(ctx, race, time); else drawArena(ctx, race, time);
  var decor = race.track ? race.track.decor : race.arena.decor;
  var viewR = Math.max(W, H) / cam.zoom * 0.75;
  decor.forEach(function (d) {
    if (Math.abs(d.x - cam.x) < viewR && Math.abs(d.y - cam.y) < viewR)
      drawDecor(ctx, d, time);
  });
  var boxes = race.arena ? race.arena.boxes : race.track.boxes;
  var coins = race.arena ? race.arena.coins : race.track.coins;
  coins.forEach(function (c) { drawCoin(ctx, c, time); });
  boxes.forEach(function (b) { drawBox(ctx, b, time); });
  if (race.track) race.track.obstacles.forEach(function (o) { drawObstacle(ctx, o, time); });
  race.traps.forEach(function (tr) { drawBanana(ctx, tr.x, tr.y, time); });
  if (race.mode === 'tutorial') {
    race.gates.forEach(function (g, i) {
      if (i < race.gate) return;
      ctx.save(); ctx.translate(g.x, g.y);
      var active = i === race.gate;
      ctx.strokeStyle = active ? '#ffd740' : 'rgba(255,255,255,.4)';
      ctx.lineWidth = active ? 7 : 4;
      ctx.beginPath(); ctx.arc(0, 0, 62 + Math.sin(time * 4) * 6, 0, 7); ctx.stroke();
      text(ctx, String(i + 1), 0, -84, 30, active ? '#ffd740' : '#fff');
      ctx.restore();
    });
  }
  /* ghost replay kart */
  if (race.ghostSamples && race.state === 'racing') {
    var gs = ghostAt(race.ghostSamples, race.time);
    if (gs) {
      ctx.globalAlpha = 0.42;
      NK.drawKart(ctx, { racer: race.player.racer, body: race.player.body,
        x: gs[1], y: gs[2], a: gs[3], shrinkT: 0, airT: 0, boostT: 0,
        starT: 0, magnetT: 0, missileT: 0, item: null, balloons: 0 }, time, {});
      ctx.globalAlpha = 1;
    }
  }
  race.projectiles.forEach(function (pr) {
    drawShell(ctx, pr.x, pr.y, pr.kind === 'redShell' ? '#e53935' : '#43a047',
      Math.atan2(pr.vy, pr.vx));
  });
  var sorted = race.karts.slice().sort(function (a, b) { return a.y - b.y; });
  sorted.forEach(function (kart) {
    if (kart.eliminated || kart.respawnT > 0) return;
    NK.drawKart(ctx, kart, time, { glider: true });
    if (kart.isPlayer) {
      ctx.save(); ctx.translate(kart.x, kart.y - 58 + Math.sin(time * 5) * 4);
      ctx.fillStyle = '#ffd740';
      ctx.beginPath(); ctx.moveTo(0, 12); ctx.lineTo(-10, -4); ctx.lineTo(10, -4);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  });
  /* particles */
  NK.fx = NK.fx.filter(function (p) { return p.life > 0; });
  NK.fx.forEach(function (p) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 7); ctx.fill();
  });
  ctx.globalAlpha = 1;
  ctx.restore();
};
function ghostAt(samples, t) {
  if (!samples.length || t < samples[0][0]) return null;
  var lo = 0, hi = samples.length - 1;
  while (lo < hi) {
    var mid = (lo + hi + 1) >> 1;
    if (samples[mid][0] <= t) lo = mid; else hi = mid - 1;
  }
  return samples[lo];
}
NK.stepFx = function (dt) {
  NK.fx.forEach(function (p) {
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx *= 0.92; p.vy *= 0.92; p.vy += 60 * dt;
  });
};
/* HUD */
NK.drawHUD = function (ctx, race, W, H, time, msg) {
  var p = race.player;
  /* position + lap, top-left */
  ctx.save();
  ctx.fillStyle = 'rgba(12,6,38,.62)'; rr(ctx, 18, 16, 196, 108, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(255,45,149,.8)'; ctx.lineWidth = 3;
  rr(ctx, 18, 16, 196, 108, 16); ctx.stroke();
  var posLabel = race.mode === 'balloon' || race.karts.length > 1
    ? p.rank + ' / ' + race.karts.length : '—';
  text(ctx, posLabel, 116, 56, 52, '#ffd740');
  var sub = race.mode === 'balloon'
    ? NK.T('popped') + ' ' + p.popped + ' · ' + NK.T('balloonsLeft') + ' ' + p.balloons
    : race.mode === 'elimination'
      ? NK.T('lap') + ' ' + Math.min(p.lap, race.laps) + '/' + race.laps + ' · ' +
        race.karts.filter(function (k) { return !k.eliminated; }).length + ' 🏁'
      : NK.T('lap') + ' ' + Math.min(Math.max(p.lap, 1), race.laps) + ' / ' + race.laps;
  text(ctx, sub, 116, 102, 21, '#fff');
  ctx.restore();
  /* timer top-centre */
  ctx.fillStyle = 'rgba(12,6,38,.62)'; rr(ctx, W / 2 - 108, 16, 216, 54, 14); ctx.fill();
  var clock = race.mode === 'balloon' ? Math.max(0, race.battleT) : race.time;
  text(ctx, '⏱ ' + NK.fmtTime(clock), W / 2, 44, 30, '#fff');
  if (race.mode === 'timeTrial' && race.ghostSamples)
    text(ctx, NK.T('versusGhost'), W / 2, 88, 17, '#80deea');
  /* standings, top-right */
  if (race.karts.length > 1) {
    var rows = race.standingsNow || race.karts;
    ctx.fillStyle = 'rgba(12,6,38,.55)';
    rr(ctx, W - 216, 16, 198, 26 + rows.length * 24, 14); ctx.fill();
    rows.forEach(function (kart, i) {
      var y = 42 + i * 24;
      var racer = NK.RACERS[kart.racer];
      ctx.fillStyle = racer.suit;
      ctx.beginPath(); ctx.arc(W - 192, y, 8, 0, 7); ctx.fill();
      var label = (i + 1) + '. ' + NK.L(racer.name) +
        (kart.eliminated ? ' ✕' : kart.finished ? ' 🏁' : '');
      text(ctx, label, W - 176, y, 17, kart.isPlayer ? '#ffd740' : '#e8e4ff', 'left',
        kart.isPlayer ? 800 : 600);
    });
  }
  /* minimap bottom-left */
  drawMinimap(ctx, race, 24, H - 216, 168, 168);
  /* coins under minimap */
  text(ctx, '🪙 × ' + p.coins, 34, H - 24, 22, '#ffd740', 'left');
  /* item slot bottom-centre-left */
  ctx.fillStyle = 'rgba(12,6,38,.66)'; rr(ctx, 216, H - 118, 92, 92, 16); ctx.fill();
  ctx.strokeStyle = p.item ? '#ffd740' : 'rgba(255,255,255,.4)'; ctx.lineWidth = 4;
  rr(ctx, 216, H - 118, 92, 92, 16); ctx.stroke();
  if (p.roulette > 0) {
    var spinItem = NK.ITEMS[((time * 14) | 0) % NK.ITEMS.length];
    text(ctx, spinItem.icon, 262, H - 72, 48, '#fff');
  } else if (p.item) {
    text(ctx, NK.itemById(p.item).icon, 262, H - 78, 48, '#fff');
    text(ctx, NK.L(NK.itemById(p.item).name) +
      (p.itemCount > 1 ? ' ×' + p.itemCount : ''), 262, H - 40, 15, '#ffd740');
  } else {
    text(ctx, '—', 262, H - 72, 34, 'rgba(255,255,255,.5)');
  }
  /* speedometer bottom-right */
  drawSpeedo(ctx, p, W - 118, H - 108, 86);
  /* centre message */
  if (msg && msg.until > time) {
    var alpha = NK.clamp((msg.until - time) / 0.4, 0, 1);
    ctx.globalAlpha = alpha;
    text(ctx, msg.text, W / 2, 150, 40, msg.color || '#ffd740');
    ctx.globalAlpha = 1;
  }
  if (NK.save.keyHints && race.state === 'racing' && race.time < 6)
    text(ctx, NK.T('controlsLine'), W / 2, H - 22, 17, 'rgba(255,255,255,.85)');
};
function drawMinimap(ctx, race, x, y, w, h) {
  ctx.fillStyle = 'rgba(12,6,38,.6)'; rr(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(0,229,255,.7)'; ctx.lineWidth = 2.5;
  rr(ctx, x, y, w, h, 16); ctx.stroke();
  if (race.arena) {
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, w * 0.42, 0, 7); ctx.stroke();
    race.karts.forEach(function (kart) {
      var mx = x + w / 2 + kart.x / race.arena.radius * w * 0.42;
      var my = y + h / 2 + kart.y / race.arena.radius * h * 0.42;
      ctx.fillStyle = kart.isPlayer ? '#ffd740' : NK.RACERS[kart.racer].suit;
      ctx.beginPath(); ctx.arc(mx, my, kart.isPlayer ? 5 : 3.6, 0, 7); ctx.fill();
    });
    return;
  }
  if (!race._mini) {
    var pts = race.track.pts, minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
    pts.forEach(function (p) {
      minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
    });
    race._mini = { minX: minX, minY: minY,
      scale: Math.min((w - 24) / (maxX - minX), (h - 24) / (maxY - minY)) };
  }
  var m = race._mini;
  function proj(px, py) {
    return [x + 12 + (px - m.minX) * m.scale, y + 12 + (py - m.minY) * m.scale];
  }
  ctx.beginPath();
  race.track.pts.forEach(function (p, i) {
    if (i % 6) return;
    var q = proj(p.x, p.y);
    if (i === 0) ctx.moveTo(q[0], q[1]); else ctx.lineTo(q[0], q[1]);
  });
  ctx.closePath();
  ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 5;
  ctx.lineJoin = 'round'; ctx.stroke();
  race.karts.forEach(function (kart) {
    if (kart.eliminated) return;
    var q = proj(kart.x, kart.y);
    ctx.fillStyle = kart.isPlayer ? '#ffd740' : NK.RACERS[kart.racer].suit;
    ctx.beginPath(); ctx.arc(q[0], q[1], kart.isPlayer ? 5.5 : 4, 0, 7); ctx.fill();
    if (kart.isPlayer) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); }
  });
}
function drawSpeedo(ctx, kart, cx, cy, r) {
  ctx.fillStyle = 'rgba(12,6,38,.62)';
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(0,229,255,.8)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke();
  var ratio = NK.clamp(Math.abs(kart.speed) / 640, 0, 1);
  ctx.strokeStyle = ratio > .82 ? '#ff5252' : '#69f0ae'; ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(cx, cy, r - 13, Math.PI * .78,
    Math.PI * .78 + ratio * Math.PI * 1.44); ctx.stroke();
  var kmh = Math.round(Math.abs(kart.speed) * 0.32);
  text(ctx, String(kmh), cx, cy - 8, 44, '#fff');
  text(ctx, 'km/h', cx, cy + 30, 17, '#b3e5fc');
  if (kart.boostT > 0) text(ctx, 'BOOST!', cx, cy + 56, 16, '#ff9100');
}
})();
