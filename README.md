# Aurora Courier — Ring Run

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200) [![rank](https://make.fun/badge/best-flight-game-20261219-1200/jackson-muse-lab/aurora-courier-flight-game/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200) [![reward](https://make.fun/badge/best-flight-game-20261219-1200/jackson-muse-lab/aurora-courier-flight-game/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)

A dawn flight over the Lumenford valley. You are the morning courier: thread
**eight sky-rings** scattered over the river, the town and the hill rim, then
bring the plane home to **runway 36** before the 4:00 clock runs out.

## Play

Open `game/index.html` in any desktop browser — fully offline, no assets, no
network. Everything (terrain, town, aircraft, engine sound) is procedural.

| Control | Action |
| --- | --- |
| ↑ ↓ or W S | pitch (up = climb) |
| ← → or A D | roll / turn (steers on the ground) |
| Shift / Ctrl, mouse wheel | throttle |
| Hold mouse | steer toward the cursor |
| G | landing gear |
| P / Esc | pause |
| R | restart |
| M | mute |

Take off north from runway 36, follow the gold ring (the HUD arrow and minimap
point the way), and land back on the runway with gear down, under 97 kt and
gently — the approach lights turn green once every ring is clear.

## Scoring

- Each ring: 500 pts, plus up to 300 for threading it dead-centre.
- Landing: up to 1,500 pts for a soft, centred touchdown.
- Time bonus: 10 pts per second left on the clock when you stop.

## Build / hand-in

`node main.ts` copies `game/` and `screenshots/` to `/output` (or
`$MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` via the vendored make.fun kit
in `vendor/makefun-game.ts`. The game itself is plain HTML + one JavaScript
file with a small software-3D renderer on a 2D canvas — no libraries.

Screenshot scenes are reproducible via `game/index.html?shot=menu|rings|river|landing`.
