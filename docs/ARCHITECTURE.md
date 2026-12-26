# Architecture

Plain JavaScript modules and Three.js r180. There is no build step for development.

## Folders

```
index.html, play-offline.html
css/  fonts/  vendor/
data/              all chemistry, quests and text
  reagents, indicators, solubility_rules, reactions_matrix,
  qualitative_analysis, salts, concepts, misconceptions, quests
  locale/en.json, ms.json
src/
  main.js          start-up
  core/            data loading, event bus, language, input, sound
  chem/            reaction engine, pH, equations, solubility, forge, QA. No graphics
  world/           terrain, places, props, effects
  entities/        characters, player, camera, enemies, boss
  game/            game loop, combat, stations, boss fight, co-op
  net/             rooms (PeerJS), message format and checks
  learn/           codex, mastery, misconceptions, quests, question generator
  ui/              HUD, labels, title, tester, panels/
tests/             Node tests
tools/             local server, offline build
```

`chem/` never imports `world/` or `ui/`, so it can be tested on its own and used in other games.

## Data flow

1. `combat.js` sends an attack payload: `{ kind, reagent, M, aqueous, amount, stance, actor, action, power, time }`.
2. `ReactionEngine.apply(target, payload)` updates the target's tags (`dry:HCl`, `water`, `acid:HCl`, `solid:Mg`, `ion:Cu`, `heat`) and looks for a reaction whose `trigger.needs` are all present. The most specific match wins.
3. The engine emits one event:

```js
{ type: 'reaction', id, family, subtopic_id, reactants, products, balanced_equation,
  ionic_equation, state_symbols, observation_text: { en, ms }, takeaway, gas, no_reaction, effect }
```

4. The HUD, Codex, mastery record, quests and effects each react to it. The bench, forge and hazards send the same event.

An aqueous reagent is required for ionisation. A dry one emits `dry_inactive` and does negligible damage.

## Online play

The host's browser connects to each friend (up to 3) with PeerJS data channels. There is no game server.

| Runs where | What |
|---|---|
| Host | Enemy movement and health, the golem, who gets bitten |
| Every player | Their own hero, their own reactions, quests, Codex, mastery |

1. Every 0.08 s guests send `p` (their position) and the host sends `w` (all players, enemies near anyone, the golem).
2. An attacker runs the Reaction Engine and sends the result as `h`: damage, the target's new tags and the reaction id. Everyone applies it, so tags from different players combine.
3. Golem tests and answers travel as `b`. Only the player who did them gets the mastery record.
4. `net/protocol.js` checks every incoming message (types, ranges, known ids) and drops anything else. Nicknames are cleaned there too.

If the host's tab is hidden, a small worker keeps the world running. If the host disappears, guests retry for about 30 seconds and then continue alone. The golem has 60% more health for each extra player.

## Saving

`localStorage` key `lembah-ion.save.v1`: mastery, Codex, quests, misconceptions, boss log, settings. Saved every 12 seconds, when a panel closes and when the page closes.

## Roadmap

| Phase | Content | State |
|---|---|---|
| 1 | Design, JSON data, architecture | Done |
| 2 | Controller, camera, hot-swap, Zone 1, HUD | Done |
| 3 | Reaction engine, 6.1 to 6.7, tester, unit tests | Done |
| 4 | Crystals, Salt Forge, heating, boss | Done |
| 5 | Codex, mastery, report, languages, audit | Done |
| 6 | Online co-op for 4 players | Done |
| Next | Classroom trial, teacher review of terms, then Chapter 7 | Open |
