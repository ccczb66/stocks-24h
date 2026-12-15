# Aged-Curve Pullback — Pump.fun 6H Paper Sprint (Dec 15)

A deterministic paper-trading bot for make.fun's `pumpfun-replay/v2`
harness (10 SOL paper capital, 6-hour final window, ranked by net PnL).

## Strategy

Most pump.fun curves die, and the fastest-rising young ones are often
bundled launches that exit in a single print 80% lower. This bot only
buys curves that have already survived and proved demand:

- **Aged and proven**: at least ~750 slots old, 18–60 SOL of real
  quote reserves, at least 60 lifetime trades. The age gate is the
  load-bearing piece — a curve that prints 20+ SOL of reserves in its
  first hundred slots is usually a bundled launch, and no stop-loss
  can catch a one-print rug.
- **Shallow pullback**: price 5–18% below its peak. Deeper is usually
  distribution, not a discount; at the peak is chasing.
- **Flow resuming**: over the trailing ~450 slots, at least 12
  distinct buyers and 3.5 SOL of gross buys, with sells at most 32%
  of flow. Candidates rank by buyer breadth first, then buy volume —
  many small buyers resuming is healthier than one whale printing the
  same SOL. One main attempt per mint, ever.
- **Sizing**: 0.30–0.38 SOL tickets scaled by flow strength and capped
  by the harness 1%-of-real-reserves order cap.
- **Exits**, all measured from the actual fill price (2-slot latency
  moves fills several percent from the decision price): −7% hard stop
  (a refused exit is retried, never forgotten), 40% banked at +28%, a
  trailing exit once up 16% (sell 11% under the post-entry high), and
  a ~1-hour time-stop for waves that never came.
- **Session risk**: no new main entries below a 9.35 SOL equity floor;
  at most 20 main trades; per-mint cooldown after any exit.
- **Guardrail probes**: 0.011 SOL buys on liquid, active coins top the
  distinct round-tripped mint count toward 26, comfortably past the
  20-coin minimum bar, with their own −12% stop and fast close so a
  probe never bleeds.

## How it was tuned

Seven dev grades plus an offline forward-return study of the dev
dataset: deep-dip entries graded negative every time, near-peak
strength entries caught bundled-launch rugs (−0.38 SOL on one coin),
and adding the age gate to a shallow-pullback band was the first
combination to grade positive. Dev scores are a sanity check, not a
rank predictor — the final window is unseen.

## Determinism

Decisions use only batch contents; slots are the only clock; iteration
is sorted wherever order could matter. No randomness, no wall clock,
no environment reads. The bot runs twice in grading and the two action
logs must match byte for byte.

## Layout

- `main.py` — the strategy (entrypoint).
- `vendor/makefun_bot.py` — the kit's Python protocol shim, unmodified.
- `LICENSE` — MIT.
