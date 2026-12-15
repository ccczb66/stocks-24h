"""Ultra-low-fee adaptive high-beta momentum hold for the tokenized-stock 24-hour race.

Strategy (v11 — improved risk-adjusted relative strength + exposure scaling)
--------------------------------------------------------------------------
Minute bars are mostly noise around a slow upward drift. Any timing or
rebalancing loses to ~42 bps round-trip costs. Race winners held full
NVDAX+TSLAX to the end. This bot:

1. Builds 120 bars of history after warmup.
2. Scores symbols with multi-horizon returns (30/60/120), relative to SPYX.
3. Applies a simple volatility adjustment (mean absolute 1-bar return over 60 bars)
   so high-vol names are not over-weighted.
4. One-shot adaptive allocation after 120 bars:
   - Strong preference for holding both high-beta (NVDAX + TSLAX) when both
     have positive relative strength (tilted by risk-adjusted score).
   - Scale total exposure by the strength of the signal (confidence).
   - Market filter softens exposure when SPYX is weak.
5. Holds to the end. Zero rebalance, zero dip sleeve, minimal fees.
6. Defensive: prefer SPYX or cash if high-beta underperform.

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
VOL_WINDOW = 60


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
    """Weighted multi-horizon absolute return (bps)."""
    r30 = horizon_return(symbol, 30)
    r60 = horizon_return(symbol, 60)
    r120 = horizon_return(symbol, 120)
    return (r120 * 5 + r60 * 3 + r30 * 2) // 10


def relative_score(symbol, benchmark="SPYX"):
    """Relative strength vs benchmark."""
    return score_symbol(symbol) - score_symbol(benchmark)


def vol_proxy(symbol, window=VOL_WINDOW):
    """Simple volatility proxy: mean absolute 1-bar return (bps) over window.

    Higher value = more volatile. Used to risk-adjust scores.
    """
    hist = BOOK.history.get(symbol, [])
    if len(hist) < window + 1:
        return 80  # neutral default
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
    # Scale so higher vol reduces the effective score (integer)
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

    if BOOK.allocated or state.seq < ALLOC_BAR:
        return orders

    # One-time adaptive allocation based on risk-adjusted relative momentum
    nvda_ra = risk_adjusted_relative("NVDAX")
    tsla_ra = risk_adjusted_relative("TSLAX")
    qqq_ra = risk_adjusted_relative("QQQX")
    spy_score = score_symbol("SPYX")

    # Confidence / signal strength for exposure scaling (0-10000 bps of equity)
    max_signal = max(nvda_ra, tsla_ra, qqq_ra, 0)
    confidence = min(10000, max(4000, max_signal * 2))  # scale exposure by signal

    # Market filter: softer threshold
    if spy_score < -150:
        # Very weak market → mostly cash or tiny SPYX
        targets = {"SPYX": min(2000, confidence // 5)} if spy_score > -250 else {}
    else:
        # Prefer high-beta pair when both positive
        high_beta_pos = nvda_ra > 0 and tsla_ra > 0
        if high_beta_pos:
            # Balanced tilt toward the stronger of the two, scaled by confidence
            total = nvda_ra + tsla_ra
            if total > 0:
                base = confidence // 2
                nvda_share = base + (nvda_ra * (confidence // 10) // total)
                tsla_share = base + (tsla_ra * (confidence // 10) // total)
                # Cap individual and ensure reasonable sum
                nvda_share = min(7000, max(2500, nvda_share))
                tsla_share = min(7000, max(2500, tsla_share))
                # Scale down if sum too high
                total_share = nvda_share + tsla_share
                if total_share > confidence:
                    scale = confidence * 10000 // total_share
                    nvda_share = nvda_share * scale // 10000
                    tsla_share = tsla_share * scale // 10000
                targets = {"NVDAX": nvda_share, "TSLAX": tsla_share}
            else:
                targets = {"NVDAX": confidence // 2, "TSLAX": confidence // 2}
        else:
            # Fall back to top candidates by risk-adjusted score
            candidates = [("NVDAX", nvda_ra), ("TSLAX", tsla_ra), ("QQQX", qqq_ra)]
            candidates.sort(key=lambda x: x[1], reverse=True)
            top_sym, top_s = candidates[0]
            second_sym, second_s = candidates[1]

            if top_s > 30:
                gap = top_s - second_s
                if gap > 80:
                    targets = {top_sym: confidence * 65 // 100, second_sym: confidence * 20 // 100}
                else:
                    targets = {top_sym: confidence * 55 // 100, second_sym: confidence * 30 // 100}
            elif top_s > 0:
                targets = {top_sym: confidence * 40 // 100, second_sym: confidence * 25 // 100}
            else:
                targets = {"SPYX": confidence * 30 // 100} if spy_score > -50 else {}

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
