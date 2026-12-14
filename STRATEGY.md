# Strategy (v3 — further improved)

## Changes from v2

Live race winners concentrated even more on NVDAX + TSLAX and held longer. v2 still had some fee sensitivity. This version:

- **Heavier high-beta overweight** (NVDAX/TSLAX 40% each, QQQX/SPYX 5% each) to better match winner concentration.
- **Rebalances less often** (every 240 bars) with a wider deadband (0.80 pp) and higher min leg ($10) to further cut fee drag.
- **Stricter high-beta-only dip** (100 bps drop, $8 size, only NVDAX/TSLAX, tighter exits) so the sleeve stays rare and opportunistic.

Core rides the drift more aggressively; timing is used even more sparingly.

## Parameters

| Parameter | Value |
|---|---|
| Core targets | NVDAX 40%, TSLAX 40%, QQQX 5%, SPYX 5% |
| Rebalance clock / deadband / min leg | 240 bars / 0.80 pp / $10 |
| Dip: size / drop / trend | $8 / −100 bps vs 60-bar high / close > 120-bar mean (high-beta only) |
| Dip exits | +150 bps / −80 bps / 120 bars |
| Max slippage | 100 bps |

Determinism, safety checks, and integer arithmetic are unchanged.
