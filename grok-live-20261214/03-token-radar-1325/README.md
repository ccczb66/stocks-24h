# ccczb66/token-launch-radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/ccczb66/token-launch-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/ccczb66/token-launch-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Token Launch Radar for make.fun's "Build the best token launch radar" bounty ($1,325 USDC, deadline 2026-12-14 10:00 UTC).

Reads the sealed DefiLlama snapshot, covers all 40 watchlist protocols, adds 136 early pre-token protocols below the $50M floor (176 rows), and ranks them by implied value.

Model `radar-2-category-aware`: implied = TVL x 0.25 x growth x maturity x category factor x chain factor. Curator/allocator TVL is discounted to 0.35-0.4 because it is largely TVL belonging to other protocols counted again; fee-earning venues are weighted up (Dexs 1.25, Derivatives 1.35, Prediction Market 1.5). Wrapped, staked and bridged products are excluded from the early radar, matching the watchlist rule. Every row carries a six-step farm plan; live-token protocols are shown separately with market caps, never mixed into the ranking.

Run: `MAKEFUN_OUTPUT_DIR=out node main.ts --input <snapshot.json>` (Node 22+, stdlib only, deterministic, no network).
