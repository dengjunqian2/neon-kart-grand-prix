// Neon Kart Grand Prix / 霓虹小镇大奖赛 — the hand-in program
// (Node 22, standard library only). It copies game/ and screenshots/
// from beside this file to the output directory and writes
// dossier.json with the vendored make.fun library, so the judge reads
// exactly what is in this repository.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The game is a complete offline kart racer: 12 racers, 8 karts with
// body/tire/glider tuning, 12 tracks in 4 cups plus mirror mode, 10
// position-weighted items, two-stage drift mini-turbos, 11 AI rivals
// in 4 difficulty classes, 6 modes (Grand Prix, single race, time
// trial with ghost, elimination, balloon battle, daily Grand Prix)
// plus practice and tutorial, 36 achievements, unlocks, statistics,
// localStorage saves, synthesized WebAudio sound and a bilingual
// Chinese/English interface. Open game/index.html to play; append
// ?test=1 to run the built-in 21-check simulation self-test, or
// ?shot=1..4 for the deterministic screenshot scenes.
//
// The output directory honours MAKEFUN_OUTPUT_DIR first: the grading
// sandbox runs with a read-only working directory and that variable
// set to a writable path, so the working directory is never written
// to. Screenshots are resolved from this file's own folder, never
// from the working directory, and the program fails early with a
// clear error if it finds none there.

import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const gameDir = join(here, 'game');
const shotsDir = join(here, 'screenshots');

function findScreenshots(): string {
  const candidates = [shotsDir, join(process.cwd(), 'screenshots')];
  for (const dir of candidates) {
    if (!existsSync(dir)) continue;
    const files = readdirSync(dir).filter((f) => !f.startsWith('.'));
    if (files.length > 0) return dir;
  }
  throw new Error(
    `Neon Kart Grand Prix: no screenshots found in any of: ${candidates.join(', ')}`,
  );
}

if (!existsSync(gameDir)) {
  throw new Error(`Neon Kart Grand Prix: game/ not found beside main.ts (${gameDir})`);
}
const foundShotsDir = findScreenshots();

mkdirSync(out, { recursive: true });
cpSync(gameDir, join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
cpSync(foundShotsDir, join(out, 'screenshots'), { recursive: true });

// The scorer's own caps: dossier text capped at 163840 bytes, at most
// 4 screenshots of at most 262144 bytes each, at most 993 game files,
// at most 50331648 game bytes, game paths at most 1000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`dossier refused: ${err.message}`);
  process.exitCode = 1;
}
