// Qualitative analysis (6.11). Reads qualitative_analysis.json only.
import { saltFormula, ratio, IONS } from './equations.js';
import { solubility } from './solubility.js';

export class QA {
  constructor(data, rules) {
    this.data = data;
    this.rules = rules;
    this.salts = [];
    for (const cat of Object.keys(data.cations)) for (const an of Object.keys(data.anions)) {
      const formula = saltFormula(cat, an);
      if (!(formula in data.excluded_salts)) this.salts.push({ cat, an, formula, soluble: solubility(rules, cat, an).soluble });
    }
  }

  find(formula) { return this.salts.find((s) => s.formula === formula); }
  random(rng = Math.random) { return this.salts[Math.floor(rng() * this.salts.length)]; }

  /** reagent 'NaOH' | 'NH3', amount 'few' | 'excess' */
  cationTest(salt, reagent, amount) {
    const cell = this.data.cations[salt.cat][reagent === 'NaOH' ? 'naoh' : 'nh3'];
    const r = amount === 'excess' ? cell.in_excess : cell.few_drops;
    return { ...r, ionic_equation: cell.ionic_equation, excess_equation: r.dissolves ? cell.excess_equation : null };
  }

  confirm(salt, reagent) {
    const c = this.data.confirmatory[reagent];
    return c.results[salt.cat] || c.default;
  }

  anionTest(salt, testAnion) {
    const a = this.data.anions[testAnion];
    const positive = salt.an === testAnion;
    const cross = this.data.cross_effects.filter((c) => (!c.when.anion || c.when.anion.includes(salt.an)) && (!c.when.cation || c.when.cation.includes(salt.cat)) && c.when.pillar.includes(a.pillar));
    const base = positive ? a.positive : a.negative;
    const replace = cross.find((c) => !c.prefix && (!positive));
    const prefix = cross.find((c) => c.prefix);
    const pick = (l) => [prefix?.observation[l], (replace?.observation || base)[l]].filter(Boolean).join(' ');
    return { positive, observation: { en: pick('en'), ms: pick('ms') }, ionic_equation: positive ? a.ionic_equation : null, extra_equation: positive ? a.extra_equation : null, cross: cross.map((c) => c.id) };
  }

  /** The single most useful test that tells two cations apart, KSSM table tests first. */
  separatingTest(c1, c2) {
    const s1 = { cat: c1 }, s2 = { cat: c2 };
    const pair = [c1, c2].sort().join();
    if (pair === 'Al,Pb') return { kind: 'confirm', reagent: 'KI' };
    if (pair === 'Fe2,Fe3') return { kind: 'confirm', reagent: 'KSCN' };
    for (const reagent of ['NaOH', 'NH3']) for (const amount of ['few', 'excess']) {
      const a = this.cationTest(s1, reagent, amount), b = this.cationTest(s2, reagent, amount);
      if (a.precipitate !== b.precipitate || a.colour !== b.colour) return { kind: 'cation', reagent, amount };
    }
    for (const reagent of Object.keys(this.data.confirmatory)) {
      if (this.confirm(s1, reagent).positive !== this.confirm(s2, reagent).positive) return { kind: 'confirm', reagent };
    }
    return null;
  }

  /** evidence = Set of keys such as "NaOH:few", "KI", "P_CO3". */
  judge(salt, guess, evidence = new Set()) {
    const cation = guess.cat === salt.cat, anion = guess.an === salt.an;
    const res = { correct: cation && anion, cation, anion, guess: saltFormula(guess.cat, guess.an), mistakes: [] };
    if (!cation) {
      const test = this.separatingTest(guess.cat, salt.cat);
      const key = test && (test.kind === 'cation' ? `${test.reagent}:${test.amount}` : test.reagent);
      res.mistakes.push({ type: 'cation', guessed: guess.cat, actual: salt.cat, test, done: evidence.has(key) });
    }
    if (!anion) {
      const pillar = this.data.anions[guess.an].pillar;
      res.mistakes.push({ type: 'anion', guessed: guess.an, actual: salt.an, test: { kind: 'anion', pillar, anion: guess.an }, done: evidence.has(pillar) });
    }
    return res;
  }
}
export { ratio, IONS };
