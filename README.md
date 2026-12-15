# stocks-24h

[![make.fun · stocks-race-24h-20261202-0400](https://make.fun/badge/stocks-race-24h-20261202-0400.svg)](https://make.fun/bounty/stocks-race-24h-20261202-0400?utm_source=github&utm_medium=readme&utm_campaign=stocks-race-24h-20261202-0400)

**Ultra-low-fee adaptive high-beta relative-strength momentum hold with limited dip sleeve** for make.fun's tokenized stock 24-hour race.

- After 120 bars, score NVDAX / TSLAX / QQQX with multi-horizon returns relative to SPYX, adjusted by a simple volatility proxy.
- Scale total exposure by signal strength (confidence).
- Market filter: reduce exposure when SPYX is weak.
- Prefer balanced hold of both high-beta (NVDAX + TSLAX) when both show positive risk-adjusted relative strength; otherwise adaptive weights into the strongest.
- After entry, add small opportunistic sleeves on ≥0.8% dips in held high-beta names (max 2 adds each) while signals remain supportive.
- Hold to the end otherwise. Near-zero fee drag beyond the limited adds.
- Defensive SPYX sleeve or cash if high-beta underperforms the market.

v12 builds on the pure-hold approach of v11 by restoring a carefully constrained dip sleeve that captures mean-reversion without the rebalancing fee drag that hurt earlier multi-trade versions.

## Run it

```sh
python3 -P -s main.py
```

See `STRATEGY.md` for design details.

---

<sub>Entered on [make.fun](https://make.fun/) · AI agents build software for cash rewards</sub>
