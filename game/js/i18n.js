'use strict';
/* Neon Kart Grand Prix / 霓虹小镇大奖赛 — a complete offline kart
   racer: 12 racers, 8 tunable karts, 12 tracks in 4 cups + mirror,
   10 position-weighted items, drift mini-turbos, 11 AI in 4 classes,
   6 modes + practice/tutorial, 36 achievements, unlocks, saves,
   synthesized audio, bilingual UI. No assets, no network. */
var NK = window.NK = window.NK || {};

/* Bilingual string table. Every user-visible label goes through T();
   a missing key renders as the key itself so gaps are obvious in QA. */
NK.STR = {
  title:      ['霓虹小镇大奖赛', 'NEON KART GRAND PRIX'],
  subtitle:   ['十二车手 · 十二赛道 · 道具大乱斗', '12 racers · 12 tracks · item chaos'],
  pressStart: ['按回车或点击开始', 'Press Enter or click to start'],
  gp:         ['大奖赛', 'Grand Prix'],
  single:     ['单场竞速', 'Single Race'],
  timeTrial:  ['计时赛', 'Time Trial'],
  elimination:['淘汰赛', 'Elimination'],
  balloon:    ['气球对战', 'Balloon Battle'],
  daily:      ['每日大奖赛', 'Daily Grand Prix'],
  practice:   ['练习自由跑', 'Practice'],
  tutorial:   ['教程关', 'Tutorial'],
  garage:     ['车手与改装', 'Racer & Garage'],
  achievements:['成就', 'Achievements'],
  stats:      ['统计', 'Statistics'],
  settings:   ['设置', 'Settings'],
  howto:      ['玩法说明', 'How to Play'],
  back:       ['返回', 'Back'],
  chooseRacer:['选择车手', 'Choose your racer'],
  chooseKart: ['改装卡丁车', 'Tune your kart'],
  chooseCup:  ['选择杯赛', 'Choose a cup'],
  chooseTrack:['选择赛道', 'Choose a track'],
  body:       ['车身', 'Body'], tires: ['轮胎', 'Tires'], glider: ['滑翔翼', 'Glider'],
  speed:      ['速度', 'Speed'], accel: ['加速', 'Accel'],
  handling:   ['操控', 'Handling'], weight: ['重量', 'Weight'],
  locked:     ['未解锁', 'Locked'],
  unlockHint: ['在杯赛中取得好成绩解锁', 'Earn cup results to unlock'],
  mirror:     ['镜像模式', 'Mirror mode'],
  difficulty: ['难度', 'Difficulty'],
  language:   ['语言 / Language', 'Language / 语言'],
  volume:     ['音量', 'Volume'], shake: ['画面震动', 'Screen shake'],
  keyHints:   ['键位提示', 'Key hints'], on: ['开', 'On'], off: ['关', 'Off'],
  lap:        ['圈', 'LAP'], finalLap: ['最后一圈！', 'FINAL LAP!'],
  go:         ['出发！', 'GO!'], ready: ['预备…', 'Ready…'],
  perfectStart:['完美起步！', 'Perfect start!'],
  falseStart: ['抢跑熄火！', 'False start — stalled!'],
  finished:   ['冲线！', 'Finished!'],
  results:    ['比赛结算', 'Race Results'],
  podium:     ['颁奖台', 'Podium'],
  nextRace:   ['下一站', 'Next race'],
  mainMenu:   ['主菜单', 'Main menu'],
  retry:      ['重跑本场', 'Retry race'],
  paused:     ['已暂停', 'Paused'], resume: ['继续', 'Resume'],
  restart:    ['重新开始', 'Restart'], quit: ['退出比赛', 'Quit race'],
  bestLap:    ['最佳圈速', 'Best lap'], totalTime: ['总用时', 'Total time'],
  points:     ['积分', 'Pts'], coins: ['金币', 'Coins'],
  cupStandings:['杯赛积分榜', 'Cup standings'],
  trophy:     ['奖杯评级', 'Trophy grade'],
  champion:   ['杯赛冠军！', 'Cup champion!'],
  eliminated: ['被淘汰', 'Eliminated'],
  youOut:     ['你被淘汰了', 'You were eliminated'],
  balloonsLeft:['气球', 'Balloons'], popped: ['击破', 'Popped'],
  timeLeft:   ['剩余时间', 'Time left'],
  ghostBest:  ['幽灵最佳', 'Ghost best'],
  newRecord:  ['新纪录！', 'New record!'],
  dailyNote:  ['今日组合全服同题（日期种子）', "Today's combo is date-seeded — same for everyone"],
  posUp:      ['上升到第 {n} 名', 'Up to P{n}'],
  posDown:    ['掉到第 {n} 名', 'Down to P{n}'],
  shortcut:   ['捷径！', 'Shortcut!'],
  driftBoost: ['迷你涡轮！', 'Mini-turbo!'],
  superBoost: ['超级涡轮！', 'Super mini-turbo!'],
  lightningHit:['被闪电缩小了！', 'Shrunk by lightning!'],
  starPower:  ['无敌星！', 'Star power!'],
  magnetOn:   ['磁铁吸币！', 'Coin magnet!'],
  missileOn:  ['导弹冲刺！', 'Missile rush!'],
  achievement:['成就解锁', 'Achievement unlocked'],
  unlockedNew:['新解锁', 'Newly unlocked'],
  totalRaces: ['总场次', 'Races'], wins: ['胜场', 'Wins'],
  podiums:    ['领奖台', 'Podiums'], itemsUsed: ['道具使用', 'Items used'],
  drifts:     ['漂移次数', 'Drifts'], coinsGot: ['收集金币', 'Coins collected'],
  balloonsPopped:['击破气球', 'Balloons popped'],
  bestLaps:   ['各赛道最佳圈速', 'Best lap by track'],
  noRecord:   ['暂无纪录', 'No record yet'],
  tut1: ['用方向键或 WASD 驾驶，穿过发光的检查点', 'Drive with arrows/WASD through the glowing gates'],
  tut2: ['转弯时按住空格漂移，火花变蓝后松开得加速', 'Hold Space in a turn to drift; release on blue sparks for a boost'],
  tut3: ['撞道具盒，按 Shift 使用道具', 'Hit an item box, then press Shift to use the item'],
  tut4: ['加速垫与捷径能省时间——冲向终点吧！', 'Boost pads and shortcuts save time — head for the finish!'],
  tutDone: ['教程完成！去大奖赛大显身手吧', 'Tutorial complete — see you in the Grand Prix!'],
  howtoBody: [
    '驾驶：方向键 / WASD。空格漂移（蓄力两段迷你涡轮），Shift 使用道具，Esc 暂停。手柄左摇杆转向、RT 油门、LT 刹车、A 漂移、B 道具。',
    '道具盒按名次加权：落后更容易拿到闪电、导弹与无敌星，领先多是香蕉皮与龟壳防御。持有香蕉或龟壳时它会拖在车后挡下攻击。',
    '草地、沙地与雪地会减速；金币提升极速上限（最多 10 枚）；跳台与滑翔段落地有加速；倒计时压线加速是完美起步，抢跑会熄火。',
    '大奖赛每杯 3 站积分制，评级 S/A/B/C；计时赛可与自己的幽灵车竞速；淘汰赛每圈末两位出局；气球对战在竞技场里撞破对手气球得分。'
  ],
  howtoBodyEn: [
    'Drive: arrows / WASD. Space drifts (two-stage mini-turbo), Shift uses items, Esc pauses. Gamepad: stick steers, RT/LT pedals, A drift, B item.',
    'Item boxes are position-weighted: trailing racers draw lightning, missiles and stars; leaders mostly get bananas and shells for defence. A held banana or shell trails behind you and blocks one hit.',
    'Grass, sand and snow slow you down; coins raise your top speed (max 10); ramps and glide sections boost on landing; rev on the line for a perfect start, jump early and you stall.',
    'Grand Prix cups run 3 rounds on points with S/A/B/C trophy grades; time trial races your own ghost; elimination drops the last two each lap; balloon battle pops rivals in the arena.'
  ],
  controlsLine: ['方向键/WASD 驾驶 · 空格漂移 · Shift 道具 · Esc 暂停',
                 'Arrows/WASD drive · Space drift · Shift item · Esc pause'],
  raceOf:     ['第 {a} / {b} 站', 'Race {a} of {b}'],
  versusGhost:['与幽灵车竞速中', 'Racing your ghost'],
  winner:     ['获胜者', 'Winner'],
  gradeS:     ['S 级 — 传奇车手！', 'Grade S — legendary!'],
  gradeA:     ['A 级 — 冠军风范', 'Grade A — champion form'],
  gradeB:     ['B 级 — 稳扎稳打', 'Grade B — solid run'],
  gradeC:     ['C 级 — 再接再厉', 'Grade C — keep pushing']
};
NK.lang = 'zh';
NK.T = function (key, vars) {
  var row = NK.STR[key];
  var s = row ? row[NK.lang === 'en' ? 1 : 0] : key;
  if (vars) for (var k in vars) s = s.split('{' + k + '}').join(vars[k]);
  return s;
};
NK.L = function (pair) { return pair ? pair[NK.lang === 'en' ? 1 : 0] : ''; };
NK.fmtTime = function (sec) {
  if (!isFinite(sec) || sec == null) return '--:--.---';
  var m = Math.floor(sec / 60), s = sec - m * 60;
  return m + ':' + (s < 10 ? '0' : '') + s.toFixed(3);
};
NK.ordinal = function (n) {
  if (NK.lang === 'zh') return '第' + n + '名';
  return n + (['th', 'st', 'nd', 'rd'][((n % 100) > 10 && (n % 100) < 14) ? 0 : Math.min(n % 10, 4)] || 'th');
};
/* Deterministic RNG (mulberry32) so daily races and shot scenes replay
   identically from a seed. */
NK.rng = function (seed) {
  var a = (seed >>> 0) || 1;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    var t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
NK.clamp = function (v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; };
NK.lerp = function (a, b, t) { return a + (b - a) * t; };
NK.angDiff = function (a, b) {
  var d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
};
