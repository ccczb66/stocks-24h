# Strategy (v13 — stronger dual high-beta bias + tighter dip sleeve)

## Changes from v12

- **Stronger dual high-beta preference**: when both NVDAX and TSLAX show positive risk-adjusted relative strength, allocate a higher floor (~42% each) plus tilt, targeting closer to the pure high-beta hold that won the original race.
- **Higher confidence floor**: base exposure starts higher (5500+) so the bot is less under-invested on moderate signals.
- **Tighter dip sleeve**: threshold lowered to 70 bps (from 80), single-add size raised to 18% of equity, still capped at 2 adds per symbol and only when relative signal remains supportive.
- **Cleaner market filter**: defensive SPYX only on clearer weakness (SPYX score < -180) and with a smaller size.
- Core remains one-shot allocation + pure hold + limited additive dips only. Zero rebalancing, integer arithmetic, deterministic.

## Parameters

| Parameter | Value |
|---|---|
| History / allocation bar | 120 bars |
| Absolute score | (120-bar×5 + 60-bar×3 + 30-bar×2) / 10 |
| Relative score | absolute(symbol) − absolute(SPYX) |
| Volatility proxy | Mean abs 1-bar return (bps) over 60 bars |
| Risk-adjusted score | relative × 100 / (vol + 20) |
| Confidence | min(10000, max(5500, max_signal × 2.5)) |
| High-beta both positive | ~42% floor each + tilt, sum-capped to confidence |
| Market filter | If SPYX score < −180 → light defensive |
| Dip threshold | 70 bps from recent high |
| Max dip adds | 2 per symbol |
| Dip add size | up to 18% equity |
| Subsequent trading | Only limited dip adds |
| Max slippage | 100 bps |

Determinism, safety checks, and integer arithmetic are unchanged.
