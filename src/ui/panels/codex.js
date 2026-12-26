// SPM Lab Codex: every entry shows equation, ionic equation, observation wording and one takeaway.
import { T, L, LC } from '../../core/i18n.js';
import { chem } from '../format.js';
import { on, eqBox, note } from '../dom.js';
import { SUBTOPICS } from '../../learn/codex.js';

export default {
  bare: true, color: '#1f7a78',
  title: (d, ui) => { const P = ui.g.progress; return `${T('ui.codex')}<small>${T('cx.count', { n: Object.keys(P.s.codex).length, t: P.codex.entries.length })}</small>`; },
  tabs: () => SUBTOPICS.map((s) => [s, s]),
  draw(el, d, ui) {
    const P = ui.g.progress, sub = ui.tab, list = P.codex.entries.filter((e) => e.subs.includes(sub)), got = (e) => P.s.codex[e.id];
    if (!list.some((e) => e.id === d.id)) d.id = (list.find(got) || {}).id;
    const render = () => {
      const groups = [...new Set(list.map((e) => e.group))], e = P.codex.byId[d.id], u = e && got(e);
      el.innerHTML = `<nav aria-label="${T(`sub.${sub}`)}">${groups.map((k) => `<h3>${T(`cx.${k}`)}</h3>${list.filter((x) => x.group === k).map((x) => (got(x) ? `<button data-id="${x.id}" aria-current="${x.id === d.id}">${x.hex ? `<i class="sw" style="background:${x.hex}"></i>` : ''}<span>${LC(x.title)}</span></button>` : `<button class="lock" disabled><span>${T('cx.locked')}</span></button>`)).join('')}`).join('')}</nav>
      <article tabindex="0">${e && u ? `<h2>${LC(e.title)}</h2>${eqBox(u.eq || e.equation, u.ionic || e.ionic)}${e.formulas ? `<p class="eq"><small>${T('calc.formulae')}</small>${e.formulas.map(chem).join('<br>')}</p>` : ''}${e.none ? `<p class="eq">${T('rx.none')}</p>` : ''}${e.bands ? `<div class="bands">${[2, 7, 12].map((p) => { const b = e.bands.find((x) => p < x.below); return `<span style="background:${b.color}"><em>pH ${p}<br>${L(b.label)}</em></span>`; }).join('')}</div>` : ''}<p class="kv"><b>${T('cx.obs')}</b>${LC(e.observation)}</p><p class="take"><b>${T('cx.take')}</b> ${LC(e.takeaway)}</p>${note(e.note)}` : `<h2>${T(`sub.${sub}`)}</h2><p>${T('cx.empty')}</p><p>${chem(T(`cx.how.${sub}`))}</p>`}</article>`;
    };
    on(el, 'click', '[data-id]', (b) => { d.id = b.dataset.id; const n = el.querySelector('nav').scrollTop; render(); el.querySelector('nav').scrollTop = n; if (innerWidth < 860) el.querySelector('article').scrollIntoView(); });
    render();
  },
};
