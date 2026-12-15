# Strategy (v9 — relative strength + market filter)

## Changes from v8

v8 used absolute multi-horizon scores. v9 improves signal quality with relative strength and a market regime filter, while keeping the pure one-shot hold approach and zero subsequent trades:

- **Relative strength**: Scores for NVDAX, TSLAX and QQQX are computed relative to SPYX, so we favor names that are actually outperforming the broad market rather than just rising with the tide.
- **Market filter**: If SPYX is down more than 100 bps on the multi-horizon score, exposure is reduced or the bot stays in cash / small SPYX. This avoids buying high-beta into a weak market.
- **Candidate set expanded**: QQQX is now considered alongside NVDAX/TSLAX; the top two by relative strength receive the allocation.
- **Adaptive weights refined**: Weights depend on both the absolute relative score and the gap between the top two names. Cash buffer is larger when signals are weaker.
- Still one-time entry only; fee drag remains minimal.

## Parameters

| Parameter | Value |
|---|---|
| History / allocation bar | 120 bars |
| Absolute score | (120-bar×5 + 60-bar×3 + 30-bar×2) / 10 |
| Relative score | absolute(symbol) − absolute(SPYX) |
| Market filter | If SPYX score < −100 → defensive |
| Targets (strong) | Gap >250: 70/20; >80: 60/25; else 50/35 |
| Defensive | SPYX 25–30% or cash |
| Subsequent trading | None |
| Max slippage | 100 bps |

Determinism, safety checks, and integer arithmetic are unchanged.
