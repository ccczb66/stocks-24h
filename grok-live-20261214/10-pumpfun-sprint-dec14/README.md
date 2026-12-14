# Second-Wave Pullback Bot

Deterministic Python bot for the make.fun pump.fun 6h paper replay
(`pumpfun-replay/v2`, ranked by net PnL lamports on an unseen final
6-hour window; prizes only above 0 SOL).

Strategy: buy only proven bonding curves (18–65 SOL real reserves,
price at least 35% above its level ~2000 slots earlier) after a
13–29% pullback from the recent peak, when broad buy flow is
resuming (≥1.1 SOL of buys in 200 slots, buys ≥2.1× sells, ≥6
distinct buyers, no single buyer over 55% of flow). Tickets are
0.30 SOL, or 0.45 SOL on heavy broad flow, capped by the harness
1%-of-reserves order limit.

Exits: −7.5% hard stop (retried at wider slippage until it fills),
half banked at +28%, trailing exit armed at +18% and triggered 10%
below the post-entry peak, full take profit at +55%, time stops at
~1h (dead money) and ~1.8h (regardless). New main entries stop
when fee-adjusted equity at cost falls below 9.65 SOL. Tiny
0.012 SOL probes on liquid curves provide the ≥20-coin round-trip
guardrail without crowding main slots.

Run: the grader executes `python3 -P -s main.py`;
`vendor/makefun_bot.py` is the kit's Python shim. No clock,
randomness, network, or environment reads — two executions produce
identical action logs.
