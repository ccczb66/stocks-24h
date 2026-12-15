# Strategy (v10 — risk-adjusted relative strength + balanced high-beta hold)

## Changes from v9

v9 used raw relative multi-horizon scores. v10 adds a simple volatility adjustment and prefers more balanced high-beta holdings when both NVDAX and TSLAX show positive relative strength (closer to observed race winners):

- **Risk-adjusted scoring**: Relative strength is divided by a volatility proxy (mean absolute 1-bar return over 60 bars). High-volatility names receive lower effective scores.
- **Balanced high-beta preference**: When both NVDAX and TSLAX have positive risk-adjusted relative scores, allocate ~45/45 tilted toward the stronger name (still one-shot). This matches the "hold full NVDAX+TSLAX" pattern of top leaderboard entries.
- **Softer market filter**: Defensive threshold moved to SPYX score < −150; still reduces exposure in weak markets but less aggressively.
- **Fallback ranking**: When the balanced high-beta condition is not met, rank by risk-adjusted score and allocate to top two with adaptive weights.
- Still pure one-time entry + hold to the end. Zero rebalance, minimal fee drag.

## Parameters

| Parameter | Value |
|---|---|
| History / allocation bar | 120 bars |
| Absolute score | (120-bar×5 + 60-bar×3 + 30-bar×2) / 10 |
| Relative score | absolute(symbol) − absolute(SPYX) |
| Volatility proxy | Mean abs 1-bar return (bps) over 60 bars |
| Risk-adjusted score | relative × 100 / (vol + 20) |
| High-beta both positive | ~45/45 tilted by risk-adjusted strength |
| Market filter | If SPYX score < −150 → defensive |
| Subsequent trading | None |
| Max slippage | 100 bps |

Determinism, safety checks, and integer arithmetic are unchanged.
