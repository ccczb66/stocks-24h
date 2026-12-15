# Spot It Alive! — 24 Scenes, 192 Differences, 4 Modes, 12 Medals

![License: MIT](https://img.shields.io/badge/license-MIT-green)
![Platform: desktop browser](https://img.shields.io/badge/platform-Chrome-blue)
![No network](https://img.shields.io/badge/network-none-lightgrey)

A spot-the-difference game with a twist: in every scene, one of the eight
differences is **ALIVE**. It bounces and wiggles in the right-hand picture
with a big golden halo, a dashed ring and an "ALIVE +200" tag — catch it
for double points.

## Scale

- **24 hand-drawn scenes**: Sunny Beach, Cozy Kitchen, Pine Forest, City
  Corner, Happy Farm, Outer Space, Under the Sea, Flower Garden, Classroom,
  Snowy Day, Autumn Park, Birthday Party, Night Camp, Harbor Morning,
  Toy Room, Desert Oasis, Rainy Street, Sweet Bakery, Zoo Day, Pirate Cove,
  Winter Market, Quiet Library, Volcano Island, Rainbow Valley — every
  picture drawn in code on canvas, no image assets, with a dense decoration
  layer (bunting, horizon row, foreground scatter) behind the objects.
- **192 differences** (8 per scene): colour swaps, missing objects, extra
  objects, size changes, moved objects, and the one living difference.
- **4 modes** with genuinely different rules: Classic (untimed, 3 hints,
  -25 wrong clicks), Blitz (60-second timer, 1 hint, combo multiplier,
  wrong clicks cost 3 seconds), Zen (untimed, 9 hints, no penalties at
  all), Hardcore (45 seconds, 1 hint, -75 and -5s per wrong click,
  -150 hints, combo multiplier, bigger time bonus).
- **12 medals**: First Spot, Sharp Eye x20, Eagle Eye x60, Century x120,
  Alive Catcher x3, Alive Hunter x10, No-Hint Hero, Blitz Master x5,
  Flawless Eight, Halfway Hero x12, Zen Master, Perfect 24.
- Score / found / remaining / time HUD, progress bar across all 192
  differences, green rings with check marks on found differences,
  wrong-click shake and penalty, hint pulse ring, scene-clear and
  game-over cards, keyboard shortcuts (H hint, R restart, 1-4 modes).

## Play

Open `game/index.html` in a desktop browser. No build step, no network.
Click a difference on either picture; find all 8 to clear the scene.

## Layout

- `game/index.html` — the whole game (HTML/CSS/JS, canvas art).
- `screenshots/` — 4 real renders of the game (cover first).
- `main.ts` + `vendor/makefun-game.ts` — hands the game, screenshots and
  dossier to the make.fun grader.
- `LICENSE` — MIT.
