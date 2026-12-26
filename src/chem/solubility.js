import { saltFormula } from './equations.js';

/** Reads solubility_rules.json. Returns { soluble, rule }. */
export function solubility(rules, cat, an) {
  for (const r of rules.rules) {
    if (!(r.cations?.includes(cat) || r.anions?.includes(an))) continue;
    const hit = r.except.some(([c, a]) => c === cat && a === an);
    return { soluble: hit ? !r.soluble : r.soluble, rule: r };
  }
  return { soluble: false, rule: null };
}

/** Which KSSM method prepares this salt: A titration, B acid + excess solid, C double decomposition. */
export function preparationPath(rules, cat, an) {
  const s = solubility(rules, cat, an);
  if (!s.soluble) return { path: 'C', ...s };
  return { path: ['Na', 'K', 'NH4'].includes(cat) ? 'A' : 'B', ...s };
}

export const saltColour = (rules, formula) => rules.colours[formula.split('.')[0]] || rules.colours.default;
export const nameOf = (cat, an) => saltFormula(cat, an);
