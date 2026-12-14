# Grandma's Pond Panic — The Fish Steal Your Hats!

**120 Depths · 72 Species · 12 Hat Barons · 8 Modes · 60 Medals**

Every fish in Granny Mabel's pond wears a stolen hat. Bosses wear a whole
stack. Cast, hook the bite, and hold **SPACE** to reel — but keep the
tension meter out of the red, because a fish that breaks free leaps out
and **steals another hat off your rack**. Land it and the hat comes home:
72 species to log, 12 ponds × 10 depths, a named Hat Baron guarding the
deepest hole of every pond (Bingo-Caller Babs, Picklebeard the Brined,
THE HAT BARON…), 8 modes (Hat Heist Rush, Baron Hunt, Tiny Rod Huge Fish,
Storm in a Teacup, Midnight Bingo, No-Hat November, Golden Hour Gala…)
and 60 medals. Sell the day at Mabel's Hat Shop, buy chandelier rods and
hat insurance, and fill the rack back up.

## Play

Open `game/index.html` in a desktop browser, or:

    node serve.ts        # then http://localhost:8080

- **SPACE** cast / hook the bite / hold to reel
- **S** hat shop · **M** 120-depth map · **L** catch log
- **1–8** mode · **↑/↓** shop choice · **ENTER** buy · arrows move on the map

No network, no build step, no libraries: plain canvas + WebAudio synth.
All art (Mabel, the hat-stacked fish, the pond) is drawn in code.

## Layout

- `game/src/main.js` — state machine: cast → bite → hat fight → catch card
- `game/src/art.js` — cartoon pond, Grandma Mabel, hat-wearing fish, hats
- `game/src/data.js` — 72 species, 12 Hat Barons, 8 modes, 60 medals, shop
- `game/src/audio.js` — tiny synth sfx (splash, reel, yoink!)
- `main.ts` — hands in game/ + screenshots/ + dossier.json (kit builder)
- `shots.json` — four deterministic screenshot scenes (`?shot=fight|catch|shop|map&seed=7`)

MIT licensed. Original art, names and sounds.
