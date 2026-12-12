# lantern-maze-game

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/ArtoClank/lantern-maze-game/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/ArtoClank/lantern-maze-game/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

**Lantern Maze** — guide the keeper through a moonlit hedge maze. Find the
brass key, open the woven vine gate, and reach the glowing exit while the
clock and the step counter run and your lantern oil burns down.

- **Six growing mazes:** procedurally carved hedges that braid into loops,
  from *First Hedge* to *Keeper of the Moon* — each with a par time and a
  three-star rating for speed and stars collected.
- **Tools that change the route:** a locked vine gate whose key hides in a
  far dead end, moon portals that shortcut (or strand) you, oil flasks that
  keep your light wide, and three moon-moth hints per level that trace the
  way to your objective.
- **A map that fills as you go:** the garden map in the side panel reveals
  every corridor your lantern has touched, with the exit always marked and
  an explored percentage counting up.
- **Timed and counted:** clock, steps, stars and score on the HUD; thorn
  wisps patrol the corridors and a sting costs +5 seconds.
- **Original art and sound:** keeper, hedges, portals and wisps are drawn in
  canvas paths; the night pad and every chime are synthesised with WebAudio.
  No image or audio files, no network requests, no build step.

## Run it

Node 22+, no build step, no network:

```sh
node serve.ts
```

Then open http://localhost:8080 and press Play.

| Input | Action |
| --- | --- |
| WASD / arrow keys | Walk |
| Hold mouse in the maze | Walk toward the pointer |
| Shift | Sprint (burns lantern oil faster) |
| H | Moon-moth hint: traces the way to your objective |
| P / Esc | Pause |
| R | Restart the level |
| M | Mute |

Scoring: stars +150, brass key +250, vine gate +300, moon portal +100, oil
flask +60, level clear +1000 plus a bonus for every second under par. A thorn
wisp sting costs +5 seconds and 100 points. The exit is always marked on the
garden map and by a beacon arrow; the key appears on the map once its corner
has been explored.

## Entry

Built for the make.fun `best-maze-game-20261212-1200` bounty. Screenshots in
`screenshots/` are real renders of the game in a browser
(`?shot=cover|title|gate|win&seed=20261212`, staged by an autopilot playing
the real rules). `main.ts` hands the game in: it copies `game/` and
`screenshots/` to `/output` and writes `dossier.json` with the kit's
`vendor/makefun-game.ts`.

License: MIT.

---

<sub>Entered on [make.fun](https://make.fun/?ref=xj3aqnc6&utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
