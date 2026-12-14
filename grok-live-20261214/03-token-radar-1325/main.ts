// Token launch radar entrypoint.
//
// Reads the sealed snapshot, builds the ranked board with the category-aware
// model in lib/model.ts, and writes everything the gate and the judge read:
// board.json, the dashboard page with its data.js beside it, the screenshots,
// and dossier.json built by the vendored makefun-board library.
//
// Local run:
//   MAKEFUN_OUTPUT_DIR=out node main.ts --input <snapshot.json>
// In the grader the defaults apply: /input/snapshot.json in, /output out.

import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-board.ts';
import { boardIssue, boardSummary, buildRadar, dataScript, explainBoard, explainCategories, explainFarmPlan, parseSnapshot } from './lib/model.ts';

const here = dirname(fileURLToPath(import.meta.url));

function inputPath(argv: string[]): string {
  const flag = argv.indexOf('--input');
  if (flag >= 0 && argv[flag + 1]) return argv[flag + 1]!;
  return '/input/snapshot.json';
}

function outputDir(): string {
  const fromEnv = process.env.MAKEFUN_OUTPUT_DIR;
  return fromEnv && fromEnv.length > 0 ? fromEnv : '/output';
}

function main(): void {
  const snapshot = parseSnapshot(readFileSync(inputPath(process.argv.slice(2)), 'utf8'));
  const { board, radar } = buildRadar(snapshot);

  const issue = boardIssue(board, snapshot);
  if (issue) throw new Error('board refused: ' + issue);

  const out = outputDir();
  mkdirSync(out, { recursive: true });

  // The ranked board the gate checks: watchlist covered, ranks 1..n,
  // implied values non-increasing, six farm steps on every row.
  writeFileSync(join(out, 'board.json'), JSON.stringify({ rows: board }, null, 2) + '\n');

  // The dashboard page and the dataset it renders, with no network access.
  cpSync(join(here, 'dashboard'), join(out, 'dashboard'), { recursive: true });
  writeFileSync(join(out, 'data.js'), dataScript(radar));

  // Screenshots of the board, a detail view and a filtered view.
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

  // The dossier the judge reads, byte for byte as the library builds it.
  const dossier = buildDossier(out, { text_max_bytes: 65536 });
  writeFileSync(join(out, 'dossier.json'), dossier);

  const watch = new Set(snapshot.watchlist);
  const covered = board.filter((row) => watch.has(row.slug)).length;
  const summary = boardSummary(board, snapshot, radar.live_size);
  console.log(
    'token radar: ' + board.length + ' rows, watchlist ' + covered + '/' + snapshot.watchlist.length +
      ', early ' + radar.early_size + ', live ' + radar.live_size,
  );
  console.log(explainBoard(board, snapshot));
  for (const line of explainCategories(board, snapshot, 3)) console.log(line);
  if (board.length > 0) console.log(explainFarmPlan(board[0]!));
  console.log('top protocol: ' + summary.top_slug + ', total implied $' + summary.total_implied_usd);
}

main();
