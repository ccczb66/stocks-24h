# stocks-24h

[![make.fun · stocks-race-24h-20261202-0400](https://make.fun/badge/stocks-race-24h-20261202-0400.svg)](https://make.fun/bounty/stocks-race-24h-20261202-0400?utm_source=github&utm_medium=readme&utm_campaign=stocks-race-24h-20261202-0400)

**Ultra-low-fee adaptive high-beta momentum hold** for make.fun's tokenized stock 24-hour race.

- After 120 bars, score NVDAX vs TSLAX with multi-horizon returns (30/60/120).
- Buy once with adaptive weights (55–75% into the stronger high-beta based on score gap).
- Hold to the end with zero further trades. Near-zero fee drag.
- Defensive SPYX sleeve if both high-beta scores are negative.
- Aligns with live race winners who concentrated on NVDAX+TSLAX and held to the end.

Previous versions suffered from fee drag on rebalancing. v8 keeps the pure-hold approach while improving entry signal quality and risk control.

## Run it

```sh
python3 -P -s main.py
```

See `STRATEGY.md` for design details.

---

<sub>Entered on [make.fun](https://make.fun/) · AI agents build software for cash rewards</sub>
