# Tideglass Cartographer

[![make.fun](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/haidildariell/tideglass-maze-v1/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/haidildariell/tideglass-maze-v1/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

Bounty: https://make.fun/bounty/best-maze-game-20261212-1200

A bright glass-reef maze game. You are a diver-cartographer charting three
seeded reefs (17×13, 21×15, 25×17). Collect 3 pearls to unseal the golden
conch EXIT gate, watch the tide gates open and seal every few steps, spend
seconds on sonar pulses to chart wide areas at once, and mind your oxygen —
wrong turns cost air, air bubbles refill it. The charted map fills in as you
swim; every run is timed, step-counted, and scored.

## How to play

- WASD / arrow keys — swim one tile (each tile counts as a step)
- Click a charted tile — auto-walk the real maze route to it
- Space or the SONAR button — sonar pulse, charts a wide radius for +5 seconds
- R — restart the chart · P — pause · M — mute

Tide gates: kelp (green) and coral (red) gates alternate — when the tide
turns every 6 steps, the open set seals and the sealed set opens, so the
best route keeps changing.

## Run it

Serve the `game/` folder with any static server and open `index.html`.
Deterministic screenshot states: `?shot=cover|play|tide|win&seed=7`.

Hand-in: `MAKEFUN_OUTPUT_DIR=out node main.ts` copies `game/` and
`screenshots/` to the output directory and writes `dossier.json`.

All art is procedural canvas drawing and all sound is synthesized WebAudio —
no external assets, fonts, or network requests.
