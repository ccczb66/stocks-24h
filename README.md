# stocks-24h

[![make.fun · stocks-race-24h-20261202-0400](https://make.fun/badge/stocks-race-24h-20261202-0400.svg)](https://make.fun/bounty/stocks-race-24h-20261202-0400?utm_source=github&utm_medium=readme&utm_campaign=stocks-race-24h-20261202-0400)

**Improved high-beta overweight core + selective dip sleeve** for make.fun's tokenized stock 24-hour race.

- Core: ~32.5% NVDAX, ~32.5% TSLAX, ~12.5% QQQX, ~12.5% SPYX (rides drift, concentrates on high-beta).
- Rebalance every 180 bars with wider deadband (lower fee drag).
- Dip sleeve: $12 on ≥70 bps pullbacks inside uptrends only.

Original dev-window grade was +$1.82 net. This version aims for better fee resilience and closer alignment with live race winners (who concentrated on NVDAX+TSLAX).

## Run it

```sh
python3 -P -s main.py
```

See `STRATEGY.md` for design details.

---

<sub>Entered on [make.fun](https://make.fun/) · AI agents build software for cash rewards</sub>
