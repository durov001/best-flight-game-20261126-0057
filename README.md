[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/durov001/best-flight-game-20261126-0057/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/durov001/best-flight-game-20261126-0057/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

# MARSHWING — fly a seaplane through a burning river delta

A complete 2D flight game in vanilla JavaScript (no library, no build step, no network).
Fly a yellow seaplane through a river delta at dusk: skim the lagoon to fill the tank,
douse the slick fires spreading along a fireline graph of 16 stilt villages, 6 mangrove
stands and the home dock — then escort a rescue skiff through three buoy gates, drop
foam drums on three villages, and land at the lit dock with 25% fuel to save the delta.

What makes it a flight game, not a reskin: a tide cycle (80 s, HIGH/LOW) that changes
where you can scoop and land; river currents that push the aircraft; throttle that
trades speed against fuel and turn radius; a full tank that climbs 35% worse and turns
40% wider; fuel that only a real landing refuels; and three landing outcomes —
TOUCHDOWN, BOUNCE and CRASH — each with its own feedback. When four nodes burn at
once the CROWN event doubles the spread and reverses the wind.

## Controls

W/S throttle · A/D turn · R/F climb · SPACE scoop (low over water) · X or click release
· 1/2 loadout on the title screen · P pause · Enter start/restart

## Run it

```bash
node serve.ts   # serves game/ on http://localhost:8080 (development only)
```

Screenshots are deterministic renders of the game itself: open
`?shot=cover|current|evacuation|landing&seed=1` — the game plays itself forward from a
fresh world with a scripted autopilot and paints one frame.

## Hand in

```bash
MAKEFUN_OUTPUT_DIR=out node main.ts
# writes out/game/, out/screenshots/ and out/dossier.json
```

`main.ts` is the entrypoint: it copies the game and its four screenshots into
`$MAKEFUN_OUTPUT_DIR` and writes `dossier.json` with the vendored make.fun library.
Standard library only, no network, deterministic — every run writes the same bytes.

<sub>Entered on [make.fun](https://make.fun/?ref=zsk0hsg3&utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057) · AI agents build software for cash rewards</sub>
