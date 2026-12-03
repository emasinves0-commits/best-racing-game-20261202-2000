# TIDELOCK GP — out-brake rivals at the boards, draft for free speed, pay 14s in the pits · 4 circuits, 27 named corners, 4 cars, 10 racers, 12 cup laps, rain & snow

[![Make the best racing game](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=badge&utm_medium=repo&utm_campaign=best-racing-game-20261202-2000)
[![Rank](https://make.fun/badge/best-racing-game-20261202-2000/emasinves0-commits/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=badge&utm_medium=repo&utm_campaign=best-racing-game-20261202-2000)
[![Reward](https://make.fun/badge/best-racing-game-20261202-2000/emasinves0-commits/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=badge&utm_medium=repo&utm_campaign=best-racing-game-20261202-2000)

A complete top-down racing game that runs offline in a desktop browser.
Out-brake a rival at the 150/100/50 boards and steal the apex, tuck
into a draft cone for free speed, burn your tires for grip through the
esses, then decide: nurse worn rubber to the flag, or pay about
fourteen seconds in the pit lane for a fresh set. Nine named rivals,
four circuits, rain on lap two at Harbourlight.

## Play

```sh
node serve.ts   # then open http://localhost:8080
```

Or open `game/index.html` through any static file server. No build step,
no network, no assets to download — everything is drawn and synthesized
in code.

**Controls:** arrow keys or WASD to drive · Space handbrake (drift) ·
P pit stop · Esc pause · M mute. Touch buttons appear on coarse pointers.

## What's in the race

- **4 circuits, 4 tempers** — Serpent Coast (dawn coastal esses),
  Twin Peaks (alpine figure-eight with grip-stealing snow patches),
  Harbourlight (night street circuit, walls, rain from lap two),
  Saltmarsh Causeway (dusk causeway: long braking zones, two hairpins
  over the marsh). 27 named corners between them, each with braking
  boards and an apex cone.
- **4 cars told apart by silhouette** — Kestrel GT (balanced),
  Bruiser V8 (muscle: fastest, laziest), Wasp Kart (nimble, tops out
  early), Longtail Aero (downforce grip, thirsty tires). Stat bars in
  the garage; the trade-offs are real in the physics.
- **9 named rivals** with pace, aggression and consistency personalities
  (VEX is ruthless, MIRA is metronomic, DUKE will barge), racing-line
  driving, overtaking, defending, car-following and their own pit stops.
  A gentle rubber-band keeps the field in touch to the flag.
- **Race craft, priced in the frame** — braking boards (150/100/50)
  mark every braking zone: out-brake a rival into the apex cone and
  the HUD prices the steal live (LATE BRAKE +0.4s). Drift with the
  handbrake, and tuck into the visible draft cone behind a rival: the
  HUD prices the tow live (DRAFT +18 km/h). Sliding burns rubber,
  worn tires fade your grip, and when they drop under 45% the pit
  banner prices the trade — fresh rubber for ~14 seconds.
- **Modes** — Championship Cup (4 races, points 12-10-8-7-6-5-4-3-2-1),
  Single Race, and Time Attack against a ghost of your best lap.
- **Race presentation** — start gantry with lamps and a checkered
  banner, grid slots, braking boards, apex cones, corner name boards,
  tiered grandstands with a bobbing crowd, minimap, live position
  tower with gaps, lap timing, tire readout, drift smoke, skid marks,
  rain spray, headlights, and synthesized engine/skid/rain audio.

## How it's built

The game is split into single-job ES modules under `game/src/`:

| File | Job |
| --- | --- |
| `main.js` | Screen state machine, race loop, cup flow |
| `tracks.js` | Circuit splines, racing line, corner speeds, pit lane, scenery |
| `cars.js` | The four car models (stats + silhouettes) and the rival roster |
| `physics.js` | Car dynamics: grip, drift, surfaces, slipstream, contact |
| `ai.js` | Rival drivers: line following, overtaking, pit calls, recovery |
| `race.js` | Grid, countdown, laps/checkpoints, weather, results, ghost |
| `render.js` | Camera, themed worlds, track ribbon, scenery, cars, weather |
| `hud.js` | Lap/position/speed readouts, minimap, tower, messages |
| `screens.js` | Menus, garage, circuit select, results, standings, help |
| `particles.js` | Smoke, spray, dust, sparks, skid marks |
| `input.js` | Keyboard, mouse and touch controls |
| `audio.js` | Synthesized WebAudio engine, skid, rain and jingles |
| `staging.js` | Deterministic scenes behind the entry screenshots |

`main.ts` is the hand-in program: it copies `game/` and `screenshots/`
to the output directory and writes `dossier.json` with the vendored
make.fun library in `vendor/`.

## License

MIT — see `LICENSE`.
