// Token launch radar model, category-aware edition.
//
// Input: the sealed DefiLlama snapshot (758 protocols, 40 on the watchlist).
// Output: a ranked board of pre-token protocols plus the compact dataset the
// dashboard page renders. Live-token protocols are listed separately and are
// never mixed into the ranking.
//
// Implied value, from snapshot figures only:
//   tvl * 0.25 * growthFactor * maturityFactor * categoryFactor * chainFactor
// growthFactor moves with the clamped 7-day TVL change, maturityFactor grows
// with protocol age, categoryFactor discounts curator/allocator TVL that is
// largely other protocols' TVL counted again and weights fee venues up, and
// chainFactor rewards breadth across chains.

export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

export interface ModelConstants {
  base_multiple: number;
  growth_weight: number;
  growth_floor: number;
  growth_cap: number;
  maturity_floor: number;
  maturity_range: number;
  maturity_days: number;
  unknown_age_days: number;
}

export const MODEL: ModelConstants = {
  base_multiple: 0.25,
  growth_weight: 0.35,
  growth_floor: -60,
  growth_cap: 120,
  maturity_floor: 0.6,
  maturity_range: 0.4,
  maturity_days: 1095,
  unknown_age_days: 365,
};

export const MODEL_VERSION = 'radar-2-category-aware';
export const EARLY_ROWS = 160;
export const LIVE_ROWS = 24;

export interface FarmStep {
  text: string;
  cost: string;
  time: string;
}

export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: string;
  age_days: number | null;
  implied_value_usd: number;
  model: {
    base_multiple: number;
    growth_pct: number;
    growth_multiplier: number;
    maturity_multiplier: number;
    category_factor: number;
    chain_factor: number;
    age_days: number | null;
  };
  farm_steps: string[];
}

export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
}

export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  age_days: number | null;
  implied_value_usd: number;
  growth_multiplier: number;
  maturity_multiplier: number;
  category_factor: number;
  chain_factor: number;
}

export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model: ModelConstants;
  model_version: string;
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
  rows: RadarRow[];
  live: LiveRow[];
}

export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86400000;

function numOr(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (!listedAt) return null;
  const start = Date.parse(listedAt + 'T00:00:00Z');
  const end = Date.parse(asOf + 'T00:00:00Z');
  if (!Number.isFinite(start) || !Number.isFinite(end)) return null;
  const days = Math.floor((end - start) / DAY_MS);
  return days < 0 ? 0 : days;
}

// Category weights: curators and allocators sit on TVL that belongs to other
// protocols, so their headline TVL overstates their own launch value; venues
// that earn fees on flow (dex, derivatives, prediction markets) are worth
// more per dollar of TVL. One table, applied to every protocol alike.
const CATEGORY_WEIGHTS: Record<string, number> = {
  'Risk Curators': 0.35,
  'Onchain Capital Allocator': 0.4,
  'Yield Aggregator': 0.6,
  'Liquidity Manager': 0.6,
  CDP: 0.55,
  'Dual-Token Stablecoin': 0.55,
  Chain: 0.7,
  Payments: 0.8,
  RWA: 0.95,
  Lending: 1.1,
  Dexs: 1.25,
  Derivatives: 1.35,
  'Prediction Market': 1.5,
  'Collateral Markets': 1.2,
  Restaking: 1.1,
  'Basis Trading': 1.0,
};

export function categoryFactor(category: string | null): number {
  if (category === null) return 1;
  const weight = CATEGORY_WEIGHTS[category];
  return weight === undefined ? 1 : weight;
}

export function chainFactor(chains: string[]): number {
  const extra = Math.min(Math.max(chains.length - 1, 0), 9);
  return 1 + extra * 0.015;
}

export interface Valuation {
  implied: number;
  growthPct: number;
  growthMult: number;
  maturityMult: number;
  categoryMult: number;
  chainMult: number;
  age: number | null;
}

export function impliedValue(
  protocol: SnapshotProtocol,
  asOf: string,
  model: ModelConstants,
): Valuation {
  const age = ageDays(asOf, protocol.listed_at);
  const rawGrowth = numOr(protocol.change_7d, 0);
  const growthPct = Math.max(model.growth_floor, Math.min(model.growth_cap, rawGrowth));
  const growthMult = 1 + (growthPct / 100) * model.growth_weight;
  const ageForModel = age === null ? model.unknown_age_days : age;
  const maturityShare = Math.min(Math.max(ageForModel, 0), model.maturity_days) / model.maturity_days;
  const maturityMult = model.maturity_floor + maturityShare * model.maturity_range;
  const categoryMult = categoryFactor(protocol.category);
  const chainMult = chainFactor(protocol.chains);
  const raw = protocol.tvl_usd * model.base_multiple * growthMult * maturityMult * categoryMult * chainMult;
  return {
    implied: Math.max(1, Math.round(raw)),
    growthPct,
    growthMult,
    maturityMult,
    categoryMult,
    chainMult,
    age,
  };
}

export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

// Wrapped, staked and bridged products of tokens that already trade are not
// launch candidates, and neither are exchanges or versioned pools of another
// protocol. The early radar excludes all of them, matching the watchlist rule.
const EXCLUDED_CATEGORIES = new Set([
  'CEX',
  'Bridge',
  'Canonical Bridge',
  'Liquid Staking',
  'Liquid Restaking',
  'Restaked BTC',
  'Stablecoin Wrapper',
  'Staking Pool',
]);
const WRAPPED_WORD = /\b(wrapped|staked|staking)\b/i;
const VERSION_SUFFIX = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;
const EXCHANGE_NAME = /^(Binance|Coinbase|Bybit|Kraken|Bitget|OKX|Bitfinex|Gemini)\b/;

export function isRankable(p: SnapshotProtocol): boolean {
  if (!isPreToken(p)) return false;
  if (EXCLUDED_CATEGORIES.has(p.category ?? '')) return false;
  if (VERSION_SUFFIX.test(p.name)) return false;
  if (WRAPPED_WORD.test(p.name)) return false;
  if (EXCHANGE_NAME.test(p.name)) return false;
  return true;
}

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

export function stepText(step: FarmStep): string {
  let text = step.text + ' Cost: ' + step.cost + '. Time: ' + step.time + '.';
  if (text.length > 600) text = text.slice(0, 596) + '...';
  if (text.length < 20) text = text + " Hold the position and check the protocol's own page.";
  return text;
}

function firstChain(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

function capitalFor(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 5000000000) return 250;
  if (p.tvl_usd >= 1000000000) return 150;
  if (p.tvl_usd >= 100000000) return 100;
  return 50;
}

function holdDaysFor(age: number | null): number {
  if (age === null) return 30;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

function mainAction(p: SnapshotProtocol, capital: number, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) {
    return 'Supply $' + capital + ' of USDC to ' + name + ' on ' + chain + ' and keep the position open.';
  }
  if (c.includes('dex') || c.includes('yield') || c.includes('leveraged farm')) {
    return 'Provide $' + capital + " of liquidity to " + name + "'s main pool on " + chain + ' and keep the position open.';
  }
  if (c.includes('bridge')) {
    return 'Bridge $' + capital + ' of USDC to ' + chain + ' through ' + name + ' and use the bridged funds in its app.';
  }
  if (c.includes('staking') || c.includes('restak')) {
    return 'Stake $' + capital + " of the chain's staking asset through " + name + ' and keep the receipt.';
  }
  if (c.includes('perpetual') || c.includes('derivative')) {
    return 'Deposit $' + capital + ' of USDC as margin on ' + name + ' and open one small hedge.';
  }
  if (c.includes('prediction')) {
    return 'Fund $' + capital + ' and place one market position on ' + name + '.';
  }
  if (c.includes('curator') || c.includes('allocator')) {
    return 'Deposit $' + capital + ' into a ' + name + ' vault on ' + chain + ' and keep the shares.';
  }
  if (c.includes('stable')) {
    return 'Mint or deposit $' + capital + ' of the stable asset through ' + name + ' on ' + chain + '.';
  }
  if (c.includes('rwa')) {
    return 'Mint $' + capital + " of the protocol's yield asset on " + chain + ' and hold it.';
  }
  if (c.includes('insurance')) {
    return 'Buy $' + capital + ' of cover from ' + name + ' on ' + chain + ' and keep the policy.';
  }
  return 'Deposit $' + capital + ' of USDC into ' + name + ' on ' + chain + ' and keep the position open.';
}

// Six concrete steps per protocol, derived from its own category, chain, TVL
// and age: wallet hygiene, the qualifying position, weekly activity, the
// holding window, claiming safely, and keeping a farm log.
export function farmSteps(p: SnapshotProtocol, age: number | null): FarmStep[] {
  const chain = firstChain(p);
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  return [
    {
      text: 'Use a fresh wallet that holds only the funds you plan to farm, and keep its seed phrase offline.',
      cost: 'under $3 of gas for the first transaction',
      time: '5 minutes',
    },
    {
      text: mainAction(p, capital, chain),
      cost: '$' + capital + ' of capital and about $' + (capital >= 150 ? 8 : 4) + ' of gas',
      time: '15 minutes to set up',
    },
    {
      text: 'Make one qualifying action each week, such as a deposit, a borrow, a swap or a vote.',
      cost: 'about $2 of gas a week',
      time: '10 minutes a week',
    },
    {
      text: 'Hold the position for at least ' + hold + ' days so the activity is counted in more than one snapshot.',
      cost: 'the $' + capital + ' stays in the position',
      time: hold + ' days',
    },
    {
      text: "Before you withdraw, open the protocol's own points or rewards page and claim only from the link it publishes.",
      cost: 'no fee to check, and never pay to claim',
      time: '10 minutes',
    },
    {
      text: 'Write the wallet, the dates and every transaction in a farm log so you can repeat the position or unwind it.',
      cost: 'nothing but the log',
      time: '5 minutes',
    },
  ];
}

function slugOrder(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

export function buildBoard(snapshot: Snapshot, model: ModelConstants = MODEL): BoardRow[] {
  const index = new Map<string, SnapshotProtocol>();
  for (const p of snapshot.protocols) index.set(p.slug, p);

  // The watchlist is the floor: every watchlist protocol is on the board.
  const chosen = new Map<string, SnapshotProtocol>();
  for (const slug of snapshot.watchlist) {
    const p = index.get(slug);
    if (p) chosen.set(slug, p);
  }

  // Early radar: rankable pre-token protocols below the floor, largest first.
  const early = snapshot.protocols
    .filter((p) => !chosen.has(p.slug) && isRankable(p) && p.tvl_usd < snapshot.floor_usd)
    .sort((a, b) => b.tvl_usd - a.tvl_usd || slugOrder(a.slug, b.slug))
    .slice(0, EARLY_ROWS);
  for (const p of early) chosen.set(p.slug, p);

  const scored = Array.from(chosen.values()).map((p) => {
    const v = impliedValue(p, snapshot.as_of, model);
    return { p, v };
  });
  scored.sort((a, b) => b.v.implied - a.v.implied || slugOrder(a.p.slug, b.p.slug));

  return scored.map((entry, i) => {
    const p = entry.p;
    const v = entry.v;
    return {
      rank: i + 1,
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      change_7d: p.change_7d,
      mcap_usd: p.mcap_usd,
      listed_at: p.listed_at,
      gecko_id: p.gecko_id,
      symbol: p.symbol,
      token_status: 'pre-token',
      age_days: v.age,
      implied_value_usd: v.implied,
      model: {
        base_multiple: model.base_multiple,
        growth_pct: v.growthPct,
        growth_multiplier: round4(v.growthMult),
        maturity_multiplier: round4(v.maturityMult),
        category_factor: v.categoryMult,
        chain_factor: round4(v.chainMult),
        age_days: v.age,
      },
      farm_steps: farmSteps(p, v.age).map(stepText),
    };
  });
}

export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => !isPreToken(p) && p.category !== 'CEX')
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd)
    .slice(0, LIVE_ROWS)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd,
      change_7d: p.change_7d,
    }));
}

export function radarRow(row: BoardRow): RadarRow {
  return {
    rank: row.rank,
    slug: row.slug,
    name: row.name,
    category: row.category,
    chains: row.chains,
    tvl_usd: row.tvl_usd,
    change_7d: row.change_7d,
    mcap_usd: row.mcap_usd,
    listed_at: row.listed_at,
    age_days: row.age_days,
    implied_value_usd: row.implied_value_usd,
    growth_multiplier: row.model.growth_multiplier,
    maturity_multiplier: row.model.maturity_multiplier,
    category_factor: row.model.category_factor,
    chain_factor: row.model.chain_factor,
  };
}

export function buildRadar(
  snapshot: Snapshot,
  model: ModelConstants = MODEL,
): { board: BoardRow[]; radar: RadarData } {
  const board = buildBoard(snapshot, model);
  const live = liveRows(snapshot);
  const watch = new Set(snapshot.watchlist);
  const earlyCount = board.filter((r) => !watch.has(r.slug)).length;
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model,
    model_version: MODEL_VERSION,
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    early_size: earlyCount,
    live_size: live.length,
    rows: board.map(radarRow),
    live,
  };
  return { board, radar };
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function optNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function optString(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  const root = asRecord(raw);
  if (!root) throw new SnapshotError('snapshot.json is not a JSON object');
  if (typeof root.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(root.as_of)) {
    throw new SnapshotError('snapshot.json has no as_of date');
  }
  if (typeof root.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof root.floor_usd !== 'number' || !Number.isSafeInteger(root.floor_usd) || root.floor_usd <= 0) {
    throw new SnapshotError('snapshot.json has no floor_usd');
  }
  if (!Array.isArray(root.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(root.watchlist) || root.watchlist.some((s) => typeof s !== 'string')) {
    throw new SnapshotError('snapshot.json has no watchlist of slugs');
  }
  const protocols: SnapshotProtocol[] = root.protocols.map((entry, i) => {
    const p = asRecord(entry);
    if (!p) throw new SnapshotError('snapshot.json protocol ' + i + ' is not an object');
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || optNumber(p.tvl_usd) === null) {
      throw new SnapshotError('snapshot.json protocol ' + i + ' lacks a slug, a name or a TVL');
    }
    const chains = Array.isArray(p.chains)
      ? p.chains.filter((c): c is string => typeof c === 'string')
      : [];
    return {
      slug: p.slug,
      name: p.name,
      category: optString(p.category),
      chains,
      tvl_usd: p.tvl_usd as number,
      change_7d: optNumber(p.change_7d),
      mcap_usd: optNumber(p.mcap_usd),
      listed_at: optString(p.listed_at),
      gecko_id: optString(p.gecko_id),
      symbol: optString(p.symbol),
    };
  });
  return {
    as_of: root.as_of,
    source: root.source,
    floor_usd: root.floor_usd,
    protocols,
    watchlist: root.watchlist as string[],
  };
}

export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((r) => r.slug));
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) {
    return 'the board misses ' + missing.length + ' watchlist slugs: ' + missing.slice(0, 5).join(', ');
  }
  for (let i = 0; i < board.length; i++) {
    if (board[i]!.rank !== i + 1) return 'rank ' + (i + 1) + ' is ' + board[i]!.rank;
    if (i > 0 && board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) {
      return 'row ' + (i + 1) + ' outranks row ' + i + ' on implied value';
    }
  }
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return 'all rows share the same implied value: a board that ranks nothing by value is not a ranking';
  }
  for (const row of board) {
    if (row.farm_steps.length < 3 || row.farm_steps.length > 12) {
      return row.slug + ' has ' + row.farm_steps.length + ' farm steps';
    }
    for (const step of row.farm_steps) {
      if (step.length < 20 || step.length > 600) {
        return row.slug + ' has a farm step of ' + step.length + ' characters';
      }
    }
    if (!Number.isSafeInteger(row.implied_value_usd) || row.implied_value_usd <= 0) {
      return row.slug + ' has implied value ' + row.implied_value_usd;
    }
  }
  return null;
}

export function dataScript(radar: RadarData): string {
  return 'window.RADAR=' + JSON.stringify(radar) + ';\n';
}

// ---------------------------------------------------------------------------
// Explanations: the words behind the numbers, for the dashboard detail view
// and for anyone auditing why a protocol ranks where it does. Every sentence
// is derived from the row's own snapshot figures and model multipliers; no
// protocol is described from a hand-written list.
// ---------------------------------------------------------------------------

export interface BoardSummary {
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
  top_slug: string | null;
  total_implied_usd: number;
  median_implied_usd: number;
}

export function boardSummary(board: BoardRow[], snapshot: Snapshot, liveCount: number): BoardSummary {
  const watch = new Set(snapshot.watchlist);
  const values = board.map((row) => row.implied_value_usd).sort((a, b) => a - b);
  const middle = values.length === 0 ? 0 : values[Math.floor(values.length / 2)]!;
  let total = 0;
  for (const value of values) total += value;
  return {
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    early_size: board.filter((row) => !watch.has(row.slug)).length,
    live_size: liveCount,
    top_slug: board.length > 0 ? board[0]!.slug : null,
    total_implied_usd: total,
    median_implied_usd: middle,
  };
}

export function categoryNote(category: string | null): string {
  const factor = categoryFactor(category);
  if (category === null) return 'No category recorded, so the model applies no category adjustment.';
  if (factor < 0.5) {
    return category + ' TVL is largely other protocols\u2019 TVL counted again, so the model discounts it hard (x' + factor + ').';
  }
  if (factor < 1) {
    return category + ' positions are easy to copy and hard to defend, so the model marks the TVL down (x' + factor + ').';
  }
  if (factor > 1) {
    return category + ' venues earn fees on flow, so each TVL dollar is weighted up (x' + factor + ').';
  }
  return category + ' carries the neutral category weight (x1).';
}

export function growthNote(change7d: number | null): string {
  if (change7d === null) return 'No 7-day TVL change recorded; growth is treated as flat.';
  const clamped = Math.max(MODEL.growth_floor, Math.min(MODEL.growth_cap, change7d));
  if (clamped > 20) return 'TVL is growing fast week on week, which lifts the implied value.';
  if (clamped > 0) return 'TVL is growing week on week, a modest lift to the implied value.';
  if (clamped === 0) return 'TVL is flat week on week, so growth neither helps nor hurts.';
  if (clamped > -20) return 'TVL is shrinking week on week, which trims the implied value.';
  return 'TVL is falling sharply week on week, which cuts the implied value hard.';
}

export function maturityNote(ageDaysValue: number | null): string {
  if (ageDaysValue === null) return 'Listing date unknown; the model assumes a one-year-old protocol.';
  if (ageDaysValue < 180) return 'Listed under six months ago: young, so the maturity factor is low.';
  if (ageDaysValue < 365) return 'Listed within the last year: maturity is still building.';
  if (ageDaysValue < 1095) return 'Running for over a year with no token recorded: maturity counts in its favour.';
  return 'Running for three years or more with no token recorded: full maturity weight.';
}

export function chainNote(chains: string[]): string {
  if (chains.length === 0) return 'No chains recorded in the snapshot.';
  if (chains.length === 1) return 'Runs on ' + chains[0] + ' only, so no breadth bonus.';
  return 'Runs on ' + chains.length + ' chains (' + chains.slice(0, 4).join(', ') +
    (chains.length > 4 ? ', and more' : '') + '), earning a breadth bonus.';
}

export function explainRow(row: BoardRow): string[] {
  return [
    row.name + ' ranks #' + row.rank + ' with an implied launch value of $' +
      row.implied_value_usd.toLocaleString('en-US') + ' on $' +
      row.tvl_usd.toLocaleString('en-US') + ' of TVL.',
    categoryNote(row.category),
    growthNote(row.change_7d),
    maturityNote(row.age_days),
    chainNote(row.chains),
    'It records no token in the snapshot, which is why it is on the pre-token board at all.',
  ];
}

export function explainBoard(board: BoardRow[], snapshot: Snapshot): string {
  const summary = boardSummary(board, snapshot, 0);
  return 'Board of ' + summary.board_size + ' pre-token protocols: all ' +
    summary.watchlist_size + ' watchlist protocols plus ' + summary.early_size +
    ' early protocols below the $' + snapshot.floor_usd.toLocaleString('en-US') +
    ' floor. Median implied value $' + summary.median_implied_usd.toLocaleString('en-US') + '.';
}

export interface CategorySlice {
  category: string;
  rows: number;
  watchlist_rows: number;
  total_implied_usd: number;
  best_rank: number;
  best_slug: string;
}

// How the board breaks down by category: where the implied value sits, and
// whether a category's presence comes from the watchlist floor or from the
// early radar finding it below the floor.
export function categoryBreakdown(board: BoardRow[], snapshot: Snapshot): CategorySlice[] {
  const watch = new Set(snapshot.watchlist);
  const slices = new Map<string, CategorySlice>();
  for (const row of board) {
    const key = row.category ?? 'Uncategorised';
    let slice = slices.get(key);
    if (!slice) {
      slice = {
        category: key,
        rows: 0,
        watchlist_rows: 0,
        total_implied_usd: 0,
        best_rank: row.rank,
        best_slug: row.slug,
      };
      slices.set(key, slice);
    }
    slice.rows += 1;
    if (watch.has(row.slug)) slice.watchlist_rows += 1;
    slice.total_implied_usd += row.implied_value_usd;
    if (row.rank < slice.best_rank) {
      slice.best_rank = row.rank;
      slice.best_slug = row.slug;
    }
  }
  return Array.from(slices.values()).sort(
    (a, b) => b.total_implied_usd - a.total_implied_usd || slugOrder(a.category, b.category),
  );
}

export function explainCategories(board: BoardRow[], snapshot: Snapshot, limit: number): string[] {
  return categoryBreakdown(board, snapshot)
    .slice(0, limit)
    .map((slice) => {
      const early = slice.rows - slice.watchlist_rows;
      return slice.category + ': ' + slice.rows + ' rows (' + slice.watchlist_rows +
        ' watchlist, ' + early + ' early), $' + slice.total_implied_usd.toLocaleString('en-US') +
        ' implied, best #' + slice.best_rank + ' ' + slice.best_slug + '.';
    });
}

export interface FarmPlanSummary {
  steps: number;
  capital_usd: number;
  hold_days: number;
  first_chain: string;
}

export function farmPlanSummary(row: BoardRow): FarmPlanSummary {
  const capital = row.tvl_usd >= 5000000000 ? 250
    : row.tvl_usd >= 1000000000 ? 150
    : row.tvl_usd >= 100000000 ? 100
    : 50;
  return {
    steps: row.farm_steps.length,
    capital_usd: capital,
    hold_days: holdDaysFor(row.age_days),
    first_chain: row.chains.length > 0 ? row.chains[0]! : 'its main chain',
  };
}

export function explainFarmPlan(row: BoardRow): string {
  const plan = farmPlanSummary(row);
  return 'Farming ' + row.name + ' takes ' + plan.steps + ' steps: about $' +
    plan.capital_usd + ' of capital on ' + plan.first_chain + ', weekly activity, and a ' +
    plan.hold_days + '-day hold so the position lands in more than one snapshot.';
}
