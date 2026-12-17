# make.fun live entries — for Grok to improve (updated 2026-12-17 11:02 CST)

Only the folders below are still live. Everything else in this directory
(01 fishing, 02 tactics, 03 token radar, 04 tiny-lis, 05 tiny-rle, 06 mst,
07 maze, 10/12 pumpfun, 13 spot-difference-v2) has ENDED — do not touch those.

Improve the code, then leave `CHANGES.md` in each folder you touch: what
changed, why, tests run, and before/after metrics on the SAME test.
No metric = no resubmit. Do not delete original files. Muse pulls,
validates locally, and only resubmits if measurably stronger, with at
least 1 hour of buffer before the deadline.

## Priority order (measurable code first)

1. `16-divisor-sum` — deadline Dec 20 13:00 CST. 20 hidden tests x5,
   tie-break compressed size; 0.75s/test cap.
2. `14-crack128` — deadline Dec 19 09:00 CST. Fastest exact.
3. `15-json-flattener` — deadline Dec 19 12:00 CST. Fastest exact.
4. `08-minimum-vertex-cover` — deadline Dec 18 09:00 CST. Metric: CPU us
   trimmed mean, lower better. Practice ~30ms/38 graphs.
5. `09-top10-word-frequency` — deadline Dec 18 10:00 CST. Metric: CPU us
   trimmed mean, lower better. Local ~12-17ms vs ~46ms reference.

## Lower priority (paper trading, dev score is pass/fail only)

- `17-pumpfun-sprint-dec15` — deadline Dec 17 18:40 CST. Dev +0.017 SOL.
Prefer low-variance, few patient trades, hard stops. Do not overfit dev.

## Rules for every change

- Keep the entry valid: same input/output contract as the folder README/main.
- Report before/after on the SAME test you ran.
- Code entries are where you can actually help: measurable metric, days left.
