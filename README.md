# THE LAKE REMEMBERS

[![make.fun bounty](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/Arkaeppz/the-lake-remembers/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/Arkaeppz/the-lake-remembers/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)

**RELEASE = +40% TOMORROW · KEEP 3 = THE LAKE GOES QUIET**

A dusk-lake fishing game with one law: the lake remembers what you did.
Release a fish and it grows 40% overnight and comes back tomorrow, named,
to the same spot — bigger, warier, worth more. Keep fish and the whole
lake grows wary: bites come rarer, and after three keeps in a day the
lake goes quiet. Every catch is a priced dilemma: coins now, or a named
giant tomorrow?

## How to play

- **Cast** — hold `SPACE` (or mouse) to charge power, release to throw.
  Where the lure lands sets the depth zone.
- **Wait** — watch the bobber. Bite speed depends on spot, hour, lure and
  how wary the lake is. A sinking bobber, rings and a big `!` mean strike.
- **Hook** — press `SPACE`/click inside the bite window. Too early or too
  late and the fish is gone.
- **Fight** — hold to reel, ease off when the fish surges. Keep line
  tension in the green zone: pinned in the red the line snaps, slack too
  long and the hook shakes free.
- **Decide** — every catch card prices both futures live:
  `K` keep for coins now (wariness up) or `R` release it named, to hunt
  it 40% heavier tomorrow (wariness down). Released fish can be caught
  and released again, generation after generation.
- **Spots** — `1`–`7` (or click): seven spots, each tab showing a live bite-rate forecast from that spot's wariness,, each with its own species
  table that shifts from dawn to night. `Q`/`E` cycle lures.
- **Log / Shop** — `L` opens the catch log (today's catch, the day's
  worth, and who returns tomorrow); `S` opens the shop: 8 rods, 14 lures,
  6 lines that change cast distance, bite rate and tension tolerance.
- Days run 06:00–22:00 with a day-end summary; progress (coins, gear,
  named fish, wariness) persists in `localStorage`. Mouse works for
  everything the keyboard does.

## Content

- 32 named species (bass to lake sturgeon to ghost koi), each with its
  own body shape, colours, weight/length range, price per kg, favourite
  spots and hours
- 7 spots · 14 lures · 8 rods · 6 lines · 18 contracts · 6 rival anglers ·
  5 weather types · streaks, daily quota and a rival league
- MEMORY LEDGER rail: released fish are named neighbours who return
  tomorrow +40% heavier at the same spot; per-spot wariness forecast
  prices every cast before you make it
- Underwater cross-section full of living species, catch log with prices,
  contracts paid from your keep/release decisions
- Painted dusk scene: layered pine ridges, fog, moon-glow reflection,
  fireflies, leaping species-true fish, synthesized WebAudio (no files)
- Fully offline vanilla JS on a 1280×800 canvas, zero network requests

## Files

- `main.ts` — Node 22 hand-in program: copies `game/` + `screenshots/`
  to the output dir and writes `dossier.json` via the vendored library
- `vendor/makefun-game.ts` — vendored make.fun dossier library (unchanged)
- `game/index.html`, `game/style.css` — page shell
- `game/js/data.js` — species, spots and gear tables
- `game/js/audio.js` — WebAudio synth effects
- `game/js/render.js` — painted dusk scene, underwater cross-section, fish, angler
- `game/js/hud.js` — counters, spot tabs, ledger/log/contracts/league rail, panels
- `game/js/main.js` — game state, input, day loop, shot modes
- `screenshots/` — cover, fight, log and shop shots (`shots.json` maps
  them to `?shot=` modes)
