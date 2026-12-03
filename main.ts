// Wordvine's entry program (Node 22, standard library only): the game is
// this directory's game/ folder — plain static files a desktop browser loads
// offline (game/index.html and its ES modules, plus two word-list data files,
// no library and no network request) — and the program hands it in. It copies
// game/ and screenshots/ from beside this file to /output and writes
// /output/dossier.json, the summary the judge reads, with the vendored
// make.fun library. Outside the grader's container, MAKEFUN_OUTPUT_DIR
// stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps (reference/gate.json): only text_max_bytes shapes the
// bytes; the others refuse an entry the scorer would refuse (more than 4
// screenshots or one over 256 KiB; more than 993 files in game/ or 48 MiB of
// game files in all, or a path under game/ over 1000 bytes).
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`wrote ${join(out, 'dossier.json')}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  console.error(listRefusals(out));
  process.exitCode = 1;
}

// A short report of every cap this entry breaks, so a local run shows the
// problem before the grader does: counts and sizes of game/ and screenshots/.
function listRefusals(dir) {
  const lines = [];
  const walk = (root) => {
    const files = [];
    const stack = [''];
    while (stack.length > 0) {
      const rel = stack.pop();
      for (const entry of readdirSync(join(root, rel), { withFileTypes: true })) {
        const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
        if (entry.isDirectory()) stack.push(path);
        else if (entry.isFile()) files.push({ path, bytes: lstatSync(join(root, path)).size });
        else lines.push(`dossier: ${root}/${path} is not a plain file`);
      }
    }
    return files;
  };
  const gameDir = join(dir, 'game');
  if (!existsSync(gameDir)) {
    lines.push('dossier: game/ is missing');
  } else {
    const files = walk(gameDir);
    const total = files.reduce((sum, f) => sum + f.bytes, 0);
    if (files.length > caps.game_max_files) lines.push(`dossier cap: game/ has ${files.length} files (max ${caps.game_max_files})`);
    if (total > caps.game_max_bytes) lines.push(`dossier cap: game/ is ${total} bytes (max ${caps.game_max_bytes})`);
    const index = files.find((f) => f.path === 'index.html');
    if (!index) lines.push('dossier: game/index.html is missing');
    else if (index.bytes > 1048576) lines.push(`dossier cap: game/index.html is ${index.bytes} bytes (max 1048576)`);
  }
  const shotsDir = join(dir, 'screenshots');
  if (!existsSync(shotsDir)) {
    lines.push('dossier: screenshots/ is missing');
  } else {
    const shots = readdirSync(shotsDir).filter((name) => !name.startsWith('.')).sort();
    if (shots.length > caps.screenshots.max) lines.push(`dossier cap: screenshots/ has ${shots.length} files (max ${caps.screenshots.max})`);
    for (const name of shots) {
      const bytes = lstatSync(join(shotsDir, name)).size;
      if (bytes > caps.screenshots.max_bytes) lines.push(`dossier cap: screenshots/${name} is ${bytes} bytes (max ${caps.screenshots.max_bytes})`);
    }
  }
  return lines.length > 0 ? lines.join('\n') : '(no local cap broken that this report checks)';
}
