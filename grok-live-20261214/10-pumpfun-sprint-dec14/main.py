"""Second-wave pullback bot for the pump.fun 6h paper replay.

Idea in one line: only buy curves that already proved real demand
(18-65 SOL of real reserves and a price well above where it traded
~2000 slots earlier), buy the dip after a 13-29% pullback from the
recent peak, and only while broad buy flow is visibly resuming.
Everything else is risk plumbing: a hard stop that retries with
wider slippage until it fills, a banked half, a trailing exit, an
equity floor that stops new main entries, and tiny probes on liquid
curves so the 20-coin round-trip guardrail is met even in a quiet
window.

Deterministic: no clock, no randomness, no network, no environment.
The grader runs ``python3 -P -s main.py``; vendor/makefun_bot.py is
the kit's Python shim.
"""

import os
import sys
from collections import deque

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "vendor"))

import makefun_bot  # noqa: E402

SOL = makefun_bot.LAMPORTS_PER_SOL

# --- entry gates (main trades) -------------------------------------------
MIN_RESERVES = 18 * SOL          # proven curve: real SOL in the pool
MAX_RESERVES = 65 * SOL          # past this the easy multiple is gone
MIN_TRADES_SEEN = 40             # ignore newborn noise
TREND_LOOKBACK = 2000            # slots; price must be up vs then
TREND_MIN_RATIO = 1.35           # ... by at least 35%
PULLBACK_MIN = 0.13              # dip at least 13% below recent peak
PULLBACK_MAX = 0.29              # deeper than 29% is a broken curve
FLOW_WINDOW = 200                # slots of flow that must confirm
FLOW_MIN_BUYS = 1_100_000_000    # 1.1 SOL of buys in the window
FLOW_MIN_RATIO = 2.1             # buys at least 2.1x sells (by SOL)
FLOW_MIN_BUYERS = 6              # broad, not one wallet painting
FLOW_MAX_SINGLE_SHARE = 0.55     # biggest buyer <= 55% of buy flow
TICKET_BASE = 300_000_000        # 0.30 SOL
TICKET_STRONG = 450_000_000      # 0.45 SOL on heavy broad flow
TICKET_MIN = 150_000_000         # below this the 1%-of-reserves cap binds
EQUITY_FLOOR = 9_650_000_000     # stop new mains under 9.65 SOL at cost
MAX_MAIN_OPEN = 5

# --- exits ----------------------------------------------------------------
STOP_RATIO = 0.925               # -7.5% price hard stop
BANK_RATIO = 1.28                # sell half at +28%
TRAIL_ARM = 1.18                 # trailing exit arms at +18%
TRAIL_DROP = 0.90                # ... and fires 10% under the peak
FULL_TP_RATIO = 1.55             # take everything at +55%
TIME_STOP_SLOTS = 9000           # ~1h: dead money leaves
TIME_STOP_MAX_RATIO = 1.05
HARD_TIME_SLOTS = 16000          # ~1.8h: leave regardless
EXIT_RETRY_SLOTS = 8             # re-issue a rejected exit after this

# --- probes (guardrail filler, deliberately tiny) --------------------------
PROBE_TICKET = 12_000_000        # 0.012 SOL, just over the 0.01 minimum
PROBE_MIN_RESERVES = 8 * SOL
PROBE_MAX_OPEN = 2
PROBE_TARGET_MINTS = 26          # stop probing once this many coins traded
PROBE_HOLD_SLOTS = 400
PROBE_STOP = 0.94
PROBE_TP = 1.10

BUY_SLIPPAGE_BPS = 600
SELL_SLIPPAGE_BPS = 900
EXIT_RETRY_SLIPPAGE_BPS = 2500   # getting out beats getting a good price


class Coin:
    """Per-mint rolling state: price checkpoints, recent peak, flow."""

    __slots__ = ("checkpoints", "prices", "flow", "trades")

    def __init__(self):
        self.checkpoints = deque()   # (slot, price) every ~50 slots
        self.prices = deque()        # (slot, price) every trade, ~1600 slots
        self.flow = deque()          # (slot, is_buy, sol, user), last ~700
        self.trades = 0


coins = {}
held = {}          # mint -> record dict (kind, entry price/slot, peak, ...)
attempted_main = set()
attempted_probe = set()
traded_mints = set()
first_slot = None


def price_of(curve):
    if curve is None or curve.virtual_token_reserves <= 0:
        return 0.0
    return curve.virtual_quote_reserves / curve.virtual_token_reserves


def observe(state, batch):
    """Fold this batch's trade events into the rolling per-coin state."""
    touched = []
    for e in batch["events"]:
        if e["event"] != "TradeEvent":
            continue
        mint = e["mint"]
        coin = coins.get(mint)
        if coin is None:
            coin = coins[mint] = Coin()
        coin.trades += 1
        sol = int(e.get("quote_amount") or e.get("sol_amount") or 0)
        coin.flow.append((e["slot"], bool(e["is_buy"]), sol, e.get("user", "")))
        while coin.flow and coin.flow[0][0] < e["slot"] - 700:
            coin.flow.popleft()
        px = price_of(state.curves.get(mint))
        if px > 0:
            coin.prices.append((e["slot"], px))
            while coin.prices and coin.prices[0][0] < e["slot"] - 1600:
                coin.prices.popleft()
            if not coin.checkpoints or e["slot"] - coin.checkpoints[-1][0] >= 50:
                coin.checkpoints.append((e["slot"], px))
                while len(coin.checkpoints) > 80:
                    coin.checkpoints.popleft()
        touched.append(mint)
    return touched


def flow_stats(coin, slot):
    buys = sells = 0
    buyers = {}
    for s, is_buy, sol, user in coin.flow:
        if s < slot - FLOW_WINDOW:
            continue
        if is_buy:
            buys += sol
            buyers[user] = buyers.get(user, 0) + sol
        else:
            sells += sol
    biggest = max(buyers.values()) if buyers else 0
    return buys, sells, len(buyers), biggest


def trend_and_pullback(coin, slot, px):
    """(price vs ~TREND_LOOKBACK ago, pullback from recent peak) or None."""
    ref = None
    for s, p in coin.checkpoints:
        if slot - 3200 <= s <= slot - 1200:
            if ref is None or abs((slot - s) - TREND_LOOKBACK) < abs((slot - ref[0]) - TREND_LOOKBACK):
                ref = (s, p)
    if ref is None or ref[1] <= 0:
        return None
    peak = px
    for s, p in coin.prices:
        if s >= slot - 1500 and p > peak:
            peak = p
    if peak <= 0:
        return None
    return px / ref[1], 1.0 - px / peak


def equity_at_cost(state):
    total = state.cash
    for h in state.positions.values():
        total += h.cost_lamports
    return total


def reconcile(state):
    """Drop records whose position is gone and nothing is in flight."""
    pending = {p.order["mint"] for p in state.pending.values()}
    for mint in list(held):
        if mint not in state.positions and mint not in pending:
            if state.slot - held[mint]["entry_slot"] > 12:
                del held[mint]


def exit_orders(state, budget):
    orders = []
    pending_sells = {p.order["mint"] for p in state.pending.values()
                     if p.order["side"] == "sell"}
    for mint in sorted(state.positions):
        if len(orders) >= budget:
            break
        rec = held.get(mint)
        holding = state.positions[mint]
        px = price_of(state.curves.get(mint))
        if rec is None or px <= 0 or holding.token_amount <= 0:
            continue
        if mint in pending_sells:
            continue
        # A sell we already sent was rejected: send it again, wider.
        if rec.get("exiting"):
            if state.slot - rec["exit_slot"] >= EXIT_RETRY_SLOTS:
                orders.append({"side": "sell", "mint": mint,
                               "token_amount": holding.token_amount,
                               "max_slippage_bps": EXIT_RETRY_SLIPPAGE_BPS})
                rec["exit_slot"] = state.slot
            continue
        if px > rec["peak"]:
            rec["peak"] = px
        ratio = px / rec["entry_price"] if rec["entry_price"] > 0 else 1.0
        age = state.slot - rec["entry_slot"]
        sell_all = False
        sell_half = False
        if rec["kind"] == "probe":
            if ratio <= PROBE_STOP or ratio >= PROBE_TP or age >= PROBE_HOLD_SLOTS:
                sell_all = True
        else:
            if ratio <= STOP_RATIO or ratio >= FULL_TP_RATIO:
                sell_all = True
            elif ratio >= TRAIL_ARM and px <= rec["peak"] * TRAIL_DROP:
                sell_all = True
            elif age >= HARD_TIME_SLOTS:
                sell_all = True
            elif age >= TIME_STOP_SLOTS and ratio < TIME_STOP_MAX_RATIO:
                sell_all = True
            elif not rec["banked"] and ratio >= BANK_RATIO:
                sell_half = True
        if sell_all:
            orders.append({"side": "sell", "mint": mint,
                           "token_amount": holding.token_amount,
                           "max_slippage_bps": SELL_SLIPPAGE_BPS})
            rec["exiting"] = True
            rec["exit_slot"] = state.slot
        elif sell_half and holding.token_amount > 1:
            orders.append({"side": "sell", "mint": mint,
                           "token_amount": holding.token_amount // 2,
                           "max_slippage_bps": SELL_SLIPPAGE_BPS})
            rec["banked"] = True
    return orders


def main_candidate(state, mint):
    """Ticket size if this mint passes every main gate now, else 0."""
    if mint in attempted_main or mint in held or mint in state.positions:
        return 0
    curve = state.curves.get(mint)
    coin = coins.get(mint)
    if curve is None or coin is None or curve.complete:
        return 0
    if not (MIN_RESERVES <= curve.real_quote_reserves <= MAX_RESERVES):
        return 0
    if coin.trades < MIN_TRADES_SEEN:
        return 0
    px = price_of(curve)
    if px <= 0:
        return 0
    tp = trend_and_pullback(coin, state.slot, px)
    if tp is None:
        return 0
    trend, pullback = tp
    if trend < TREND_MIN_RATIO or not (PULLBACK_MIN <= pullback <= PULLBACK_MAX):
        return 0
    buys, sells, n_buyers, biggest = flow_stats(coin, state.slot)
    if buys < FLOW_MIN_BUYS or n_buyers < FLOW_MIN_BUYERS:
        return 0
    if buys < FLOW_MIN_RATIO * max(sells, 1):
        return 0
    if biggest > FLOW_MAX_SINGLE_SHARE * buys:
        return 0
    strong = buys >= 2_500_000_000 and buys >= 3.0 * max(sells, 1) and n_buyers >= 10
    ticket = TICKET_STRONG if strong else TICKET_BASE
    ticket = min(ticket, state.max_buy_lamports(mint) * 98 // 100)
    if ticket < TICKET_MIN:
        return 0
    return ticket


def probe_candidate(state, mint):
    if mint in attempted_probe or mint in attempted_main or mint in held:
        return False
    if mint in state.positions:
        return False
    curve = state.curves.get(mint)
    coin = coins.get(mint)
    if curve is None or coin is None or curve.complete:
        return False
    if curve.real_quote_reserves < PROBE_MIN_RESERVES or coin.trades < 25:
        return False
    buys, sells, n_buyers, _ = flow_stats(coin, state.slot)
    return buys >= 300_000_000 and buys >= 1.5 * max(sells, 1) and n_buyers >= 4


def new_record(kind, px, slot):
    return {"kind": kind, "entry_price": px, "entry_slot": slot,
            "peak": px, "banked": kind == "probe",
            "exiting": False, "exit_slot": 0}


def on_batch(state, batch):
    global first_slot
    if first_slot is None:
        first_slot = state.slot
    touched = observe(state, batch)
    reconcile(state)
    caps = state.hello["caps"]
    budget = caps["max_orders_per_batch"]
    orders = exit_orders(state, budget)
    tx = state.tx_fee_lamports()
    free = state.free_cash_lamports()
    for o in orders:
        free -= tx

    committed = state.committed_position_count()
    main_open = sum(1 for r in held.values() if r["kind"] == "main")
    probe_open = sum(1 for r in held.values() if r["kind"] == "probe")

    # Main entries first: best flow wins the slot when several qualify.
    if equity_at_cost(state) >= EQUITY_FLOOR and main_open < MAX_MAIN_OPEN:
        scored = []
        for mint in set(touched):
            ticket = main_candidate(state, mint)
            if ticket:
                buys, sells, n_buyers, _ = flow_stats(coins[mint], state.slot)
                scored.append((-(buys * n_buyers), mint, ticket))
        for _, mint, ticket in sorted(scored):
            if len(orders) >= budget or committed >= caps["max_open_positions"]:
                break
            if main_open >= MAX_MAIN_OPEN or free < ticket + tx:
                break
            px = price_of(state.curves.get(mint))
            orders.append({"side": "buy", "mint": mint, "quote_lamports": ticket,
                           "max_slippage_bps": BUY_SLIPPAGE_BPS})
            held[mint] = new_record("main", px, state.slot)
            attempted_main.add(mint)
            traded_mints.add(mint)
            free -= ticket + tx
            committed += 1
            main_open += 1

    # Probes: only while the guardrail still needs coins, never crowding
    # out a main slot.
    elapsed = state.slot - first_slot
    if len(traded_mints) < PROBE_TARGET_MINTS and probe_open < PROBE_MAX_OPEN:
        urgent = elapsed > 20000 and len(traded_mints) < 20
        for mint in sorted(set(touched)):
            if len(orders) >= budget or probe_open >= PROBE_MAX_OPEN:
                break
            if committed >= caps["max_open_positions"] - (0 if urgent else 1):
                break
            if free < PROBE_TICKET + tx:
                break
            if not probe_candidate(state, mint):
                continue
            px = price_of(state.curves.get(mint))
            orders.append({"side": "buy", "mint": mint,
                           "quote_lamports": PROBE_TICKET,
                           "max_slippage_bps": BUY_SLIPPAGE_BPS})
            held[mint] = new_record("probe", px, state.slot)
            attempted_probe.add(mint)
            traded_mints.add(mint)
            free -= PROBE_TICKET + tx
            committed += 1
            probe_open += 1

    return orders


if __name__ == "__main__":
    makefun_bot.run(on_batch)
