// QA notebook (6.11): evidence from the fight, elimination marks, and the final answer.
import { T, LC } from '../../core/i18n.js';
import { chem } from '../format.js';
import { on, fb, opt, btn } from '../dom.js';
import { saltFormula } from '../../chem/equations.js';

export default {
  color: '#5b4a94',
  title: () => T('nb.title'),
  draw(el, d, ui) {
    const g = ui.g, Q = g.data.qa, B = g.fight, P = g.progress, live = B && !B.over && !B.solved;
    const render = () => {
      const c = Object.keys(Q.cations), a = Object.keys(Q.anions);
      if (!live) {
        const log = P.s.boss.log.slice(-8).reverse();
        el.innerHTML = `${fb('info', T('nb.idle'))}<h3>${T('nb.history')}</h3>${log.length ? `<table class="ev"><tr><th>${T('nb.answer')}</th><th>${T('nb.salt')}</th><th>${T('nb.result')}</th></tr>${log.map((x) => `<tr><td>${chem(x.guess)}</td><td>${chem(x.salt)}</td><td>${T(x.correct ? 'nb.right' : 'nb.wrong')}</td></tr>`).join('')}</table>` : `<p>${T('nb.none')}</p>`}<div class="acts">${btn('codex', 'nb.ref', 'main')}</div>`; return;
      }
      const cell = (k, v) => `<td>${B.evidence.has(k) ? LC(B.evidence.get(k).observation) : `<span class="no">${v || T('nb.untested')}</span>`}</td>`;
      const confirm = Object.keys(Q.confirmatory).filter((k) => B.evidence.has(k)), anions = a.filter((k) => B.evidence.has(Q.anions[k].pillar));
      const f = B.cat && B.an ? saltFormula(B.cat, B.an) : null, exists = f && !(f in Q.excluded_salts);
      el.innerHTML = `<p>${T(B.salt.soluble ? 'nb.soluble' : 'nb.dissolved')}</p>
      <table class="ev"><tr><th></th><th>${T('nb.few')}</th><th>${T('nb.excess')}</th></tr>${[['NaOH', 'NaOH(aq)'], ['NH3', 'NH3(aq)']].map(([r, t]) => `<tr><th>${chem(t)}</th>${cell(`${r}:few`)}${cell(`${r}:excess`)}</tr>`).join('')}${confirm.map((k) => `<tr><th>${chem(Q.confirmatory[k].formula)}</th><td colspan="2">${LC(B.evidence.get(k).observation)}</td></tr>`).join('')}${anions.map((k) => `<tr><th>${T('nb.testfor')} ${chem(Q.anions[k].ion)}</th><td colspan="2">${LC(B.evidence.get(Q.anions[k].pillar).observation)}</td></tr>`).join('')}</table>
      <div class="acts"><button class="btn" data-act="cross" aria-pressed="${!!d.cross}">${T(d.cross ? 'nb.crossOn' : 'nb.cross')}</button></div>
      <h3>${T('nb.cation')}</h3><div class="opts" style="grid-template-columns:repeat(auto-fill,minmax(96px,1fr))">${c.map((k) => opt(`c:${k}`, `<b>${chem(Q.cations[k].ion)}</b>`, { pressed: B.cat === k, cls: B.out.has(k) ? 'out' : '' })).join('')}</div>
      <h3>${T('nb.anion')}</h3><div class="opts" style="grid-template-columns:repeat(auto-fill,minmax(96px,1fr))">${a.map((k) => opt(`a:${k}`, `<b>${chem(Q.anions[k].ion)}</b>`, { pressed: B.an === k, cls: B.out.has(k) ? 'out' : '' })).join('')}</div>
      ${d.msg || ''}<div class="acts"><button class="btn main" data-act="submit" ${exists ? '' : 'disabled'}>${T('nb.submit')} ${f ? chem(f) : ''}</button></div>${f && !exists ? fb('info', T('nb.excluded')) : ''}`;
    };
    on(el, 'click', '[data-act=codex]', () => ui.show('codex', { tab: '6.11' }));
    on(el, 'click', '[data-act=cross]', () => { d.cross = !d.cross; render(); });
    on(el, 'click', '[data-opt]', (b) => { const [k, v] = b.dataset.opt.split(':'); if (d.cross) { if (B.out.has(v)) B.out.delete(v); else B.out.add(v); } else if (k === 'c') B.cat = v; else B.an = v; render(); });
    on(el, 'click', '[data-act=submit]', () => { ui.close(); g.submitSalt(B.cat, B.an); });
    render();
  },
};
