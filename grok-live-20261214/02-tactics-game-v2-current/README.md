# Solarfall Banner — 144 missions · 72 enemy types · 12 bosses · 6 modes · 48 medals · a wall of sunlight eats the map every turn

A complete, original turn-based tactics game in the browser. No libraries, no
network, no build step: open `game/index.html` (or serve `game/`) and play.

## The twist: the Sunwall

A wall of sunlight marches across the battlefield, one column at a time. The
next column is always forecast with orange stripes. Anything caught in the
blaze burns — but a hero who ends the turn standing in the forecast soaks up
**Solar Charge** (+4 damage, +10% crit). So every turn is a bet: stand in the
light for power, shove enemies into it with Sunwall Push, or retreat and give
up the board. The map always ends; win before dawn takes it.

## What's inside

- **144 missions** — 12 chapters × 12, a named boss finale every chapter,
  objectives from "defeat the boss" to escorts, shrines and hold-the-banner.
- **72 enemy types** — 6 families × 12 ranks; each rank changes silhouette
  (horns, wings, crown), stats and trait.
- **12 bosses** — Vexalune to SOLMOURNE, the Sun That Refused to Set; each
  telegraphs a signature attack one turn ahead.
- **6 hero classes** with combo abilities: Sunwall Push, Pinning Volley,
  Prism Nova, Dawn Charge, Photosynthesis, Solar Flask.
- **6 modes** — Campaign, Daily Dawn, Skirmish, Endless Noon, Boss Rush,
  Sunwall Puzzles. **48 medals**, chain combos, damage preview with hit %,
  crit %, cover and counterattack — every miss shows its reason.
- Terrain that changes the plan: pinewood cover, high hills, sun crystals,
  bright shallows, rocks; enemy AI that flees the blaze and hunts your
  forecast-band heroes.

## How to play

Click a hero → cyan tiles are movement (terrain costs apply), red corners are
attack range. Hover an enemy for the damage preview, click to strike.
`Tab` next hero · `A` ability · `Space` wait (and charge in the forecast) ·
`Enter` end turn · arrow keys + `Enter` play fully by keyboard ·
`C` campaign map · `X` codex · `R` restart.

## Source layout

- `game/src/data-units.js` — 6 heroes, 72 enemy types, 12 bosses
- `game/src/data-campaign.js` — 144 missions, 6 modes, 48 medals
- `game/src/board.js` — terrain, BFS move ranges, attack ranges, the Sunwall
- `game/src/combat.js` — damage preview, abilities, enemy AI, Sunwall burn
- `game/src/render-battle.js` — bright chunky board, big units, turn order
- `game/src/render-screens.js` — campaign map, codex, victory + medals
- `game/src/input.js` — mouse + keyboard
- `game/src/audio.js` — WebAudio bleeps, no files
- `game/src/main.js` — game state and turn flow

Hand in with `MAKEFUN_OUTPUT_DIR=out node main.ts` (Node 22).
