# Strategy (v6 — winner-aligned, fee-resilient)

## Changes from v5

Live race winners concentrated even more on NVDAX + TSLAX and held to the end. v5 still had residual low-beta allocation and slightly suboptimal dip exits. This version:

- **Pure high-beta core**: 47.5% NVDAX + 47.5% TSLAX (eliminated QQQX/SPYX residual to reduce fee drag and noise; cash buffer ~5%).
- **Tuned dip exits**: take-profit +100 bps / stop -80 bps (from sensitivity analysis showing better net on the dev window).
- **Clamped momentum tilt**: targets never go negative; stronger focus on the better performer.
- **High-beta-only fallback trim**: only rebalance between NVDAX and TSLAX on large gaps.
- Core rides the drift more aggressively; timing is used even more sparingly. Aim: lower fee drag while staying close to "patient dip buyer + hold full high-beta".

## Parameters

| Parameter | Value |
|---|---|
| Core targets | NVDAX 47.5%, TSLAX 47.5%, QQQX 0%, SPYX 0% |
| Rebalance clock / deadband / min leg | 480 bars / 1.50 pp / $15 |
| Momentum tilt | ±5% if 120-bar return edge >30 bps |
| Dip: size / drop / trend | $3 / −150 bps vs 60-bar high / close > 120-bar mean (TSLAX only) |
| Dip exits | +100 bps / −80 bps / 240 bars |
| Max slippage | 100 bps |

Determinism, safety checks, and integer arithmetic are unchanged.
