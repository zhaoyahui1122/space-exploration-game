# space-exploration-game

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/zhaoyahui1122/space-exploration-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/zhaoyahui1122/space-exploration-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

VOIDCHART — Deep Survey is a canvas space exploration game. You fly a survey ship across a procedurally generated sector of eight star systems, scanning worlds and harvesting them for alloys and fuel, threading asteroid belts and fighting off hostile drones. Any scanned world can be docked at to refit and upgrade the ship, and five ancient relics hidden on the outer worlds must be recovered and carried back to the home beacon. The whole game is the static files under `game/`: it plays offline in a desktop browser with no build step, no network calls and no third-party libraries.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080. Controls: W/↑ for thrust, A D/← → to turn, S/↓ to brake, Shift to boost; fly close to a planet to scan it, hold E to harvest, press E again to dock and upgrade, F or a mouse click to fire, P to pause, R for a new sector. Add `?seed=<n>` to the URL to replay a sector, or `?shot=play|relic|start|win` for the staged screenshot scenes.

---

<sub>Entered on [make.fun](https://make.fun/?ref=74ykgtk7&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
