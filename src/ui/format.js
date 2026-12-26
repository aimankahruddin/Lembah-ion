// Formula text -> HTML with real subscripts and superscripts, or plain Unicode for exports.
const SUB = '₀₁₂₃₄₅₆₇₈₉', SUP = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹', '+': '⁺', '-': '⁻' };
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const FORMULA = /(?<![A-Za-z0-9^])((?:\d*)(?:[A-Z][a-z]?\d*|[([](?:[A-Z][a-z]?\d*|\([A-Z][A-Za-z0-9]*\)\d*)+[)\]]\d*)+(?:\.\d*H2O)?(?:\^\d*[+-])?)(\((?:s|l|g|aq)\))?/g;
const WORDS = /^(?:[A-Z]|[A-Z][a-z]|In|No|At|As|He|I|Its|Be|Pick|KSSM|SPM|KBSM|UI|LO|SP|CSV|JSON|WASD|EN|BM)$/;

/** "Al3+" and "OH-" typed in plain sentences become "Al^3+" and "OH^-". */
const carets = (s) => s.replace(/\b(Al|Fe|Pb|Cu|Zn|Mg|Ca|Ba)([23])\+/g, '$1^$2+').replace(/\b(OH|NH4|Ag|Na|H)([+-])(?=[ ,.?;:)\]]|$)/g, '$1^$2').replace(/\b(CO3|SO4)2-/g, '$1^2-').replace(/\b(NO3|Cl)-(?=[ ,.?;:)]|$)/g, '$1^-');

function walk(src, sub, sup, raw) {
  return src.replace(FORMULA, (m, f, st = '') => {
    if (!/[\d^([]/.test(f) && !st && WORDS.test(f) && !/^(Cu|Zn|Mg|Fe|Pb|Al|Ca|Na|Ag|Ba|Cl)$/.test(f)) return raw(m);
    const lead = f.match(/^\d+/)?.[0] || '';
    let rest = f.slice(lead.length), charge = '';
    const c = rest.match(/\^(\d*[+-])$/);
    if (c) { charge = c[1]; rest = rest.slice(0, c.index); }
    const [main, hyd] = rest.split('.');
    const subs = (x) => x.replace(/\d+/g, (n) => sub(n));
    return raw(lead) + subs(main) + (hyd ? raw('·') + raw(hyd.match(/^\d*/)[0]) + subs(hyd.replace(/^\d*/, '')) : '') + (charge ? sup(charge.replace('-', '\u2212')) : '') + st;
  });
}

/** Any text that may contain formulas, arrows or units. */
export function chem(text) {
  if (text == null) return '';
  let s = esc(String(text)).replace(/&lt;=&gt;/g, '\u21cc').replace(/-&gt;/g, '\u2192');
  s = s.replace(/\bdm\^-3/g, 'dm<sup>\u22123</sup>').replace(/\b([cd]m)\^3/g, '$1<sup>3</sup>').replace(/10\^(-?\d+)/g, (_, n) => `10<sup>${n.replace('-', '\u2212')}</sup>`);
  s = s.replace(/\b(M|V)([ab12])\b/g, '$1<sub>$2</sub>').replace(/M1V1/g, 'M<sub>1</sub>V<sub>1</sub>').replace(/M2V2/g, 'M<sub>2</sub>V<sub>2</sub>');
  s = carets(s).replace(/= -log/g, '= \u2212log');
  s = walk(s, (n) => `<sub>${n}</sub>`, (c) => `<sup>${c}</sup>`, (x) => x);
  return s.replace(/ x /g, ' \u00d7 ');
}

/** Unicode version, for plain text and CSV. */
export function chemText(text) {
  if (text == null) return '';
  const u = (n) => [...n].map((d) => SUB[d]).join('');
  const p = (c) => [...c.replace('\u2212', '-')].map((d) => SUP[d]).join('');
  let s = carets(String(text)).replace(/<=>/g, '\u21cc').replace(/->/g, '\u2192').replace(/dm\^-3/g, 'dm⁻³').replace(/m\^3/g, 'm³');
  return walk(s, u, p, (x) => x);
}
export const formulaText = (f) => chemText(f);
