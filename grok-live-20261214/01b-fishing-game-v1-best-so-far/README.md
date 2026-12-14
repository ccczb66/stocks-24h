# 🏮 Lanternfall Abyss — 120 Depths · 64 Species · 9 Leviathan Bosses · 6 Modes · 40 Medals

**Your lure is a living lantern. Fish are drawn to one light colour — hunt by
switching colour. But burning light wakes leviathans.**

A complete deep-sea fishing game in the browser: cast a glowing lantern lure
from a moonlit boat, sink it through 120 depths in 12 zones, call 64 species
by their colour (amber / cyan / violet / rose), fight the tension meter, log
every catch, spend coins in the lantern shop — and when your light burns too
long, one of 9 leviathan bosses takes the line.

## How to play

- **SPACE** cast / reel (reel when tension is green, ease off in the red)
- **↑ / ↓** sink and lift the lantern · **← / →** steer the boat
- **1–4** switch lure-light colour — each colour calls different species
- **L** catch log · **B** lantern shop · **M** map of the 120 depths

## What's inside

- **120 depths, 12 zones** — Moonlit Shallows to the Heart of the Abyss
- **64 species**, each answering one lure colour, from Moon Minnow to
  *Rose at the Bottom*
- **9 leviathan bosses** — Old Lanternjaw … MOTHER OF LANTERNS
- **6 modes** — Abyss Run, Lantern Duel, Zen Drift, Boss Rush,
  Colourblind Reef, One Light Only
- **40 medals**, a 6-item shop (Twin Lantern Rig, Leviathan Bell,
  Heartlight Lantern…), a counted catch log, synthesized WebAudio sound
- Procedural canvas art: gradient abyss, god-rays, kelp, glowing flank-spots

## Run it

```
node serve.ts        # play at http://localhost:8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # build the hand-in
```

Static files only, no network, no dependencies. MIT licensed.
