"""High-beta overweight core + selective dip sleeve bot for the tokenized-stock 24-hour race.

Strategy (v6 — winner-aligned, fee-resilient)
---------------------------------------------
Minute bars are mostly noise around a slow upward drift. Fast timing rules
lose money after ~42 bps round-trip costs. This bot stays invested in a
heavy high-beta overweight core (NVDAX/TSLAX ~47.5% each) to ride the drift
like race winners, rebalances extremely infrequently to keep fee drag minimal,
and uses a tiny selective dip sleeve only on deeper pullbacks of TSLAX inside
uptrends. Simple 120-bar momentum tilt boosts the better high-beta name
on rebalance.

1. CORE. Buy in two tranches (first bar and from bar 60) to the target
   weights, leaving ~5% cash. High-beta assets get larger allocation.
2. REBALANCE. Every 480 bars, only trim/buy when a holding drifts more than
   1.50 pp of equity from (momentum-adjusted) target and the leg is ≥ $15.
3. DIP SLEEVE. Buy $3 of TSLAX only that has fallen ≥150 bps from its 60-bar
   high while still above its 120-bar mean. Exit at +100 bps, -80 bps, or
   after 240 bars. Extremely rare and opportunistic.

All integer arithmetic, fixed symbol order, no randomness/clock/network.
"""

import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "vendor"))
import makefun_bars

# ---------------------------------------------------------------- constants
SYMBOLS = ["NVDAX", "QQQX", "SPYX", "TSLAX"]
SLIPPAGE_BPS = 100

USDC = 1_000_000
DOLLAR = USDC

# Heavier high-beta overweight targets (bps of equity). Sum ≈ 9500 (95% invested).
CORE_TARGET_BPS = {
    "NVDAX": 4750,   # 47.5%
    "TSLAX": 4750,   # 47.5%
    "QQQX": 0,       # eliminated residual low-beta to reduce drag; cash buffer instead
    "SPYX": 0,
}
TRANCHE_FRACTION = 8         # rough size for first tranche building
TRANCHE2_BAR = 60

# Rebalance: even rarer, wider deadband to cut fees further.
REBALANCE_EVERY = 480
REBALANCE_DEADBAND_BPS = 150  # 1.50 pp
MIN_TRADE = 15 * DOLLAR
MICRO_TRIM = 50 * DOLLAR     # only when gap is very large
LAST_REBALANCE_BAR = 1380
MOMENTUM_BARS = 120
MOMENTUM_TILT_BPS = 500      # ±5% tilt toward better 120-bar performer
MOMENTUM_EDGE_BPS = 30       # require clearer edge before tilting

# Dip sleeve: even smaller + stricter, TSLAX only. Tuned take/stop from sensitivity.
DIP_SIZE = 3 * DOLLAR
DIP_RESERVE = 5 * DOLLAR
DIP_DROP_BPS = 150
DIP_TREND_BARS = 120
DIP_HIGH_BARS = 60
DIP_TAKE_BPS = 100
DIP_STOP_BPS = 80
DIP_MAX_HOLD = 240
LAST_DIP_BAR = 1320
LAST_EXIT_BAR = 1420
DIP_ALLOWED = {"TSLAX"}  # high-beta only


class Book:
    def __init__(self):
        self.history = {s: [] for s in SYMBOLS}
        self.tranche1 = set()
        self.tranche2 = set()
        self.sleeve = {}
        self.staged_buys = None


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


def sell_order(state, symbol, quote_units):
    holding = state.positions.get(symbol)
    if holding is None or holding.qty <= 0:
        return None
    value = state.value(symbol, holding.qty)
    if quote_units >= value:
        qty = holding.qty
    else:
        qty = qty_for_value(state, symbol, quote_units)
        if qty <= 0:
            return None
        if qty > holding.qty:
            qty = holding.qty
    if qty < holding.qty and state.value(symbol, qty) < DOLLAR:
        return None
    return {"side": "sell", "symbol": symbol,
            "qty": qty, "max_slippage_bps": SLIPPAGE_BPS}


def momentum_return(symbol):
    hist = BOOK.history.get(symbol, [])
    if len(hist) < MOMENTUM_BARS or hist[-MOMENTUM_BARS] <= 0:
        return 0
    return (hist[-1] - hist[-MOMENTUM_BARS]) * 10000 // hist[-MOMENTUM_BARS]


def adjusted_targets(state):
    """Apply simple momentum tilt between NVDAX and TSLAX. Clamp to non-negative."""
    targets = dict(CORE_TARGET_BPS)
    nvda_ret = momentum_return("NVDAX")
    tsla_ret = momentum_return("TSLAX")
    if nvda_ret > tsla_ret + MOMENTUM_EDGE_BPS:
        targets["NVDAX"] = min(10000, targets["NVDAX"] + MOMENTUM_TILT_BPS)
        targets["TSLAX"] = max(0, targets["TSLAX"] - MOMENTUM_TILT_BPS)
    elif tsla_ret > nvda_ret + MOMENTUM_EDGE_BPS:
        targets["TSLAX"] = min(10000, targets["TSLAX"] + MOMENTUM_TILT_BPS)
        targets["NVDAX"] = max(0, targets["NVDAX"] - MOMENTUM_TILT_BPS)
    return targets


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
            if len(hist) > DIP_TREND_BARS:
                del hist[0]

    if BOOK.staged_buys:
        staged = BOOK.staged_buys
        BOOK.staged_buys = None
        for symbol in SYMBOLS:
            if symbol in staged and symbol in bars_here:
                add(buy_order(state, symbol, staged[symbol], cash_left))
        return orders

    # Tranche 1: first sighting
    if len(BOOK.tranche1) < len(SYMBOLS):
        for symbol in SYMBOLS:
            if symbol in BOOK.tranche1 or symbol not in bars_here:
                continue
            target_amt = state.equity * CORE_TARGET_BPS[symbol] // 10000 // 2
            order = buy_order(state, symbol, max(target_amt, state.equity // TRANCHE_FRACTION), cash_left)
            if order is not None:
                BOOK.tranche1.add(symbol)
                add(order)
        return orders

    # Tranche 2
    if len(BOOK.tranche2) < len(SYMBOLS) and state.seq >= TRANCHE2_BAR:
        for symbol in SYMBOLS:
            if symbol in BOOK.tranche2 or symbol not in bars_here:
                continue
            target_amt = state.equity * CORE_TARGET_BPS[symbol] // 10000 // 2
            order = buy_order(state, symbol, max(target_amt, state.equity // TRANCHE_FRACTION), cash_left)
            if order is not None:
                BOOK.tranche2.add(symbol)
                add(order)
        return orders
    if len(BOOK.tranche2) < len(SYMBOLS):
        return orders

    # Dip exits
    if state.seq < LAST_EXIT_BAR:
        for symbol in list(BOOK.sleeve.keys()):
            entry = BOOK.sleeve.get(symbol)
            if entry is None:
                continue
            entry_close, entry_seq, size = entry
            close = state.close(symbol)
            if close is None or symbol not in state.positions:
                continue
            take = close * 10000 >= entry_close * (10000 + DIP_TAKE_BPS)
            stop = close * 10000 <= entry_close * (10000 - DIP_STOP_BPS)
            stale = state.seq - entry_seq >= DIP_MAX_HOLD
            if take or stop or stale:
                add(sell_order(state, symbol, size))
                del BOOK.sleeve[symbol]

    # Dip entries
    if state.seq < LAST_DIP_BAR:
        for symbol in SYMBOLS:
            if symbol not in DIP_ALLOWED:
                continue
            if symbol in BOOK.sleeve or symbol not in bars_here:
                continue
            hist = BOOK.history[symbol]
            if len(hist) < DIP_TREND_BARS:
                continue
            if cash_left < DIP_SIZE + DIP_RESERVE:
                continue
            close = hist[-1]
            high = max(hist[-DIP_HIGH_BARS:])
            mean = sum(hist) // len(hist)
            dipped = close * 10000 < high * (10000 - DIP_DROP_BPS)
            if dipped and close > mean:
                order = buy_order(state, symbol, DIP_SIZE, cash_left)
                if order is not None:
                    BOOK.sleeve[symbol] = (close, state.seq, DIP_SIZE)
                    add(order)
    if orders:
        return orders

    # Rebalance
    if state.seq < 180 or state.seq % REBALANCE_EVERY != 0:
        return orders
    if state.seq >= LAST_REBALANCE_BAR:
        return orders

    targets = adjusted_targets(state)
    sells = {}
    buys = {}
    for symbol in SYMBOLS:
        holding = state.positions.get(symbol)
        value = state.value(symbol, holding.qty) if holding else 0
        target = state.equity * targets[symbol] // 10000
        deadband = state.equity * REBALANCE_DEADBAND_BPS // 10000
        if value - target > deadband and value - target >= MIN_TRADE:
            sells[symbol] = value - target
        elif target - value > deadband and target - value >= MIN_TRADE:
            buys[symbol] = target - value

    if sells:
        for symbol in SYMBOLS:
            if symbol in sells:
                add(sell_order(state, symbol, sells[symbol]))
        if buys:
            BOOK.staged_buys = buys
        return orders
    if buys:
        for symbol in SYMBOLS:
            if symbol in buys and symbol in bars_here:
                add(buy_order(state, symbol, buys[symbol], cash_left))
        return orders

    # Fallback trim only on large gaps between high-beta
    values = {}
    for symbol in SYMBOLS:
        holding = state.positions.get(symbol)
        values[symbol] = state.value(symbol, holding.qty) if holding else 0
    high_beta = ["NVDAX", "TSLAX"]
    fat = max(high_beta, key=lambda s: values[s])
    thin = min(high_beta, key=lambda s: values[s])
    if fat != thin and values[fat] - values[thin] >= MICRO_TRIM:
        add(sell_order(state, fat, MICRO_TRIM))
        BOOK.staged_buys = {thin: MICRO_TRIM}
    return orders


makefun_bars.run(on_batch)
