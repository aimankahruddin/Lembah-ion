// Live EN / BM switch. UI strings live in data/locale, chemistry strings carry their own { en, ms }.
import { bus } from './bus.js';
import { chem } from '../ui/format.js';

let dict = { en: {}, ms: {} };
export const lang = { cur: 'en', ize: false };

// Optional American spelling for the English mode, e.g. neutralisation -> neutralization.
const IZE = /\b((?:re)?crystal|neutral|ion|real|organ|recogn|local|summar|memor|util|minim|maxim|oxid)(l?)is(e|ed|es|er|ing|ation|ations)\b/gi;
const spell = (s) => (lang.cur === 'en' && lang.ize ? s.replace(IZE, '$1$2iz$3').replace(/sulph/g, 'sulf').replace(/Sulph/g, 'Sulf').replace(/colour/g, 'color').replace(/Colour/g, 'Color') : s);

export function initI18n(en, ms) { dict = { en, ms }; }
export function T(key, vars) {
  let s = dict[lang.cur][key] ?? dict.en[key] ?? key;
  if (vars) for (const k in vars) s = s.replaceAll(`{${k}}`, vars[k]);
  return spell(s);
}
/** Text object { en, ms } -> current language. */
export const L = (o) => (o == null ? '' : typeof o === 'string' ? o : spell(o[lang.cur] ?? o.en ?? ''));
/** Same, with formulas set in HTML. */
export const LC = (o) => chem(L(o));
export const TC = (k, v) => chem(T(k, v));

export function setLang(l) { lang.cur = l; document.documentElement.lang = l; applyStatic(); bus.emit('lang', { lang: l }); }
export function applyStatic(root = document) {
  root.querySelectorAll('[data-t]').forEach((e) => { e.innerHTML = TC(e.dataset.t); });
  root.querySelectorAll('[data-ta]').forEach((e) => { e.setAttribute('aria-label', T(e.dataset.ta)); e.title = T(e.dataset.ta); });
}
