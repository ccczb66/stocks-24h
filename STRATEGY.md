# Strategy (v2 — improved)

## Changes from original

The original equal-weight core + frequent rebalance + loose dip worked on the
dev window (+$1.82) but suffered from fee drag (2× fees → negative). Live
race winners concentrated on NVDAX + TSLAX. This version:

- **Overweights high-beta** (NVDAX/TSLAX ≈32.5% each, QQQX/SPYX ≈12.5% each).
- **Rebalances half as often** (every 180 bars) with a wider deadband (0.60 pp)
  and higher min leg ($8) to cut unnecessary fees.
- **Stricter dip filter** (70 bps drop vs 50) and slightly smaller size ($12)
  so the sleeve stays opportunistic rather than churny. NVDAX is re-allowed
  because the stricter entry reduces noise trades.

Core still rides the drift; timing is used only where the cost is tiny.

## Parameters

| Parameter | Value |
|---|---|
| Core targets | NVDAX 32.5%, TSLAX 32.5%, QQQX 12.5%, SPYX 12.5% |
| Rebalance clock / deadband / min leg | 180 bars / 0.60 pp / $8 |
| Dip: size / drop / trend | $12 / −70 bps vs 60-bar high / close > 120-bar mean |
| Dip exits | +120 bps / −100 bps / 180 bars |
| Max slippage | 100 bps |

Determinism, safety checks, and integer arithmetic are unchanged.
