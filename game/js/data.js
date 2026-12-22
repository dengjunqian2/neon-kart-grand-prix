'use strict';
/* Static data: 12 racers, 8 bodies + 4 tires + 4 gliders, 10 items,
   4 cups x 3 tracks, 4 classes, 36 achievements. Stats are 1..10. */
(function () {
/* kind drives the procedural driver drawing: ears/hat/horns/antenna. */
NK.RACERS = [
  { id:'momo',  name:['桃桃','Momo'],   kind:'cat',   skin:'#ffd9b3', suit:'#ff2d95', hair:'#ff7ab8',
    stats:[6,7,8,4], line:['喵呜，弯道是我的舞台！','Meow — corners are my stage!'] },
  { id:'bolt',  name:['闪电侠阿布','Bolt'], kind:'fox', skin:'#f2b183', suit:'#ffb300', hair:'#e65100',
    stats:[9,6,5,5], line:['直线？那是我的领地。','Straights? That is my turf.'] },
  { id:'pudding',name:['布丁','Pudding'], kind:'bear', skin:'#e8b98a', suit:'#8d5a2b', hair:'#5d3a1a',
    stats:[5,6,7,9], line:['稳稳地，把大家都挤开。','Steady now — and shove everyone aside.'] },
  { id:'luna',  name:['露娜','Luna'],   kind:'rabbit', skin:'#f6e3ff', suit:'#7c4dff', hair:'#b388ff',
    stats:[7,8,7,3], line:['月光会为我让路。','Moonlight makes way for me.'] },
  { id:'coco',  name:['椰子','Coco'],   kind:'monkey', skin:'#c68642', suit:'#00bfa5', hair:'#4e342e',
    stats:[6,9,6,4], line:['起步快，才是真的快！','A fast launch is real speed!'] },
  { id:'iron',  name:['铁牛','Iron Ox'], kind:'ox',   skin:'#bcaaa4', suit:'#455a64', hair:'#263238',
    stats:[8,4,4,10], line:['撞得动我算你赢。','Move me if you can.'] },
  { id:'yuki',  name:['雪乃','Yuki'],   kind:'cat',   skin:'#fff3e0', suit:'#29b6f6', hair:'#e1f5fe',
    stats:[7,7,9,3], line:['雪地漂移，看我的。','Snow drifting is my art.'] },
  { id:'pepper',name:['小辣椒','Pepper'], kind:'fox', skin:'#ffccbc', suit:'#e53935', hair:'#b71c1c',
    stats:[8,8,5,4], line:['辣不辣？追上我再说！','Too hot? Catch me first!'] },
  { id:'astro', name:['阿星','Astro'],  kind:'alien', skin:'#a5d6a7', suit:'#26c6da', hair:'#006064',
    stats:[8,7,7,5], line:['地球的弯道，很有趣。','Earth corners are… interesting.'], unlock:'cup1' },
  { id:'goldie',name:['金闪闪','Goldie'], kind:'bear', skin:'#ffe082', suit:'#f9a825', hair:'#ff8f00',
    stats:[9,7,6,6], line:['奖杯和我最配了。','Trophies suit me best.'], unlock:'cup2' },
  { id:'ghost', name:['幽灵君','Specter'], kind:'ghost', skin:'#eceff1', suit:'#78909c', hair:'#cfd8dc',
    stats:[7,9,9,2], line:['你看不见我……已经超车了。','You cannot see me… already past you.'], unlock:'cup3' },
  { id:'queen', name:['霓虹女王','Neon Queen'], kind:'rabbit', skin:'#f8bbd0', suit:'#d500f9', hair:'#6a1b9a',
    stats:[10,8,8,6], line:['这座小镇，今晚听我的。','This town is mine tonight.'], unlock:'cup4' }
];
NK.KART_BODIES = [
  { id:'standard', name:['标准小车','Standard'], color:'#ff5252', stats:[0,0,0,0] },
  { id:'rocket',   name:['火箭车','Rocket'],     color:'#ff9100', stats:[2,1,-1,0] },
  { id:'tank',     name:['坦克车','Tank'],       color:'#607d8b', stats:[-1,-1,0,3] },
  { id:'glider',   name:['滑翔车','Sky Glider'], color:'#40c4ff', stats:[0,0,2,-1] },
  { id:'offroad',  name:['越野车','Off-Roader'], color:'#8bc34a', stats:[-1,1,1,1], offroad:0.55 },
  { id:'neon',     name:['霓虹车','Neon Racer'], color:'#e040fb', stats:[1,2,0,-1], unlock:'cup1' },
  { id:'retro',    name:['复古车','Retro'],      color:'#ffcc80', stats:[0,1,2,0], unlock:'cup2' },
  { id:'phantom',  name:['幽灵车','Phantom'],    color:'#b0bec5', stats:[2,2,1,-2], unlock:'cup3' }
];
NK.TIRES = [
  { id:'std',   name:['标准轮胎','Standard'], stats:[0,0,0,0] },
  { id:'slick', name:['光头胎','Slicks'],     stats:[2,0,-1,0] },
  { id:'grip',  name:['抓地胎','Grip'],       stats:[-1,0,3,0] },
  { id:'mud',   name:['泥地胎','Mudders'],    stats:[-1,1,1,1], offroad:0.5 }
];
NK.GLIDERS = [
  { id:'std',    name:['标准翼','Standard Wing'], stats:[0,0,0,0], glide:1.0 },
  { id:'para',   name:['滑翔伞','Parafoil'],      stats:[0,0,1,0], glide:1.5 },
  { id:'rocket', name:['火箭翼','Rocket Wing'],   stats:[1,1,-1,0], glide:0.8 },
  { id:'cloud',  name:['云朵翼','Cloud Wing'],    stats:[0,1,2,-1], glide:1.25 }
];
/* 10 items. kind: boost/trap/projectile/global/self. */
NK.ITEMS = [
  { id:'mushroom', name:['加速蘑菇','Mushroom'],     kind:'boost', color:'#e53935', icon:'🍄' },
  { id:'tripleMushroom', name:['三连蘑菇','Triple Mushroom'], kind:'boost', color:'#ef5350', icon:'🍄' },
  { id:'banana',   name:['香蕉皮','Banana'],         kind:'trap', color:'#fdd835', icon:'🍌' },
  { id:'tripleBanana', name:['三连香蕉','Triple Banana'], kind:'trap', color:'#ffee58', icon:'🍌' },
  { id:'greenShell', name:['绿龟壳','Green Shell'],  kind:'projectile', color:'#43a047', icon:'🐢' },
  { id:'redShell', name:['红追踪壳','Red Shell'],    kind:'projectile', color:'#e53935', icon:'🐢' },
  { id:'missile',  name:['导弹','Missile'],          kind:'self', color:'#fb8c00', icon:'🚀' },
  { id:'lightning', name:['闪电','Lightning'],       kind:'global', color:'#fdd835', icon:'⚡' },
  { id:'star',     name:['无敌星','Star'],           kind:'self', color:'#ffee58', icon:'⭐' },
  { id:'magnet',   name:['磁铁吸币','Coin Magnet'],  kind:'self', color:'#ab47bc', icon:'🧲' }
];
NK.itemById = function (id) {
  for (var i = 0; i < NK.ITEMS.length; i++) if (NK.ITEMS[i].id === id) return NK.ITEMS[i];
  return NK.ITEMS[0];
};
/* Position-weighted item table: weights per item for rank bands
   [1st, 2-4, 5-8, 9-12]. Leaders get defence, trailers get chaos. */
NK.ITEM_WEIGHTS = {
  mushroom:      [26, 24, 18, 10], tripleMushroom: [4, 10, 16, 14],
  banana:        [30, 18, 8, 3],   tripleBanana:   [12, 12, 6, 2],
  greenShell:    [18, 16, 10, 5], redShell:       [6, 14, 16, 12],
  missile:       [0, 1, 6, 16],   lightning:      [0, 0, 3, 10],
  star:          [0, 2, 8, 14],   magnet:         [4, 3, 5, 8]
};
NK.rollItem = function (rank, total, rand) {
  var band = rank <= 1 ? 0 : rank <= 4 ? 1 : rank <= 8 ? 2 : 3;
  var sum = 0, id;
  for (id in NK.ITEM_WEIGHTS) sum += NK.ITEM_WEIGHTS[id][band];
  var r = rand() * sum;
  for (id in NK.ITEM_WEIGHTS) { r -= NK.ITEM_WEIGHTS[id][band]; if (r <= 0) return id; }
  return 'mushroom';
};
NK.CUPS = [
  { id:'neon',    name:['霓虹杯','Neon Cup'],     color:'#ff2d95', icon:'🌃' },
  { id:'nature',  name:['自然杯','Nature Cup'],   color:'#00e676', icon:'🌴' },
  { id:'fantasy', name:['奇幻杯','Fantasy Cup'],  color:'#ff9100', icon:'🌋' },
  { id:'star',    name:['星际杯','Starlight Cup'], color:'#40c4ff', icon:'🛰️' }
];
/* Track definitions. shape = radial harmonics for the closed spline;
   theme drives palette + procedural decorations; surface = off-road
   slowdown type; features place pads/ramps/glide/shortcut/obstacles. */
NK.TRACKS = [
  { id:'night-market', cup:0, name:['夜市街道','Night Market Streets'], seed:1101, width:118,
    shape:[1,.16,3,.10,5,.05], elong:1.25, surface:'grass',
    theme:{ ground:'#1a1033', ground2:'#221447', road:'#3a3f5c', edge:'#ff2d95', decor:'lantern', sky:'#12082e' },
    features:{ pads:3, ramps:1, glide:0, shortcut:1, obstacle:'cart', boxes:4 } },
  { id:'harbor', cup:0, name:['港口高架','Harbor Skyway'], seed:1202, width:112,
    shape:[1,.22,2,.12,4,.04], elong:1.45, surface:'grass',
    theme:{ ground:'#06283d', ground2:'#0a3550', road:'#455a64', edge:'#00e5ff', decor:'crane', sky:'#041c2c' },
    features:{ pads:4, ramps:2, glide:1, shortcut:1, obstacle:'cart', boxes:4 } },
  { id:'fairground', cup:0, name:['游乐园','Fairground Loop'], seed:1303, width:124,
    shape:[1,.12,4,.14,7,.05], elong:1.05, surface:'grass',
    theme:{ ground:'#2a1450', ground2:'#361b63', road:'#5e35b1', edge:'#ffd740', decor:'ferris', sky:'#1a0b38' },
    features:{ pads:3, ramps:2, glide:0, shortcut:1, obstacle:'ball', boxes:5 } },
  { id:'beach', cup:1, name:['海滨落日','Sunset Beach'], seed:2104, width:126,
    shape:[1,.18,3,.08,6,.04], elong:1.35, surface:'sand',
    theme:{ ground:'#f2c879', ground2:'#eab968', road:'#8d6e63', edge:'#ff7043', decor:'palm', sky:'#ff9e57' },
    features:{ pads:3, ramps:1, glide:1, shortcut:1, obstacle:'crab', boxes:4 } },
  { id:'rainforest', cup:1, name:['雨林瀑布','Rainforest Falls'], seed:2205, width:108,
    shape:[1,.26,3,.14,5,.06], elong:1.15, surface:'grass',
    theme:{ ground:'#14532d', ground2:'#1b6b3a', road:'#6d4c41', edge:'#69f0ae', decor:'jungle', sky:'#0b3d24' },
    features:{ pads:3, ramps:2, glide:1, shortcut:1, obstacle:'rock', boxes:4 } },
  { id:'snowpeak', cup:1, name:['雪山之巅','Snowpeak Summit'], seed:2306, width:114,
    shape:[1,.2,2,.16,5,.05], elong:1.2, surface:'snow',
    theme:{ ground:'#e8f2fb', ground2:'#d7e9f7', road:'#78909c', edge:'#ff5252', decor:'pine', sky:'#b3e5fc' },
    features:{ pads:4, ramps:2, glide:1, shortcut:1, obstacle:'snowball', boxes:4 } },
  { id:'oasis', cup:2, name:['沙漠绿洲','Desert Oasis'], seed:3107, width:128,
    shape:[1,.15,3,.12,4,.05], elong:1.4, surface:'sand',
    theme:{ ground:'#e6b25e', ground2:'#d9a44a', road:'#795548', edge:'#26a69a', decor:'cactus', sky:'#ffe0b2' },
    features:{ pads:4, ramps:1, glide:0, shortcut:1, obstacle:'tumbleweed', boxes:4 } },
  { id:'volcano', cup:2, name:['火山熔岩','Volcano Caldera'], seed:3208, width:110,
    shape:[1,.24,4,.1,6,.05], elong:1.1, surface:'grass',
    theme:{ ground:'#2b1512', ground2:'#3a1d16', road:'#4e342e', edge:'#ff6d00', decor:'lava', sky:'#1c0a08' },
    features:{ pads:3, ramps:2, glide:1, shortcut:1, obstacle:'rock', boxes:5 } },
  { id:'aurora', cup:2, name:['极光冰原','Aurora Icefield'], seed:3309, width:122,
    shape:[1,.17,2,.13,7,.04], elong:1.3, surface:'snow',
    theme:{ ground:'#0d2b45', ground2:'#123a5c', road:'#90caf9', edge:'#69f0ae', decor:'crystal', sky:'#06182b' },
    features:{ pads:4, ramps:1, glide:1, shortcut:1, obstacle:'snowball', boxes:4 } },
  { id:'station', cup:3, name:['太空站环道','Station Ring'], seed:4110, width:116,
    shape:[1,.1,3,.16,6,.05], elong:1.15, surface:'grass',
    theme:{ ground:'#0a0e27', ground2:'#111736', road:'#37474f', edge:'#40c4ff', decor:'module', sky:'#05071a' },
    features:{ pads:5, ramps:2, glide:1, shortcut:1, obstacle:'cart', boxes:5 } },
  { id:'moon', cup:3, name:['月面基地','Moon Base'], seed:4211, width:124,
    shape:[1,.2,3,.1,5,.06], elong:1.25, surface:'sand',
    theme:{ ground:'#9aa3ad', ground2:'#878f99', road:'#546e7a', edge:'#ffd740', decor:'moonrock', sky:'#0b1026' },
    features:{ pads:3, ramps:3, glide:1, shortcut:1, obstacle:'rock', boxes:4 } },
  { id:'rainbow', cup:3, name:['彩虹星云','Rainbow Nebula'], seed:4312, width:112,
    shape:[1,.28,3,.15,8,.05], elong:1.05, surface:'grass',
    theme:{ ground:'#1c0f3d', ground2:'#281557', road:'#4527a0', edge:'#ffea00', decor:'rainbow', sky:'#12082e' },
    features:{ pads:5, ramps:2, glide:1, shortcut:1, obstacle:'ball', boxes:5 } }
];
NK.trackById = function (id) {
  for (var i = 0; i < NK.TRACKS.length; i++) if (NK.TRACKS[i].id === id) return NK.TRACKS[i];
  return NK.TRACKS[0];
};
/* Difficulty classes: AI top-speed factor, rubber-band strength,
   item-use rate, drift rate, mistake rate. */
NK.DIFFS = [
  { id:'50cc',  name:['50cc 休闲','50cc Casual'],   aiSpeed:.82, rubber:.5,  itemRate:.5,  driftRate:.25, mistake:.10 },
  { id:'100cc', name:['100cc 挑战','100cc Challenge'], aiSpeed:.93, rubber:.8, itemRate:.8, driftRate:.5, mistake:.06 },
  { id:'150cc', name:['150cc 狂飙','150cc Turbo'],  aiSpeed:1.02, rubber:1.0, itemRate:1.1, driftRate:.75, mistake:.035 },
  { id:'master', name:['镜像大师','Mirror Master'], aiSpeed:1.08, rubber:1.15, itemRate:1.35, driftRate:.9, mistake:.02, mirror:true }
];
NK.PERSONALITIES = ['aggressive', 'steady', 'item', 'drifter'];
NK.POINTS = [15, 12, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1];
/* 36 achievements: id, zh, en, and the stat threshold that earns it. */
NK.ACHIEVEMENTS = [
  ['first-race','初登赛场','First Race','races',1], ['ten-races','十场老手','Ten Races','races',10],
  ['fifty-races','五十场征程','Fifty Races','races',50], ['first-win','首胜','First Win','wins',1],
  ['five-wins','五胜将军','Five Wins','wins',5], ['twenty-wins','二十胜传说','Twenty Wins','wins',20],
  ['podium-1','登上领奖台','On the Podium','podiums',1], ['podium-10','领奖台常客','Podium Regular','podiums',10],
  ['cup-champ','杯赛冠军','Cup Champion','cupsWon',1], ['cup-4','四杯大满贯','Four-Cup Sweep','cupsWon',4],
  ['grade-s','S 级评级','Grade S','gradeS',1], ['perfect-start','完美起步','Perfect Start','perfectStarts',1],
  ['perfect-10','起步大师','Start Master','perfectStarts',10], ['drift-10','漂移入门','Drift Rookie','drifts',10],
  ['drift-100','漂移之王','Drift King','drifts',100], ['super-turbo','超级涡轮','Super Mini-Turbo','superTurbos',1],
  ['super-25','涡轮狂人','Turbo Maniac','superTurbos',25], ['item-10','道具新手','Item Rookie','itemsUsed',10],
  ['item-100','道具大师','Item Master','itemsUsed',100], ['shell-hit','龟壳命中','Shell Hit','shellHits',1],
  ['shell-25','神射手','Sharpshooter','shellHits',25], ['banana-slip','香蕉陷阱','Banana Trap','bananaHits',1],
  ['lightning','天打雷劈','Thunderstruck','lightnings',1], ['star-ko','无敌星撞飞','Star Knockout','starKOs',1],
  ['star-10','星星横行','Star Rampage','starKOs',10], ['coins-50','金币收集者','Coin Collector','coins',50],
  ['coins-500','金币大亨','Coin Tycoon','coins',500], ['coin-max','满币极速','Full-Coin Speed','coinMax',1],
  ['shortcut','捷径猎手','Shortcut Hunter','shortcuts',1], ['shortcut-10','捷径专家','Shortcut Expert','shortcuts',10],
  ['ghost-win','战胜幽灵','Ghost Buster','ghostWins',1], ['elim-win','淘汰赛生存者','Elimination Survivor','elimWins',1],
  ['balloon-5','气球猎手','Balloon Hunter','balloons',5], ['balloon-30','气球大王','Balloon King','balloons',30],
  ['daily-1','每日打卡','Daily Racer','dailies',1], ['mirror-win','镜像征服者','Mirror Conqueror','mirrorWins',1]
].map(function (a) { return { id:a[0], name:[a[1], a[2]], stat:a[3], need:a[4] }; });
})();
