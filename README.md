# Labirin Cahaya

![Bounty](https://make.fun/badge/best-maze-game-20261212-1200.svg)
![Rank](https://make.fun/badge/best-maze-game-20261212-1200/fagamers1234-alt/maze-game-akun3/rank.svg)
![Reward](https://make.fun/badge/best-maze-game-20261212-1200/fagamers1234-alt/maze-game-akun3/reward.svg)

A neon procedural maze game built for the [make.fun best maze game bounty](https://make.fun/bounty/best-maze-game-20261212-1200).

## How to play

Explore a glowing maze, collect **3 keys** to unlock the exit portal, and reach it before the timer runs out. Patrolling guards cost you a life and 5 seconds when they catch you — but a guard that spots you coming head-on turns around, so a wrong turn is survivable if you keep moving.

- **Move:** WASD / arrow keys, on-screen D-pad (touch / narrow screens), or click anywhere in the maze to walk there — a gold ring marks the click and dots trace the path
- **Goal:** 3 keys → exit portal → next level (3 levels, bigger mazes and faster guards). A banner states the goal in the first seconds of each level; the portal stays locked (grey, padlock, TERKUNCI) until all 3 keys are taken, then glows gold with KELUAR
- **Levels:** level 1 is a small tutorial maze with one slow guard; level 2 is bigger with two guards; level 3 is the biggest with three fast guards **plus a chaser that hunts the player** (orange, marked "!")
- **Objective arrow:** a gold arrow above the player always points at the next key, or at the exit once all keys are taken
- **Score:** +100 per key, level bonus 500 + 10 per second left
- **Minimap:** fills in as you explore; keys and the exit appear once discovered
- **Controls:** pause with P / Esc, restart the level with R, mute with M
- **Sound:** synthesized WebAudio effects (M to mute), no audio files

## Run it

Static files only — no build step, no network:

```sh
# serve game/ with any static server, then open http://localhost:8080
node serve.mjs   # serves game/ on :8080 (dev helper in this repo)
```

Or open `game/index.html` through any static HTTP server. `?seed=<number>` in the URL plays a fixed maze layout (handy for replays and screenshots). `?stage=cover|chase|portal|atlas` stages a mid-game moment for a screenshot — the game keeps running and stays playable from there.

## Layout

- `game/index.html` + `game/style.css` — page, HUD, minimap panel
- `game/src/maze.js` — procedural maze generation (recursive backtracker) + BFS pathfinding
- `game/src/input.js` — keyboard and click-to-move input
- `game/src/guards.js` — patrolling guards that retreat from head-on meetings
- `game/src/render.js` — neon maze, player, keys, exit portal, minimap drawing
- `game/src/themes.js` — one colour theme per level
- `game/src/audio.js` — WebAudio sound effects, no audio files
- `game/src/game.js` — state machine, levels, timer, score, movement
- `game/src/main.js` — bootstrap + read-only debug handle for playtests
- `main.ts` — hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Run it twice: both runs must write byte-identical output.

## License

MIT — see [LICENSE](LICENSE).
