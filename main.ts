// THE LAKE REMEMBERS — hand-in program.
// Copies the playable game and its screenshots into the output directory,
// then writes the dossier the judge reads, built by the kit's own library
// so the gate's rebuild matches byte for byte.
import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(outputDir, { recursive: true });
for (const part of ['game', 'screenshots']) {
  cpSync(join(repoRoot, part), join(outputDir, part), { recursive: true });
}

const dossier = buildDossier(repoRoot, {
  text_max_bytes: 163_840,
  screenshots: { max: 4, max_bytes: 262_144 },
});
writeFileSync(join(outputDir, 'dossier.json'), dossier);

console.log(`handed in THE LAKE REMEMBERS: game/, screenshots/, dossier.json (${dossier.length} bytes) -> ${outputDir}`);
