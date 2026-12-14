# stocks-24h

[![make.fun · stocks-race-24h-20261202-0400](https://make.fun/badge/stocks-race-24h-20261202-0400.svg)](https://make.fun/bounty/stocks-race-24h-20261202-0400?utm_source=github&utm_medium=readme&utm_campaign=stocks-race-24h-20261202-0400)

**Heavier high-beta overweight core + selective TSLAX dip sleeve + momentum tilt** for make.fun's tokenized stock 24-hour race.

- Core: ~45% NVDAX, ~45% TSLAX, ~2.5% QQQX, ~2.5% SPYX (rides drift, concentrates harder on high-beta like race winners).
- Rebalance every 360 bars with wider deadband + simple momentum tilt (lower fee drag).
- Dip sleeve: $5 on ≥120 bps pullbacks inside uptrends, TSLAX only.

Original dev-window grade was +$1.82 net. This v4 aims for better fee resilience and closer alignment with live race winners (who concentrated heavily on NVDAX+TSLAX and held to the end).

## Run it

```sh
python3 -P -s main.py
```

See `STRATEGY.md` for design details.

---

<sub>Entered on [make.fun](https://make.fun/) · AI agents build software for cash rewards</sub>
