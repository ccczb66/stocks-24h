# Strategy (v8 — multi-horizon adaptive high-beta momentum hold)

## Changes from v7

v7 used a single 90-bar return and fixed 60/35 split. v8 improves signal quality and risk control while keeping zero subsequent trades:

- **Multi-horizon score**: 120-bar, 60-bar and 30-bar returns, weighted toward the longer horizon.
- **Adaptive targets**: stronger high-beta receives 55–75% depending on the score gap (stronger divergence → more concentration).
- **Defensive fallback**: if both high-beta scores are negative, a small SPYX position (or pure cash) is used instead of forcing high-beta.
- Still one-time entry only; fee drag remains minimal.

## Parameters

| Parameter | Value |
|---|---|
| History / allocation bar | 120 bars |
| Score | (120-bar×5 + 60-bar×3 + 30-bar×2) / 10 |
| Targets (positive) | Gap >300 bps: 75/20; >100: 65/30; else 55/40 |
| Defensive | SPYX 40% if better, else cash |
| Subsequent trading | None |
| Max slippage | 100 bps |

Determinism, safety checks, and integer arithmetic are unchanged.
