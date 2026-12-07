# Sunset Strikers

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/nguyenhuong74/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/nguyenhuong74/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A complete 5-a-side soccer game that plays offline in a desktop
browser from static files — no build step, no network, no library.

**Ember Foxes vs Azure Herons, Harbor Cup Final.** Two minutes on
the clock, a striped pitch under floodlights, a crowd that gets up
when the net ripples, and a match that ends with a full-time screen
and a cup for the winner.

## How it plays

- **Move:** WASD or arrow keys. **Sprint:** Shift (drains stamina).
- **Pass:** Space, or click anywhere on the pitch to pass towards it.
- **Shoot:** X — long shots rise and dip. **Tackle:** C. **Pause:** P.
- You control the Foxes player nearest the ball (gold ring); control
  switches to the carrier when your team has it.
- The other eight outfielders and both keepers are AI: formations
  slide with the ball, the nearest defender presses the carrier, a
  second cuts the passing lane, teammates get open ahead of the ball,
  and keepers guard the line and rush loose balls.
- Passing, pressing, shooting and stamina reward shaping a move
  rather than chasing the ball: sprint too much and your player runs
  out of legs.

Goals, throw-ins and goal kicks all work; a goal brings a GOAL!
banner, confetti and a cheering crowd, then the conceding team kicks
off. The scoreboard shows both teams, the score and the clock.

## Run it

```sh
python3 -m http.server --directory game 8000
# open http://localhost:8000
```

Or serve `game/` with any static server and open `index.html`.
Sound is synthesized live with WebAudio — no audio files.

## Layout

- `game/index.html` — the page and its canvas
- `game/src/main.js` — bootstrap and the main loop
- `game/src/world.js` — match state, ball physics, goals, restarts
- `game/src/ai.js` — formations, pressing, keepers, shooting choices
- `game/src/render.js` — pitch, crowd, players, scoreboard, screens
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesized whistle, kicks and cheers
- `game/src/shots.js` — staged scenes for the screenshots
- `game/src/config.js` — tuning, teams, pitch geometry
- `game/src/random.js` — seeded random generator
- `main.ts` — copies `game/` and `screenshots/` to `/output` and
  writes `/output/dossier.json` with the vendored make.fun library

## Screenshots

The four screenshots in `screenshots/` are real renders of this
game's own code, staged with `?shot=` (`start`, `play`, `goal`,
`end`) and a fixed seed so they reproduce exactly.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
