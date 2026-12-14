# Strategy (v4 — improved)

## Changes from v3

Live race winners concentrated even more on NVDAX + TSLAX and held to the end. v3 still had some fee sensitivity and dip churn on NVDAX. This version:

- **Heavier high-beta overweight** (NVDAX/TSLAX 45% each, QQQX/SPYX 2.5% each) to better match winner concentration.
- **Rebalances less often** (every 360 bars) with a wider deadband (1.00 pp) and higher min leg ($10) to further cut fee drag.
- **Stricter TSLAX-only dip** (120 bps drop, $5 size, tighter exits, longer max hold) so the sleeve stays rare and opportunistic.
- **Simple momentum tilt** (±5% on rebalance toward the better 120-bar high-beta performer).

Core rides the drift more aggressively; timing is used even more sparingly. Aim: lower fee drag while staying close to "patient dip buyer + hold full high-beta".

## Parameters

| Parameter | Value |
|---|---|
| Core targets | NVDAX 45%, TSLAX 45%, QQQX 2.5%, SPYX 2.5% |
| Rebalance clock / deadband / min leg | 360 bars / 1.00 pp / $10 |
| Momentum tilt | ±5% if 120-bar return edge >20 bps |
| Dip: size / drop / trend | $5 / −120 bps vs 60-bar high / close > 120-bar mean (TSLAX only) |
| Dip exits | +180 bps / −60 bps / 180 bars |
| Max slippage | 100 bps |

Determinism, safety checks, and integer arithmetic are unchanged.
