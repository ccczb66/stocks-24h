"""Ultra-low-fee adaptive high-beta momentum hold with limited dip sleeve for the tokenized-stock 24-hour race.

Strategy (v13 — stronger dual high-beta bias + tighter opportunistic dip sleeve)
--------------------------------------------------------------------------------
Minute bars are mostly noise around a slow upward drift. Any timing or
rebalancing loses to ~42 bps round-trip costs. Race winners held full
NVDAX+TSLAX to the end. This bot:

1. Builds 120 bars of history after warmup.
2. Scores symbols with multi-horizon returns (30/60/120), relative to SPYX.
3. Applies a simple volatility adjustment so high-vol names are not over-weighted.
4. One-shot adaptive allocation after 120 bars (strong preference for dual high-beta hold).
5. After allocation, monitors for dips in held positions and adds a small sleeve
   using remaining cash (max 2 adds per symbol, only if relative signal still supportive).
6. Holds to the end otherwise. Minimal fees.
7. Defensive: prefer SPYX or cash if high-beta underperform.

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
ALLOC_BAR = 120
VOL_WINDOW = 60
DIP_THRESHOLD_BPS = 70          # buy more on 0.7% dip from recent high (was 80)
MAX_DIP_ADDS = 2                # per symbol
DIP_ADD_PCT = 1800              # 18% of equity max per add (was 15%)


class Book:
    def __init__(self):
        self.history = {s: [] for s in SYMBOLS}
        self.allocated = False
        self.entry_prices = {}
        self.recent_highs = {}
        self.dip_adds = {s: 0 for s in SYMBOLS}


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
    """Weighted multi-horizon absolute return (bps)."""
    r30 = horizon_return(symbol, 30)
    r60 = horizon_return(symbol, 60)
    r120 = horizon_return(symbol, 120)
    return (r120 * 5 + r60 * 3 + r30 * 2) // 10


def relative_score(symbol, benchmark="SPYX"):
    """Relative strength vs benchmark."""
    return score_symbol(symbol) - score_symbol(benchmark)


def vol_proxy(symbol, window=VOL_WINDOW):
    """Simple volatility proxy: mean absolute 1-bar return (bps) over window."""
    hist = BOOK.history.get(symbol, [])
    if len(hist) < window + 1:
        return 80
    abs_rets = []
    for i in range(1, window + 1):
        prev = hist[-i - 1]
        if prev <= 0:
            continue
        ret = abs((hist[-i] - prev) * 10000 // prev)
        abs_rets.append(ret)
    if not abs_rets:
        return 80
    return max(20, sum(abs_rets) // len(abs_rets))


def risk_adjusted_relative(symbol):
    """Relative strength penalized by volatility."""
    rel = relative_score(symbol)
    vol = vol_proxy(symbol)
    return rel * 100 // (vol + 20)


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
            # Track recent high for dip detection
            if symbol not in BOOK.recent_highs or close > BOOK.recent_highs[symbol]:
                BOOK.recent_highs[symbol] = close

    if not BOOK.allocated and state.seq >= ALLOC_BAR:
        # One-time adaptive allocation based on risk-adjusted relative momentum
        nvda_ra = risk_adjusted_relative("NVDAX")
        tsla_ra = risk_adjusted_relative("TSLAX")
        qqq_ra = risk_adjusted_relative("QQQX")
        spy_score = score_symbol("SPYX")

        max_signal = max(nvda_ra, tsla_ra, qqq_ra, 0)
        # Higher floor and stronger scaling toward full exposure when signal is decent
        confidence = min(10000, max(5500, max_signal * 25 // 10))

        if spy_score < -180:
            # More defensive only on clear weakness
            targets = {"SPYX": min(1500, confidence // 6)} if spy_score > -280 else {}
        else:
            high_beta_pos = nvda_ra > 0 and tsla_ra > 0
            if high_beta_pos:
                total = nvda_ra + tsla_ra
                if total > 0:
                    # Stronger dual high-beta preference (closer to race winners)
                    base = confidence * 42 // 100          # ~42% each as floor
                    tilt = confidence * 16 // 100          # remaining tilt budget
                    nvda_share = base + (nvda_ra * tilt // total)
                    tsla_share = base + (tsla_ra * tilt // total)
                    nvda_share = min(7200, max(2800, nvda_share))
                    tsla_share = min(7200, max(2800, tsla_share))
                    total_share = nvda_share + tsla_share
                    if total_share > confidence:
                        scale = confidence * 10000 // total_share
                        nvda_share = nvda_share * scale // 10000
                        tsla_share = tsla_share * scale // 10000
                    targets = {"NVDAX": nvda_share, "TSLAX": tsla_share}
                else:
                    targets = {"NVDAX": confidence // 2, "TSLAX": confidence // 2}
            else:
                candidates = [("NVDAX", nvda_ra), ("TSLAX", tsla_ra), ("QQQX", qqq_ra)]
                candidates.sort(key=lambda x: x[1], reverse=True)
                top_sym, top_s = candidates[0]
                second_sym, second_s = candidates[1]
                if top_s > 25:
                    gap = top_s - second_s
                    if gap > 70:
                        targets = {top_sym: confidence * 70 // 100, second_sym: confidence * 18 // 100}
                    else:
                        targets = {top_sym: confidence * 58 // 100, second_sym: confidence * 28 // 100}
                elif top_s > 0:
                    targets = {top_sym: confidence * 45 // 100, second_sym: confidence * 25 // 100}
                else:
                    targets = {"SPYX": confidence * 25 // 100} if spy_score > -40 else {}

        for symbol, pct in targets.items():
            if symbol not in bars_here and symbol != "SPYX":
                continue
            target_amt = state.equity * pct // 10000
            order = buy_order(state, symbol, target_amt, cash_left)
            if order is not None:
                add(order)
                # Record entry for dip tracking
                close = state.close(symbol)
                if close:
                    BOOK.entry_prices[symbol] = close
                    BOOK.recent_highs[symbol] = close

        BOOK.allocated = True
        return orders

    # After allocation: opportunistic dip adds on held high-beta
    if BOOK.allocated and cash_left > DOLLAR * 5:
        for symbol in HIGH_BETA:
            if symbol not in bars_here or BOOK.dip_adds[symbol] >= MAX_DIP_ADDS:
                continue
            if symbol not in state.positions or state.positions[symbol].qty == 0:
                continue
            close = state.close(symbol)
            high = BOOK.recent_highs.get(symbol, close)
            if high is None or high <= 0 or close is None:
                continue
            dip_bps = (high - close) * 10000 // high
            # Only add if still non-negative relative and meaningful dip
            if dip_bps >= DIP_THRESHOLD_BPS and risk_adjusted_relative(symbol) > -15:
                add_amt = min(state.equity * DIP_ADD_PCT // 10000, cash_left // 2)
                order = buy_order(state, symbol, add_amt, cash_left)
                if order is not None:
                    add(order)
                    BOOK.dip_adds[symbol] += 1
                    BOOK.recent_highs[symbol] = close  # reset high after add

    return orders


makefun_bars.run(on_batch)
