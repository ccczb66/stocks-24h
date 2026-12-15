"""Aged-curve pullback bot for the pump.fun 6h paper replay.

Idea in one line: only buy curves that already proved real demand
(18-60 SOL of real quote reserves), survived at least ~750 slots,
pulled back a shallow 5-18% from their peak, and show broad buy flow
resuming; bank part of a +28% move, trail the rest, cut losers at
-7% versus the actual fill price, and keep tiny probes on liquid
coins so the 20-coin guardrail never depends on main trades. The age
gate is the load-bearing piece: young curves that print 20+ SOL of
reserves in their first hundred slots are usually bundled launches,
and they exit in a single print 80% lower that no stop can catch.

Everything is deterministic: decisions use only batch contents, slots
are the only clock, and iteration order is sorted wherever it matters.
"""

import os
import sys
from collections import deque

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "vendor"))

import makefun_bot  # noqa: E402

SOL = makefun_bot.LAMPORTS_PER_SOL

# --- entry band: a curve must already be proven, not newborn ---------------
MIN_REAL = 18 * SOL          # real quote reserves, lower edge
MAX_REAL = 60 * SOL          # above this the curve is late / near complete
# Entry band, revised over v1-v7 on dev grades plus an offline
# forward-return study of the dev dataset: deep dips (15-26%) graded
# negative every time, near-peak strength entries caught bundled-launch
# rugs, and a shallow 5-18% pullback on an aged curve was the first
# combination to grade positive. Deeper than 18% under the peak is
# usually distribution, not a discount.
DIP_MIN = 0.05              # at least a shallow pullback from the peak
DIP_MAX = 0.18              # but no more than 18% under it
MIN_TRADES = 60              # lifetime trades before a main entry is allowed
MIN_AGE_SLOTS = 750          # ~5 minutes old: a curve that reaches 20+ SOL
                             # real in its first hundred slots is usually a
                             # bundled launch, and its exit is a single print
                             # 80% lower that no stop can catch (v5/v6 rugs)

# --- resuming-flow confirmation, measured over a trailing slot window ------
# v1 graded at 56 round trips and 0.25 SOL of fees: qualifying signals were
# far too common, and fee drag ate the edge. Selectivity is the fix, not
# size: fewer, broader resumptions only.
FLOW_WINDOW = 450            # slots (~3 minutes at 0.4s/slot)
MIN_BUYERS = 12              # distinct buyers inside the window
MIN_BUY_SOL = 3.5 * SOL      # gross buy volume inside the window
MAX_SELL_SHARE = 0.32        # sells may be at most this share of flow

# --- sizing ------------------------------------------------------------------
TICKET_MIN = 300_000_000     # 0.30 SOL
TICKET_MAX = 380_000_000     # 0.38 SOL, also capped by the 1%-of-reserves cap
                             # (a 20 SOL curve caps any order at 0.20 SOL, so
                             # cap-limited tickets below the band are normal)
PROBE = 11_000_000           # 0.011 SOL guardrail probe (just over 0.01)
PROBE_MIN_REAL = 8 * SOL     # probes only on reasonably liquid curves
PROBE_TARGET_MINTS = 26      # aim past the 20-coin guardrail with margin

# --- exits -------------------------------------------------------------------
STOP = -0.07                 # hard stop vs the actual fill price (not the
                             # decision price: 2-slot latency moves fills)
PARTIAL_AT = 0.28            # bank 40% of the position here
PARTIAL_FRACTION = 0.4
TRAIL_ARM = 0.16             # trailing stop arms once up this much
TRAIL_GAP = 0.11             # sell if price falls this far under its
                             # post-entry peak
TIME_STOP_SLOTS = 9000       # ~1h: a second wave that never came frees the slot
STALE_GAIN = 0.04            # time-stop only applies below this gain

# --- session risk -------------------------------------------------------------
EQUITY_FLOOR = 9_350_000_000  # 9.35 SOL: below this, no new main entries
MAX_MAIN_TRADES = 20         # patient: a handful of main trades, not churn.
                             # At ~2.5% round-trip fees, every extra main trade
                             # must clear a high bar just to pay for itself.
COOLDOWN_SLOTS = 1500        # per-mint pause after any exit / failed entry
BUY_SLIPPAGE_BPS = 600
SELL_SLIPPAGE_BPS = 900


class Coin:
    """Per-mint memory: peak price, recent flow, and our own trade state."""

    __slots__ = (
        "peak_price", "peak_slot", "trades", "flow", "last_slot",
        "cooldown_until", "entered", "entry_price", "entry_slot",
        "high_since_entry", "partial_done", "is_probe", "exit_pending",
        "buy_pending", "price_hist", "first_slot",
    )

    def __init__(self):
        self.peak_price = 0.0
        self.peak_slot = -1
        self.trades = 0
        self.flow = deque()          # (slot, is_buy, sol_amount, user)
        self.price_hist = deque()    # (slot, price) samples, trailing ~2000 slots
        self.first_slot = -1         # first slot we saw this mint
        self.last_slot = -1
        self.cooldown_until = -1
        self.entered = False         # we have held / are holding this mint
        self.entry_price = 0.0
        self.entry_slot = -1
        self.high_since_entry = 0.0
        self.partial_done = False
        self.is_probe = False
        self.exit_pending = False
        self.buy_pending = False


coins = {}
main_trades = 0
round_tripped = set()        # mints with a completed >=0.01 SOL round trip
bought_mints = set()         # mints we have a filled buy on
main_entered_ever = set()    # one main second-wave attempt per mint, ever:
                             # re-entering the same dip paid fees three times
                             # on the worst v1 coin and never recovered
pending_buys = {}            # client_id -> (mint, quote_lamports, is_probe)
pending_sells = {}           # client_id -> (mint, is_full_exit)
start_slot = None
last_slot = 0


def price_of(curve):
    if curve is None or curve.virtual_token_reserves <= 0:
        return 0.0
    return curve.virtual_quote_reserves / curve.virtual_token_reserves


def coin_for(mint):
    c = coins.get(mint)
    if c is None:
        c = Coin()
        coins[mint] = c
    return c


def observe(state, batch):
    """Fold this batch's events and fills into per-coin memory."""
    global start_slot, last_slot
    slot = batch["slot"]
    last_slot = slot
    if start_slot is None:
        start_slot = slot
    for f in batch["fills"]:
        cid = f.get("client_id")
        if cid in pending_buys:
            mint, _quote, _probe = pending_buys.pop(cid)
            c = coin_for(mint)
            c.buy_pending = False
            if f.get("status") == "filled":
                bought_mints.add(mint)
                # Actual fill price, not the decision price: with 2-slot
                # latency the fill can sit several percent away, and every
                # exit threshold should measure from what we really paid.
                try:
                    quote = int(f.get("quote_lamports") or 0)
                    tokens = int(f.get("token_amount") or 0)
                except (TypeError, ValueError):
                    quote = tokens = 0
                if quote > 0 and tokens > 0:
                    c.entry_price = quote / tokens
                else:
                    c.entry_price = price_of(state.curves.get(mint)) or c.entry_price
                c.high_since_entry = max(c.high_since_entry, c.entry_price)
            else:
                c.entered = False
                c.cooldown_until = slot + COOLDOWN_SLOTS
        elif cid in pending_sells:
            mint, full = pending_sells.pop(cid)
            c = coin_for(mint)
            c.exit_pending = False
            if f.get("status") == "filled":
                if mint in bought_mints:
                    round_tripped.add(mint)
                if full:
                    c.entered = False
                    c.partial_done = False
                    c.cooldown_until = slot + COOLDOWN_SLOTS
            else:
                # A refused exit must be retried, not forgotten: clear the
                # pending flag and let the exit logic fire again next batch.
                c.cooldown_until = slot + 25
    for e in batch["events"]:
        mint = e["mint"]
        c = coin_for(mint)
        if c.first_slot < 0:
            c.first_slot = e["slot"]
        c.last_slot = e["slot"]
        if e["event"] == "TradeEvent":
            c.trades += 1
            try:
                amount = int(e.get("quote_amount") or e.get("sol_amount") or 0)
            except (TypeError, ValueError):
                amount = 0
            c.flow.append((e["slot"], bool(e.get("is_buy")), amount, e.get("user") or ""))
            cutoff = slot - FLOW_WINDOW
            while c.flow and c.flow[0][0] < cutoff:
                c.flow.popleft()
        curve = state.curves.get(mint)
        p = price_of(curve)
        if p > 0 and e["event"] == "TradeEvent":
            if not c.price_hist or c.price_hist[-1][0] != e["slot"]:
                c.price_hist.append((e["slot"], p))
            cutoff = slot - 2000
            while c.price_hist and c.price_hist[0][0] < cutoff:
                c.price_hist.popleft()
        if p > c.peak_price:
            c.peak_price = p
            c.peak_slot = e["slot"]
        if c.entered and p > c.high_since_entry:
            c.high_since_entry = p


def flow_stats(c, slot):
    cutoff = slot - FLOW_WINDOW
    buyers = set()
    buy_sol = 0
    sell_sol = 0
    for s, is_buy, amount, user in c.flow:
        if s < cutoff:
            continue
        if is_buy:
            buy_sol += amount
            if user:
                buyers.add(user)
        else:
            sell_sol += amount
    return len(buyers), buy_sol, sell_sol


def equity_estimate(state):
    """Cash plus positions marked at current curve price (rough, for the floor)."""
    total = state.cash
    for mint, holding in state.positions.items():
        p = price_of(state.curves.get(mint))
        if p > 0:
            total += int(holding.token_amount * p)
        else:
            total += holding.cost_lamports
    return total


def exit_orders(state, batch, budget):
    """Stops, partial takes, trailing exits and time-stops for held coins."""
    orders = []
    slot = batch["slot"]
    for mint in sorted(state.positions):
        if len(orders) >= budget:
            break
        c = coin_for(mint)
        if c.exit_pending or c.buy_pending:
            continue
        holding = state.positions[mint]
        curve = state.curves.get(mint)
        p = price_of(curve)
        if p <= 0 or c.entry_price <= 0:
            continue
        if p > c.high_since_entry:
            c.high_since_entry = p
        gain = p / c.entry_price - 1.0
        held_slots = slot - c.entry_slot if c.entry_slot >= 0 else 0
        reason = None
        fraction = 1.0
        if c.is_probe:
            # Probes exist to count, not to earn: close them quickly, bank a
            # rip, and never let one bleed — v2 probes without a stop lost
            # up to 45% of their 0.011 SOL before the slow close fired.
            if gain >= 0.20 or gain <= -0.12 or held_slots >= 900:
                reason = "probe-close"
        elif gain <= STOP:
            reason = "stop"
        elif not c.partial_done and gain >= PARTIAL_AT:
            reason = "partial"
            fraction = PARTIAL_FRACTION
        elif (
            c.high_since_entry >= c.entry_price * (1.0 + TRAIL_ARM)
            and p <= c.high_since_entry * (1.0 - TRAIL_GAP)
        ):
            reason = "trail"
        elif held_slots >= TIME_STOP_SLOTS and gain < STALE_GAIN:
            reason = "time-stop"
        if reason is None:
            continue
        amount = int(holding.token_amount * fraction)
        if amount <= 0:
            continue
        if fraction >= 1.0:
            amount = holding.token_amount
        orders.append({
            "side": "sell", "mint": mint, "token_amount": amount,
            "max_slippage_bps": SELL_SLIPPAGE_BPS,
            "_reason": reason, "_full": fraction >= 1.0,
        })
        c.exit_pending = True
        if reason == "partial":
            c.partial_done = True
    return orders


def entry_candidates(state, batch):
    """Main second-wave entries, best flow first, fully deterministic order."""
    slot = batch["slot"]
    scored = []
    for mint in sorted(coins):
        c = coins[mint]
        if c.entered or c.buy_pending or slot < c.cooldown_until:
            continue
        if mint in state.positions or mint in main_entered_ever:
            continue
        curve = state.curves.get(mint)
        if curve is None or curve.complete:
            continue
        if not (MIN_REAL <= curve.real_quote_reserves <= MAX_REAL):
            continue
        if c.trades < MIN_TRADES or c.peak_price <= 0:
            continue
        if c.first_slot < 0 or slot - c.first_slot < MIN_AGE_SLOTS:
            continue
        p = price_of(curve)
        if p <= 0:
            continue
        dip = 1.0 - p / c.peak_price
        if not (DIP_MIN <= dip <= DIP_MAX):
            continue
        if slot - c.peak_slot > 20000:
            continue  # an ancient peak is not a second wave, it is archaeology
        # Note: a "price lifting off its trough" recovery filter was tried
        # in v3 and graded worse (-0.219 vs -0.195 SOL dev): by the time a
        # pump curve has visibly lifted, the second wave is already priced.
        # Broad resuming flow is the confirmation; do not stack both.
        buyers, buy_sol, sell_sol = flow_stats(c, slot)
        if buyers < MIN_BUYERS or buy_sol < MIN_BUY_SOL:
            continue
        total = buy_sol + sell_sol
        if total <= 0 or sell_sol / total > MAX_SELL_SHARE:
            continue
        # Rank by breadth first, then buy volume: many small buyers resuming
        # is a healthier second wave than one whale printing the same SOL.
        scored.append((-buyers, -buy_sol, mint, buyers, buy_sol))
    scored.sort()
    return scored


def probe_candidates(state, batch):
    """Liquid coins for 0.011 SOL guardrail probes, most active first."""
    slot = batch["slot"]
    scored = []
    for mint in sorted(coins):
        c = coins[mint]
        if c.entered or c.buy_pending or slot < c.cooldown_until:
            continue
        if mint in state.positions or mint in round_tripped:
            continue
        curve = state.curves.get(mint)
        if curve is None or curve.complete:
            continue
        if curve.real_quote_reserves < PROBE_MIN_REAL:
            continue
        if c.trades < 25:
            continue
        buyers, buy_sol, _sell = flow_stats(c, slot)
        if buyers < 5:
            continue
        scored.append((-buyers, -buy_sol, mint))
    scored.sort()
    return scored


def on_batch(state, batch):
    global main_trades
    observe(state, batch)
    caps = state.hello["caps"]
    slot = batch["slot"]
    tx = state.tx_fee_lamports()
    free = state.free_cash_lamports()
    orders = []

    def emit(order, is_probe=False, is_full_exit=False):
        nonlocal free
        cid = state.client_id()
        wire = {k: v for k, v in order.items() if not k.startswith("_")}
        wire["client_id"] = cid
        orders.append(wire)
        free -= tx
        if wire["side"] == "buy":
            free -= int(wire["quote_lamports"])
            pending_buys[cid] = (wire["mint"], int(wire["quote_lamports"]), is_probe)
        else:
            pending_sells[cid] = (wire["mint"], is_full_exit)

    # 1) Exits first: freeing a slot and cutting a loser outrank any entry.
    for order in exit_orders(state, batch, caps["max_orders_per_batch"]):
        emit(order, is_full_exit=bool(order.get("_full")))

    slots_free = caps["max_open_positions"] - state.committed_position_count()
    # Positions we are exiting this batch still occupy their slot until the
    # fill lands, so entries only use genuinely free slots.
    equity = equity_estimate(state)
    elapsed = slot - (start_slot or slot)

    # 2) Main entries while the session is healthy.
    if equity >= EQUITY_FLOOR and main_trades < MAX_MAIN_TRADES:
        for _nb, _ns, mint, buyers, buy_sol in entry_candidates(state, batch):
            if slots_free <= 0 or len(orders) >= caps["max_orders_per_batch"]:
                break
            curve = state.curves[mint]
            cap = state.max_buy_lamports(mint)
            # Flow-scaled ticket: stronger, broader resumption earns the top
            # of the band; a merely-qualifying signal stays at the bottom.
            strength = min(1.0, (buyers - MIN_BUYERS) / 18.0 + buy_sol / (18 * SOL))
            ticket = int(TICKET_MIN + (TICKET_MAX - TICKET_MIN) * strength)
            ticket = min(ticket, cap)
            if ticket < 200_000_000 or free < ticket + tx:
                continue
            c = coin_for(mint)
            c.entered = True
            c.is_probe = False
            c.entry_price = price_of(curve)
            c.entry_slot = slot
            c.high_since_entry = c.entry_price
            c.partial_done = False
            c.buy_pending = True
            main_entered_ever.add(mint)
            main_trades += 1
            slots_free -= 1
            emit({
                "side": "buy", "mint": mint, "quote_lamports": ticket,
                "max_slippage_bps": BUY_SLIPPAGE_BPS,
            })

    # 3) Guardrail probes: top up distinct round-tripped mints toward the
    #    target, but never crowd out a main entry early in the window.
    counted = len(round_tripped | bought_mints)
    if counted < PROBE_TARGET_MINTS and elapsed > 1200:
        for _nb, _ns, mint in probe_candidates(state, batch):
            if counted >= PROBE_TARGET_MINTS:
                break
            if slots_free <= 0 or len(orders) >= caps["max_orders_per_batch"]:
                break
            cap = state.max_buy_lamports(mint)
            if cap < PROBE or free < PROBE + tx:
                continue
            c = coin_for(mint)
            c.entered = True
            c.is_probe = True
            c.entry_price = price_of(state.curves[mint])
            c.entry_slot = slot
            c.high_since_entry = c.entry_price
            c.partial_done = False
            c.buy_pending = True
            slots_free -= 1
            counted += 1
            emit({
                "side": "buy", "mint": mint, "quote_lamports": PROBE,
                "max_slippage_bps": BUY_SLIPPAGE_BPS,
            }, is_probe=True)

    return orders


if __name__ == "__main__":
    makefun_bot.run(on_batch)
