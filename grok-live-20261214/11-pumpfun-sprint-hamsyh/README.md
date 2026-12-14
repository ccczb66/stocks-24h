# Patient Convex Momentum — Pump.fun Paper Sprint

Deterministic paper-trading bot for the pumpfun-replay/v2 harness.

Target card: ranking metric is Net PnL in lamports over a future
six-hour replay of post-close pump.fun chain data (higher is better),
starting from 10 SOL paper. Champion and top-50 values are unknown:
the field just opened and the final window does not exist yet.
Guardrails: a round trip of at least 0.01 SOL on at least 20 coins,
maximum drawdown at most 50%, and net PnL above zero (beating holding
cash) to take a paid place. Caps: at most 5 open positions, each order
at most 1% of a curve's real quote reserve.

Strategy in one sentence: buy only mature curves (25–80 SOL real
reserves) rising 60–150% over ~700 slots on broad many-wallet buy flow
(20+ buyers, 6+ SOL of buys in ~220 slots, 68%+ buy share, price still
within 8% of its lookback peak), stake 0.24 SOL, at most ten main
trades, cut at −5%, let winners run behind a 12% trailing exit that
arms at +18%, recycle every main position after 2400 slots, and stop
opening main trades below 9.6 SOL equity. A tiny 0.014 SOL probe pacer
on liquid mature coins keeps the distinct-coin guardrail on schedule.
No clock, no randomness: two executions agree byte for byte.

Dev-window check (pass/fail only, not a rank predictor): the kit's
published dev replay finished at −0.059 SOL over 36 round trips / 33
coins with guardrails met and 1.7% max drawdown, after tightening from
an initial −0.57 SOL version that traded too often at the top.
