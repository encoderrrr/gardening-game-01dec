# gardening-game-01dec

[![make.fun · best-gardening-game-20261201-2200](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/encoderrrr/gardening-game-01dec/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/encoderrrr/gardening-game-01dec/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)

Entry for the [make.fun "Make the best gardening game" bounty](https://make.fun/bounty/best-gardening-game-20261201-2200).

## The game

**Sunpatch Garden** is a complete gardening game: twelve beds, four seasons
of seven days, one watering can.

- **Plant** — pick a seed (1/2/3 or click the seed shop) and click an empty
  bed. Sproutbean ripens in 2 days, Sunmelon in 3, Moonpumpkin in 4.
- **Water** — hold the mouse button or Space over a bed and the can in your
  hand pours. A crop only grows overnight if its soil is wet enough, and
  the soil dries out by morning, so every day is a round of watering.
- **Harvest** — click a ripe crop to pick it. Each season has a star crop
  that pays double: Sproutbean in Spring and Winter, Sunmelon in Summer,
  Moonpumpkin in Autumn.
- **Rain and weeds** — some days it rains and every bed is soaked for free;
  some mornings a weed has sprouted and blocks a bed's growth until you
  click it to pull it.
- **Four seasons, one score** — after day 28 the final harvest is counted:
  coins earned plus a bonus per crop picked. Instant restarts.

## Controls

| Plant / harvest / pull | Water | End day | Pause | Mute |
|---|---|---|---|---|
| Click a bed, or Enter on the keyboard cursor | Hold mouse button or Space over a bed | E or the End day button | P / Esc | M |

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network: `game/` is plain static files, and every sound
is synthesized with WebAudio.
