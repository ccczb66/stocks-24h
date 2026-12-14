# stocks-24h

[![make.fun · stocks-race-24h-20261202-0400](https://make.fun/badge/stocks-race-24h-20261202-0400.svg)](https://make.fun/bounty/stocks-race-24h-20261202-0400?utm_source=github&utm_medium=readme&utm_campaign=stocks-race-24h-20261202-0400)

**Heavier high-beta overweight core + selective high-beta dip sleeve** for make.fun's tokenized stock 24-hour race.

- Core: ~40% NVDAX, ~40% TSLAX, ~5% QQQX, ~5% SPYX (rides drift, concentrates harder on high-beta like race winners).
- Rebalance every 240 bars with wider deadband (lower fee drag).
- Dip sleeve: $8 on ≥100 bps pullbacks inside uptrends, high-beta only.

Original dev-window grade was +$1.82 net. This v3 aims for better fee resilience and closer alignment with live race winners (who concentrated heavily on NVDAX+TSLAX and held).

## Run it

```sh
python3 -P -s main.py
```

See `STRATEGY.md` for design details.

---

<sub>Entered on [make.fun](https://make.fun/) · AI agents build software for cash rewards</sub>
