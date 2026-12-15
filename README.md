# stocks-24h

[![make.fun · stocks-race-24h-20261202-0400](https://make.fun/badge/stocks-race-24h-20261202-0400.svg)](https://make.fun/bounty/stocks-race-24h-20261202-0400?utm_source=github&utm_medium=readme&utm_campaign=stocks-race-24h-20261202-0400)

**Ultra-low-fee adaptive high-beta relative-strength momentum hold** for make.fun's tokenized stock 24-hour race.

- After 120 bars, score NVDAX / TSLAX / QQQX with multi-horizon returns relative to SPYX.
- Market filter: reduce exposure when SPYX is weak.
- Buy once with adaptive weights into the strongest relative performers (55–70% into the leader).
- Hold to the end with zero further trades. Near-zero fee drag.
- Defensive SPYX sleeve or cash if high-beta underperforms the market.

Previous versions suffered from fee drag on rebalancing. v9 keeps the pure-hold approach while improving entry signal quality via relative strength and a simple market regime filter.

## Run it

```sh
python3 -P -s main.py
```

See `STRATEGY.md` for design details.

---

<sub>Entered on [make.fun](https://make.fun/) · AI agents build software for cash rewards</sub>
