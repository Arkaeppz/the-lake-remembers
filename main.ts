// THE LAKE REMEMBERS — hand-in program (Node 22, standard library only).
// The game itself is the static site under game/ (plain HTML/CSS/JS, fully
// offline). This program copies game/ and screenshots/ next to itself into
// the output directory and writes dossier.json there using the vendored
// make.fun library, so the judge receives exactly what was played locally.
// Output defaults to /output; set MAKEFUN_OUTPUT_DIR to try it elsewhere:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const root = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(outDir, { recursive: true });
cpSync(join(root, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(root, 'screenshots'))) {
  cpSync(join(root, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

// Caps the scorer enforces; passing them here means a local run refuses the
// same entries the scorer would (oversized screenshots, too many files...).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));
  console.log(`dossier.json written to ${outDir}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`entry refused, no dossier written: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
