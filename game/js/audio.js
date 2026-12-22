'use strict';
/* WebAudio synthesis: engine/drift/items/collisions/fanfare/cheer +
   four BGM themes. Lazy init on first gesture; fully guarded. */
(function () {
var ctx = null, master = null, engineOsc = null, engineGain = null,
    engineFilter = null, driftSrc = null, driftGain = null,
    bgmTimer = null, bgmStep = 0, bgmTheme = 0, bgmTempo = 1;
NK.audio = { volume: 0.8, muted: false };

function ensure() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
  try {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = NK.audio.muted ? 0 : NK.audio.volume * 0.5;
    master.connect(ctx.destination);
    return true;
  } catch (e) { return false; }
}
NK.audio.unlock = function () { ensure(); };
NK.audio.setVolume = function (v) {
  NK.audio.volume = NK.clamp(v, 0, 1);
  if (master) master.gain.value = NK.audio.muted ? 0 : NK.audio.volume * 0.5;
};
function tone(freq, dur, type, vol, slideTo, delay) {
  if (!ensure()) return;
  var t = ctx.currentTime + (delay || 0);
  var o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type || 'square'; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
  g.gain.setValueAtTime(vol || 0.15, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol, filterFreq, delay) {
  if (!ensure()) return;
  var t = ctx.currentTime + (delay || 0);
  var len = Math.max(1, (ctx.sampleRate * dur) | 0);
  var buf = ctx.createBuffer(1, len, ctx.sampleRate);
  var d = buf.getChannelData(0);
  for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  var src = ctx.createBufferSource(); src.buffer = buf;
  var f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filterFreq || 1200;
  var g = ctx.createGain(); g.gain.value = vol || 0.2;
  src.connect(f); f.connect(g); g.connect(master); src.start(t);
}
NK.audio.beep = function (go) { tone(go ? 880 : 440, go ? 0.5 : 0.18, 'square', 0.2); };
NK.audio.pickup = function () { tone(660, .09, 'square', .14); tone(990, .12, 'square', .14, null, .07); };
NK.audio.roulette = function () { tone(520 + Math.random() * 300, .05, 'square', .06); };
NK.audio.boost = function (big) {
  noise(big ? .6 : .35, .22, 2600); tone(big ? 300 : 380, big ? .5 : .3, 'sawtooth', .1, big ? 1200 : 900);
};
NK.audio.hit = function () { noise(.25, .3, 700); tone(160, .3, 'triangle', .22, 60); };
NK.audio.bump = function () { noise(.12, .18, 900); tone(110, .15, 'triangle', .15, 70); };
NK.audio.coin = function () { tone(1320, .07, 'square', .1); tone(1760, .14, 'square', .1, null, .06); };
NK.audio.shell = function () { tone(900, .25, 'sawtooth', .08, 300); };
NK.audio.lightning = function () { noise(.5, .3, 5000); tone(1400, .4, 'sawtooth', .12, 200); };
NK.audio.star = function () {
  [523, 659, 784, 1047, 784, 1047].forEach(function (f, i) { tone(f, .16, 'square', .12, null, i * .09); });
};
NK.audio.fanfare = function () {
  [523, 523, 523, 659, 784, 1047].forEach(function (f, i) {
    tone(f, i === 5 ? .8 : .18, 'square', .16, null, i * .16);
    tone(f / 2, i === 5 ? .8 : .18, 'triangle', .14, null, i * .16);
  });
  noise(1.4, .05, 3000, .2); /* crowd cheer wash */
};
NK.audio.lap = function () { tone(784, .12, 'square', .14); tone(1047, .2, 'square', .14, null, .1); };
NK.audio.click = function () { tone(700, .05, 'square', .08); };
NK.audio.unlockJingle = function () {
  [659, 784, 988, 1319].forEach(function (f, i) { tone(f, .18, 'triangle', .16, null, i * .1); });
};
/* Continuous engine + drift loops, pitch follows speed. */
NK.audio.engineStart = function () {
  if (!ensure() || engineOsc) return;
  engineOsc = ctx.createOscillator(); engineOsc.type = 'sawtooth';
  engineFilter = ctx.createBiquadFilter(); engineFilter.type = 'lowpass';
  engineFilter.frequency.value = 900;
  engineGain = ctx.createGain(); engineGain.gain.value = 0.0;
  engineOsc.connect(engineFilter); engineFilter.connect(engineGain);
  engineGain.connect(master); engineOsc.start();
  var len = ctx.sampleRate;
  var buf = ctx.createBuffer(1, len, ctx.sampleRate);
  var d = buf.getChannelData(0);
  for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  driftSrc = ctx.createBufferSource(); driftSrc.buffer = buf; driftSrc.loop = true;
  var df = ctx.createBiquadFilter(); df.type = 'bandpass'; df.frequency.value = 1800;
  driftGain = ctx.createGain(); driftGain.gain.value = 0;
  driftSrc.connect(df); df.connect(driftGain); driftGain.connect(master);
  driftSrc.start();
};
NK.audio.engineUpdate = function (speedRatio, drifting, boosting) {
  if (!ctx || !engineOsc) return;
  var t = ctx.currentTime;
  engineOsc.frequency.setTargetAtTime(70 + speedRatio * 260 + (boosting ? 60 : 0), t, 0.05);
  engineFilter.frequency.setTargetAtTime(600 + speedRatio * 1600, t, 0.08);
  engineGain.gain.setTargetAtTime(0.035 + speedRatio * 0.05, t, 0.08);
  driftGain.gain.setTargetAtTime(drifting ? 0.06 : 0, t, 0.06);
};
NK.audio.engineStop = function () {
  if (engineOsc) { try { engineOsc.stop(); } catch (e) {} engineOsc = null; }
  if (driftSrc) { try { driftSrc.stop(); } catch (e) {} driftSrc = null; }
};
/* Four BGM themes (one per cup): 16-step lead + bass patterns in
   semitone offsets from a root. Final lap raises the tempo. */
var THEMES = [
  { root: 262, lead: [0,-1,4,-1,7,-1,4,-1,9,-1,7,4,2,-1,4,-1], bass: [0,-1,-1,0,-1,-1,7,-1,5,-1,-1,5,-1,-1,7,-1] },
  { root: 294, lead: [7,-1,4,-1,2,-1,4,-1,0,-1,2,4,7,-1,-1,-1], bass: [0,-1,7,-1,5,-1,7,-1,9,-1,7,-1,5,-1,4,-1] },
  { root: 247, lead: [0,-1,0,3,-1,5,-1,3,7,-1,5,3,2,-1,-1,-1], bass: [0,-1,-1,-1,3,-1,-1,-1,5,-1,-1,-1,7,-1,5,-1] },
  { root: 330, lead: [12,-1,7,-1,9,-1,12,-1,14,-1,12,9,7,-1,9,-1], bass: [0,-1,-1,7,-1,-1,9,-1,5,-1,-1,7,-1,-1,4,-1] }
];
NK.audio.bgmStart = function (theme) {
  if (!ensure()) return;
  bgmTheme = theme % 4; bgmStep = 0; bgmTempo = 1;
  NK.audio.bgmStop();
  var tick = function () {
    if (!ctx) return;
    var th = THEMES[bgmTheme], i = bgmStep % 16;
    if (th.lead[i] >= 0) tone(th.root * Math.pow(2, th.lead[i] / 12), .16, 'square', .045);
    if (th.bass[i] >= 0) tone(th.root / 2 * Math.pow(2, th.bass[i] / 12), .2, 'triangle', .09);
    if (i % 2 === 0) noise(.03, .015, 6000);
    bgmStep++;
    bgmTimer = setTimeout(tick, 150 / bgmTempo);
  };
  tick();
};
NK.audio.bgmTempoUp = function () { bgmTempo = 1.28; };
NK.audio.bgmStop = function () { if (bgmTimer) { clearTimeout(bgmTimer); bgmTimer = null; } };
})();
