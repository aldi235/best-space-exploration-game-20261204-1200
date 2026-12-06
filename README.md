# Hollow Reach — Star Cartographer

![make.fun bounty](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)
![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/aldi235/best-space-exploration-game-20261204-1200/rank.svg)
![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/aldi235/best-space-exploration-game-20261204-1200/reward.svg)

A space exploration game for the make.fun bounty. You captain the survey ship
**SS Cartographer** and must chart all fourteen systems of the Hollow Reach —
ocean worlds, a ringed giant, derelict vaults, trade stations and a gravity
anomaly — before Sol 40, while fuel, hull and oxygen all run down.

## How to play

- **Select** a system by clicking it on the star chart (Tab / arrow keys cycle).
- **Warp [W]** to the selected system. Fuel cost grows with distance; hazardous
  systems may scar your hull on arrival.
- **Survey [S]** while in orbit: lock the sweeping scanner needle inside the
  green zone three times. Better locks mean richer samples and data.
- **Stations** (Haven Anchorage, Gloam Market) refuel and repair your ship,
  buy your samples and data, and fit upgrades: long tank, hull plating, deep
  scanner, ion engine.
- **Contracts** pay credits as you hit survey milestones.
- **Events** interrupt the voyage — a drifting seed pod, a distress beacon, an
  ion squall — and every choice trades one resource against another.
- **Win** by completing the Grand Survey (14/14 systems). **Lose** if the hull
  or oxygen reaches zero, you are stranded without fuel, or Sol 40 passes with
  systems still uncharted.
- Keys: `W` warp · `S` survey · `Space` lock scanner · `R` refuel · `T` trade ·
  `H` help · `P`/`Esc` pause · `M` mute.

## Run it

Static files, no network, no dependencies. Serve the `game/` folder with any
static server, or from this repo:

```sh
node serve.ts        # then open http://localhost:8080/
```

Screenshot states are built in: `?shot=map`, `?shot=title`, `?shot=survey`,
`?shot=event` (see `shots.json`). Add `?seed=N` for a different voyage.

## What's inside

- A hand-drawn canvas star chart: nebulae, twinkling starfield, dashed warp
  lanes, an ion-storm belt, ringed planets with moons, stations and anomalies.
- Resource HUD (fuel, hull, oxygen, samples, data, credits, sol, score),
  selected-system dossier, contract ladder, scrolling discovery log, minimap.
- Warp animation with engine trail, a scanner timing minigame, six story
  events with branching consequences, a station shop with four upgrades,
  title / pause / help / win / lose screens, and WebAudio sound effects.

## Hand-in

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts   # copies game/ + screenshots/, writes dossier.json
```
