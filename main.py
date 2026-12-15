"""Ultra-low-fee adaptive high-beta momentum hold for the tokenized-stock 24-hour race.

Strategy (v9 — relative strength + market filter)
-------------------------------------------------
Minute bars are mostly noise around a slow upward drift. Any timing or
rebalancing loses to ~42 bps round-trip costs. Race winners held full
NVDAX+TSLAX to the end. This bot:

1. Builds 120 bars of history after warmup.
2. Scores NVDAX and TSLAX with multi-horizon returns (30/60/120 bars),
   adjusted relative to SPYX for true relative strength.
3. Applies a simple market filter: if SPYX is significantly down, reduce
   exposure or stay in cash.
4. Buys once with adaptive weights: stronger high-beta gets 55-75% based on
   score gap and relative strength; cash buffer 10-25%. No further trades.
5. Holds to the end. Zero rebalance, zero dip sleeve, minimal fees.
6. Defensive: prefer SPYX or cash if both high-beta underperform the market.

All integer arithmetic, fixed symbol order, no randomness/clock/network.
"""

import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "vendor"))
import makefun_bars

SYMBOLS = ["NVDAX", "QQQX", "SPYX", "TSLAX"]
HIGH_BETA = ["NVDAX", "TSLAX"]
SLIPPAGE_BPS = 100

USDC = 1_000_000
DOLLAR = USDC

HISTORY_BARS = 120
ALLOC_BAR = 120          # after this many scored bars, allocate once


class Book:
    def __init__(self):
        self.history = {s: [] for s in SYMBOLS}
        self.allocated = False


BOOK = Book()


def buy_order(state, symbol, quote_units, cash_left):
    amount = min(int(quote_units), int(cash_left))
    room = state.weight_room(symbol)
    if room < amount:
        amount = room
    if amount < DOLLAR:
        return None
    return {"side": "buy", "symbol": symbol,
            "notional_quote_units": amount, "max_slippage_bps": SLIPPAGE_BPS}


def horizon_return(symbol, bars):
    hist = BOOK.history.get(symbol, [])
    if len(hist) < bars or hist[-bars] <= 0:
        return 0
    return (hist[-1] - hist[-bars]) * 10000 // hist[-bars]


def score_symbol(symbol):
    # Weighted multi-horizon: more weight on longer
    r30 = horizon_return(symbol, 30)
    r60 = horizon_return(symbol, 60)
    r120 = horizon_return(symbol, 120)
    return (r120 * 5 + r60 * 3 + r30 * 2) // 10


def relative_score(symbol, benchmark="SPYX"):
    """Relative strength vs benchmark."""
    return score_symbol(symbol) - score_symbol(benchmark)


def on_batch(state, batch):
    if state.warming_up:
        return []
    bars_here = {b["symbol"] for b in batch.get("bars", [])}
    orders = []
    cash_left = state.cash

    def add(order):
        nonlocal cash_left
        if order is None:
            return
        if order["side"] == "buy":
            cash_left -= int(order["notional_quote_units"])
        orders.append(order)

    for symbol in SYMBOLS:
        close = state.close(symbol)
        if close is not None:
            hist = BOOK.history[symbol]
            hist.append(close)
            if len(hist) > HISTORY_BARS:
                del hist[0]

    if BOOK.allocated or state.seq < ALLOC_BAR:
        return orders

    # One-time adaptive allocation based on multi-horizon relative momentum
    nvda_rel = relative_score("NVDAX")
    tsla_rel = relative_score("TSLAX")
    spy_score = score_symbol("SPYX")
    qqq_rel = relative_score("QQQX")

    # Market filter: if SPYX down hard, stay defensive
    if spy_score < -100:
        # Stay mostly cash or small SPYX
        if spy_score > -200:
            targets = {"SPYX": 3000}
        else:
            targets = {}
    else:
        # Choose top high-beta by relative strength
        candidates = [("NVDAX", nvda_rel), ("TSLAX", tsla_rel), ("QQQX", qqq_rel)]
        candidates.sort(key=lambda x: x[1], reverse=True)
        top_sym, top_s = candidates[0]
        second_sym, second_s = candidates[1]

        gap = top_s - second_s
        if top_s > 50:  # meaningful outperformance
            if gap > 250:
                targets = {top_sym: 7000, second_sym: 2000}
            elif gap > 80:
                targets = {top_sym: 6000, second_sym: 2500}
            else:
                targets = {top_sym: 5000, second_sym: 3500}
        elif top_s > 0:
            targets = {top_sym: 4500, second_sym: 3000}
        else:
            # underperform market: small SPYX or cash
            targets = {"SPYX": 2500} if spy_score > 0 else {}

    for symbol, pct in targets.items():
        if symbol not in bars_here and symbol != "SPYX":
            continue
        target_amt = state.equity * pct // 10000
        order = buy_order(state, symbol, target_amt, cash_left)
        if order is not None:
            add(order)

    BOOK.allocated = True
    return orders


makefun_bars.run(on_batch)
