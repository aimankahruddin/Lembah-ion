// Builds balanced equations from ion charges, so any valid pair of reactants works, not just listed ones.
import { gcd, lcm } from './calc.js';

export const IONS = {
  Na: { f: 'Na', z: 1 }, K: { f: 'K', z: 1 }, NH4: { f: 'NH4', z: 1, poly: true },
  Mg: { f: 'Mg', z: 2 }, Ca: { f: 'Ca', z: 2 }, Ba: { f: 'Ba', z: 2 }, Al: { f: 'Al', z: 3 },
  Zn: { f: 'Zn', z: 2 }, Fe2: { f: 'Fe', z: 2 }, Fe3: { f: 'Fe', z: 3 }, Pb: { f: 'Pb', z: 2 },
  Cu: { f: 'Cu', z: 2 }, Ag: { f: 'Ag', z: 1 },
  Cl: { f: 'Cl', z: -1 }, NO3: { f: 'NO3', z: -1, poly: true }, SO4: { f: 'SO4', z: -2, poly: true },
  CO3: { f: 'CO3', z: -2, poly: true }, I: { f: 'I', z: -1 }, OH: { f: 'OH', z: -1, poly: true },
  CrO4: { f: 'CrO4', z: -2, poly: true }, CH3COO: { f: 'CH3COO', z: -1, poly: true, front: true },
};

export const ionText = (id) => {
  const { f, z } = IONS[id];
  const n = Math.abs(z);
  return `${f}^${n > 1 ? n : ''}${z > 0 ? '+' : '-'}`;
};

/** Subscripts of cation and anion in the neutral salt. */
export function ratio(cat, an) {
  const zc = IONS[cat].z, za = -IONS[an].z;
  const g = gcd(zc, za);
  return [za / g, zc / g];
}

export function saltFormula(cat, an) {
  const [nc, na] = ratio(cat, an);
  const part = (id, n) => {
    const { f, poly } = IONS[id];
    return n === 1 ? f : poly ? `(${f})${n}` : `${f}${n}`;
  };
  return IONS[an].front ? part(an, na) + part(cat, nc) : part(cat, nc) + part(an, na);
}

const k = (n) => (n === 1 ? '' : n);

export const ACIDS = {
  HCl: { an: 'Cl', b: 1 }, HNO3: { an: 'NO3', b: 1 }, H2SO4: { an: 'SO4', b: 2 }, CH3COOH: { an: 'CH3COO', b: 1, weak: true },
};
export const ALKALIS = { NaOH: 'Na', KOH: 'K', NH3: 'NH4' };

/** Acid + alkali. */
export function neutralise(acid, alkali) {
  const A = ACIDS[acid], cat = ALKALIS[alkali];
  const salt = saltFormula(cat, A.an);
  const n = A.b;
  const water = alkali === 'NH3' ? '' : ` + ${k(n)}H2O(l)`;
  let ionic = 'H^+(aq) + OH^-(aq) -> H2O(l)';
  if (alkali === 'NH3') ionic = A.weak ? 'CH3COOH(aq) + NH3(aq) -> CH3COO^-(aq) + NH4^+(aq)' : 'H^+(aq) + NH3(aq) -> NH4^+(aq)';
  else if (A.weak) ionic = 'CH3COOH(aq) + OH^-(aq) -> CH3COO^-(aq) + H2O(l)';
  return { full: `${acid}(aq) + ${k(n)}${alkali}(aq) -> ${salt}(aq)${water}`, ionic, a: 1, b: n };
}

/** Acid + metal / oxide / hydroxide / carbonate. cat = ion formed, e.g. Fe -> Fe2. saltState lets CaSO4 come out solid. */
export function acidSolid(acid, kind, cat, saltState = 'aq') {
  const A = ACIDS[acid], z = IONS[cat].z, M = IONS[cat].f;
  const [nc, na] = ratio(cat, A.an);
  const salt = saltFormula(cat, A.an);
  const ion = ionText(cat);
  let nSalt = 1, nSolid = nc, solid, extra, ionicSolid, ionicExtra;
  let nAcid = na;
  if (kind === 'metal') {
    solid = M;
    const h = nAcid * A.b; // H atoms
    const s = h % 2 ? 2 : 1;
    nSalt *= s; nSolid *= s; nAcid *= s;
    extra = `${k((h * s) / 2)}H2(g)`;
  } else {
    const an = { oxide: 'O', hydroxide: 'OH', carbonate: 'CO3' }[kind];
    if (kind === 'oxide') {
      const metals = z % 2 ? 2 : 1, ox = z % 2 ? z : z / 2;
      solid = `${M}${metals > 1 ? metals : ''}O${ox > 1 ? ox : ''}`;
      const s = nSolid % metals ? metals : 1;
      nSalt *= s; nAcid *= s; nSolid = (nSolid * s) / metals;
      extra = `${k(nSolid * ox)}H2O(l)`;
    } else {
      solid = saltFormula(cat, an);
      const [mc, ma] = ratio(cat, an);
      const s = nSolid % mc ? mc : 1;
      nSalt *= s; nAcid *= s; nSolid = (nSolid * s) / mc;
      extra = kind === 'hydroxide' ? `${k(nSolid * ma)}H2O(l)` : `${k(nSolid * ma)}CO2(g) + ${k(nSolid * ma)}H2O(l)`;
    }
  }
  const full = `${k(nAcid)}${acid}(aq) + ${k(nSolid)}${solid}(s) -> ${k(nSalt)}${salt}(${saltState}) + ${extra}`;

  // ionic equation per formula unit of solid
  let hNeeded, prod, ions = 1, solidN = 1;
  if (kind === 'metal') {
    const s = z % 2 ? 2 : 1;
    solidN = s; hNeeded = z * s; ions = s; prod = `${k((z * s) / 2)}H2(g)`;
  } else if (kind === 'oxide') {
    ions = z % 2 ? 2 : 1; hNeeded = z * ions; prod = `${k(hNeeded / 2)}H2O(l)`;
  } else {
    const [mc, ma] = ratio(cat, { hydroxide: 'OH', carbonate: 'CO3' }[kind]);
    ions = mc; hNeeded = kind === 'carbonate' ? 2 * ma : ma;
    prod = kind === 'carbonate' ? `${k(ma)}CO2(g) + ${k(ma)}H2O(l)` : `${k(ma)}H2O(l)`;
  }
  const H = A.weak ? `${k(hNeeded)}CH3COOH(aq)` : `${k(hNeeded)}H^+(aq)`;
  const left = `${k(solidN)}${solid}(s) + ${H}`;
  let ionic;
  if (saltState === 's') {
    const anN = (hNeeded / A.b);
    ionic = `${left} + ${k(anN)}${ionText(A.an)}(aq) -> ${salt}(s) + ${prod}`;
  } else ionic = `${left} -> ${k(ions)}${ion}(aq)${A.weak ? ` + ${k(hNeeded)}CH3COO^-(aq)` : ''} + ${prod}`;
  return { full, ionic, nAcid, nSolid };
}

/** Alkali (NaOH / KOH / NH3) + soluble salt of a metal ion -> hydroxide precipitate. */
export function hydroxide(alkali, cat, an) {
  const z = IONS[cat].z, H = saltFormula(cat, 'OH');
  const [nc, na] = ratio(cat, an);
  const salt = saltFormula(cat, an);
  const spect = ALKALIS[alkali];
  const [sc, sa] = ratio(spect, an);
  let n = 1;
  while ((nc * n * z) % sc || (na * n) % sa) n++;
  const base = nc * n * z;
  const by = `${k(base / sc)}${saltFormula(spect, an)}(aq)`;
  if (alkali === 'NH3') {
    return {
      full: `${k(n)}${salt}(aq) + ${base}NH3(aq) + ${base}H2O(l) -> ${k(nc * n)}${H}(s) + ${by}`,
      ionic: `${ionText(cat)}(aq) + ${z}NH3(aq) + ${z}H2O(l) -> ${H}(s) + ${z}NH4^+(aq)`,
    };
  }
  return {
    full: `${k(n)}${salt}(aq) + ${base}${alkali}(aq) -> ${k(nc * n)}${H}(s) + ${by}`,
    ionic: `${ionText(cat)}(aq) + ${z}OH^-(aq) -> ${H}(s)`,
  };
}

/** c1a1 + c2a2 -> c1a2(s) + c2a1 */
export function doubleDecomposition(c1, a1, c2, a2) {
  const z = (i) => Math.abs(IONS[i].z);
  // Let the precipitate use L units of charge.
  const L = lcm(lcm(z(c1), z(a1)), lcm(z(c2), z(a2)));
  const n = (c, a) => L / lcm(z(c), z(a));
  let co = [n(c1, a1), n(c2, a2), n(c1, a2), n(c2, a1)];
  const g = co.reduce(gcd);
  co = co.map((x) => x / g);
  const [pc, pa] = ratio(c1, a2);
  return {
    full: `${k(co[0])}${saltFormula(c1, a1)}(aq) + ${k(co[1])}${saltFormula(c2, a2)}(aq) -> ${k(co[2])}${saltFormula(c1, a2)}(s) + ${k(co[3])}${saltFormula(c2, a1)}(aq)`,
    ionic: `${k(pc)}${ionText(c1)}(aq) + ${k(pa)}${ionText(a2)}(aq) -> ${saltFormula(c1, a2)}(s)`,
  };
}
