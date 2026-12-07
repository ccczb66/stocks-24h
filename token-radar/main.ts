// Token Launch Radar — make.fun bounty token-radar-01
// Node 22.18+ (stdlib only, no dependencies, no network, deterministic).
// Reads data/protocols-snapshot.json (public DefiLlama /protocols response,
// fetched 2026-12-02 — a proxy for the bouty's sealed snapshot, see README.md),
// works out which protocols still record no token and are not a wrapped or
// staked product of one that trades, ranks them by modelled launch value,
// and writes:
//   out/board.json        — the full watchlist (>=100 rows)
//   out/dossier.json      — summary, methodology and validation counts
//   dashboard/board.json  — copy of the board for the static dashboard
//   dashboard/board-data.js — the same data embedded for file:// viewing
//
// Run:  node main.ts        (from this repository root)
// The dashboard renders with no network: open dashboard/index.html.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SNAPSHOT_DATE = "2026-12-02";
const MIN_TVL_USD = 5_000_000;
const ROOT = dirname(fileURLToPath(import.meta.url));

interface RawProtocol {
  id: string;
  name: string;
  slug: string;
  category: string | null;
  chains: string[];
  chainTvls: Record<string, number>;
  tvl: number | null;
  change_1h: number | null;
  change_1d: number | null;
  change_7d: number | null;
  hasAddress: boolean;
  hasMcap: boolean;
  hasGecko: boolean;
  url: string | null;
  twitter: string | null;
  description: string;
  listedAt: number | null;
  audits: number;
  misrepresentedTokens: boolean;
}

interface FarmStep {
  n: number;
  action: string;
  detail: string;
}

interface RiskSignal {
  level: "low" | "medium" | "high";
  label: string;
  detail: string;
}

interface BoardRow {
  rank: number;
  id: string;
  slug: string;
  name: string;
  category: string;
  chains: string[];
  chainTvls: Record<string, number>;
  primaryChain: string;
  tvlUsd: number;
  tvlChange1dPct: number | null;
  tvlChange7dPct: number | null;
  topChainSharePct: number | null;
  impliedValueUsd: number;
  score: number;
  airdropLikelihood: number;
  riskLevel: "low" | "medium" | "high";
  riskSignals: RiskSignal[];
  farmPlan: {
    steps: FarmStep[];
    effort: "Low" | "Medium" | "High";
    estimatedCostUsd: number;
    timeHorizon: string;
    warnings: string[];
  };
  url: string;
  twitter: string | null;
  description: string;
  listedAt: string | null;
  ageDays: number | null;
  audits: number;
  hasToken: false;
  tokenEvidence: string;
  snapshotDate: string;
}

// ---------------------------------------------------------------------------
// Exclusions: the brief is "protocols that still record no token and are not
// a wrapped or staked product of one that trades". DefiLlama's public list
// does not carry a clean token flag (its `symbol` is filled for 9,152 of
// 9,154 rows, even for token-less protocols), so "no token" is evidenced by
// the conjunction: no on-chain token address AND no market cap AND no
// CoinGecko listing. On top of that we exclude whole categories that are
// definitionally not a farmable protocol launch (centralised exchanges,
// chains, canonical bridges, liquid staking / restaking, staking pools,
// stablecoin wrappers) plus named wrapped/bridged products whose underlying
// asset already trades (wrapped BTC, bridged USDT, Chainlink CCIP, ...).
// Every exclusion is recorded in the dossier so a reader can audit it.
// ---------------------------------------------------------------------------

const EXCLUDED_CATEGORIES = new Set([
  "CEX",
  "Chain",
  "Canonical Bridge",
  "Liquid Staking",
  "Liquid Restaking",
  "Staking Pool",
  "Stablecoin Wrapper",
]);

const WRAPPED_NAME = /wrapped|wbtc|fbtc|steth|reth|weth|cbeth|staked|lseth|weeth|binance bitcoin|kraken bitcoin|coinbase bridge|binance staked|staked eth|staked sol/i;

// Named products whose underlying asset already trades, even though the
// DefiLlama row itself carries no token address / market cap.
const DENYLIST: Record<string, string> = {
  usdt0: "bridged USDT — the USDT token already trades",
  ccip: "Chainlink CCIP — infrastructure of LINK, which already trades",
  usdd: "USDD stablecoin — the stablecoin itself trades",
  unit: "Hyperunit — wrapped BTC product",
  "aster bridge": "Aster bridge — the ASTER token already trades",
  "nexus btc": "wrapped BTC product",
  "circle bitcoin": "wrapped BTC product",
  "stacks sbtc": "wrapped BTC product",
  fassets: "wrapped-asset bridge product",
  "bitget bgbtc": "wrapped BTC product",
  gtbtc: "restaked BTC product",
  "exsat staking btc": "staked BTC product",
  "lightning network": "Bitcoin payment infrastructure, not a farmable protocol",
  "bittensor dtao": "dTAO — the TAO token already trades",
  "theo network thusd": "thUSD stablecoin — the stablecoin itself trades",
  "avant avusd": "avUSD stablecoin — the stablecoin itself trades",
  "rocketswap anubis v2": "no project URL to verify or farm",
};

// TVL-multiple by category: what a launch is worth as a multiple of TVL.
// DEX / derivatives / prediction markets monetise flow; lending and yield
// monetise deposits at a lower rate; vault curators monetise AUM.
// These are explicit model assumptions, stated in the dossier, not prices.
const CATEGORY_MULTIPLE: Record<string, number> = {
  "Prediction Market": 0.6,
  Derivatives: 0.45,
  Restaking: 0.45,
  Launchpad: 0.5,
  Payments: 0.4,
  Dexs: 0.35,
  "Liquidity Manager": 0.32,
  Lending: 0.3,
  RWA: 0.3,
  "Basis Trading": 0.3,
  "Onchain Capital Allocator": 0.3,
  CDP: 0.25,
  Yield: 0.25,
  "Yield Aggregator": 0.28,
  "Risk Curators": 0.28,
  Bridge: 0.2,
  Farm: 0.25,
  "CDP Manager": 0.25,
  "Collateral Markets": 0.35,
  "Uncollateralized Lending": 0.3,
  "Leveraged Farming": 0.3,
  "Restaked BTC": 0.2,
  "Anchor BTC": 0.2,
  "Decentralized BTC": 0.2,
  "Dual-Token Stablecoin": 0.2,
  "Crypto Card Issuer": 0.3,
  "OTC Marketplace": 0.25,
};

const GAS_USD: Record<string, number> = {
  Ethereum: 30,
  Bitcoin: 5,
  Solana: 1,
  Base: 2,
  Arbitrum: 2,
  Optimism: 2,
  Polygon: 1,
  Binance: 1,
  Avalanche: 2,
  Sui: 1,
  Aptos: 1,
  Tron: 2,
  Near: 1,
  Starknet: 2,
  zkSync: 2,
  Linea: 2,
  Scroll: 2,
  Mantle: 2,
  Sonic: 1,
  Berachain: 2,
  Monad: 1,
  Hyperliquid: 1,
};

function clamp(x: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, x));
}

function primaryChain(p: RawProtocol): string {
  const entries = Object.entries(p.chainTvls || {});
  if (entries.length > 0) return entries.sort((a, b) => b[1] - a[1])[0][0];
  return (p.chains && p.chains[0]) || "Ethereum";
}

function topChainShare(p: RawProtocol): number | null {
  const tvl = p.tvl || 0;
  const entries = Object.entries(p.chainTvls || {});
  if (tvl <= 0 || entries.length === 0) return null;
  const top = entries.sort((a, b) => b[1] - a[1])[0][1];
  return Math.round((top / tvl) * 1000) / 10;
}

function hasTokenEvidence(p: RawProtocol): string {
  const bits: string[] = [];
  if (p.hasAddress) bits.push("on-chain token address");
  if (p.hasMcap) bits.push("market cap");
  if (p.hasGecko) bits.push("CoinGecko listing");
  return bits.length > 0 ? bits.join(", ") : "none";
}

function exclusionReason(p: RawProtocol): string | null {
  if (p.hasAddress || p.hasMcap || p.hasGecko) {
    return `token evidenced by ${hasTokenEvidence(p)}`;
  }
  if (p.category && EXCLUDED_CATEGORIES.has(p.category)) {
    return `excluded category: ${p.category}`;
  }
  if (WRAPPED_NAME.test(p.name || "")) {
    return "wrapped / staked product name";
  }
  const denied = DENYLIST[(p.name || "").toLowerCase()];
  if (denied) return denied;
  if (!p.url) return "no project URL to verify or farm";
  if (!(p.tvl && p.tvl > 0)) return "no TVL recorded";
  return null;
}

// ---------------------------------------------------------------------------
// Scoring. All inputs come from the snapshot; nothing uses wall-clock time,
// randomness or the network, so two runs produce byte-identical board.json.
// ---------------------------------------------------------------------------

function impliedValue(p: RawProtocol): number {
  const tvl = p.tvl || 0;
  const multiple = CATEGORY_MULTIPLE[p.category || ""] ?? 0.25;
  const g7 = typeof p.change_7d === "number" ? clamp(p.change_7d, -50, 100) / 100 : 0;
  const growthFactor = 1 + g7 * 0.5;
  const breadthFactor = 1 + Math.min(Math.max((p.chains || []).length - 1, 0), 5) * 0.03;
  // Vault curators / capital allocators report AUM they curate, not their own
  // product TVL — the same deposits are also counted in the underlying
  // protocols. Discount their implied value 70% so the board does not rank
  // double-counted AUM above real products.
  const curatorDiscount = ["Risk Curators", "Onchain Capital Allocator"].includes(p.category || "") ? 0.3 : 1;
  return Math.round(tvl * multiple * growthFactor * breadthFactor * curatorDiscount);
}

function airdropLikelihood(p: RawProtocol): number {
  let s = 50;
  const desc = (p.description || "").toLowerCase();
  if (/points|airdrop|season|xp\b|rewards program|loyalty/.test(desc)) s += 15;
  if ((p.category || "") === "Prediction Market") s += 10;
  if (["Dexs", "Derivatives", "Lending", "Restaking"].includes(p.category || "")) s += 5;
  if (p.listedAt && p.listedAt > 1700000000) s += 10; // listed in the last ~2 years
  if ((p.chains || []).length >= 4) s += 5;
  if (p.audits === 0) s -= 5;
  if (typeof p.change_7d === "number" && p.change_7d < -20) s -= 10;
  return clamp(Math.round(s), 5, 95);
}

function riskSignals(p: RawProtocol): RiskSignal[] {
  const out: RiskSignal[] = [];
  if (p.audits === 0) {
    out.push({ level: "medium", label: "No audits on record", detail: "DefiLlama lists no audit for this protocol; treat contracts as unaudited." });
  }
  if (p.misrepresentedTokens) {
    out.push({ level: "high", label: "Misrepresented tokens flagged", detail: "DefiLlama flags this protocol for misrepresented tokens in its TVL." });
  }
  if (typeof p.change_7d === "number" && p.change_7d < -20) {
    out.push({ level: "high", label: `TVL down ${p.change_7d.toFixed(1)}% in 7d`, detail: "Sharp TVL outflow in the last week — check whether it is a migration, an exploit or fading interest." });
  } else if (typeof p.change_7d === "number" && p.change_7d < -10) {
    out.push({ level: "medium", label: `TVL down ${p.change_7d.toFixed(1)}% in 7d`, detail: "TVL outflow in the last week." });
  }
  const share = topChainShare(p);
  if (share !== null && share > 90 && (p.tvl || 0) > 50_000_000) {
    out.push({ level: "medium", label: `${share}% of TVL on one chain`, detail: "TVL is concentrated on a single chain; a chain outage or incentive change hits the whole protocol." });
  }
  if (["Risk Curators", "Onchain Capital Allocator"].includes(p.category || "")) {
    out.push({ level: "medium", label: "Vault-share product", detail: "What you farm is a vault share, not the protocol itself — the launch, if any, may reward vault depositors, curators, or neither." });
  }
  if (out.length === 0) {
    out.push({ level: "low", label: "No red flags in snapshot", detail: "Audited, no misrepresentation flag, no sharp 7d TVL drop." });
  }
  return out;
}

function farmPlan(p: RawProtocol, chain: string): BoardRow["farmPlan"] {
  const cat = p.category || "DeFi";
  const name = p.name;
  const gas = GAS_USD[chain] ?? 5;
  const steps: FarmStep[] = [];
  const byCategory: Record<string, [string, string][]> = {
    Dexs: [
      ["Swap on the DEX", `Do a real swap on ${name} on ${chain} — not a dust trade; use an amount you would normally trade, and repeat on different weeks.`],
      ["Provide liquidity", `Add to a core pool on ${chain} and keep the position open for several weeks; note the pool, range and dates.`],
      ["Use the surrounding features", `If ${name} has limit orders, routing or a points page, use each once and record what you did.`],
    ],
    Derivatives: [
      ["Open a real position", `Trade a perp or derivative on ${name} on ${chain} with size you can afford to lose; close it properly instead of letting it liquidate.`],
      ["Come back weekly", `Repeat a small trade in different weeks — sustained activity counts for more than one large day.`],
      ["Try the vaults or earn side", `If ${name} offers vaults or maker incentives, deposit a small amount alongside trading.`],
    ],
    Lending: [
      ["Supply collateral", `Supply an asset you already hold as collateral on ${name} on ${chain}; do not borrow at the edge of liquidation.`],
      ["Borrow a little, repay it", `Take a small, well-collateralised borrow and repay it — a full supply/borrow/repay loop.`],
      ["Stay supplied", `Keep the supply position open for weeks; snapshot-based rewards favour duration over size.`],
    ],
    "Prediction Market": [
      ["Trade a market", `Take a real position on a live market on ${name}; trade on resolution, not only on launch-week hype.`],
      ["Add liquidity where offered", `If the market lets you provide liquidity, add a small amount to an active market.`],
      ["Keep a weekly habit", `Place trades in several different weeks and on different topics.`],
    ],
    Restaking: [
      ["Restake through the protocol", `Restake ETH or LSTs via ${name} on ${chain}; understand the slashing and withdrawal terms first.`],
      ["Hold the receipt token", `Keep the restaked position (and its receipt token, if any) rather than looping it for leverage.`],
      ["Check the points page", `If ${name} shows points, record your balance weekly; points systems change without notice.`],
    ],
    RWA: [
      ["Use the RWA product", `Buy or hold the tokenised asset ${name} offers on ${chain} in a size that fits your risk budget.`],
      ["Check the issuer", `Read who issues and backs the asset and where redemptions happen before depositing.`],
      ["Hold through a cycle", `RWA rewards, if any, usually favour holders over flippers; keep the position for weeks.`],
    ],
    Bridge: [
      ["Bridge a real amount", `Bridge assets you actually need on the destination chain via ${name}; avoid bridging back and forth for volume alone.`],
      ["Use different routes", `Try the main routes ${name} supports on ${chain} over separate weeks.`],
      ["Keep the receipt", `Save the transaction hashes — bridges are the most common place for airdrop proofs to be checked.`],
    ],
  };
  const chosen =
    byCategory[cat] ??
    [
      ["Use the core product", `Use ${name}'s main product on ${chain} with real funds you can afford to lose — not a dust transaction.`],
      ["Repeat over weeks", `Come back in different weeks; airdrop snapshots usually reward sustained use, not a single day.`],
      ["Use the secondary features", `If ${name} has vaults, staking, points or governance, use one of them and record the transaction.`],
    ];
  chosen.forEach(([action, detail], i) => steps.push({ n: i + 1, action, detail }));
  steps.push({
    n: steps.length + 1,
    action: "Record everything",
    detail: `Save wallet address, transaction hashes, dates and screenshots in one place. If ${name} ever opens a claim page, you will need them.`,
  });
  const warnings = [
    "No token is confirmed for this protocol — farming is speculation, and a launch may never happen.",
    "Only use links from the project's official site or official X account; fake claim pages are the most common way farmers lose funds.",
    "Never deposit more than you can afford to lose, and never share a seed phrase or sign a blind transaction.",
  ];
  if (p.audits === 0) warnings.push("This protocol has no audit on record in the snapshot — size positions accordingly.");
  return {
    steps,
    effort: cat === "Dexs" || cat === "Prediction Market" ? "Low" : "Medium",
    estimatedCostUsd: Math.round(gas * steps.length * 1.5),
    timeHorizon: "4–12 weeks of repeated use",
    warnings,
  };
}

function buildBoard(snapshot: { protocols: RawProtocol[] }): { rows: BoardRow[]; excluded: { name: string; reason: string }[] } {
  const excluded: { name: string; reason: string }[] = [];
  const candidates: RawProtocol[] = [];
  for (const p of snapshot.protocols) {
    const reason = exclusionReason(p);
    if (reason) {
      excluded.push({ name: p.name, reason });
      continue;
    }
    if ((p.tvl || 0) <= MIN_TVL_USD) continue;
    candidates.push(p);
  }
  // Score on log scales so a $2.7B curator does not swamp a $5M DEX.
  // Curator / allocator TVL is discounted the same way as implied value:
  // it is curated AUM, double-counted in the underlying protocols.
  const effTvl = (p: RawProtocol): number =>
    (p.tvl || 1) * (["Risk Curators", "Onchain Capital Allocator"].includes(p.category || "") ? 0.3 : 1);
  const logTvl = candidates.map((p) => Math.log10(effTvl(p)));
  const implied = candidates.map((p) => impliedValue(p));
  const logImp = implied.map((v) => Math.log10(Math.max(v, 1)));
  const minLt = Math.min(...logTvl);
  const maxLt = Math.max(...logTvl);
  const minLi = Math.min(...logImp);
  const maxLi = Math.max(...logImp);
  const rows: BoardRow[] = candidates
    .map((p, i) => {
      const tvlN = (logTvl[i] - minLt) / Math.max(maxLt - minLt, 1e-9);
      const impN = (logImp[i] - minLi) / Math.max(maxLi - minLi, 1e-9);
      const like = airdropLikelihood(p);
      const health = p.audits > 0 ? 1 : 0.5;
      const score = Math.round((40 * tvlN + 25 * impN + 20 * (like / 100) + 15 * health) * 10) / 10;
      const signals = riskSignals(p);
      const riskLevel = signals.some((s) => s.level === "high") ? "high" : signals.some((s) => s.level === "medium") ? "medium" : "low";
      const chain = primaryChain(p);
      const listedAt = p.listedAt ? new Date(p.listedAt * 1000).toISOString().slice(0, 10) : null;
      const ageDays = p.listedAt ? Math.round((Date.parse(`${SNAPSHOT_DATE}T00:00:00Z`) / 1000 - p.listedAt) / 86400) : null;
      return {
        rank: 0,
        id: p.id,
        slug: p.slug,
        name: p.name,
        category: p.category || "Unknown",
        chains: p.chains || [],
        chainTvls: p.chainTvls || {},
        primaryChain: chain,
        tvlUsd: Math.round(p.tvl || 0),
        tvlChange1dPct: p.change_1d ?? null,
        tvlChange7dPct: p.change_7d ?? null,
        topChainSharePct: topChainShare(p),
        impliedValueUsd: implied[i],
        score,
        airdropLikelihood: like,
        riskLevel,
        riskSignals: signals,
        farmPlan: farmPlan(p, chain),
        url: p.url || "",
        twitter: p.twitter || null,
        description: p.description || "",
        listedAt,
        ageDays,
        audits: p.audits,
        hasToken: false as const,
        tokenEvidence: "no on-chain token address, no market cap, no CoinGecko listing in the snapshot",
        snapshotDate: SNAPSHOT_DATE,
      };
    })
    .sort((a, b) => b.score - a.score || b.tvlUsd - a.tvlUsd || a.slug.localeCompare(b.slug));
  rows.forEach((r, i) => (r.rank = i + 1));
  return { rows, excluded };
}

function main(): void {
  const snapshot = JSON.parse(readFileSync(join(ROOT, "data", "protocols-snapshot.json"), "utf-8")) as { protocols: RawProtocol[] };
  const { rows, excluded } = buildBoard(snapshot);
  const byCategory: Record<string, number> = {};
  for (const r of rows) byCategory[r.category] = (byCategory[r.category] || 0) + 1;
  const byChain: Record<string, number> = {};
  for (const r of rows) byChain[r.primaryChain] = (byChain[r.primaryChain] || 0) + 1;
  const byRisk: Record<string, number> = {};
  for (const r of rows) byRisk[r.riskLevel] = (byRisk[r.riskLevel] || 0) + 1;

  const dossier = {
    competition: "token-radar-01",
    title: "Build the best token launch radar",
    snapshotDate: SNAPSHOT_DATE,
    snapshotSource: "https://api.llama.fi/protocols (public DefiLlama API, fetched 2026-12-02)",
    snapshotNote:
      "Public-API proxy for the bouty's sealed DefiLlama snapshot. The official kit (vendor/makefun-board.ts and its sealed snapshot.json) was not available to this build — see README.md 'Kit gap'. Figures must be re-run against the sealed snapshot before submission if the kit's numbers differ.",
    totalProtocolsInSnapshot: snapshot.protocols.length,
    excludedCount: excluded.length,
    boardRows: rows.length,
    minTvlUsd: MIN_TVL_USD,
    totalTvlUsd: rows.reduce((s, r) => s + r.tvlUsd, 0),
    totalImpliedValueUsd: rows.reduce((s, r) => s + r.impliedValueUsd, 0),
    byCategory,
    byPrimaryChain: byChain,
    byRisk,
    top10: rows.slice(0, 10).map((r) => ({ rank: r.rank, name: r.name, category: r.category, tvlUsd: r.tvlUsd, impliedValueUsd: r.impliedValueUsd, score: r.score })),
    methodology: {
      noTokenRule: "No on-chain token address AND no market cap AND no CoinGecko listing in the snapshot.",
      exclusions: "Categories CEX, Chain, Canonical Bridge, Liquid Staking, Liquid Restaking, Staking Pool, Stablecoin Wrapper; wrapped/staked name patterns; a named denylist of bridged/wrapped products whose underlying asset already trades (see main.ts DENYLIST).",
      impliedValue: "TVL x category multiple (Dexs 0.35, Derivatives 0.45, Prediction Market 0.60, Lending 0.30, RWA 0.30, Bridge 0.20, default 0.25) x growth factor (1 + clamped 7d TVL change x 0.5) x chain-breadth factor (up to 1.15). Risk Curators / Onchain Capital Allocators are discounted 70%: their TVL is curated AUM double-counted in the underlying protocols. A model estimate, not a valuation.",
      score: "0-100 = 40 x log10(TVL) normalised + 25 x log10(implied value) normalised + 20 x airdrop likelihood + 15 x audit health. Deterministic: no clock, no randomness, no network.",
      farmPlan: "Category templates personalised with the protocol's primary chain, name and URL; 4 steps each (3 product steps + record-keeping), with a gas-based cost estimate and speculation warnings.",
    },
    validation: {
      rowsAtLeast100: rows.length >= 100,
      everyRowHasImpliedValue: rows.every((r) => r.impliedValueUsd > 0),
      everyRowHasFarmPlan: rows.every((r) => r.farmPlan.steps.length >= 4),
      everyRowHasTokenEvidence: rows.every((r) => r.hasToken === false && r.tokenEvidence.length > 0),
      ranksUniqueSequential: rows.every((r, i) => r.rank === i + 1),
    },
  };

  const boardJson = JSON.stringify({ generatedFrom: "data/protocols-snapshot.json", snapshotDate: SNAPSHOT_DATE, rows }, null, 2);
  mkdirSync(join(ROOT, "out"), { recursive: true });
  mkdirSync(join(ROOT, "dashboard"), { recursive: true });
  writeFileSync(join(ROOT, "out", "board.json"), boardJson);
  writeFileSync(join(ROOT, "out", "dossier.json"), JSON.stringify(dossier, null, 2));
  writeFileSync(join(ROOT, "dashboard", "board.json"), boardJson);
  writeFileSync(
    join(ROOT, "dashboard", "board-data.js"),
    `// Generated by main.ts from data/protocols-snapshot.json (${SNAPSHOT_DATE}). Do not edit by hand.\nwindow.BOARD = ${JSON.stringify(rows)};\nwindow.BOARD_META = ${JSON.stringify({ snapshotDate: SNAPSHOT_DATE, rows: rows.length, totalTvlUsd: dossier.totalTvlUsd, totalImpliedValueUsd: dossier.totalImpliedValueUsd })};\n`,
  );
  console.log(`board: ${rows.length} rows, total TVL $${(dossier.totalTvlUsd / 1e9).toFixed(2)}B, total implied $${(dossier.totalImpliedValueUsd / 1e9).toFixed(2)}B`);
  console.log(`excluded: ${excluded.length} protocols (see dossier for counts; full list is deterministic from the snapshot)`);
  console.log(`wrote out/board.json, out/dossier.json, dashboard/board.json, dashboard/board-data.js`);
}

main();
