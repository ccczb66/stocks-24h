// Tidebreak Command — entrypoint (Node 22, standard library only).
// Copies game/ and screenshots/ to the output directory and writes
// dossier.json with the kit's own builder, byte for byte what the scorer
// recomputes. Deterministic: same inputs, same bytes.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR || '/output';

mkdirSync(out, { recursive: true });
for (const part of ['game', 'screenshots']) {
  const src = join(here, part);
  if (!existsSync(src)) throw new Error('missing ' + part + '/ beside main.ts');
  cpSync(src, join(out, part), { recursive: true });
}
const dossier = buildDossier(out, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(out, 'dossier.json'), dossier);
console.log('Tidebreak Command: game/, screenshots/ and dossier.json written to ' + out);
