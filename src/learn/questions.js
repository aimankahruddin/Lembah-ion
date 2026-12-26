// Calculation questions for the pH Tablet (6.2, 6.3) and the Molarity Obelisk (6.5). Pure functions, so they can be tested.
import { AR, molarMass, pHfromH, HfromPH, massForSolution, round } from '../chem/calc.js';

const pick = (rng, a) => a[Math.floor(rng() * a.length)];
export const dp = (x, n) => Number(x.toFixed(n)).toString();
/** Neat text for a concentration: 0.0005, 0.02, 1.5 */
export const conc = (x) => (x !== 0 && Math.abs(x) < 1e-4 ? sci(x) : dp(x, 5));
export function sci(x) { const e = Math.floor(Math.log10(x) + 1e-9), m = round(x / 10 ** e, 2); return `${m === 1 ? '' : `${m} x `}10^${e}`; }

/** Accepts 0.01, 1e-2, 10^-2, 1 x 10^-2, 1.5x10^-3 and a comma as the decimal point. */
export function parseNumber(text) {
  const s = String(text).trim().toLowerCase().replace(/\s+/g, '').replace(/\u2212/g, '-').replace(',', '.').replace(/[×*]/g, 'x');
  if (!s) return NaN;
  let m = s.match(/^(?:([\d.]+)x)?10\^\(?(-?\d+)\)?$/); if (m) return (m[1] ? +m[1] : 1) * 10 ** +m[2];
  m = s.match(/^([\d.]+)\/([\d.]+)$/); if (m) return +m[1] / +m[2];
  return /^-?[\d.]+(e-?\d+)?$/.test(s) ? +s : NaN;
}

const AC = { HCl: 1, HNO3: 1 }, AL = ['NaOH', 'KOH'];
const Q = {
  // 6.2: [H+] -> pH
  h_ph(r) { const acid = pick(r, Object.keys(AC)), M = pick(r, [0.1, 0.01, 0.001, 0.02, 0.05, 0.002]), a = pHfromH(M); return { sub: '6.2', vars: { f: acid, M: conc(M) }, answer: a, tol: 0.06, unit: '', traps: [[14 - a, 'ph_poh_swap'], [-a, 'ph_direction']], work: [`${acid}(aq) -> H^+(aq) + ${acid === 'HCl' ? 'Cl' : 'NO3'}^-(aq)`, `[H^+] = ${conc(M)} mol dm^-3`, `pH = -log ${conc(M)} = ${dp(a, 2)}`] }; },
  // 6.2: [OH-] -> pOH -> pH
  oh_ph(r) { const b = pick(r, AL), M = pick(r, [0.1, 0.01, 0.001, 0.02, 0.05, 0.2]), p = pHfromH(M); return { sub: '6.2', vars: { f: b, M: conc(M) }, answer: 14 - p, tol: 0.06, unit: '', traps: [[p, 'ph_poh_swap']], work: [`[OH^-] = ${conc(M)} mol dm^-3`, `pOH = -log ${conc(M)} = ${dp(p, 2)}`, `pH = 14 - ${dp(p, 2)} = ${dp(14 - p, 2)}`] }; },
  // 6.2: pH -> [H+]
  ph_h(r) { const p = pick(r, [1, 2, 3, 4, 5]), a = HfromPH(p); return { sub: '6.2', vars: { p }, answer: a, tol: a * 0.06, unit: 'mol dm^-3', traps: [[HfromPH(14 - p), 'ph_poh_swap'], [10 ** p, 'ph_direction']], work: ['pH = -log [H^+]', `[H^+] = 10^${-p} mol dm^-3`, ...(p < 5 ? [`= ${dp(a, p)} mol dm^-3`] : [])] }; },
  // 6.2: pH of a strong alkali -> molarity
  ph_moh(r) { const b = pick(r, AL), p = pick(r, [11, 12, 13]), a = 10 ** (p - 14); return { sub: '6.2', vars: { f: b, p }, answer: a, tol: a * 0.06, unit: 'mol dm^-3', traps: [[10 ** -p, 'ph_poh_swap']], work: [`pOH = 14 - ${p} = ${14 - p}`, `[OH^-] = 10^${p - 14} mol dm^-3`, `= ${dp(a, 3)} mol dm^-3`] }; },
  // 6.3: diprotic acid
  h2so4_ph(r) { const M = pick(r, [0.05, 0.005, 0.0005, 0.01, 0.02]), a = pHfromH(2 * M); return { sub: '6.3', vars: { M: conc(M) }, answer: a, tol: 0.06, unit: '', traps: [[pHfromH(M), 'diprotic_ignored'], [14 - a, 'ph_poh_swap']], work: ['H2SO4(aq) -> 2H^+(aq) + SO4^2-(aq)', `[H^+] = 2 x ${conc(M)} = ${conc(2 * M)} mol dm^-3`, `pH = -log ${conc(2 * M)} = ${dp(a, 2)}`] }; },
  // 6.3: strong or weak at the same concentration
  strength(r) { const M = pick(r, [0.1, 0.5, 1]), acid = r() < 0.5; const o = acid ? ['HCl', 'CH3COOH'] : ['NH3', 'NaOH']; if (r() < 0.5) o.reverse(); return { sub: '6.3', kind: acid ? 'strength_acid' : 'strength_alkali', vars: { M: conc(M) }, options: o, answer: acid ? 'HCl' : 'CH3COOH', ...(acid ? {} : { answer: 'NaOH' }), slip: 'weak_means_dilute', work: acid ? ['HCl(aq) -> H^+(aq) + Cl^-(aq)', 'CH3COOH(aq) <=> CH3COO^-(aq) + H^+(aq)'] : ['NaOH(aq) -> Na^+(aq) + OH^-(aq)', 'NH3(aq) + H2O(l) <=> NH4^+(aq) + OH^-(aq)'] }; },
  // 6.5
  g_m(r) { const f = pick(r, ['NaOH', 'KOH', 'HNO3', 'H2SO4', 'Na2CO3', 'CuSO4', 'HCl']), Mr = molarMass(f), M = pick(r, [0.1, 0.2, 0.25, 0.5, 2]), g = round(M * Mr, 2); return { sub: '6.5', vars: { f, g }, ar: f, answer: M, tol: M * 0.02, unit: 'mol dm^-3', traps: [[g * Mr, 'unit_conversion'], [Mr / g, 'unit_conversion']], work: [mrLine(f), `${g} / ${Mr} = ${dp(M, 3)} mol dm^-3`] }; },
  m_g(r) { const f = pick(r, ['NaOH', 'KOH', 'HNO3', 'H2SO4', 'Na2CO3', 'CuSO4', 'HCl']), Mr = molarMass(f), M = pick(r, [0.1, 0.2, 0.25, 0.5, 2]), g = round(M * Mr, 2); return { sub: '6.5', vars: { f, M: conc(M) }, ar: f, answer: g, tol: g * 0.02, unit: 'g dm^-3', traps: [[M / Mr, 'unit_conversion'], [Mr / M, 'unit_conversion']], work: [mrLine(f), `${conc(M)} x ${Mr} = ${g} g dm^-3`] }; },
  mass_vol(r) { const f = pick(r, ['NaOH', 'KOH', 'Na2CO3', 'CuSO4']), Mr = molarMass(f), M = pick(r, [0.1, 0.2, 0.5, 1]), V = pick(r, [100, 200, 250, 500]), m = round(massForSolution(M, V, Mr), 2); return { sub: '6.5', vars: { f, m, V }, ar: f, answer: M, tol: M * 0.02, unit: 'mol dm^-3', traps: [[m / Mr / V, 'volume_unit'], [m / Mr, 'volume_unit'], [m / (V / 1000), 'unit_conversion']], work: [mrLine(f), `n = ${m} / ${Mr} = ${dp(m / Mr, 4)} mol`, `V = ${V} / 1000 = ${V / 1000} dm^3`, `M = ${dp(m / Mr, 4)} / ${V / 1000} = ${dp(M, 3)} mol dm^-3`] }; },
  n_mv(r) { const f = pick(r, ['HCl', 'NaOH', 'H2SO4', 'KOH']), M = pick(r, [0.1, 0.2, 0.5, 2]), V = pick(r, [25, 50, 100, 250]), n = (M * V) / 1000; return { sub: '6.5', vars: { f, M: conc(M), V }, answer: n, tol: n * 0.02, unit: 'mol', traps: [[M * V, 'volume_unit'], [M / V, 'volume_unit']], work: ['n = MV / 1000', `n = ${conc(M)} x ${V} / 1000 = ${dp(n, 4)} mol`] }; },
};
export const STATIONS = { shrine: ['h_ph', 'oh_ph', 'h2so4_ph', 'ph_h', 'strength', 'ph_moh'], obelisk: ['g_m', 'm_g', 'mass_vol', 'n_mv'] };

export const relMasses = (f) => [...new Set(f.match(/[A-Z][a-z]?/g))].map((e) => `${e} = ${AR[e]}`).join(', ');
function mrLine(f) { const parts = [...f.matchAll(/([A-Z][a-z]?)(\d*)/g)].map(([, e, n]) => (n ? `${n}(${AR[e]})` : AR[e])); return `Mr ${f} = ${parts.join(' + ')} = ${molarMass(f)}`; }

export function makeQuestion(type, rng = Math.random) { return { type, kind: type, ...Q[type](rng) }; }
/** -> { ok, slip } */
export function markQuestion(q, input) {
  if (q.options) return { ok: input === q.answer, slip: input === q.answer ? null : q.slip };
  const v = typeof input === 'number' ? input : parseNumber(input);
  if (Number.isNaN(v)) return { ok: false, blank: true };
  if (Math.abs(v - q.answer) <= q.tol + 1e-12) return { ok: true };
  const t = q.traps?.find(([x]) => Math.abs(v - x) <= Math.max(Math.abs(x) * 0.02, q.unit ? 0 : 0.06));
  return { ok: false, slip: t?.[1] || null };
}
