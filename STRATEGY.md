# Strategy (v7 — ultra-low-fee pure high-beta momentum hold)

## Changes from v6

v6 still generated enough trades (rebalance + dip sleeve) that 2× fees turned the positive into a loss, and NVDAX churn hurt. Live race winners simply held full high-beta to the end.

This version:

- **One-time momentum allocation**: after 90 bars, put 60% into the better of NVDAX/TSLAX and 35% into the other.
- **Zero further trades**: no rebalance, no dip sleeve, no fallback trim. Hold to the end.
- Fee drag drops to the absolute minimum (entry only).
- Still pure high-beta; low-beta symbols never traded.

## Parameters

| Parameter | Value |
|---|---|
| History / allocation bar | 90 bars |
| Targets | Stronger high-beta 60%, weaker 35% |
| Subsequent trading | None |
| Max slippage | 100 bps |

Determinism, safety checks, and integer arithmetic are unchanged.
