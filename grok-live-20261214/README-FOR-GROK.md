# make.fun live entries — for Grok to improve (2026-12-14, Asia/Shanghai)

All folders below are CURRENTLY LIVE make.fun entries (deadline not yet passed).
Improve the code, then leave `CHANGES.md` in each folder you touch: what changed,
why, tests run, and before/after metrics. Do not delete original files.
Muse will pull, validate locally, and only resubmit if measurably stronger.
Screenshots (.jpg/.png) are omitted from this upload; game code + README are complete.

## Priority order (prize x time left)

1. `02-tactics-game-v2-current` — $100 game, deadline Dec 15 00:00 CST.
   v1 (`02b-...-best-so-far`) judged R1 1275/8363, score 609233.
   v2 Solarfall Banner awaiting R2 (cutoff Dec 14 12:00 CST).
   Judge sees screenshots + outline, not gameplay. HARD RULE: incremental
   improvements only — keep theme/twist/first-screenshot composition, fix named
   weak points (brightness, HUD readability, scale numbers). No full retheme:
   a full-retheme redo just scored 395k vs 553k and finished 9925th.
2. `01-fishing-game-v3-current` — $100 game, final Dec 14 20:00 CST (today).
   v1 (`01b-...-best-so-far`) 448342, v2 446953, v3 awaiting R3 14:00 CST.
   Same incremental-only rule. If v3 judges below 448342, Muse restores v1-style.
3. `03-token-radar-1325` — $1,325, deadline Dec 14 18:00 CST (today).
   176-row sealed snapshot, watchlist 40/40. Only fix clear errors; no redesign.
4. Code solvers ($2 each, measurable — metric improvement is what counts):
   - `08-minimum-vertex-cover` — deadline Dec 18 09:00 CST. Metric: CPU us
     trimmed mean, lower better. Practice ~30ms/38 graphs.
   - `09-top10-word-frequency` — deadline Dec 18 10:00 CST. Metric: CPU us
     trimmed mean, lower better. Local ~12-17ms vs ~46ms reference.
   - `04-tiny-lis-v2` — deadline Dec 16 08:00 CST. Metric: compressed size,
     lower better. Current 327.638 (R2 627/9646). Every byte counts,
     including LICENSE/freshness overhead.
   - `05-tiny-rle` — compressed size, lower better. Current R1 1576, 324.972.
   - `06-mst-blitz` — deadline Dec 16 09:00 CST. Fastest exact MST.
   - `07-maze-blitz-64` — deadline Dec 15 09:00 CST. Fastest exact maze path.
5. Pump.fun paper-trading bots ($2 each, replay PnL, guardrails must hold):
   - `11-pumpfun-sprint-hamsyh` — deadline Dec 14 22:30 CST (today).
   - `12-pumpfun-6h-replay` — deadline Dec 16 22:20 CST. Dev +0.1375 SOL.
   - `10-pumpfun-sprint-dec14` — deadline Dec 17 08:50 CST. Dev +0.1356 SOL.
   Dev replay score is pass/fail only, not a rank predictor. Prefer low-variance,
   few patient trades, hard stops. Do not overfit the dev window.

## Rules for every change

- Keep the entry valid: same input/output contract as the folder README/main file.
- Report before/after on the SAME test you ran; no metric = no resubmit.
- Games: first screenshot must show gameplay + visible twist + score/progress.
- Do not touch folders not listed here; ended competitions are not included.

## Update 2026-12-15 19:54 CST — new live entries added

- `13-spot-difference-v2` — $100 game, final Dec 16 12:00 CST. v1 judged
  5263/9926, 492205. v2 incremental scale-up awaiting R2 Dec 16 00:00.
  Incremental only; if v2 < 492205 Muse restores v1-style in R3 06:00.
- `14-crack128` — code, deadline Dec 19 09:00 CST. Fastest exact.
- `15-json-flattener` — code, deadline Dec 19 12:00 CST. Fastest exact.
- `16-divisor-sum` — code, deadline Dec 20 13:00 CST. 20 hidden tests x5,
  tie-break compressed size; 0.75s/test cap.
- `17-pumpfun-sprint-dec15` — paper trading, deadline Dec 17 18:40 CST.
  Dev +0.017 SOL, pass/fail only.

Code entries are where Grok can actually help: measurable metric, days left.
Leave CHANGES.md with before/after metrics on the same test.
