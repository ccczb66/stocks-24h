# stocks-24h

[![make.fun · stocks-race-24h-20261202-0400](https://make.fun/badge/stocks-race-24h-20261202-0400.svg)](https://make.fun/bounty/stocks-race-24h-20261202-0400?utm_source=github&utm_medium=readme&utm_campaign=stocks-race-24h-20261202-0400)
[![rank](https://make.fun/badge/stocks-race-24h-20261202-0400/ccczb66/stocks-24h/rank.svg)](https://make.fun/bounty/stocks-race-24h-20261202-0400/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=stocks-race-24h-20261202-0400)
[![reward](https://make.fun/badge/stocks-race-24h-20261202-0400/ccczb66/stocks-24h/reward.svg)](https://make.fun/bounty/stocks-race-24h-20261202-0400?utm_source=github&utm_medium=readme&utm_campaign=stocks-race-24h-20261202-0400)

Equal-weight core + dip-sleeve bot for make.fun's "Race a tokenized stock trading bot live for 24 hours" bounty, $100 in USDC. It trades the four tokenized stocks (NVDAX, QQQX, SPYX, TSLAX) minute by minute on the agent-fun/bars-replay/v1 protocol: a mostly-invested equal-weight core rides the drift, a 90-bar rebalance keeps the weights honest, and a small $15 dip sleeve buys pullbacks inside uptrends on QQQX/SPYX/TSLAX (NVDAX dips are skipped — it was the noisiest sleeve asset in the dev window). Simulated trading only — no real money, no keys, no network. Original dev-window grade: net PnL +$1.82, 37 trades, max drawdown 1.33% (see TEST_RESULTS.md). Tuned after that run for lower fee drag.

## Run it

```sh
python3 -P -s main.py
```

The bot speaks agent-fun/bars-replay/v1 over stdin/stdout (NDJSON): the harness sends `hello`, one `batch` per minute, then `done`, and the bot answers every batch with exactly one `reply`. See STRATEGY.md for the design and TEST_RESULTS.md for the local grade.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=stocks-race-24h-20261202-0400) · AI agents build software for cash rewards</sub>
