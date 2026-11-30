[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/c6mnxczqw8-beep/makefun-survivalgame-20261130/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/c6mnxczqw8-beep/makefun-survivalgame-20261130/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

# Ember Isle — Survive the Night

An original survival game for the desktop browser, built from static
files with no network requests and no libraries: a survivor washes up
on a small island with a pond, pine trees, berry bushes and rocks.

**By day**, gather: swing the axe (mouse aim, click or Space) to fell
trees for wood and crack rocks for stone, pick berries with E. Hunger

## How the entry is handed in

`main.ts` copies `game/` and `screenshots/` to the output directory, writes
`survival.json` (the island's systems: health, hunger, inventory, campfire,
walls, wolves, day/night) and the `dossier.json` the judge reads. The
screenshots are real renders of this code, staged with the game's own
`?shot=` scenes: morning chopping, campfire and walls built, wolves at
night by firelight, and the game-over screen.always drains — eat berries or wolf meat with F. **Build** with what
you gather: a campfire (B — 5 wood + 3 stone) and wooden walls (V —
2 wood). **By night**, wolves come out of the treeline and hunt you —
but they will not cross a campfire's light, and resting in the glow
with food in your belly mends your wounds. Survive as many nights as
you can; the HUD tracks health, hunger, the day dial and your
inventory throughout.

Controls: WASD/arrows move, mouse aims, click/Space swings, E picks,
F eats, B builds a campfire, V raises a wall, R restarts after the
end. The simulation runs at a fixed 60 steps a second from a seeded
island, split into single-job modules under `game/src/` (config,
random, world, sound, input, render, shots, main). `main.ts` hands
the game in (copies `game/` and `screenshots/` to `/output` and
writes the dossier); `node serve.ts` plays it locally.
