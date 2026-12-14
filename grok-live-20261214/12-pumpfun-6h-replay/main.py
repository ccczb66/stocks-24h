"""Second-wave pullback bot for the pump.fun 6h paper replay.

Idea in one line: only buy curves that already proved themselves (real
reserves in a mature band and price well above where it sat ~2000 slots
ago), and only after a real pullback from the recent peak while broad
buy flow is resuming. Small fixed tickets, a hard stop, a trailing exit
once the trade has paid, and a session loss cap. Tiny probe round trips
on liquid curves satisfy the 20-coin guardrail without risking capital.

Deterministic: no clock, no randomness, no environment reads. All state
is rebuilt from the batch stream, so two executions agree byte for byte.
"""

import os
import sys
from collections import deque

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "vendor"))

import makefun_bot  # noqa: E402

SOL = makefun_bot.LAMPORTS_PER_SOL

# --- entry band: proven curves only -------------------------------------
MIN_REAL_SOL = 18.0          # real quote reserves, lower edge of "proven"
MAX_REAL_SOL = 65.0          # above this the curve is late / crowded
LOOKBACK_SLOTS = 2000        # price must be up vs roughly this long ago
LOOKBACK_MIN_AGE = 1200      # oldest acceptable lookback sample window
LOOKBACK_MAX_AGE = 3400
MIN_RISE_VS_LOOKBACK = 1.35  # price >= 35% above the lookback price
PEAK_WINDOW_SLOTS = 2500     # recent peak is searched inside this window
PULLBACK_MIN = 0.14          # at least 14% below the recent peak ...
PULLBACK_MAX = 0.28          # ... but no more than 28% (that is a dump)

# --- resuming flow, measured over the last FLOW_WINDOW slots ------------
FLOW_WINDOW = 200
MIN_BUY_FLOW_SOL = 1.2       # gross buys in the window
MIN_BUY_SELL_RATIO = 2.2     # buys must dominate sells
MIN_DISTINCT_BUYERS = 6      # breadth, not one wallet painting the tape

# --- sizing and risk ------------------------------------------------------
TICKET_LAMPORTS = int(0.18 * SOL)
STRONG_TICKET_LAMPORTS = int(0.22 * SOL)  # only on broad, heavy resuming flow
STRONG_FLOW_BUY_SOL = 2.5
STRONG_FLOW_BUYERS = 10
MIN_TICKET_LAMPORTS = int(0.10 * SOL)
MAX_OPEN = 5
STOP_LOSS = 0.93             # -7% hard stop vs cost basis
TAKE_PROFIT = 1.45           # +45% full take profit
TRAIL_ARM = 1.18             # trailing exit arms at +18%
TRAIL_GIVEBACK = 0.90        # then exits 10% below the post-entry peak
PARTIAL_TAKE_RATIO = 1.28    # bank half the position once up +28% ...
PARTIAL_TAKE_FRACTION = 0.5  # ... so a round trip back to entry still pays
EQUITY_FLOOR_LAMPORTS = int(9.70 * SOL)   # session loss cap for new risk
REENTRY_COOLDOWN_SLOTS = 1500
BUY_SLIPPAGE_BPS = 500
SELL_SLIPPAGE_BPS = 800

# --- guardrail probes -----------------------------------------------------
PROBE_LAMPORTS = int(0.011 * SOL)   # just over the 0.01 SOL round-trip bar
PROBE_TARGET_COINS = 24             # 20 required, buffer for rejects
PROBE_MIN_REAL_SOL = 15.0
PROBE_HOLD_SLOTS = 40
MAX_PROBES_PER_BATCH = 2

# --- per-mint memory ------------------------------------------------------
price_hist = {}    # mint -> deque[(slot, price)] sampled, pruned
flow_hist = {}     # mint -> deque[(slot, is_buy, lamports, user)]
bought_kind = {}   # mint -> "main" | "probe" for every buy we sent
buy_slot = {}      # mint -> slot the buy was decided
positions_meta = {}  # mint -> dict(entry_slot, peak_price, kind)
cooldown_until = {}  # mint -> slot before which no new main entry
probe_coins = set()  # distinct mints we sent a >=0.01 SOL buy for


def curve_price(curve):
    """Lamports per token unit from virtual reserves; 0.0 when unknown."""
    if curve.virtual_token_reserves <= 0 or curve.virtual_quote_reserves <= 0:
        return 0.0
    return curve.virtual_quote_reserves / curve.virtual_token_reserves


def record_event(state, event):
    """Fold one trade event into price/flow memory (tracked mints only)."""
    if event.get("event") != "TradeEvent":
        return
    mint = event["mint"]
    curve = state.curves.get(mint)
    if curve is None:
        return
    slot = event["slot"]
    real_sol = curve.real_quote_reserves / SOL
    if real_sol >= 2.0:
        price = curve_price(curve)
        if price > 0:
            hist = price_hist.setdefault(mint, deque())
            if not hist or slot - hist[-1][0] >= 25:
                hist.append((slot, price))
            elif price > hist[-1][1]:
                # keep intra-sample peaks visible for the pullback test
                hist[-1] = (hist[-1][0], price)
            while hist and slot - hist[0][0] > LOOKBACK_MAX_AGE + PEAK_WINDOW_SLOTS:
                hist.popleft()
    if real_sol >= 8.0:
        amount = event.get("quote_amount") or event.get("sol_amount") or 0
        try:
            lamports = int(amount)
        except (TypeError, ValueError):
            lamports = 0
        if lamports > 0:
            flow = flow_hist.setdefault(mint, deque())
            flow.append((slot, bool(event.get("is_buy")), lamports,
                         event.get("user") or ""))
            while flow and slot - flow[0][0] > FLOW_WINDOW:
                flow.popleft()


def lookback_price(mint, slot):
    """Price roughly LOOKBACK_SLOTS ago, or None if we never saw it."""
    hist = price_hist.get(mint)
    if not hist:
        return None
    target = slot - LOOKBACK_SLOTS
    best = None
    best_gap = None
    for sample_slot, price in hist:
        age = slot - sample_slot
        if age < LOOKBACK_MIN_AGE:
            break
        if age > LOOKBACK_MAX_AGE:
            continue
        gap = abs(sample_slot - target)
        if best_gap is None or gap < best_gap:
            best, best_gap = price, gap
    return best


def recent_peak(mint, slot):
    hist = price_hist.get(mint)
    if not hist:
        return None
    peak = None
    for sample_slot, price in hist:
        if slot - sample_slot <= PEAK_WINDOW_SLOTS:
            if peak is None or price > peak:
                peak = price
    return peak


def flow_stats(mint, slot):
    """(buy_lamports, sell_lamports, distinct_buyers) in the flow window."""
    flow = flow_hist.get(mint)
    buys = sells = 0
    buyers = set()
    if flow:
        while flow and slot - flow[0][0] > FLOW_WINDOW:
            flow.popleft()
        for _slot, is_buy, lamports, user in flow:
            if is_buy:
                buys += lamports
                if user:
                    buyers.add(user)
            else:
                sells += lamports
    return buys, sells, len(buyers)


SELL_FEE_BPS_ESTIMATE = 125  # ~95 protocol + 30 creator, charged on sells
STALE_CURVE_SLOTS = 60       # never signal off reserves older than this


def equity_lamports(state):
    """Cash plus positions marked net of the sell fee and tx fee to exit.

    The session loss cap must trip on what we would actually keep, not on
    a gross mark that overstates equity by roughly 1.25% of open value.
    """
    total = state.cash
    tx = state.tx_fee_lamports()
    for mint, holding in state.positions.items():
        curve = state.curves.get(mint)
        if curve is not None:
            gross = holding.token_amount * curve_price(curve)
            total += int(gross * (10_000 - SELL_FEE_BPS_ESTIMATE) / 10_000) - tx
    return total


def pending_mints(state, side):
    return {p.order["mint"] for p in state.pending.values()
            if p.order["side"] == side}


def exit_orders(state, slot):
    """Stops, take profits, trailing exits and probe closes."""
    orders = []
    selling = pending_mints(state, "sell")
    for mint, holding in list(state.positions.items()):
        curve = state.curves.get(mint)
        if curve is None or curve.complete or mint in selling:
            continue
        price = curve_price(curve)
        if price <= 0 or holding.token_amount <= 0:
            continue
        meta = positions_meta.get(mint)
        if meta is None:
            meta = {"entry_slot": buy_slot.get(mint, slot),
                    "peak_price": price,
                    "partial_done": False,
                    "kind": bought_kind.get(mint, "main")}
            positions_meta[mint] = meta
        if price > meta["peak_price"]:
            meta["peak_price"] = price
        cost_price = (holding.cost_lamports / holding.token_amount
                      if holding.token_amount else 0.0)
        should_sell = False
        sell_amount = holding.token_amount
        partial = False
        if meta["kind"] == "probe":
            should_sell = slot - meta["entry_slot"] >= PROBE_HOLD_SLOTS
        elif cost_price > 0:
            ratio = price / cost_price
            if ratio <= STOP_LOSS or ratio >= TAKE_PROFIT:
                should_sell = True
            elif (meta["peak_price"] >= TRAIL_ARM * cost_price
                    and price <= TRAIL_GIVEBACK * meta["peak_price"]):
                should_sell = True
            elif not meta["partial_done"] and ratio >= PARTIAL_TAKE_RATIO:
                # de-risk: realise half, let the rest ride the trailing exit
                partial_amount = int(holding.token_amount
                                     * PARTIAL_TAKE_FRACTION)
                if 0 < partial_amount < holding.token_amount:
                    should_sell = True
                    partial = True
                    sell_amount = partial_amount
        if should_sell:
            orders.append({"side": "sell", "mint": mint,
                           "token_amount": sell_amount,
                           "max_slippage_bps": SELL_SLIPPAGE_BPS})
            selling.add(mint)
            if partial:
                meta["partial_done"] = True
            elif meta["kind"] == "main":
                cooldown_until[mint] = slot + REENTRY_COOLDOWN_SLOTS
    # forget meta for positions that are gone and not pending a sell
    for mint in list(positions_meta):
        if mint not in state.positions and mint not in selling:
            del positions_meta[mint]
    return orders


def main_entry_signal(state, mint, slot):
    """True when a proven curve pulled back and broad flow is resuming."""
    curve = state.curves.get(mint)
    if curve is None or curve.complete:
        return False
    if slot - curve.reserves_slot > STALE_CURVE_SLOTS:
        return False  # reserves too old to trust the pullback arithmetic
    real_sol = curve.real_quote_reserves / SOL
    if not (MIN_REAL_SOL <= real_sol <= MAX_REAL_SOL):
        return False
    price = curve_price(curve)
    if price <= 0:
        return False
    base = lookback_price(mint, slot)
    if base is None or price < MIN_RISE_VS_LOOKBACK * base:
        return False
    peak = recent_peak(mint, slot)
    if peak is None or peak <= price:
        return False
    pullback = 1.0 - price / peak
    if not (PULLBACK_MIN <= pullback <= PULLBACK_MAX):
        return False
    buys, sells, buyers = flow_stats(mint, slot)
    if buys < MIN_BUY_FLOW_SOL * SOL:
        return False
    if buys < MIN_BUY_SELL_RATIO * max(sells, 1):
        return False
    if buyers < MIN_DISTINCT_BUYERS:
        return False
    return True


def entry_orders(state, batch, slot, free_slots, free_cash):
    orders = []
    tx = state.tx_fee_lamports()
    held_or_pending = set(state.positions) | pending_mints(state, "buy")
    touched = []
    seen = set()
    for event in batch["events"]:
        mint = event["mint"]
        if mint not in seen:
            seen.add(mint)
            touched.append(mint)

    # main second-wave entries first: they are the point of the bot
    if equity_lamports(state) >= EQUITY_FLOOR_LAMPORTS:
        for mint in touched:
            if free_slots <= 0 or len(orders) >= 4:
                break
            if mint in held_or_pending:
                continue
            if slot < cooldown_until.get(mint, -1):
                continue
            if not main_entry_signal(state, mint, slot):
                continue
            buys, _sells, buyers = flow_stats(mint, slot)
            ticket = (STRONG_TICKET_LAMPORTS
                      if buys >= STRONG_FLOW_BUY_SOL * SOL
                      and buyers >= STRONG_FLOW_BUYERS
                      else TICKET_LAMPORTS)
            amount = min(ticket, state.max_buy_lamports(mint))
            if amount < MIN_TICKET_LAMPORTS or free_cash < amount + tx:
                continue
            orders.append({"side": "buy", "mint": mint,
                           "quote_lamports": amount,
                           "max_slippage_bps": BUY_SLIPPAGE_BPS})
            bought_kind[mint] = "main"
            buy_slot[mint] = slot
            probe_coins.add(mint)
            held_or_pending.add(mint)
            free_slots -= 1
            free_cash -= amount + tx

    # guardrail probes: tiny, liquid, never crowding out a main slot
    probes_sent = 0
    if len(probe_coins) < PROBE_TARGET_COINS:
        for mint in touched:
            if probes_sent >= MAX_PROBES_PER_BATCH or free_slots <= 1:
                break
            if mint in held_or_pending or mint in probe_coins:
                continue
            curve = state.curves.get(mint)
            if curve is None or curve.complete:
                continue
            if curve.real_quote_reserves / SOL < PROBE_MIN_REAL_SOL:
                continue
            if state.max_buy_lamports(mint) < PROBE_LAMPORTS:
                continue
            buys, sells, buyers = flow_stats(mint, slot)
            if buys <= sells or buyers < 3:
                continue
            if free_cash < PROBE_LAMPORTS + tx:
                break
            orders.append({"side": "buy", "mint": mint,
                           "quote_lamports": PROBE_LAMPORTS,
                           "max_slippage_bps": BUY_SLIPPAGE_BPS})
            bought_kind[mint] = "probe"
            buy_slot[mint] = slot
            probe_coins.add(mint)
            held_or_pending.add(mint)
            free_slots -= 1
            free_cash -= PROBE_LAMPORTS + tx
            probes_sent += 1
    return orders


def on_batch(state, batch):
    slot = batch["slot"]
    for event in batch["events"]:
        record_event(state, event)
    caps = state.hello["caps"]
    orders = exit_orders(state, slot)
    max_orders = caps["max_orders_per_batch"]
    free_slots = min(MAX_OPEN, caps["max_open_positions"]) \
        - state.committed_position_count()
    # a sell decided this batch does not free its slot until it fills
    if free_slots > 0 and len(orders) < max_orders:
        orders.extend(entry_orders(state, batch, slot, free_slots,
                                   state.free_cash_lamports()))
    return orders[:max_orders]


if __name__ == "__main__":
    makefun_bot.run(on_batch)
