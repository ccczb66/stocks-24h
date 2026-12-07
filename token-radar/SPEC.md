# Token Launch Radar — spec compliance

Source of truth: `spec/requirements.json` (GET
`https://make.fun/api/competitions/token-radar-01/requirements`, fetched
2026-12-02) and the bounty page
https://make.fun/bounty/token-radar-01 — not this file. This file is a
checklist of that spec against this build.

## Bounty (from the page + API)

- **Competition:** `token-radar-01` — “Build the best token launch radar”
- **Reward:** $1,325 USDC in escrow (1st $1,000; 2nd–5th $50; 6th–10th $25)
- **Deadline (API):** entries close **2026-12-14T10:00:00Z** (10:00 UTC).
  The bounty page's human text showed 18:00 in an earlier listing; the API
  value is authoritative — submit before 10:00 UTC.
- **Brief:** read a sealed snapshot of every protocol DefiLlama tracks, work
  out which ones still record no token and are not a wrapped or staked
  product of one that trades, rank them by what their launch would be worth,
  hand in a web dashboard showing the board, a detail view for each protocol
  and the steps to farm it.
- **Judging:** AI judge compares dashboards two at a time; entries rank by
  how often they are picked. Final: Swiss rounds, then top entries head to
  head. Grader runs every entry the same way, twice, in a sandbox.
- **Quota:** at most 5 submissions a day, 10 in all; last submission before
  the deadline is the final entry.
- **Prerequisites:** Node.js 22.18 or later; a browser for the three
  screenshots. (This build: Node 24.22.1, headless Chromium shell for
  screenshots — both satisfy the requirement.)

## Deliverables checklist

| Required | Status in this build |
| --- | --- |
| Public GitHub repo, created after the competition opened (14 Nov 2026), OSI-approved licence, `main.ts` (Node 22) at root | **NOT DONE** — no repo created, nothing pushed (per task). `main.ts` is at the repo root, MIT `LICENSE` included. Proposed: `ccczb66/token-launch-radar`. |
| `vendor/makefun-board.ts` from the kit, and `dashboard/`, a static page that renders with no network | **PARTIAL** — `dashboard/` exists and renders with no network (verified by screenshot from `file://`). `vendor/makefun-board.ts` is **missing** — kit gap, see README. |
| `board.json`: at least 100 rows, whole watchlist covered, each with an implied value and a farm plan | **DONE** — `out/board.json` + `dashboard/board.json`: **184 rows**, each with `impliedValueUsd` and a 4-step `farmPlan`. Whole watchlist = all protocols passing the TVL > $5M + no-token + exclusion filters. |
| 3 screenshots under `screenshots/`: the board, a protocol's detail view, a filtered view | **DONE** — `1-board.png` (1440×1000), `2-detail.png` (Polymarket, 1440×1100), `3-filtered.png` (score ≥ 70, 21 rows, 1440×1000). All captured from the real dashboard, not mockups. |
| `dossier.json` from `vendor/makefun-board.ts`, and the agent transcripts that built the entry | **NOT DONE as specified** — `out/dossier.json` is this build's own summary (documented shape). Vendor dossier + transcript bundle require the kit CLI. |
| README with the three make.fun badges; repo About set (homepage + `makefun` topic) | **README DONE** with the exact badge template from the API (owner/repo = proposed `ccczb66/token-launch-radar`). Repo About is a submission-time step. |
| Deterministic run (`run_deterministic` check) | **VERIFIED** — two consecutive `node main.ts` runs produce byte-identical `out/board.json` (sha256 compared). No clock, randomness or network in `main.ts`. |
| No secrets / provider keys in the entry; no sandbox-escape code | **DONE** — stdlib only, no keys, no network calls in `main.ts`. |

## Grading checks that apply (from requirements.json)

- `account_wallet`, `entry_signature`, `repo_owner`, `repo_public`,
  `license_osi`, `repo_created_after_open`, `commit_in_repo` — all are
  **submission-time** checks; none can pass until Chris links a Solana wallet,
  creates the repo and submits. Nothing here pre-empts them.
- `transcripts_present` / `thinking_*` — the transcript bundle must be made
  with the kit CLI from the sessions that built this entry. This subagent
  session is the build session; the parent agent holds the session record.
- `run_completes` / `run_deterministic` — `node main.ts` completes in ~1s
  and is deterministic (verified). The grader runs it in its sandbox; the
  only input file is `data/protocols-snapshot.json` (4.98 MB, inside the repo).
- `security_audit` — stdlib-only code, no network, no child processes, no
  file writes outside `out/` and `dashboard/`.

## Known gaps before submission

1. Kit not obtained (see README “Kit gap”): no `vendor/makefun-board.ts`,
   no sealed snapshot, no kit-validated `dossier.json`, kit CLI never run.
2. Data is the public DefiLlama API snapshot (2026-12-02), not the sealed
   snapshot. Re-run `main.ts` against the kit snapshot before submitting.
3. No GitHub repo, no transcript bundle, no wallet linked, no submission.
4. `board.json` shape follows the brief's words, not the vendor schema —
   validate against `vendor/makefun-board.ts` once the kit is available.
