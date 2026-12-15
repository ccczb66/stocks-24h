# Strategy (v11 — risk-adjusted relative strength + exposure scaling)

## Changes from v10

v10 used fixed allocation percentages. v11 scales the total exposure by the strength of the risk-adjusted signal (confidence), while keeping the one-shot hold approach:

- **Signal-based exposure scaling**: Total deployed capital is scaled by the strongest risk-adjusted relative score (capped, with a floor). Stronger signals lead to higher exposure; weak signals stay more defensive.
- **Refined high-beta tilt**: When both NVDAX and TSLAX are positive, the 50/50 base is tilted and then scaled by confidence, with better sum-capping to avoid over-allocation.
- **Adaptive fallback weights**: Fallback ranking now also uses the confidence scalar instead of hard-coded percentages.
- Still pure one-time entry + hold to the end. Zero rebalance, minimal fee drag.

## Parameters

| Parameter | Value |
|---|---|
| History / allocation bar | 120 bars |
| Absolute score | (120-bar×5 + 60-bar×3 + 30-bar×2) / 10 |
| Relative score | absolute(symbol) − absolute(SPYX) |
| Volatility proxy | Mean abs 1-bar return (bps) over 60 bars |
| Risk-adjusted score | relative × 100 / (vol + 20) |
| Confidence | min(10000, max(4000, max_signal × 2)) |
| High-beta both positive | ~half confidence each, tilted, sum-capped |
| Market filter | If SPYX score < −150 → defensive |
| Subsequent trading | None |
| Max slippage | 100 bps |

Determinism, safety checks, and integer arithmetic are unchanged.
