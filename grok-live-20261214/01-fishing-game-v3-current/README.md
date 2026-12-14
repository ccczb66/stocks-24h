# Grandma's Pond Panic — The Fish Steal Your Hats!  (v4)

**120 Depths · 72 Species · 12 Hat Barons · 8 Modes · 60 Medals**

Improvements in v4:
- Automatic localStorage save/load of progress (coins, hats, depth, medals, rod, insurance, bait).
- Functional modes: Hat Heist Rush timer, Baron Hunt forces bosses, Storm wind, Tiny Rod harder fights, No-Hat November game over, Golden Hour double coins.
- Shop purchases matter: better rods increase reel speed and damage, Hat Insurance blocks one steal, bait speeds bites.
- Medal awarding based on progress.
- Better feedback and starting values for a fresh playthrough.

Every fish in Granny Mabel's pond wears a stolen hat. Bosses wear a whole stack. Cast, hook the bite, and hold **SPACE** to reel — but keep the tension meter out of the red, because a fish that breaks free leaps out and **steals another hat off your rack**. Land it and the hat comes home.

## Play

Open `game/index.html` in a desktop browser, or:

    node serve.ts        # then http://localhost:8080

- **SPACE** cast / hook the bite / hold to reel
- **S** hat shop · **M** 120-depth map · **L** catch log
- **1–8** mode · **↑/↓** shop choice · **ENTER** buy · arrows move on the map

No network, no build step, no libraries: plain canvas + WebAudio synth.
All art (Mabel, the hat-stacked fish, the pond) is drawn in code.

Progress saves automatically in the browser.

MIT licensed. Original art, names and sounds.
