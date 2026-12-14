# 🌊 Tidebreak Command — 132 Missions · 64 Enemy Types · 12 Bosses · 6 Modes · 44 Medals

**The battlefield floods one elevation row every turn — win the high ground
before the water takes the map.**

A complete turn-based tactics game in the browser. Every tile carries an
elevation number; the waterline rises each turn and amber hazard stripes
forecast exactly which tiles drown next. Position for next turn's water,
flank targets to build chain combos, read the damage preview (it always
says *why*: forest cover, high ground, chain, iron plating), and finish
the mission before the map is sea.

## How to play

- **Click** a hero → blue tiles are moves, red tiles are attack range
- **Click** an enemy for the damage preview, click again to strike
- **Chain combo**: allies standing beside your target add +25% damage each
- **Tab** next hero · **A** ability · **Space** wait · **Enter** end turn
- **U** undo move · **C** enemy codex · **M** campaign map

## What's inside

- **132 missions, 12 chapters** — Port Silt to the Last Wave; rout, seize
  the beacon, survive the flood, and a named boss finale per chapter
- **64 enemy unit types** — 8 drowned factions (Drowned, Coral, Storm,
  Ember, Frost, Verdant, Iron, Void) × 8 roles, each with a real trait
  and ability; plus **8 hero classes** with levels and XP
- **12 bosses** — Captain Rill … Admiral Vesskar, the Drowned Bell …
  TIDEBREAKER, each with a telegraphed signature move (purple X tiles)
- **6 modes** — Campaign, seeded Skirmish, Daily Tide, Endless Flood,
  Boss Rush, 2-player Hotseat Versus
- **44 medals**, score breakdowns, star ratings, saved campaign progress
- Terrain that changes the plan: forest cover, hills (+range), shrines,
  bridges, ruined walls, beacons — and the rising tide over all of it
- Enemy AI that reads the same damage preview you do: focus fire, kill
  the healer, take cover, flee tiles that flood next turn
- Procedural canvas art, distinct silhouette per role, synthesized
  WebAudio (bell, splash, steel) — no assets, no network, no dependencies

## Run it

```
node serve.ts        # play at http://localhost:8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # build the hand-in
```

Static files only. MIT licensed.
