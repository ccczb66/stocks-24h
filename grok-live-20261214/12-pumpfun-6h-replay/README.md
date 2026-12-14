# Second-Wave Pullback Bot

Deterministic Python bot for the make.fun pump.fun 6h paper replay
(`pumpfun-replay/v2`, ranked by net PnL lamports).

Strategy: buy only proven bonding curves (18–65 SOL real reserves, price
at least 35% above its level ~2000 slots earlier) after a 14–28%
pullback from the recent peak, when broad buy flow is resuming
(≥1.2 SOL of buys in 200 slots, buys ≥2.2× sells, ≥6 distinct buyers).
Tickets are 0.18 SOL (0.22 SOL on broad heavy flow), capped by the
harness 1%-of-reserves order limit, at most 5 open positions.

Exits: −7% hard stop, half banked at +28%, trailing exit armed at +18%
and triggered 10% below the post-entry peak, full take profit at +45%.
New main entries stop when fee-adjusted equity falls below 9.70 SOL.
Tiny 0.011 SOL probes on liquid curves provide the ≥20-coin round-trip
guardrail.

Run: the grader executes `python3 -P -s main.py`; `vendor/makefun_bot.py`
is the kit's Python shim. No clock, randomness, network, or environment
reads — two executions produce identical action logs.
