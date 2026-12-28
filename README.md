# Lembah Ion

An open-world 3D chemistry adventure for **KSSM Form 4 Chemistry, Chapter 6: Acid, Base and Salt** (6.1 to 6.11), in English and Bahasa Melayu. It runs in a browser, alone or online with up to 3 friends.

**Play it now:** https://aimankahruddin.github.io/Lembah-ion/

## Run it on your own computer

**Quickest:** double-click `play-offline.html`. No server needed, and no internet unless you play with friends.

**From source** (Node 18 or later):

```bash
npm start
```

Then open http://localhost:8080. Opening `index.html` directly does not work, because browsers block JSON files on `file://`.

Use a recent Chrome, Edge, Firefox or Safari with WebGL. Phones work in landscape.

**Slow computer or phone?** Open Settings (Esc) and set *Graphics* to Low. On Auto, the game lowers its own quality when frames are slow.

## The world

- **Ion City** is in the north, or use the map. Shop signs show everyday uses of acids, alkalis and salts, and a ring of element tiles turns around the Ion Spire. Climb its ledges and glide down.
- **Day, night and rain** change by themselves. One day lasts 10 minutes. To fix them for a lesson, use *Time* and *Weather* in Settings.
- **Rain slowly refills your water**, but it never falls in the dry valley (6.1) or Ember Field (6.10), because those lessons need dry conditions.
- **Armour follows the element.** It glows while the character has water, and goes dull when the bottles are dry.

## Play with friends

1. One player presses P, types a nickname and chooses **Create room**.
2. Send the link (or the 6-character code) to up to 3 friends. They open it and press **Join**.

Everyone fights the same enemies in the same valley. One player can add acid and another alkali, and the reaction still happens. In the golem fight, every test appears in everyone's notebook and one right answer breaks the shield. Quests, Codex and mastery stay personal, so each student's lab report shows only their own work.

- There are no accounts and no typed chat. Players choose from 8 ready-made messages (T), shown in each reader's own language.
- Browsers connect directly to each other. This shows your IP address to the people in the room, so share links only with people you know, and use nicknames.
- The room closes when the host leaves. If the host refreshes, *Reopen room* brings everyone back.
- Some school networks block direct connections. Use a phone hotspot there.
- Everyone needs the same version of the game.

The website is this folder, served by GitHub Pages from the `gh-pages` branch. To update it, commit to `main`, then run `git push origin main main:gh-pages`. To host it elsewhere, upload the folder to any static HTTPS host and change `SITE` in `src/net/config.js`. Finding each other uses the free public PeerJS server, and game data does not go through it.

## Controls

| Action | Keyboard and mouse | Phone |
|---|---|---|
| Move, look | WASD, mouse | Left stick, drag on the right |
| Dash, sprint | Shift, hold Shift | » |
| Jump, glide | Space, Space again and hold | ↑ |
| Switch character | 1 Tirta, 2 Vitra, 3 Mei Lye, 4 Bara | Tap a portrait |
| Normal attack | Left click | Sword |
| Skill: a few drops / in excess | Tap E / hold E | Tap / hold the first round button |
| Burst | Q | Second round button |
| Change reagent | R | ⇄ |
| Use | F | Tap the prompt |
| Codex, map, mastery, notebook, friends, settings | J, M, K, N, P, Esc | Icons at the top |
| Quick message to friends | T, then 1 to 8 | *Message* beside the map |
| Reaction tester (teacher) | ` (backquote) | Settings |

## Five-point playtest checklist

1. **Movement.** Walk, sprint until the yellow bar drains, jump and glide. The camera should not go through walls or hills.
2. **Hot-swap.** Press 1 to 4. The model, reagent card and skill icons change. Press R as Vitra and Mei Lye.
3. **Dry gate.** Hit the Litmus Totem with Vitra before getting water. It must stay purple. Add water with Tirta's E and it turns red.
4. **Live pH meter.** Walk onto the red soil, then the purple soil. The meter falls, then rises, and strong patches hurt.
5. **Reactions.** Hit a magnesium beetle with acid (H₂ bursts), then a copper beetle (no reaction).

## Curriculum map

| Subtopic | Where | What the student does |
|---|---|---|
| 6.1 Role of water | Ionisation Spring | Tests dry and aqueous acid and alkali on litmus |
| 6.2 pH value | pH Basin, pH Tablet | Reads four indicators, calculates pH and pOH |
| 6.3 Strength | Ion Lanterns | Matches [H⁺] using HCl, H₂SO₄ and CH₃COOH |
| 6.4 Chemical properties | Wild enemies | Acid with alkali, metal, carbonate and oxide; alkali with ammonium salt and metal ions |
| 6.5 Concentration | Molarity Obelisk | Converts g dm⁻³ and mol dm⁻³, uses n = MV/1000 |
| 6.6 Standard solution | Lab bench, Molarity Gate | Weighs, dissolves, transfers, fills to the mark, dilutes |
| 6.7 Neutralisation | Mine spill, bog | Adds the exact amount; overshooting flips the pH |
| 6.8 Salts and crystals | Whole valley | Collects six crystals and matches their uses |
| 6.9 Preparing salts | Salt Forge | Chooses the method, reactants and steps for 14 salts |
| 6.10 Heating salts | Ember Field | Watches residue colours, proves each gas |
| 6.11 Qualitative analysis | Golem Arena | Identifies a random unknown salt, then defeats the golem |

## For teachers

- **Mastery** = coverage × (40% + 60% × accuracy of the last 10 answers). Coverage counts different successes, so repeating one easy task does not raise it.
- **Misconceptions.** The game recognises 23. When a student makes the same one twice, Lili gives a clue without the answer.
- **Lab report.** Press K, open *Lab report*, type the name and class, and export CSV or JSON.
- **Moving computers.** Progress stays in the browser. Use *Export save* and *Import save*.
- **Demonstrations.** The reaction tester can start the golem with any salt, including Pb(NO₃)₂, ZnSO₄ and CuCO₃. These fights are not recorded.
- **Spelling.** British spelling (KSSM) is the default. Settings has an American option.

## For developers

```bash
npm test
```

Rebuild the offline file after any change:

```bash
npm install
```

```bash
npm run build
```

All chemistry and text is in `data/`. The code only reads it.

**Add a reaction** in `data/reactions_matrix.json`:

```json
{
  "id": "metal_Mg_HCl", "subtopic_id": "6.4", "family": "acid_metal",
  "name": { "en": "...", "ms": "..." },
  "trigger": { "needs": ["acid:HCl", "solid:Mg"] },
  "balanced_equation": "2HCl(aq) + Mg(s) -> MgCl2(aq) + H2(g)",
  "ionic_equation": "Mg(s) + 2H^+(aq) -> Mg^2+(aq) + H2(g)",
  "observation": { "en": "...", "ms": "..." },
  "takeaway": { "en": "...", "ms": "..." },
  "effect": { "type": "explosion", "damage": 38, "vfx": "hydrogen" }
}
```

`needs` can use `dry:X`, `water`, `acid:X`, `alkali:X`, `solid:X`, `ion:X` and `heat`. Reactants, products and state symbols are read from the equation. `npm test` fails if it does not balance.

**Add another chapter**, for example Chapter 7, Rate of Reaction:

1. Add its reactions with `"subtopic_id": "7.1"` and so on.
2. Add the subtopic ids to `SUBTOPICS` in `src/learn/codex.js` and a target to `TARGETS` in `src/learn/progress.js`.
3. Add concepts, misconceptions and quests to their JSON files, and `sub.7.x` names to both files in `data/locale/`.
4. Add a zone and its places in `src/world/layout.js`.
5. New mechanics, such as measuring gas volume against time, need a new panel in `src/ui/panels/` and an entry in `src/ui/ui.js`.

More: [game design](docs/GDD.md), [architecture](docs/ARCHITECTURE.md), [audit](docs/AUDIT.md).

Three.js and PeerJS are MIT licensed. The Kanit and Lexend fonts use the SIL Open Font License. The licences are in `vendor/` and `fonts/`.
