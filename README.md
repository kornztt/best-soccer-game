# Sunset Strikers — Sunset Cup final: Ember Foxes vs Harbor Sharks, 5-a-side, 3 formations, 90 minutes, power shots at dusk

[![best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/kornztt/best-soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/kornztt/best-soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

**Sunset Strikers** is a complete 5-a-side soccer game that runs offline in a
desktop browser from static files. The Ember Foxes (orange) take on the Harbor
Sharks (teal) in the Sunset Cup final at Sunset Stadium, under a low setting
sun that throws long shadows across the grass, in front of a crowd that jumps
and cheers when the ball crosses the line. The Foxes got here the hard way —
a 3–1 quarter-final over Cinder City and a 2–0 semi-final over Tidepool
United — and the road to the cup is printed on the screen in every frame.

## The match

- A full 90-minute match in two 45-minute halves, with a live clock and a
  scoreboard (FOX vs SHK), kickoff countdowns, a half-time break and a
  full-time result screen with match stats — then play again.
- You control the ringed Fox; the game switches to the Fox nearest the ball
  when you lose it. The Sharks are AI: they press, mark, pass, dribble and
  shoot, and their keeper dives across the mouth.
- **The distinguishing idea: the Power Shot.** Hold X (or hold the mouse
  button) to charge a shot meter, then release — a full bar bends a rising
  shot past the keeper. Sprinting with Shift is faster but drains stamina,
  shown as an arc under a tired player.
- **Tactics at kickoff:** pick Balanced 1-2-2, Attacking 1-1-3 or Defensive
  1-3-1 with keys 1/2/3 before you kick off; your team lines up in that shape.

## How to play

| Control | Action |
| --- | --- |
| WASD / Arrow keys | Move your player |
| Space | Pass to the best teammate ahead |
| X (hold, then release) | Power Shot — hold to charge, release to strike |
| Shift | Sprint (drains stamina) |
| Mouse | Aim line follows the cursor; click to kick toward the cursor (click near the goal to shoot) |
| P | Pause |
| Enter / click | Kick off, start the second half, play again |

## Running it

Serve `game/` with any static server and open `index.html`:

```sh
node serve.ts   # then open http://localhost:8080
```

No network requests, no libraries, no build step. All art is drawn on canvas
and all sound is synthesised with WebAudio — there are no audio or image
files to load.

## Layout

- `game/index.html` — the page; `game/src/main.js` — loop and match flow
- `game/src/config.js` — teams, formations, pitch and physics constants
- `game/src/physics.js` — match state, ball and player physics, goals
- `game/src/ai.js` — Sharks and supporting Foxes: pressing, runs, keeper dives
- `game/src/input.js` — keyboard and mouse
- `game/src/render.js` — pitch, stands, players, ball, scoreboard and screens
- `game/src/shots.js` — `?shot=` states used to capture the screenshots
- `game/src/audio.js` — WebAudio whistles, kicks and crowd
- `screenshots/` — four real renders of this game's own code (title, live play,
  a goal, full-time); the first by name is the cover
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with `vendor/makefun-game.ts`

License: MIT (see `LICENSE`).
