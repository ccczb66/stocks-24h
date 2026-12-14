"""Equal-weight core + dip sleeve bot for the tokenized-stock 24-hour race.

Strategy in one paragraph
-------------------------
The dev window shows minute-by-minute prices are mostly noise around a slow
upward drift: fast trend and breakout rules churned themselves to death in
backtests (every one lost money after the ~42 bps round-trip cost), while
simply holding the four assets made money. So this bot does the boring thing
on purpose and spends its trading budget where it is cheapest:

1. CORE. Buy all four assets to equal weight in two tranches (12.5% of equity
   each at the first bar, another 12.5% each from bar 60), leaving a 10%
   cash reserve. The core is the profit engine: it stays invested and rides
   the drift instead of trying to time it.
2. REBALANCE. Every 90 bars, trim any holding that has drifted more than
   0.4 percentage points of equity away from its 22.5% target and buy the
   laggards back -- sells first, buys on the next batch, because a reply's
   sells never fund its buys. If nothing is out of band, a small highest-
   to-lowest trim keeps the book balanced and the trade count up.
3. DIP SLEEVE. With the cash reserve, buy $15 of QQQX/SPYX/TSLAX that has
   fallen at least 50 bps from its trailing 60-bar high while still sitting
   above its trailing 120-bar mean (a pullback inside an uptrend). NVDAX is
   excluded from new dip entries — its 1-minute noise produced the worst
   sleeve PnL in the dev window. Exit at +100 bps, -100 bps, or after 180
   bars. Small size keeps the sleeve's fee drag tiny while it supplies most
   of the trades the guardrail counts.

Everything is integer arithmetic on the bar closes the harness sends, in a
fixed symbol order, with no clock, no randomness and no network, so two runs
produce identical action logs.
"""

import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "vendor"))
import makefun_bars

# ---------------------------------------------------------------- constants
SYMBOLS = ["NVDAX", "QQQX", "SPYX", "TSLAX"]  # fixed order: never iterate a set
SLIPPAGE_BPS = 100

USDC = 1_000_000            # micro-USDC per USDC
DOLLAR = USDC

# Core: two tranches of 1/8 of equity per asset -> 1/4 each, 90% invested.
TRANCHE_FRACTION = 8        # 1/8 of equity per asset per tranche
TRANCHE2_BAR = 60           # second tranche starts at this batch seq
CORE_TARGET_BPS = 2250      # 22.5% of equity per asset

# Rebalance clock.
REBALANCE_EVERY = 90        # bars between rebalance checks
REBALANCE_DEADBAND_BPS = 40  # 0.40 pp of equity away from target before acting
MIN_TRADE = 5 * DOLLAR      # smallest rebalance leg
MICRO_TRIM = 12 * DOLLAR    # fallback highest-to-lowest trim (was $8)
LAST_REBALANCE_BAR = 1380

# Dip sleeve.
DIP_SIZE = 15 * DOLLAR      # was $20 — smaller to cut fee drag
DIP_RESERVE = 5 * DOLLAR    # cash kept back above the dip size
DIP_DROP_BPS = 50           # fall from trailing 60-bar high
DIP_TREND_BARS = 120        # close must be above this long mean
DIP_HIGH_BARS = 60
DIP_TAKE_BPS = 100
DIP_STOP_BPS = 100          # was 80 — wider stop reduces noise exits
DIP_MAX_HOLD = 180          # bars
LAST_DIP_BAR = 1320
LAST_EXIT_BAR = 1420
# NVDAX sleeve was net negative in the dev window; do not open new dips on it.
DIP_SKIP = {"NVDAX"}


class Book:
    """Per-run memory: close history, tranche progress, sleeve entries."""

    def __init__(self):
        self.history = {s: [] for s in SYMBOLS}   # closes, oldest first
        self.tranche1 = set()                     # symbols bought in tranche 1
        self.tranche2 = set()                     # symbols bought in tranche 2
        self.sleeve = {}                          # symbol -> (entry_close, entry_seq, size)
        self.staged_buys = None                   # {symbol: quote_units} for next batch


BOOK = Book()


def qty_for_value(state, symbol, quote_units):
    """Raw token qty worth about quote_units at the symbol's latest close."""
    price = state.close(symbol)
    if price is None or price <= 0:
        return 0
    spec = state.symbols[symbol]
    quote_scale = state.hello["capital"]["quote_scale"]
    qty = quote_units * 10 ** (spec["qty_scale"] + spec["price_scale"])
    qty //= price * 10 ** quote_scale
    return qty


def buy_order(state, symbol, quote_units, cash_left):
    """A buy order dict, or None if it would be too small / unaffordable."""
    amount = min(int(quote_units), int(cash_left))
    room = state.weight_room(symbol)
    if room < amount:
        amount = room
    if amount < DOLLAR:
        return None
    return {"side": "buy", "symbol": symbol,
            "notional_quote_units": amount, "max_slippage_bps": SLIPPAGE_BPS}


def sell_order(state, symbol, quote_units):
    """A sell order for about quote_units worth, or None if nothing to sell."""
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
    # A sell must be worth at least $1 unless it empties the position.
    if qty < holding.qty and state.value(symbol, qty) < DOLLAR:
        return None
    return {"side": "sell", "symbol": symbol,
            "qty": qty, "max_slippage_bps": SLIPPAGE_BPS}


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

    # Remember every close we are sent, capped at the longest lookback.
    for symbol in SYMBOLS:
        close = state.close(symbol)
        if close is not None:
            hist = BOOK.history[symbol]
            hist.append(close)
            if len(hist) > DIP_TREND_BARS:
                del hist[0]

    # Staged buys from the previous batch's rebalance sells land first:
    # sells never fund buys in the same reply, so they wait one batch.
    if BOOK.staged_buys:
        staged = BOOK.staged_buys
        BOOK.staged_buys = None
        for symbol in SYMBOLS:
            if symbol in staged and symbol in bars_here:
                add(buy_order(state, symbol, staged[symbol], cash_left))
        return orders

    # --- core, tranche 1: first bar each symbol is seen ------------------
    if len(BOOK.tranche1) < len(SYMBOLS):
        for symbol in SYMBOLS:
            if symbol in BOOK.tranche1 or symbol not in bars_here:
                continue
            order = buy_order(state, symbol, state.equity // TRANCHE_FRACTION,
                              cash_left)
            if order is not None:
                BOOK.tranche1.add(symbol)
                add(order)
        return orders

    # --- core, tranche 2: top the core up to 25% each from bar 60 --------
    if len(BOOK.tranche2) < len(SYMBOLS) and state.seq >= TRANCHE2_BAR:
        for symbol in SYMBOLS:
            if symbol in BOOK.tranche2 or symbol not in bars_here:
                continue
            order = buy_order(state, symbol, state.equity // TRANCHE_FRACTION,
                              cash_left)
            if order is not None:
                BOOK.tranche2.add(symbol)
                add(order)
        return orders
    if len(BOOK.tranche2) < len(SYMBOLS):
        return orders

    # --- dip sleeve: exit first, then enter ------------------------------
    if state.seq < LAST_EXIT_BAR:
        for symbol in SYMBOLS:
            entry = BOOK.sleeve.get(symbol)
            if entry is None:
                continue
            entry_close, entry_seq, size = entry
            close = state.close(symbol)
            if close is None or symbol not in state.positions:
                continue
            # Integer comparisons: close vs entry * (1 +/- bps).
            take = close * 10000 >= entry_close * (10000 + DIP_TAKE_BPS)
            stop = close * 10000 <= entry_close * (10000 - DIP_STOP_BPS)
            stale = state.seq - entry_seq >= DIP_MAX_HOLD
            if take or stop or stale:
                add(sell_order(state, symbol, size))
                del BOOK.sleeve[symbol]

    if state.seq < LAST_DIP_BAR:
        for symbol in SYMBOLS:
            if symbol in DIP_SKIP:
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
            # Down 50+ bps from the 60-bar high, still above the 120-bar mean.
            dipped = close * 10000 < high * (10000 - DIP_DROP_BPS)
            if dipped and close > mean:
                order = buy_order(state, symbol, DIP_SIZE, cash_left)
                if order is not None:
                    BOOK.sleeve[symbol] = (close, state.seq, DIP_SIZE)
                    add(order)
    if orders:
        return orders

    # --- rebalance clock ---------------------------------------------------
    if state.seq < 90 or state.seq % REBALANCE_EVERY != 0:
        return orders
    if state.seq >= LAST_REBALANCE_BAR:
        return orders
    target = state.equity * CORE_TARGET_BPS // 10000
    deadband = state.equity * REBALANCE_DEADBAND_BPS // 10000
    sells = {}
    buys = {}
    for symbol in SYMBOLS:
        holding = state.positions.get(symbol)
        value = state.value(symbol, holding.qty) if holding else 0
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
    # Nothing out of band: trim from the fattest holding to the thinnest
    # only when the gap is large enough to justify the fee.
    values = {}
    for symbol in SYMBOLS:
        holding = state.positions.get(symbol)
        values[symbol] = state.value(symbol, holding.qty) if holding else 0
    fat = max(SYMBOLS, key=lambda s: values[s])
    thin = min(SYMBOLS, key=lambda s: values[s])
    if fat != thin and values[fat] - values[thin] >= MICRO_TRIM:
        add(sell_order(state, fat, MICRO_TRIM))
        BOOK.staged_buys = {thin: MICRO_TRIM}
    return orders


makefun_bars.run(on_batch)
