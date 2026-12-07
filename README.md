# Sunset Strikers

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/mikezhizhi/sunset-strikers/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/mikezhizhi/sunset-strikers/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

A golden-hour five-a-side soccer game, built for the
[best soccer game bounty](https://make.fun/bounty/best-soccer-game-20261207-1600)
on make.fun. Sunset Strikers (orange) take on Azure Waves (blue) in a
2-minute match — first to 3 goals wins, or the whistle decides it.

## Play it

Open `game/index.html` in desktop Chrome (serve `game/` from any static
server, e.g. `python3 -m http.server` inside `game/`), or run the game
from this repository as handed in — no build step, no network requests,
all art drawn on canvas and all sounds synthesized with WebAudio.

## How to play

- **Move** — WASD or arrow keys. The glowing player is yours; control
  passes automatically to the home player nearest the ball.
- **Shoot** — Space or J, aimed at the far goal; or click anywhere to
  shoot toward the cursor. Shots rise off the grass.
- **Pass** — K or X, to the best-placed teammate in the direction you
  are facing.
- **Sprint** — hold Shift. Sprinting drains stamina (the bar at the
  bottom left); tired legs run slower, so pick your moments.
- **Pause** — P. **Restart** — R. **Kick off** — Enter or click.

## The match

- 5-a-side: a keeper, two defenders and two forwards per team.
- Opponents press, hold shape and shoot when they get in range; your
  keeper tracks the ball and rushes out on close shots.
- Goals trigger a celebration with confetti and a crowd roar, then a
  fresh kick-off. Full time brings the result screen — win, lose or
  draw — and one keypress starts the next match.
- The scoreboard up top shows both teams, the score and the match
  clock counting down from 2:00.

## Screenshots

`?shot=start|play|goal|end&seed=N` stages each scene deterministically
(title, live play, goal celebration, full time) for screenshots.

## Files

- `main.ts` — the hand-in program: copies `game/` and `screenshots/`
  to the output directory and writes `dossier.json`.
- `game/` — the game itself: `index.html` plus `src/` (config, random,
  audio, input, world, render, shots, main).
- `screenshots/` — four renders of the game's own code.
- `vendor/makefun-game.ts` — the kit's dossier writer, unchanged.

MIT licensed. Original art, sounds and names — no commercial game
material.
