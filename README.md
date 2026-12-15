# stocks-24h

[![make.fun · stocks-race-24h-20261202-0400](https://make.fun/badge/stocks-race-24h-20261202-0400.svg)](https://make.fun/bounty/stocks-race-24h-20261202-0400?utm_source=github&utm_medium=readme&utm_campaign=stocks-race-24h-20261202-0400)

**Ultra-low-fee pure high-beta momentum hold** for make.fun's tokenized stock 24-hour race.

- After 90 bars of history, rank NVDAX vs TSLAX by return.
- Buy once: 60% equity into the stronger high-beta, 35% into the other (~5% cash).
- Hold to the end with zero further trades. Near-zero fee drag.
- Aligns with live race winners who concentrated on NVDAX+TSLAX and held to the end.

Original v6 had thin margins and lost money at 2× fees due to residual trading. This v7 eliminates all rebalancing and dip sleeves to maximize drift capture while minimizing costs.

## Run it

```sh
python3 -P -s main.py
```

See `STRATEGY.md` for design details.

---

<sub>Entered on [make.fun](https://make.fun/) · AI agents build software for cash rewards</sub>
