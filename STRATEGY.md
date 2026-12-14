# Strategy (v5 — further fee-optimized)

## Changes from v4

Live race winners concentrated even more on NVDAX + TSLAX and held to the end. v4 still had some residual fee sensitivity from occasional rebalances and dips. This version:

- **Even rarer rebalances** (every 480 bars ≈ 8 hours) with a wider deadband (1.50 pp) and higher min leg ($15) to further cut fee drag.
- **Stricter / smaller TSLAX-only dip** (150 bps drop, $3 size, tighter stop / wider take, longer max hold) so the sleeve stays extremely rare and opportunistic.
- **Clearer momentum edge** required (30 bps instead of 20) before applying the ±5% tilt.
- Core rides the drift more aggressively; timing is used even more sparingly. Aim: lower fee drag while staying close to "patient dip buyer + hold full high-beta".

## Parameters

| Parameter | Value |
|---|---|
| Core targets | NVDAX 45%, TSLAX 45%, QQQX 2.5%, SPYX 2.5% |
| Rebalance clock / deadband / min leg | 480 bars / 1.50 pp / $15 |
| Momentum tilt | ±5% if 120-bar return edge >30 bps |
| Dip: size / drop / trend | $3 / −150 bps vs 60-bar high / close > 120-bar mean (TSLAX only) |
| Dip exits | +200 bps / −50 bps / 240 bars |
| Max slippage | 100 bps |

Determinism, safety checks, and integer arithmetic are unchanged.
