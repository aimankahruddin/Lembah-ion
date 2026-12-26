// Pure chemistry maths. No DOM, no three.js: runs in the browser and in Node tests.

/** Relative atomic masses used in SPM papers. */
export const AR = {
  H: 1, C: 12, N: 14, O: 16, Na: 23, Mg: 24, Al: 27, S: 32, Cl: 35.5, K: 39, Ca: 40,
  Cr: 52, Fe: 56, Cu: 64, Zn: 65, Br: 80, Ag: 108, I: 127, Ba: 137, Hg: 201, Pb: 207, Mn: 55,
};

/** "Zn(OH)2", "Cu^2+", "CuSO4.5H2O", "[Ag(NH3)2]^+" -> { atoms, charge } */
export function parseFormula(input) {
  let s = input.trim();
  let charge = 0;
  const c = s.match(/\^(\d*)([+-])$/);
  if (c) {
    charge = (c[1] ? +c[1] : 1) * (c[2] === '+' ? 1 : -1);
    s = s.slice(0, c.index);
  }
  const atoms = {};
  if (s === 'e') return { atoms, charge };
  for (const part of s.split('.')) {
    const lead = part.match(/^(\d+)(?=[A-Z([])/);
    const mult = lead ? +lead[1] : 1;
    const body = lead ? part.slice(lead[1].length) : part;
    let i = 0;
    const num = () => {
      let d = '';
      while (i < body.length && /\d/.test(body[i])) d += body[i++];
      return d ? +d : 1;
    };
    const group = (close) => {
      const out = {};
      while (i < body.length && body[i] !== close) {
        if (body[i] === '(' || body[i] === '[') {
          const end = body[i] === '(' ? ')' : ']';
          i++;
          const inner = group(end);
          i++;
          const n = num();
          for (const k in inner) out[k] = (out[k] || 0) + inner[k] * n;
        } else {
          const m = body.slice(i).match(/^[A-Z][a-z]?/);
          if (!m) throw new Error(`Bad formula "${input}" at ${i}`);
          i += m[0].length;
          out[m[0]] = (out[m[0]] || 0) + num();
        }
      }
      return out;
    };
    const g = group('');
    for (const k in g) atoms[k] = (atoms[k] || 0) + g[k] * mult;
  }
  return { atoms, charge };
}

export function molarMass(formula) {
  const { atoms } = parseFormula(formula);
  let m = 0;
  for (const k in atoms) {
    if (!(k in AR)) throw new Error(`No relative atomic mass for ${k}`);
    m += AR[k] * atoms[k];
  }
  return Math.round(m * 100) / 100;
}

const TERM = /^(\d*)\s*(.+?)(?:\((s|l|g|aq)\))?$/;

/** "2HCl(aq) + Zn(s) -> ZnCl2(aq) + H2(g)" -> { left, right, reversible } */
export function parseEquation(eq) {
  const reversible = eq.includes('<=>');
  const [l, r] = eq.split(reversible ? '<=>' : '->');
  if (r === undefined) throw new Error(`No arrow in "${eq}"`);
  const side = (t) => t.trim().split(/\s\+\s/).map((x) => {
    const m = x.trim().match(TERM);
    return { coef: m[1] ? +m[1] : 1, formula: m[2], state: m[3] || null };
  });
  return { left: side(l), right: side(r), reversible };
}

export function checkBalance(eq) {
  const p = parseEquation(eq);
  const total = (side) => {
    const t = { charge: 0 };
    for (const { coef, formula } of side) {
      const f = parseFormula(formula);
      t.charge += f.charge * coef;
      for (const k in f.atoms) t[k] = (t[k] || 0) + f.atoms[k] * coef;
    }
    return t;
  };
  const left = total(p.left), right = total(p.right);
  const keys = new Set([...Object.keys(left), ...Object.keys(right)]);
  const ok = [...keys].every((k) => (left[k] || 0) === (right[k] || 0));
  return { ok, left, right };
}

/* ---------- 6.2 pH ---------- */
export const pHfromH = (h) => -Math.log10(h);
export const pOHfromOH = (oh) => -Math.log10(oh);
export const pHfromPOH = (poh) => 14 - poh;
export const HfromPH = (ph) => 10 ** -ph;

/* ---------- 6.3 strength ---------- */
/** Concentration of H+ (acid) or OH- (alkali) in mol dm^-3 for a solution of molarity M. */
export function ionConcentration(reagent, M) {
  if (reagent.strength === 'strong') return M * reagent.basicity;
  const K = reagent.K; // Ka or Kb: x^2 / (M - x) = K
  return (-K + Math.sqrt(K * K + 4 * K * M)) / 2;
}

export function solutionPH(reagent, M) {
  if (!(M > 0)) return 7;
  const c = ionConcentration(reagent, M);
  if (c < 1e-7) return 7;
  const p = -Math.log10(c);
  return clampPH(reagent.class === 'acid' ? p : 14 - p);
}

export const clampPH = (p) => Math.min(14, Math.max(0, p));

/* ---------- 6.5 / 6.6 concentration ---------- */
export const gramToMolar = (gPerDm3, Mr) => gPerDm3 / Mr;
export const molarToGram = (M, Mr) => M * Mr;
export const moles = (M, Vcm3) => (M * Vcm3) / 1000;
export const massForSolution = (M, Vcm3, Mr) => (M * Vcm3 * Mr) / 1000;
export const molarityFromMass = (mass, Mr, Vcm3) => (mass / Mr) / (Vcm3 / 1000);
export const dilutionV1 = (M1, M2, V2) => (M2 * V2) / M1;
export const dilutedM = (M1, V1, V2) => (M1 * V1) / V2;

/* ---------- 6.7 neutralisation: MaVa / MbVb = a / b ---------- */
export const titreVb = ({ Ma, Va, Mb, a, b }) => (b * Ma * Va) / (a * Mb);
export const titreVa = ({ Mb, Vb, Ma, a, b }) => (a * Mb * Vb) / (b * Ma);

/**
 * pH after mixing a strong acid with a strong alkali.
 * acid / alkali = { basicity, M, V } with V in cm^3.
 */
export function mixPH(acid, alkali) {
  const nH = moles(acid.M, acid.V) * acid.basicity;
  const nOH = moles(alkali.M, alkali.V) * alkali.basicity;
  const V = (acid.V + alkali.V) / 1000;
  const diff = nH - nOH;
  const tol = 0.004 * Math.max(nH, nOH);
  if (V === 0 || Math.abs(diff) <= tol) return { pH: 7, excess: 'none', nH, nOH };
  if (diff > 0) return { pH: Math.min(7, clampPH(pHfromH(diff / V))), excess: 'acid', nH, nOH };
  return { pH: Math.max(7, clampPH(14 + Math.log10(-diff / V))), excess: 'alkali', nH, nOH };
}

/* ---------- 6.2 indicators ---------- */
/** indicator = entry in indicators.json; returns the band that covers this pH. */
export function indicatorBand(indicator, pH) {
  return indicator.bands.find((b) => pH < b.below) || indicator.bands[indicator.bands.length - 1];
}

export const gcd = (a, b) => (b ? gcd(b, a % b) : a);
export const lcm = (a, b) => (a * b) / gcd(a, b);
export const round = (x, dp = 2) => Math.round(x * 10 ** dp) / 10 ** dp;
