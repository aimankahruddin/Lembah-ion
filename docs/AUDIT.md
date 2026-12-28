# Final audit

## Chemistry

| Check | Method | Result |
|---|---|---|
| All 81 reactions balance for atoms and charge | Automatic test | Pass |
| Equations the forge generates balance | Automatic test | Pass |
| Dry acid or alkali: no ionisation, litmus unchanged | Automatic and in the game | Pass |
| Cu with dilute HCl, H₂SO₄, HNO₃: no reaction | Automatic and in the game | Pass |
| H₂SO₄ gives 2 mol H⁺ and needs 2 mol NaOH | Automatic and in the game | Pass |
| Weak acid and alkali pH from Ka and Kb | Automatic test | Pass |
| Insoluble salts only by double decomposition | Automatic and in the game | Pass |
| NaOH and NH₃ results for 9 cations | Checked against the KSSM table | Pass |
| ZnO and PbO colours, Na₂CO₃ stable to heat | Automatic and in the game | Pass |
| K₂CO₃ stable to heat | Stated in the text only; the game has no K₂CO₃ ore | Text checked |

Points that go beyond or differ from the textbook:

- Cu²⁺ and Fe³⁺ with KI, and Cu²⁺, Zn²⁺ and Pb²⁺ with the cyanoferrate reagents, really do react. The game shows the true observation and says it is outside the KSSM table.
- The brown ring test with Pb²⁺ gives a white precipitate first. The game shows this.
- Dilute HCl, H₂SO₄ and NaOH above 1 mol dm⁻³ are capped at pH 0 and 14.

Simplified for the game:

- Rain counts as pure water. Real rain is slightly acidic because of dissolved CO₂.
- Rain never falls in the dry valley or Ember Field, so dry acid and heated salts stay dry.
- Samples, indicators and residues are drawn brighter than real life at night, so their colours can still be read.
- The sign for fizzy drinks shows H₂CO₃. It exists only in small amounts in water; most of the gas is dissolved CO₂.
- The plaster sign shows CaSO₄. Plaster of Paris is the hemihydrate.

**Please have a chemistry teacher check the Malay terms and the observation wording against the current textbook and marking schemes.** They were written from the KSSM syllabus as known to the author, not copied from an official document.

## Engineering

| Check | Result |
|---|---|
| Unit tests | 87 of 87 pass |
| In-game self-tests | 57 of 57 pass |
| All 11 quests' main actions in Chromium: combat, bench, gate, hazards, three forge methods, heating, gas tests, boss | Pass, no script errors |
| Forced boss salts Pb(NO₃)₂, ZnSO₄, CuCO₃, Fe(NO₃)₃ | Pass |
| Save, reload, CSV export, language switch | Pass |
| Phone layout and touch at 844 × 390 (emulated) | Pass |
| Offline file on `file://` | Pass |
| Online: 4 players in one room, link and code, full room, wrong code | Pass |
| Online: shared enemies, acid from one player with alkali from another | Pass |
| Online: shared golem tests, wrong and right answers, credit, defeat, late arrival | Pass |
| Online: host refresh, host leaving in a fight, guest refresh, closed or hidden tab | Pass |
| Online: over the public PeerJS server | Pass, 2 browsers on one computer |
| Online: live website, joining by invite link, shared neutralisation | Pass, 2 browsers on one computer |
| Tap and hold of E at 3 frames per second | Pass |
| Ion Spire: all 11 ledges climbed with real key presses, glide down from the balcony | Pass |
| Time and weather settings, map with the town, both languages, desktop and phone size | Pass |

Time to draw one frame at 1280 × 720 with software rendering (no graphics card). Use it only to compare versions:

| Place | High | Medium | Low |
|---|---|---|---|
| Start area, before the graphics update | 383 ms | 356 ms | 212 ms |
| Start area, now | 518 ms | 436 ms | 259 ms |
| Ion City at night in the rain | 918 ms | 693 ms | 321 ms |

**Not tested:** online play between two different networks, JSON report export, Export and Import save, real phones, Firefox, Safari, frame rate on a real graphics card (tests used software rendering), sound by ear, and play by real students. The game lowers its own graphics quality when frames are slow.
