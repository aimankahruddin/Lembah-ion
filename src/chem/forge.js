// Salt Forge rules (6.9). Pure logic: the UI asks, this file answers with a reason code.
import { ACIDS, ALKALIS, IONS, neutralise, acidSolid, doubleDecomposition, saltFormula } from './equations.js';
import { preparationPath, solubility } from './solubility.js';

/** Salts the forge offers, by ions. */
export const FORGE_SALTS = [
  ['Na', 'Cl'], ['K', 'NO3'], ['NH4', 'SO4'], ['Na', 'SO4'],
  ['Cu', 'SO4'], ['Zn', 'SO4'], ['Mg', 'Cl'], ['Zn', 'NO3'], ['Pb', 'NO3'],
  ['Pb', 'I'], ['Ba', 'SO4'], ['Ag', 'Cl'], ['Ca', 'CO3'], ['Pb', 'CrO4'],
].map(([cat, an]) => ({ cat, an, formula: saltFormula(cat, an) }));

/** Solids on the shelf for method B. */
export const SOLIDS = [
  { id: 'Mg', cat: 'Mg', kind: 'metal' }, { id: 'Zn', cat: 'Zn', kind: 'metal' }, { id: 'Cu', cat: 'Cu', kind: 'metal' },
  { id: 'MgO', cat: 'Mg', kind: 'oxide' }, { id: 'ZnO', cat: 'Zn', kind: 'oxide' }, { id: 'CuO', cat: 'Cu', kind: 'oxide' }, { id: 'PbO', cat: 'Pb', kind: 'oxide' },
  { id: 'MgCO3', cat: 'Mg', kind: 'carbonate' }, { id: 'ZnCO3', cat: 'Zn', kind: 'carbonate' }, { id: 'CuCO3', cat: 'Cu', kind: 'carbonate' }, { id: 'PbCO3', cat: 'Pb', kind: 'carbonate' },
];
/** Solutions and "solutions" on the shelf for method C. Insoluble ones are traps. */
export const SOLUTIONS = [
  ['Pb', 'NO3'], ['Ba', 'Cl'], ['Ag', 'NO3'], ['Ca', 'Cl'], ['K', 'I'], ['Na', 'SO4'], ['Na', 'Cl'], ['Na', 'CO3'], ['K', 'CrO4'], ['Pb', 'SO4'], ['Ba', 'CO3'],
].map(([cat, an]) => ({ cat, an, formula: saltFormula(cat, an) }));

export const PROCEDURES = {
  A: ['titrate', 'repeat_no_indicator', 'evaporate', 'cool', 'filter_dry'],
  B: ['add_excess', 'filter_excess', 'evaporate', 'cool', 'filter_dry'],
  C: ['mix', 'filter_ppt', 'wash', 'dry'],
};

export class Forge {
  constructor(rules) { this.rules = rules; }

  pathFor(salt) { return preparationPath(this.rules, salt.cat, salt.an); }

  /** choice: A { acid, alkali } | B { acid, solid } | C { s1, s2 } -> { ok, reason, full, ionic } */
  check(salt, path, choice) {
    const need = this.pathFor(salt);
    if (path !== need.path) return { ok: false, reason: need.path === 'C' ? 'path_insoluble' : need.path === 'A' ? 'path_group1' : 'path_soluble', need };
    if (path === 'A') {
      const { acid, alkali } = choice;
      if (ACIDS[acid].an !== salt.an) return { ok: false, reason: 'wrong_acid' };
      if (ALKALIS[alkali] !== salt.cat) return { ok: false, reason: 'wrong_alkali' };
      return { ok: true, ...neutralise(acid, alkali) };
    }
    if (path === 'B') {
      const acid = choice.acid, solid = SOLIDS.find((s) => s.id === choice.solid);
      if (solid.kind === 'metal' && solid.cat === 'Cu') return { ok: false, reason: 'copper_acid' };
      if (ACIDS[acid].an !== salt.an) return { ok: false, reason: 'wrong_acid' };
      if (solid.cat !== salt.cat) return { ok: false, reason: 'wrong_solid' };
      return { ok: true, solid, ...acidSolid(acid, solid.kind, solid.cat) };
    }
    const find = (f) => SOLUTIONS.find((s) => s.formula === f);
    const a = find(choice.s1), b = find(choice.s2);
    for (const s of [a, b]) if (!solubility(this.rules, s.cat, s.an).soluble) return { ok: false, reason: 'insoluble_reactant', formula: s.formula };
    let x = a, y = b;
    if (x.cat !== salt.cat) [x, y] = [b, a];
    if (x.cat !== salt.cat || y.an !== salt.an) return { ok: false, reason: 'ions_missing' };
    return { ok: true, ...doubleDecomposition(x.cat, x.an, y.cat, y.an) };
  }
}
export { IONS };
