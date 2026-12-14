"""Patient convex momentum on mature pump.fun curves, hard loss cap.

One idea, stated once: most pump.fun coins die within minutes and every
round trip pays roughly 2.5% in curve fees, so the only trades worth
taking at size are the rare mature curves already rising hard on broad,
many-wallet buy flow, still near their local peak rather than rolling
over. Stake 0.24 SOL on those, cut losers at -5%, let winners run
behind a trailing exit, cap the whole window at ten main trades, and
stop opening main trades once equity falls below 9.6 SOL, so a bad
regime costs a bounded amount instead of compounding. A separate pacer
of tiny 0.014 SOL probes on liquid mature coins satisfies the
distinct-coin guardrail without forcing the main strategy onto weak
coins. Deterministic: no clock, no randomness, no environment reads;
iteration follows batch event order and insertion order only.

Revision note: a first, looser version (20-70 SOL curves, +40% rise,
15 buyers) lost 0.57 SOL on the published dev window by buying too
many ordinary momentum coins at the top; a second version at +55%
rise and 18 buyers still lost 0.20 SOL, mostly by holding winners
past their peak. This version tightens toward rarity (25-80 SOL
curves, +60-150% rise, 20+ buyers, 6 SOL of recent buys, near-peak
confirmation, at most ten main trades, 9.6 SOL equity floor) and
recycles every main position after 2400 slots regardless. Dev score
is a pass/fail sanity check only, never a rank predictor for the
unseen final window.
"""

import os
import sys
from collections import deque

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "vendor"))
import makefun_bot  # noqa: E402

SOL = makefun_bot.LAMPORTS_PER_SOL

# --- main strategy -------------------------------------------------------
MIN_REAL = 25 * SOL          # curve already holds serious real SOL
MAX_REAL = 80 * SOL          # beyond this the convexity is mostly spent
MIN_AGE_SLOTS = 500          # survived the launch dump (~2 minutes)
LOOKBACK_SLOTS = 700         # momentum window (~2.5-3 minutes)
MIN_RISE = 0.60              # +60% over the lookback ...
MAX_RISE = 1.50              # ... but not already fully vertical
PEAK_FRACTION = 0.92         # price still within 8% of lookback peak
FLOW_SLOTS = 220             # recent-flow window
MIN_BUY_FLOW = 6 * SOL       # 6 SOL of buys inside the flow window
MIN_BUYERS = 20              # distinct wallets behind that flow
MIN_BUY_SHARE = 0.68         # buys dominate recent volume
STAKE = 240_000_000          # 0.24 SOL per main trade
MAX_MAIN_OPEN = 4            # fifth slot stays free for probes
MAX_MAIN_TRADES = 10         # fee-bleed cap over the whole window
STOP = 0.95                  # hard stop at -5% of entry price
TRAIL_ARM = 1.18             # trailing exit arms after +18%
TRAIL_GIVEBACK = 0.88        # exit on a 12% retrace from the peak
TIME_STOP_SLOTS = 2400       # ~10-16 min, then recycle the slot
EQUITY_FLOOR = 9_600_000_000  # hard loss cap: no new main trades below

# --- guardrail pacing ----------------------------------------------------
PROBE_SIZE = 14_000_000      # 0.014 SOL, above the 0.01 round-trip bar
PROBE_TARGET = 27            # distinct coins aimed for; the bar is 20
PROBE_MIN_REAL = 9 * SOL
PROBE_DESPERATE_REAL = 3 * SOL
PROBE_HOLD_SLOTS = 150
WINDOW_SLOTS = 54_000        # six hours of slots, approximately
SLIPPAGE_BPS = 900


class Coin:
    __slots__ = ("born", "prices", "flow", "traded")

    def __init__(self, slot):
        self.born = slot
        self.prices = deque()   # (slot, price), pruned to the lookback
        self.flow = deque()     # (slot, signed_lamports, user)
        self.traded = False     # a main trade was already taken here


coins = {}
held = {}            # mint -> [entry_slot, entry_price, peak_price, is_probe]
bought_mints = set()  # distinct mints bought at guardrail size
pending_buys = {}    # mint -> (slot, price, is_probe)
main_trades = 0
first_slot = None


def curve_price(curve):
    if curve is None or curve.virtual_token_reserves <= 0:
        return 0.0
    return curve.virtual_quote_reserves / curve.virtual_token_reserves


def note_events(state, batch):
    slot = batch["slot"]
    for e in batch["events"]:
        mint = e["mint"]
        coin = coins.get(mint)
        if coin is None:
            coin = coins[mint] = Coin(e.get("slot", slot))
        if e["event"] == "TradeEvent":
            amount = int(e.get("sol_amount") or e.get("quote_amount") or 0)
            signed = amount if e.get("is_buy") else -amount
            coin.flow.append((e.get("slot", slot), signed, e.get("user", "")))
            price = curve_price(state.curves.get(mint))
            if price > 0:
                coin.prices.append((e.get("slot", slot), price))
        cutoff = slot - LOOKBACK_SLOTS - 50
        while coin.prices and coin.prices[0][0] < cutoff:
            coin.prices.popleft()
        fcut = slot - FLOW_SLOTS
        while coin.flow and coin.flow[0][0] < fcut:
            coin.flow.popleft()


def flow_stats(coin):
    buy = sell = 0
    buyers = set()
    for _, signed, user in coin.flow:
        if signed > 0:
            buy += signed
            buyers.add(user)
        else:
            sell -= signed
    return buy, sell, len(buyers)


def equity(state):
    total = state.cash
    for mint, holding in state.positions.items():
        price = curve_price(state.curves.get(mint))
        if price > 0:
            total += int(holding.token_amount * price * 0.9875)
    return total


def sync_positions(state, slot):
    for mint in list(held):
        if mint not in state.positions and mint not in pending_buys:
            del held[mint]
    for mint in state.positions:
        if mint not in held:
            price = curve_price(state.curves.get(mint))
            start = pending_buys.pop(mint, (slot, price, False))
            held[mint] = [start[0], start[1] or price, price, start[2]]
    for mint in list(pending_buys):
        if slot - pending_buys[mint][0] > 40:  # rejected or lost; forget it
            del pending_buys[mint]


def exit_orders(state, slot):
    orders = []
    for mint, holding in state.positions.items():
        info = held.get(mint)
        curve = state.curves.get(mint)
        if info is None or curve is None or curve.complete:
            continue
        price = curve_price(curve)
        if price <= 0:
            continue
        entry_slot, entry_price, peak, is_probe = info
        if price > peak:
            info[2] = peak = price
        age = slot - entry_slot
        leave = False
        if is_probe:
            leave = (age >= PROBE_HOLD_SLOTS
                     or price <= entry_price * 0.95
                     or price >= entry_price * 1.07)
        elif price <= entry_price * STOP:
            leave = True
        elif peak >= entry_price * TRAIL_ARM and price <= peak * TRAIL_GIVEBACK:
            leave = True
        elif age >= TIME_STOP_SLOTS:
            leave = True
        if leave:
            orders.append({"side": "sell", "mint": mint,
                           "token_amount": holding.token_amount,
                           "max_slippage_bps": SLIPPAGE_BPS})
    return orders


def main_candidate(state, slot):
    """Best-scoring mature momentum coin this batch, or None."""
    best = None
    best_score = 0.0
    for mint, coin in coins.items():
        if coin.traded or mint in state.positions or mint in pending_buys:
            continue
        curve = state.curves.get(mint)
        if curve is None or curve.complete:
            continue
        real = curve.real_quote_reserves
        if real < MIN_REAL or real > MAX_REAL:
            continue
        if slot - coin.born < MIN_AGE_SLOTS or len(coin.prices) < 8:
            continue
        price = curve_price(curve)
        old = None
        peak = 0.0
        for s, p in coin.prices:
            if p > peak:
                peak = p
            if s <= slot - LOOKBACK_SLOTS + 150:
                old = p
        if not old or price <= 0 or peak <= 0:
            continue
        if price < peak * PEAK_FRACTION:  # rolling over; do not catch it
            continue
        rise = price / old - 1.0
        if rise < MIN_RISE or rise > MAX_RISE:
            continue
        buy, sell, buyers = flow_stats(coin)
        if buy < MIN_BUY_FLOW or buyers < MIN_BUYERS:
            continue
        if buy + sell <= 0 or buy / (buy + sell) < MIN_BUY_SHARE:
            continue
        # Broad flow and a strong-but-not-exhausted rise score highest.
        score = buyers * (buy / SOL) * (1.0 - abs(rise - 0.85))
        if score > best_score:
            best_score = score
            best = (mint, price)
    return best


def probe_candidate(state, slot, desperate):
    """Most liquid mature coin for a tiny guardrail round trip."""
    min_real = PROBE_DESPERATE_REAL if desperate else PROBE_MIN_REAL
    best = None
    best_real = 0
    for mint, coin in coins.items():
        if mint in bought_mints or mint in state.positions or mint in pending_buys:
            continue
        curve = state.curves.get(mint)
        if curve is None or curve.complete:
            continue
        real = curve.real_quote_reserves
        if real < min_real or slot - coin.born < 300:
            continue
        buy, sell, buyers = flow_stats(coin)
        if buyers < 4 or buy < sell:  # not actively being dumped
            continue
        if real > best_real:
            best_real = real
            best = (mint, curve_price(curve))
    return best


def on_batch(state, batch):
    global first_slot, main_trades
    slot = batch["slot"]
    if first_slot is None:
        first_slot = slot
    note_events(state, batch)
    sync_positions(state, slot)

    orders = exit_orders(state, slot)
    caps = state.hello["caps"]
    free = state.free_cash_lamports()
    tx = state.tx_fee_lamports()
    committed = state.committed_position_count()
    main_open = sum(1 for v in held.values() if not v[3]) + \
        sum(1 for v in pending_buys.values() if not v[2])

    # Main entry: at most one per batch, only with equity headroom and
    # only while the whole-window trade budget lasts.
    if (len(orders) < caps["max_orders_per_batch"]
            and committed < caps["max_open_positions"]
            and main_open < MAX_MAIN_OPEN
            and main_trades < MAX_MAIN_TRADES
            and equity(state) > EQUITY_FLOOR):
        cand = main_candidate(state, slot)
        if cand is not None:
            mint, price = cand
            size = min(STAKE, state.max_buy_lamports(mint) * 9 // 10)
            if size >= 10_000_000 and free >= size + tx:
                orders.append({"side": "buy", "mint": mint,
                               "quote_lamports": size,
                               "max_slippage_bps": SLIPPAGE_BPS})
                coins[mint].traded = True
                pending_buys[mint] = (slot, price, False)
                bought_mints.add(mint)
                main_trades += 1
                free -= size + tx
                committed += 1

    # Pacing: stay ahead of the distinct-coin guardrail schedule, and
    # turn desperate late in the window rather than miss the bar.
    elapsed = slot - first_slot
    due = PROBE_TARGET * min(1.0, elapsed / (WINDOW_SLOTS * 0.8))
    desperate = elapsed > WINDOW_SLOTS * 0.85 and len(bought_mints) < 22
    if ((len(bought_mints) < due or desperate)
            and len(orders) < caps["max_orders_per_batch"]
            and committed < caps["max_open_positions"]):
        cand = probe_candidate(state, slot, desperate)
        if cand is not None:
            mint, price = cand
            size = min(PROBE_SIZE, state.max_buy_lamports(mint) * 9 // 10)
            if size >= 11_000_000 and free >= size + tx:
                orders.append({"side": "buy", "mint": mint,
                               "quote_lamports": size,
                               "max_slippage_bps": SLIPPAGE_BPS})
                pending_buys[mint] = (slot, price, True)
                bought_mints.add(mint)
    return orders


if __name__ == "__main__":
    makefun_bot.run(on_batch)
