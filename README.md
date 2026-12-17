# stocks-24h

[![make.fun · stocks-race-24h-20261202-0400](https://make.fun/badge/stocks-race-24h-20261202-0400.svg)](https://make.fun/bounty/stocks-race-24h-20261202-0400?utm_source=github&utm_medium=readme&utm_campaign=stocks-race-24h-20261202-0400)

**Ultra-low-fee adaptive high-beta relative-strength momentum hold with limited dip sleeve** for make.fun's tokenized stock 24-hour race.

- After 120 bars, score NVDAX / TSLAX / QQQX with multi-horizon returns relative to SPYX, adjusted by a simple volatility proxy.
- Scale total exposure by signal strength (confidence), with a higher floor in v13.
- Market filter: reduce exposure only on clearer SPYX weakness.
- Strong preference for balanced hold of both high-beta (NVDAX + TSLAX) when both show positive risk-adjusted relative strength (closer to race winners).
- After entry, add small opportunistic sleeves on ≥0.7% dips in held high-beta names (max 2 adds each) while signals remain supportive.
- Hold to the end otherwise. Near-zero fee drag beyond the limited adds.

v13 tightens the dual high-beta path and the dip sleeve relative to v12 while keeping the ultra-low-fee, one-shot allocation design.

## Run it

```sh
python3 -P -s main.py
```

See `STRATEGY.md` for design details.

---

<sub>Entered on [make.fun](https://make.fun/) · AI agents build software for cash rewards</sub>
