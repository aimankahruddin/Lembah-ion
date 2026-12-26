import { T, TC, L } from '../../core/i18n.js';
import { chem } from '../format.js';
export default {
  slim: true, color: '#a8621a',
  title: () => T('lan.title'),
  draw(el, d, ui) {
    const R = ui.g.data.reagents;
    el.innerHTML = `<p>${TC('lan.body')}</p><table class="ev"><tr><th>${T('lan.acid')}</th><th>${T('lan.ionise')}</th></tr>${[['HCl', 'HCl(aq) -> H^+(aq) + Cl^-(aq)'], ['HNO3', 'HNO3(aq) -> H^+(aq) + NO3^-(aq)'], ['H2SO4', 'H2SO4(aq) -> 2H^+(aq) + SO4^2-(aq)'], ['CH3COOH', 'CH3COOH(aq) <=> CH3COO^-(aq) + H^+(aq)']].map(([a, e]) => `<tr><td>${L(R[a].name)}<br>${chem(`${a}(aq)`)}</td><td>${chem(e)}</td></tr>`).join('')}</table><p class="fb info">${TC('lan.how')}</p>`;
  },
};
