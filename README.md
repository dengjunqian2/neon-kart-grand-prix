[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/dengjunqian2/neon-kart-grand-prix/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/dengjunqian2/neon-kart-grand-prix/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

# 霓虹小镇大奖赛 / Neon Kart Grand Prix

A complete cartoon kart racer that runs offline in the browser — no
build step, no dependencies, no external assets. Everything is drawn
procedurally on Canvas and every sound is synthesized with WebAudio.
Built for the make.fun bounty
[best-kart-racer-game-20261222-1600](https://make.fun/bounty/best-kart-racer-game-20261222-1600).

**Play:** open `game/index.html` in any desktop browser (double-click
works — classic scripts, `file://` safe). Append `?test=1` to run the
built-in 21-check simulation self-test, or `?shot=1` … `?shot=4` for
the deterministic screenshot scenes.

## Content

- **12 original racers** (speed/accel/handling/weight stats, signature
  lines, procedural portraits) and **8 karts** with body / tire /
  glider tuning — stats change with every combination.
- **12 themed tracks in 4 cups** — Neon (Night Market Streets, Harbor
  Skyway, Fairground Loop), Nature (Sunset Beach, Rainforest Falls,
  Snowpeak Summit), Fantasy (Desert Oasis, Volcano Caldera, Aurora
  Icefield), Starlight (Station Ring, Moon Base, Rainbow Nebula).
  Every track has its own corner rhythm, shortcut chord, boost pads,
  jump ramps, glide section, moving obstacles and animated theme
  decorations. Mirror mode flips all 12.
- **10 items** — mushroom, triple mushroom, banana, triple banana,
  green shell, red homing shell, missile, lightning, star, coin
  magnet. Item boxes are **position-weighted** (leaders draw defence,
  trailers draw chaos), AI racers use them too, and a held banana or
  shell trails behind you and blocks one hit.
- **Driving feel** — grip-model physics, two-stage drift mini-turbos
  with colour-changing sparks, grass/sand/snow slowdown, wall bounce,
  weight-based shoving, ramps, glide sections, false-start stalls and
  perfect-start boosts.
- **11 AI rivals** in 4 classes (50cc / 100cc / 150cc / Mirror
  Master) with rubber-banding, four personalities (aggressive, steady,
  item, drifter), item use, drift lines, mistakes and stuck recovery.
- **6 modes** — Grand Prix (3-round cup points, S/A/B/C trophy
  grades), single race, time trial with ghost record/replay,
  elimination (last two out each lap), balloon battle arena, and a
  date-seeded daily Grand Prix — plus practice and a tutorial.
- **Progression** — coins raise top speed, cup results unlock racers,
  karts and mirror mode, 36 achievements, statistics page, best-lap
  table, `localStorage` saves, settings (language, volume, shake, key
  hints, difficulty).
- **Presentation** — animated title tour, countdown, position/lap/
  timer/standings/minimap/speedometer/item-slot HUD, final-lap music
  tempo-up, slow-motion finish with confetti, podium ceremony,
  synthesized engine/drift/item/collision/cheer audio and four BGM
  themes, full Chinese/English interface, keyboard + gamepad.

## Controls

Arrows / WASD drive · Space drift · Shift (or E/X) use item · Esc/P
pause. Gamepad: left stick steers, RT/LT pedals, A drift, B item.

## Layout

- `game/index.html` + `game/style.css` — page shell
- `game/js/i18n.js` — bilingual strings, RNG, helpers
- `game/js/data.js` — racers, karts, items, cups, tracks, achievements
- `game/js/audio.js` — WebAudio synthesis (engine, items, 4 BGM themes)
- `game/js/save.js` — localStorage progress, unlocks, achievements
- `game/js/track.js` — spline track generation and feature placement
- `game/js/engine.js` — physics, AI, items, mode rules
- `game/js/render.js` — Canvas world/kart/HUD drawing, particles
- `game/js/ui.js` — screens, input, camera, screenshot scenes, self-test
- `main.ts` + `vendor/makefun-game.ts` — dossier hand-in program
- `screenshots/` — four real renders (`?shot=1..4`)

## Verification

`game/index.html?test=1` drives the real simulation headlessly:
content counts, item weighting (leader 0/4000 strong items vs trailer
1769/4000), a full 3-lap race to results, drift tier-2 mini-turbo,
off-road slowdown (road 459 vs sand 238), wall bounce, weight shove,
jump ramp, glide section, all 10 item effects, trailing defence,
false/perfect starts, all four AI classes finishing, cup maths,
ghost recording (609 samples), elimination, balloon battle, daily
seed reproducibility, mirror geometry, bilingual completeness and
save round-trip — 21/21 checks pass. `node main.ts` writes a dossier
under the 163,840-byte text cap, byte-identical across runs.

## License

MIT — see `LICENSE`.
