// Spot It Alive! 24 scenes, 192 differences, 4 modes, 12 medals.
//
// Hand-in program for this spot-the-difference entry (Node 22, stdlib only).
// The playable game lives in game/index.html as one self-contained page; this
// file's only job is packaging: stage game/ plus screenshots/ into the output
// directory and ask the vendored make.fun library to summarise them into
// dossier.json, which is what the judge and the gate read.
//
// Local check (output dir stands in for the grader's /output):
//   MAKEFUN_OUTPUT_DIR=out node main.ts

import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

// The four frames this entry ships, cover first. Packaging refuses to run if
// one goes missing, so a half-copied repo fails here instead of at the gate.
const EXPECTED_SHOTS = ['1-cover.jpg', '2-desert.jpg', '3-nightcamp.jpg', '4-rainbow.jpg'] as const;

// Gate limits for this bounty, spelled out once so the dossier we write is
// the dossier the scorer rebuilds: 160 KiB of source text, at most four
// screenshots of 256 KiB each, and the game tree capped well under the
// platform's overall output allowance.
function packagingLimits(): DossierCaps {
  return {
    text_max_bytes: 160 * 1024,
    screenshots: { max: 4, max_bytes: 256 * 1024 },
    game_max_files: 993,
    game_max_bytes: 48 * 1024 * 1024,
    game_path_max_bytes: 1000,
  };
}

const repoRoot = path.dirname(fileURLToPath(import.meta.url));

function mustExist(relative: string, what: string): string {
  const absolute = path.join(repoRoot, relative);
  if (!fs.existsSync(absolute)) {
    throw new Error(`Spot It Alive packaging: ${what} is missing at ${relative}`);
  }
  return absolute;
}

// Copy one repo folder into the output tree, replacing whatever a previous
// local run left there so stale files never leak into a fresh dossier.
function stageFolder(name: 'game' | 'screenshots', outputDir: string): void {
  const from = mustExist(name, `the ${name}/ folder`);
  const to = path.join(outputDir, name);
  fs.rmSync(to, { recursive: true, force: true });
  fs.cpSync(from, to, { recursive: true });
}

function checkShotsPresent(): void {
  for (const shot of EXPECTED_SHOTS) {
    const shotPath = mustExist(path.join('screenshots', shot), `screenshot ${shot}`);
    const { size } = fs.statSync(shotPath);
    if (size === 0) {
      throw new Error(`Spot It Alive packaging: screenshot ${shot} is an empty file`);
    }
  }
}

// One-line inventory for the local run log: which frames were staged and how
// heavy each one is, so an oversized capture is obvious before submitting.
function shotInventory(): string {
  return EXPECTED_SHOTS.map((shot) => {
    const { size } = fs.statSync(path.join(repoRoot, 'screenshots', shot));
    return `${shot} (${Math.round(size / 1024)} KiB)`;
  }).join(', ');
}

function packageEntry(): void {
  const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
  mustExist(path.join('game', 'index.html'), 'the playable page');
  checkShotsPresent();

  fs.mkdirSync(outputDir, { recursive: true });
  stageFolder('game', outputDir);
  stageFolder('screenshots', outputDir);

  const dossierBytes = buildDossier(outputDir, packagingLimits());
  fs.writeFileSync(path.join(outputDir, 'dossier.json'), dossierBytes);
  console.log(
    `Spot It Alive packaged: game/ + ${EXPECTED_SHOTS.length} screenshots ` +
      `[${shotInventory()}], dossier.json is ${dossierBytes.byteLength} bytes in ${outputDir}`,
  );
}

try {
  packageEntry();
} catch (err) {
  if (err instanceof DossierError) {
    // The library stops at the first cap it trips; surface its wording and
    // fail the run so nobody submits a dossier the gate would refuse.
    console.error(`Spot It Alive packaging refused by dossier caps: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
