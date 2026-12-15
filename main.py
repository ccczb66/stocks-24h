"""Ultra-low-fee pure high-beta momentum hold for the tokenized-stock 24-hour race.

Strategy (v7 — winner-aligned, near-zero fee drag)
-----------------------------------------------
Minute bars are mostly noise around a slow upward drift. Any timing or
rebalancing loses to ~42 bps round-trip costs. Race winners held full
NVDAX+TSLAX to the end. This bot:

1. Builds 90 bars of history after warmup.
2. Ranks NVDAX vs TSLAX by 90-bar return.
3. Buys once: 60% of equity into the stronger high-beta, 35% into the other,
   ~5% cash buffer. No further trades.
4. Holds to the end. Zero rebalance, zero dip sleeve, minimal fees.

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

HISTORY_BARS = 90
ALLOC_BAR = 90          # after this many scored bars, allocate once


class Book:
    def __init__(self):
        self.history = {s: [] for s in SYMBOLS}
        self.allocated = False


BOOK = Book()


def qty_for_value(state, symbol, quote_units):
    price = state.close(symbol)
    if price is None or price <= 0:
        return 0
    spec = state.symbols[symbol]
    quote_scale = state.hello["capital"]["quote_scale"]
    qty = quote_units * 10 ** (spec["qty_scale"] + spec["price_scale"])
    qty //= price * 10 ** quote_scale
    return qty


def buy_order(state, symbol, quote_units, cash_left):
    amount = min(int(quote_units), int(cash_left))
    room = state.weight_room(symbol)
    if room < amount:
        amount = room
    if amount < DOLLAR:
        return None
    return {"side": "buy", "symbol": symbol,
            "notional_quote_units": amount, "max_slippage_bps": SLIPPAGE_BPS}


def momentum_return(symbol):
    hist = BOOK.history.get(symbol, [])
    if len(hist) < HISTORY_BARS or hist[0] <= 0:
        return 0
    return (hist[-1] - hist[0]) * 10000 // hist[0]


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

    # One-time allocation based on 90-bar momentum
    nvda_ret = momentum_return("NVDAX")
    tsla_ret = momentum_return("TSLAX")
    if nvda_ret >= tsla_ret:
        targets = {"NVDAX": 6000, "TSLAX": 3500}  # 60% / 35%
    else:
        targets = {"NVDAX": 3500, "TSLAX": 6000}

    for symbol in HIGH_BETA:
        if symbol not in bars_here:
            continue
        target_amt = state.equity * targets[symbol] // 10000
        order = buy_order(state, symbol, target_amt, cash_left)
        if order is not None:
            add(order)

    BOOK.allocated = True
    return orders


makefun_bars.run(on_batch)
