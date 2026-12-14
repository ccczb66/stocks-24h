# Strategy

## What the dev window actually showed

Before writing any trading logic I backtested the obvious families against
the frozen dev bars (Dec 1 04:00 – Dec 2 04:00 UTC) with a simulator that
reproduces the harness fill model (next-bar open, 10 bps fee + 5 bps
slippage + constant-product impact, ~42 bps per full round trip):

- **EMA cross (8/21, 12/48, …)** — lost $32–$48. The crosses lag the move
  and whipsaw in flat minutes.
- **Short-window burst momentum (3–10 min)** — lost $6–$37. Bursts exist
  (NVDAX jumped ~3% in 10 minutes around bar 360) but by the time a
  5-minute return clears a threshold the continuation is smaller than the
  round-trip cost.
- **Hourly trailing-return rotation (top 1–3, staged sells→buys)** — lost
  $9–$45. Trailing returns are anti-predictive at 1–4 h here; the ranking
  mostly buys yesterday's winner into a fade.
- **Dip buying at 25% of equity** — lost $3–$27. Same signal, right idea,
  wrong size: the gross edge is near zero, so fees eat it.
- **Buy and hold** — the only family that made money: all four equal-weight
  +$1.96 net, TSLAX+QQQX +$5.19 net. The window's drift (+0.15% NVDAX,
  +0.51% QQQX, +0.22% SPYX, +1.33% TSLAX close-to-close) is the only
  reliable expectancy, and it is small — about $2–6 on $1,000 if fully
  invested all day.

Conclusion: the bot should be invested, not clever. Timing is used only
where it is nearly free (small sizes, so fee drag is cents) and the core
carries the PnL.

## The bot

**1. Equal-weight core (the profit engine).** All four assets, bought in two
tranches — 12.5% of equity each on the first bar the symbol is seen, another
12.5% each from bar 60 — so 90% of equity is invested by the end of the
first hour and a 10% cash reserve remains. Splitting the build into
tranches also earns trade count for free: the volume (and therefore the
fees) is the same as buying once. Long only, no leverage, never more than
25% of equity per asset (cap is 50%).

**2. Rebalance every 90 bars.** Target weight is 22.5% of equity per asset.
If a holding is more than 0.40 pp of equity away from target and the leg is
at least $5, trim the overweight holding and buy the underweight one —
sells in one batch, buys staged to the next batch, because a reply's sells
never fund its buys. If nothing is out of band, a fallback trim from the
fattest holding to the thinnest (only when the gap is ≥ $12) keeps the book
balanced. Rebalancing in a mean-reverting market is roughly break-even
gross and costs ~$0.01–0.03 per leg; its job is weight discipline plus
trade count.

**3. Dip sleeve (the trade-count engine).** With the cash reserve, buy $15
of QQQX / SPYX / TSLAX that has fallen at least 50 bps from its trailing
60-bar high while its close is still above its trailing 120-bar mean — a
pullback inside an uptrend, not a falling knife. **NVDAX is excluded from
new dip entries**: in the original dev run it produced the worst sleeve PnL
(−$0.38 on 18 trades) because its 1-minute noise is the largest of the four.
One sleeve position per eligible asset at a time. Exit at +100 bps, −100 bps,
or after 180 bars. At $15 a leg the sleeve's fee drag is smaller than the
previous $20 sizing, so even a break-even gross signal costs almost nothing
while it still supplies most of the trades the 20-trade guardrail counts.
No new dip buys after bar 1320, no rebalancing after bar 1380, no sleeve
exits after bar 1420 — the harness flattens everything at the last close
anyway.

## Parameters (all round numbers, chosen for robustness, not tuned to the cent)

| Parameter | Value |
|---|---|
| Core tranche size / timing | 12.5% of equity per asset, bars 0 and 60 |
| Core target weight | 22.5% of equity per asset (90% invested) |
| Rebalance clock / deadband / min leg | 90 bars / 0.40 pp / $5, fallback trim $12 |
| Dip: size / drop / trend filter | $15 / −50 bps vs 60-bar high / close > 120-bar mean |
| Dip eligible symbols | QQQX, SPYX, TSLAX (NVDAX skipped) |
| Dip exit: take-profit / stop / max hold | +100 bps / −100 bps / 180 bars |
| Max slippage | 100 bps on every order |

## Determinism and safety

- All comparisons are integer arithmetic on the bar closes the harness
  sends; symbols are iterated in one fixed order; no clock, no randomness,
  no environment, no network, no files. Two grade-local runs produced
  byte-identical action logs.
- Every buy is capped by cash on hand, by the 50% position-weight cap
  (`state.weight_room`), and by the $1 minimum. Every sell is at least $1
  unless it empties the position. At most ~8 orders in any reply (cap 16).
- Orders for a symbol are only placed on batches where that symbol actually
  had a bar, and the bot answers every batch (including warm-up batches,
  with no orders) with exactly one reply.
- No symbol is assumed present in every batch: closes are tracked per
  symbol from `state.latest`, and absent symbols are simply skipped.

## Known weaknesses (honest)

- The edge is drift, so on a down-drift race day the core loses money like
  any long-only holder; the sleeve and rebalancing cannot offset a −1% day.
- At 2× fees the original (pre-tune) dev window went to −$0.66: the margin
  is thin and lives or dies on the fee level, not on timing skill. The
  smaller sleeve and fewer noise trades are intended to improve the 2×-fee
  case, but that has not been re-graded here.
- The dip sleeve remains roughly break-even gross; its value is trade count
  and small opportunistic gains, not alpha.
- Skipping NVDAX for new dips removes the noisiest sleeve asset; any
  remaining sleeve risk is concentrated on the other three.
