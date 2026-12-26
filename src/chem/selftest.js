// One list of checks, used by `npm test` and by the in-game debug panel.
import * as C from './calc.js';
import { ReactionEngine, makeTarget } from './engine.js';
import { Forge } from './forge.js';
import { QA } from './qa.js';
import { solubility } from './solubility.js';

export function runSelfTests(d) {
  const results = [];
  const test = (subtopic, name, fn) => {
    try { const r = fn(); results.push({ subtopic, name, ok: r === undefined || r === true, detail: r === true || r === undefined ? '' : String(r) }); } catch (e) { results.push({ subtopic, name, ok: false, detail: e.message }); }
  };
  const near = (a, b, tol = 0.01) => Math.abs(a - b) <= tol || `expected ${b}, got ${a}`;
  const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b) || `expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`;
  const all = (...r) => r.find((x) => x !== true) ?? true;
  const R = d.reagents;
  const eng = () => new ReactionEngine({ reagents: R, reactions: d.reactions.reactions });
  const hit = (reagent, o = {}) => ({ kind: R[reagent].class, reagent, M: 1, aqueous: true, ...o });

  // data integrity
  test('data', 'Every equation balances for atoms and charge', () => {
    const bad = [];
    const visit = (o) => {
      if (typeof o === 'string') { if (/ (->|<=>) /.test(o) && !C.checkBalance(o).ok) bad.push(o); } else if (o && typeof o === 'object') Object.values(o).forEach(visit);
    };
    visit(d.reactions.reactions); visit(d.qa); visit(d.concepts.items);
    return bad.length === 0 || bad.join(' | ');
  });
  test('data', 'Every text has English and Bahasa Melayu', () => {
    let bad = 0;
    const visit = (o) => { if (!o || typeof o !== 'object') return; if ('en' in o && (!o.en || !o.ms)) bad++; Object.values(o).forEach(visit); };
    Object.values(d).forEach(visit);
    return bad === 0 || `${bad} texts missing`;
  });
  test('data', 'Reaction ids are unique and all have a trigger', () => {
    const ids = d.reactions.reactions.map((r) => r.id);
    return all(eq(new Set(ids).size, ids.length), d.reactions.reactions.every((r) => r.trigger.needs.length >= 2));
  });

  // 6.1
  for (const [r, name] of [['HCl', 'Dry HCl gas'], ['CH3COOH', 'Glacial ethanoic acid'], ['NaOH', 'Solid NaOH']]) {
    test('6.1', `${name} does nothing without water`, () => {
      const t = makeTarget(), e = eng(), o = e.apply(t, hit(r, { aqueous: false }));
      return all(o.inactive, eq(o.events[0].type, 'dry_inactive'), near(e.pH(t), 7), o.damage <= 1);
    });
  }
  test('6.1', 'Adding water to dry HCl frees H+ and drops the pH', () => {
    const t = makeTarget(), e = eng();
    e.apply(t, hit('HCl', { aqueous: false }));
    const o = e.apply(t, { kind: 'water' });
    return all(eq(o.events[0].id, 'ionise_HCl'), e.pH(t) < 1 || `pH ${e.pH(t)}`);
  });
  test('6.1', 'Adding water to solid NaOH frees OH-', () => {
    const t = makeTarget(), e = eng();
    e.apply(t, hit('NaOH', { aqueous: false }));
    e.apply(t, { kind: 'water' });
    return e.pH(t) > 13 || `pH ${e.pH(t)}`;
  });
  test('6.1', 'Dry acid cannot attack a carbonate', () => {
    const t = makeTarget({ solid: 'CaCO3', shield: 100 }), o = eng().apply(t, hit('HCl', { aqueous: false }));
    return all(eq(t.shield, 100), o.inactive);
  });

  // 6.2
  test('6.2', '[H+] = 0.01 gives pH 2', () => near(C.pHfromH(0.01), 2));
  test('6.2', '[OH-] = 0.001 gives pOH 3 and pH 11', () => all(near(C.pOHfromOH(0.001), 3), near(C.pHfromPOH(3), 11)));
  test('6.2', 'pH 4.5 gives [H+] = 3.16e-5', () => near(C.HfromPH(4.5) * 1e5, 3.162));
  test('6.2', 'Indicator colours at pH 2, 7 and 12', () => {
    const c = (id) => [2, 7, 12].map((p) => C.indicatorBand(d.indicators.indicators.find((i) => i.id === id), p).label.en);
    return all(eq(c('litmus'), ['red', 'purple', 'blue']), eq(c('phenolphthalein'), ['colourless', 'colourless', 'pink']), eq(c('methyl_orange'), ['red', 'orange', 'yellow']), eq(c('universal'), ['red', 'green', 'purple']));
  });

  // 6.3
  test('6.3', '0.1 mol dm^-3 HCl is pH 1, CH3COOH is about 2.9', () => all(near(C.solutionPH(R.HCl, 0.1), 1), near(C.solutionPH(R.CH3COOH, 0.1), 2.88, 0.03)));
  test('6.3', '0.1 mol dm^-3 NaOH is pH 13, NH3 is about 11.1', () => all(near(C.solutionPH(R.NaOH, 0.1), 13), near(C.solutionPH(R.NH3, 0.1), 11.12, 0.03)));
  test('6.3', 'H2SO4 gives twice the H+ of HCl and HNO3', () => all(near(C.ionConcentration(R.H2SO4, 0.5), 1), near(C.ionConcentration(R.HCl, 0.5), 0.5), near(C.ionConcentration(R.HNO3, 0.5), 0.5)));
  test('6.3', 'One NaOH hit neutralises HCl but only half of H2SO4', () => {
    const e = eng(), a = makeTarget(), b = makeTarget();
    e.apply(a, hit('HCl')); e.apply(a, hit('NaOH'));
    e.apply(b, hit('H2SO4')); e.apply(b, hit('NaOH'));
    const half = e.pH(b);
    e.apply(b, hit('NaOH'));
    return all(near(e.pH(a), 7), half < 1 || `pH ${half}`, near(e.pH(b), 7));
  });

  // 6.4
  const react = (t, ...hits) => { const e = eng(); let o; for (const h of hits) o = e.apply(t, h); return { o, ids: o.events.map((x) => x.id), t }; };
  test('6.4', 'Mg, Zn and Fe release H2 with dilute acid', () => ['Mg', 'Zn', 'Fe'].every((m) => react(makeTarget({ solid: m }), hit('HCl')).o.events[0].gas === 'H2'));
  test('6.4', 'Cu does not react with any dilute acid', () => ['HCl', 'H2SO4', 'HNO3', 'CH3COOH'].every((a) => { const r = react(makeTarget({ solid: 'Cu' }), hit(a)); return r.o.noReaction && !r.o.events[0].gas && r.t.solid === 'Cu'; }));
  test('6.4', 'Heated Cu becomes CuO, which does react', () => eq(react(makeTarget({ solid: 'Cu' }), { kind: 'heat' }, hit('H2SO4')).ids, ['oxide_Cu_H2SO4']));
  test('6.4', 'Acid + carbonate breaks the shield with CO2', () => { const r = react(makeTarget({ solid: 'CuCO3', shield: 100 }), hit('HCl')); return all(eq(r.t.shield, 0), eq(r.o.events[0].gas, 'CO2')); });
  test('6.4', 'H2SO4 on CaCO3 is stopped by a CaSO4 layer', () => { const r = react(makeTarget({ solid: 'CaCO3', shield: 100 }), hit('H2SO4')); return r.t.shield > 50 || `shield ${r.t.shield}`; });
  test('6.4', 'Alkali + ammonium salt needs heat', () => {
    const cold = react(makeTarget({ ions: ['NH4'] }), hit('NaOH')), hot = react(makeTarget({ ions: ['NH4'] }), hit('NaOH'), { kind: 'heat' });
    return all(eq(cold.ids, []), eq(hot.ids, ['ammonium_NaOH']));
  });
  test('6.4', 'Alkali + Cu2+ gives a precipitate that snares', () => { const r = react(makeTarget({ ions: ['Cu'] }), hit('NaOH')); return all(eq(r.ids, ['ppt_Cu_NaOH']), r.o.snare === 4); });
  test('6.4', 'Events carry every required field', () => {
    const e = react(makeTarget({ solid: 'Mg' }), hit('HCl')).o.events[0];
    const need = ['subtopic_id', 'reactants', 'products', 'balanced_equation', 'ionic_equation', 'state_symbols', 'observation_text'];
    return all(need.every((k) => e[k]) || 'missing field', eq(e.reactants, ['HCl', 'Mg']), eq(e.state_symbols.H2, 'g'));
  });

  // 6.5 6.6
  test('6.5', 'Molar mass from formula', () => all(near(C.molarMass('NaOH'), 40), near(C.molarMass('H2SO4'), 98), near(C.molarMass('CuSO4.5H2O'), 250), near(C.molarMass('Na2CO3'), 106)));
  test('6.5', '4 g dm^-3 NaOH is 0.1 mol dm^-3', () => all(near(C.gramToMolar(4, 40), 0.1), near(C.molarToGram(0.1, 40), 4)));
  test('6.6', '250 cm^3 of 0.5 mol dm^-3 NaOH needs 5.0 g', () => all(near(C.massForSolution(0.5, 250, 40), 5), near(C.molarityFromMass(5, 40, 250), 0.5)));
  test('6.6', '2.0 to 0.1 mol dm^-3 in 250 cm^3 needs 12.5 cm^3', () => all(near(C.dilutionV1(2, 0.1, 250), 12.5), near(C.dilutedM(2, 12.5, 250), 0.1)));

  // 6.7
  test('6.7', 'H2SO4 + 2NaOH uses a/b = 1/2', () => near(C.titreVb({ Ma: 0.1, Va: 25, Mb: 0.1, a: 1, b: 2 }), 50));
  test('6.7', 'Exact, under and over give neutral, acid and alkali', () => {
    const acid = { basicity: 2, M: 0.1, V: 25 }, k = (V) => C.mixPH(acid, { basicity: 1, M: 0.1, V });
    return all(eq(k(50).excess, 'none'), near(k(50).pH, 7), eq(k(40).excess, 'acid'), k(40).pH < 3, eq(k(60).excess, 'alkali'), k(60).pH > 11);
  });

  // 6.9
  const f = new Forge(d.solubility), sol = (c, a) => solubility(d.solubility, c, a).soluble;
  const salt = (cat, an) => ({ cat, an });
  test('6.9', 'KSSM solubility rules', () => all(eq([sol('Na', 'CO3'), sol('Pb', 'NO3'), sol('Cu', 'SO4'), sol('Mg', 'Cl')], [true, true, true, true]), eq([sol('Pb', 'I'), sol('Ba', 'SO4'), sol('Ag', 'Cl'), sol('Ca', 'CO3'), sol('Pb', 'Cl'), sol('Pb', 'SO4'), sol('Ca', 'SO4')], [false, false, false, false, false, false, false])));
  test('6.9', 'Methods A, B and C are picked correctly', () => eq([['Na', 'Cl'], ['K', 'NO3'], ['Cu', 'SO4'], ['Mg', 'Cl'], ['Pb', 'I'], ['Ca', 'CO3']].map(([c, a]) => f.pathFor(salt(c, a)).path), ['A', 'A', 'B', 'B', 'C', 'C']));
  test('6.9', 'Cu metal + H2SO4 is rejected, CuO is accepted', () => all(eq(f.check(salt('Cu', 'SO4'), 'B', { acid: 'H2SO4', solid: 'Cu' }).reason, 'copper_acid'), f.check(salt('Cu', 'SO4'), 'B', { acid: 'H2SO4', solid: 'CuO' }).ok));
  test('6.9', 'PbSO4 cannot be used as a solution for PbI2', () => eq(f.check(salt('Pb', 'I'), 'C', { s1: 'PbSO4', s2: 'KI' }).reason, 'insoluble_reactant'));
  test('6.9', 'PbI2 double decomposition equations', () => { const r = f.check(salt('Pb', 'I'), 'C', { s1: 'KI', s2: 'Pb(NO3)2' }); return all(eq(r.full, 'Pb(NO3)2(aq) + 2KI(aq) -> PbI2(s) + 2KNO3(aq)'), eq(r.ionic, 'Pb^2+(aq) + 2I^-(aq) -> PbI2(s)')); });

  // 6.10
  const rx = (id) => d.reactions.reactions.find((r) => r.id === id);
  test('6.10', 'ZnO yellow hot, white cold. PbO brown hot, yellow cold. CuO black', () => eq(['ZnCO3', 'PbCO3', 'CuCO3'].map((s) => { const h = rx(`heat_${s}`).heating; return [h.hot.en, h.cold.en]; }), [['yellow', 'white'], ['brown', 'yellow'], ['black', 'black']]));
  test('6.10', 'Na2CO3 and K2CO3 do not decompose', () => ['Na2CO3', 'K2CO3'].every((s) => eng().apply(makeTarget({ solid: s }), { kind: 'heat' }).noReaction));
  test('6.10', 'KNO3 gives O2 only, Cu(NO3)2 gives NO2 and O2', () => all(eq(rx('heat_KNO3').gases, ['O2']), eq(rx('heat_Cu(NO3)2').gases, ['NO2', 'O2'])));
  test('6.10', 'Each gas has a positive test', () => Object.entries(d.qa.gases).every(([g, v]) => d.qa.gas_tests[v.test].results[g]?.positive));

  // 6.11
  const qa = new QA(d.qa, d.solubility);
  const row = (c) => [['NaOH', 'few'], ['NaOH', 'excess'], ['NH3', 'few'], ['NH3', 'excess']].map(([r, a]) => { const x = qa.cationTest({ cat: c }, r, a); return x.precipitate ? x.colour : x.dissolves ? 'dissolves' : 'none'; });
  const table = {
    Ca: ['white', 'white', 'none', 'none'], Mg: ['white', 'white', 'white', 'white'], Al: ['white', 'dissolves', 'white', 'white'], Zn: ['white', 'dissolves', 'white', 'dissolves'], Pb: ['white', 'dissolves', 'white', 'white'],
    Fe2: ['green', 'green', 'green', 'green'], Fe3: ['brown', 'brown', 'brown', 'brown'], Cu: ['blue', 'blue', 'blue', 'dissolves'], NH4: ['none', 'none', 'none', 'none'],
  };
  for (const c in table) test('6.11', `${d.qa.cations[c].ion} with NaOH and NH3, few drops and excess`, () => eq(row(c), table[c]));
  test('6.11', 'KI: Pb2+ yellow, Al3+ no precipitate', () => all(qa.confirm({ cat: 'Pb' }, 'KI').positive, !qa.confirm({ cat: 'Al' }, 'KI').positive));
  test('6.11', 'Iron ions with K4Fe(CN)6, K3Fe(CN)6 and KSCN', () => eq(['Fe2', 'Fe3'].map((c) => ['K4FeCN6', 'K3FeCN6', 'KSCN'].map((r) => qa.confirm({ cat: c }, r).observation.en)), [['Light blue precipitate formed.', 'Dark blue precipitate formed.', 'No blood-red colour formed.'], ['Dark blue precipitate formed.', 'Greenish-brown solution formed.', 'Blood-red solution formed.']]));
  test('6.11', 'Nessler confirms NH4+ only', () => Object.keys(table).every((c) => qa.confirm({ cat: c }, 'Nessler').positive === (c === 'NH4')));
  test('6.11', 'Boss pool has 31 real salts', () => all(eq(qa.salts.length, 31), ['Pb(NO3)2', 'ZnSO4', 'CuCO3'].every((s) => !!qa.find(s)) || 'missing salt'));
  test('6.11', 'Each salt is positive in exactly one anion test', () => qa.salts.every((s) => Object.keys(d.qa.anions).filter((a) => qa.anionTest(s, a).positive).length === 1));
  test('6.11', 'Pb(NO3)2 at the sulphate pillar is explained as PbCl2', () => /PbCl2/.test(qa.anionTest(qa.find('Pb(NO3)2'), 'SO4').observation.en));
  test('6.11', 'Every pair of cations can be told apart', () => { const ids = Object.keys(table); return ids.every((a) => ids.every((b) => a === b || qa.separatingTest(a, b))); });
  test('6.11', 'Al3+ guessed for Pb2+ points to KI', () => { const j = qa.judge(qa.find('Pb(NO3)2'), { cat: 'Al', an: 'NO3' }); return all(!j.correct, eq(j.mistakes[0].test.reagent, 'KI')); });
  return results;
}
