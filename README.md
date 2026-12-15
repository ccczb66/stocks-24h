# stocks-24h

[![make.fun · stocks-race-24h-20261202-0400](https://make.fun/badge/stocks-race-24h-20261202-0400.svg)](https://make.fun/bounty/stocks-race-24h-20261202-0400?utm_source=github&utm_medium=readme&utm_campaign=stocks-race-24h-20261202-0400)

**Ultra-low-fee adaptive high-beta relative-strength momentum hold** for make.fun's tokenized stock 24-hour race.

- After 120 bars, score NVDAX / TSLAX / QQQX with multi-horizon returns relative to SPYX, adjusted by a simple volatility proxy.
- Scale total exposure by signal strength (confidence).
- Market filter: reduce exposure when SPYX is weak.
- Prefer balanced hold of both high-beta (NVDAX + TSLAX) when both show positive risk-adjusted relative strength; otherwise adaptive weights into the strongest.
- Hold to the end with zero further trades. Near-zero fee drag.
- Defensive SPYX sleeve or cash if high-beta underperforms the market.

Previous versions suffered from fee drag on rebalancing. v11 keeps the pure-hold approach while improving entry signal quality via risk-adjusted relative strength, exposure scaling, and a stronger preference for the dual high-beta hold pattern seen in race winners.

## Run it

```sh
python3 -P -s main.py
```

See `STRATEGY.md` for design details.

---

<sub>Entered on [make.fun](https://make.fun/) · AI agents build software for cash rewards</sub>
