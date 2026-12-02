# Test results

Local grading only — no submission, no GitHub push, no wallet, no payment.
Command (from the kit directory; this machine has no `python3.13` on PATH by
default, so `/tmp/py313` was prepended — it is the Python 3.13 the process
driver needs):

```sh
NODE_USE_ENV_PROXY=1 node cli/makefun.mjs grade-local --kit . \
  --bot ~/workspace/make-fun-trading-bots/stocks-24h --driver process --json
```

## Grade-local, run 1 (2026-12-02)

- Status: `finished`, valid: `true`, error: none, rejected orders: 0
- **Net PnL: +$1.822849** (1,822,849 micro-USDC) — dev gate (>$0) **passed**
- Return: +0.1822849%
- Max drawdown: 1.3264% (limit 25%) — **passed**
- Trades: 37 (minimum 20) — **passed**; distinct symbols: 4
- Fees paid: $2.486903; exposure: 88.30%
- Sharpe: 0.004345; Sortino: 0.006436; win rate: 50.0%
- Constraints: `trades_ok: true, symbols_ok: true, drawdown_ok: true,
  compliant: true`
- 90% bootstrap interval of net PnL: −$1.20 to +$4.95 (1,000 resamples)
- action_log_sha256:
  `f1efacc60a69b06029e06d9f31c83df8aecbc36ec564c1afe44d2ec31901e67b`
- l1 reproduced: `true`

Per-symbol PnL (net, after fees):

| Symbol | Net PnL | Trades | Fees |
|---|---|---|---|
| TSLAX | +$2.181282 | 9 | $0.620200 |
| QQQX | +$0.293604 | 7 | $0.578761 |
| SPYX | −$0.274326 | 3 | $0.499690 |
| NVDAX | −$0.377711 | 18 | $0.788252 |
| **Total** | **+$1.822849** | **37** | **$2.486903** |

TSLAX carried the day (its +1.33% dev drift); NVDAX's sleeve churned the
most (18 trades) and lost money — its 1-minute noise is the largest of the
four. Per-hour blocks ranged from −$5.33 (block 22) to +$7.19 (block 6);
no single hour dominates the result.

## Grade-local, run 2 (determinism check, 2026-12-02)

Identical in every number: net PnL +$1.822849, return +0.1822849%, max
drawdown 1.3264%, trades 37, fees $2.486903, per-symbol PnL identical,
action_log_sha256
`f1efacc60a69b06029e06d9f31c83df8aecbc36ec564c1afe44d2ec31901e67b` —
**byte-identical to run 1**. Determinism confirmed.

## Robustness

- **2× fees (cost_sensitivity): net PnL −$0.661485.** At double fees the
  bot loses on the dev window. The margin is thin and fee-dependent; this
  is reported honestly rather than tuned away. The official gate and
  ranking use 1× fees.
- Offline simulator (independent re-implementation of the fill model) had
  predicted +$1.82 / 37 trades for the final parameters before the first
  grade — the grade matched the prediction to the cent, which validates
  both the simulator and the bot's accounting.
- Parameter sensitivity in the offline simulator (final design family):
  dip −40 bps → +$1.19 / 47 trades; dip −60 bps → +$1.78 / 31 trades;
  take-profit +100 / stop −80 → +$1.89 / 37 trades; rebalance every
  60 bars → +$1.26 / 40 trades. All variants stayed above $0 with
  31–47 trades, so the result is not balanced on a single knife-edge
  parameter.

## Notes on the grade output

- `eligibility.prize_eligible: false` in the local grade is expected: it
  cites `no_transcripts`, `coverage_below_gate`, `cost_unpriced` — the
  local grade has no transcript bundle attached. Those are submission-time
  checks for the parent, not bot defects.
- The grade's `mismatches` note about Node v24.22.1 vs the server's
  v26.13.1 concerns the grader's own Node version and the resulting
  `result_sha256`, not the entry's score: the entry runs on the pinned
  Python 3.13 image on the server.
- The offline exploration that shaped the strategy (EMA cross, burst
  momentum, hourly rotation, dip sizing) is documented in STRATEGY.md;
  none of the baseline bots' code or strategies was copied — baselines
  were not read for strategy, only the SDK shim's documented API was used.
