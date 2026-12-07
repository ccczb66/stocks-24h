#!/usr/bin/env python3
"""Trim the public DefiLlama /protocols response into the repo's input snapshot.

One-off data-prep script (NOT part of the graded run). main.ts reads only
data/protocols-snapshot.json and never touches the network, so the graded run
is deterministic and offline.

Source: https://api.llama.fi/protocols fetched 2026-12-02 (public API, no key).
This is a public-API proxy for the bouty's sealed DefiLlama snapshot, which
lives in the official kit (see README.md / SPEC.md: kit gap). Only fields the
model needs are kept; descriptions are truncated to 240 chars.
"""
import json

SRC = "/tmp/protocols.json"
DST = "data/protocols-snapshot.json"

KEEP_CHAINS = 6


def trim(p):
    chain_tvls = p.get("chainTvls") or {}
    # chainTvls maps chain -> tvl; keep the top 3 by tvl
    top_chains = sorted(
        ((k, v) for k, v in chain_tvls.items() if isinstance(v, (int, float))),
        key=lambda kv: -kv[1],
    )[:3]
    return {
        "id": p.get("id"),
        "name": p.get("name"),
        "slug": p.get("slug"),
        "category": p.get("category"),
        "chains": (p.get("chains") or [])[:KEEP_CHAINS],
        "chainTvls": {k: round(v, 2) for k, v in top_chains},
        "tvl": p.get("tvl"),
        "change_1h": p.get("change_1h"),
        "change_1d": p.get("change_1d"),
        "change_7d": p.get("change_7d"),
        "hasAddress": bool(p.get("address")),
        "hasMcap": bool(p.get("mcap")),
        "hasGecko": bool(p.get("gecko_id")),
        "url": p.get("url"),
        "twitter": p.get("twitter"),
        "description": (p.get("description") or "")[:240],
        "listedAt": p.get("listedAt"),
        "audits": len(p.get("audits") or []),
        "misrepresentedTokens": bool(p.get("misrepresentedTokens")),
    }


def main():
    with open(SRC, encoding="utf-8") as f:
        raw = json.load(f)
    out = {
        "source": "https://api.llama.fi/protocols",
        "fetched": "2026-12-02",
        "note": "Public DefiLlama API proxy for the bounty sealed snapshot (see README.md).",
        "protocols": [trim(p) for p in raw],
    }
    with open(DST, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    print(f"wrote {DST}: {len(out['protocols'])} protocols")


if __name__ == "__main__":
    main()
