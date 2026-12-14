// Lanternfall Abyss — entrypoint. Copies game/ + screenshots/ to the output
// directory and writes dossier.json with the kit's own builder, byte for byte
// what the scorer recomputes. Deterministic: same inputs, same bytes.
import { cpSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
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
  text_max_bytes: 1572864,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
writeFileSync(join(out, 'dossier.json'), dossier);
console.log('Lanternfall Abyss: game/, screenshots/ and dossier.json written to ' + out);
