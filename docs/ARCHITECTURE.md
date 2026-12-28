# Architecture

Plain JavaScript modules and Three.js r180. There is no build step for development.

## Folders

```
index.html, play-offline.html
css/  fonts/  vendor/
data/              all chemistry, quests and text
  reagents, indicators, solubility_rules, reactions_matrix,
  qualitative_analysis, salts, concepts, misconceptions, quests, city
  locale/en.json, ms.json
src/
  main.js          start-up
  core/            data loading, event bus, language, input, sound
  chem/            reaction engine, pH, equations, solubility, forge, QA. No graphics
  world/           terrain, places, props, effects, town, sky, light, rain
  entities/        characters, skeleton, capes, player, enemies, boss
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

## Graphics

| Feature | File | How it works |
|---|---|---|
| Cape | `entities/cloth.js`, `cape.js` | A grid of points pulled by gravity, wind, rain and movement. It is pushed out of the body, the ground, posts, walls and enemies |
| Characters | `entities/rig.js`, `heroes.js` | 23 bones. Armour plates are part of the skin, with a different set for each element |
| Town | `world/shapes.js`, `city.js` | Walls, ledges, spires and tiles are built from outlines in code. Words and elements come from `data/city.json` |
| Materials | `world/pbr.js` | Metal, cloth, stone and glass, lit by a small picture of the sky that is redrawn as the day passes |
| Lit windows and signs | `world/city.js` | Glow maps that follow the night level |
| Day and weather | `world/sky.js` | Pure functions of time. In a room everyone uses the same clock, so nothing is sent |
| Fog and searchlights | `world/air.js`, `beam.js` | Height fog, and light cones sampled in steps through moving fog |
| Rain | `world/rain.js` | Streaks lean with your speed and burst away from a hit |
| Puddles | `world/puddles.js` | The town is drawn a second time from below the street and shown in the wet parts |

Quality levels:

| | High | Medium | Low |
|---|---|---|---|
| Shadows, grass, hero lantern | Yes | Less grass | No |
| Puddle reflection | 768 px | 384 px | Simple shine |
| Bloom | Yes | No | No |

`sky.js`, `cloth.js` and `shapes.js` do not use Three.js, so Node can test them.

A material with `userData.keep` (0 to 1) keeps that much of its true colour at night. Use it for every sample, indicator and residue, because students identify them by colour.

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
| 7 | Ion City, cloth, armour, day and night, rain | Done |
| Next | Classroom trial, teacher review of terms, then Chapter 7 | Open |
