# Strategy (v12 — risk-adjusted relative strength + exposure scaling + limited dip sleeve)

## Changes from v11

v11 was pure one-shot hold. v12 keeps that core while adding a small opportunistic dip sleeve:

- **Core allocation unchanged**: risk-adjusted relative strength, confidence scaling, dual high-beta preference, market filter.
- **Dip sleeve**: After the initial allocation, if a held high-beta symbol (NVDAX/TSLAX) dips ≥80 bps from its recent high and the relative signal remains non-negative, buy a small additional slice (up to ~15% of equity, max 2 adds per symbol) using remaining cash.
- Still minimal trading: the sleeve is strictly additive (no sells/rebalances), capped, and only on meaningful dips with supportive signals. Fee drag stays low.
- Improves participation in mean-reversion moves common in 1-minute bars without the over-trading that hurt earlier versions.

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
| Dip threshold | 80 bps from recent high |
| Max dip adds | 2 per symbol |
| Dip add size | up to 15% equity |
| Subsequent trading | Only limited dip adds |
| Max slippage | 100 bps |

Determinism, safety checks, and integer arithmetic are unchanged.
