// pH Tablet (shrine) and Molarity Obelisk: one calculation at a time, with worked answers.
import { T, L, LC } from '../../core/i18n.js';
import { chem } from '../format.js';
import { on, fb, btn, opt, dl } from '../dom.js';
import { makeQuestion, markQuestion, relMasses, STATIONS } from '../../learn/questions.js';
import { bus } from '../../core/bus.js';
import { sound } from '../../core/audio.js';
import { svg, conical, bench as table, text, burette, stand } from '../lab.js';
import { solutionPH, indicatorBand } from '../../chem/calc.js';

function art(q, g) {
  const f = q.vars.f, R = g.data.reagents[f], U = g.data.indicators.indicators.find((i) => i.id === 'universal');
  const col = R && q.type.includes('ph') && q.solved ? indicatorBand(U, solutionPH(R, +q.vars.M || 0.01)).color : '#cfe9f3';
  return svg(320, 230, `${table(320, 200)}${stand(248, 200, 176)}${burette(248, 178, 0.7, '#dcebf0', { s: 0.8 })}${conical(120, 200, 0.62, col, { s: 1.35 })}${f ? text(120, 178, f.replace(/\d/g, (d) => '₀₁₂₃₄₅₆₇₈₉'[d]), { s: 20 }) : ''}`);
}
export default {
  color: '#2c62a8',
  title: (d) => T(`calc.${d.station}`),
  draw(el, d, ui) {
    const g = ui.g;
    const next = () => { const list = STATIONS[d.station]; d.i = ((d.i ?? (g.progress.s.calcAt?.[d.station] || 0) - 1) + 1) % list.length; (g.progress.s.calcAt ||= {})[d.station] = d.i; d.q = makeQuestion(list[d.i]); d.tries = 0; d.msg = ''; d.val = ''; };
    if (!d.q) next();
    const render = () => {
      const q = d.q, v = Object.fromEntries(Object.entries(q.vars).map(([k, x]) => [k, chem(String(x))]));
      const formula = d.station === 'shrine' ? ['pH = -log [H^+]', 'pH + pOH = 14'] : ['n = MV / 1000', 'mol dm^-3 = g dm^-3 / Mr'];
      el.innerHTML = `<div class="two"><div class="col"><div class="art">${art(q, g)}</div>${q.ar ? dl([[T('calc.ram'), relMasses(q.ar)]]) : ''}<p class="eq"><small>${T('calc.formulae')}</small>${formula.map(chem).join('<br>')}</p></div>
        <div class="col"><h3>${chem(T(`q.${q.kind}`, q.vars))}</h3>
        ${q.options ? `<div class="opts">${q.options.map((o) => opt(o, `<b>${chem(`${o}(aq)`)}</b><br>${L(g.data.reagents[o].name)}`, { pressed: d.val === o, dis: q.done })).join('')}</div>` : `<div class="f"><label>${T('calc.answer')}<input type="text" inputmode="decimal" autocomplete="off" id="ans" value="${d.val}" ${q.done ? 'disabled' : ''}></label><span class="unit">${chem(q.unit)}</span></div>`}
        ${d.msg}${q.done ? `<div class="eq"><small>${T('calc.working')}</small>${q.work.map(chem).join('<br>')}</div>` : ''}
        <div class="acts">${q.done ? btn('next', 'calc.next', 'main') : q.options ? '' : btn('check', 'ui.check', 'main')}</div></div></div>`;
      el.querySelector(q.done ? '[data-act=next]' : '#ans')?.focus({ preventScroll: true });
    };
    const mark = (val) => {
      const q = d.q, r = markQuestion(q, val); d.val = val; if (r.blank) { d.msg = fb('info', T('calc.number')); return render(); }
      if (r.ok) { q.done = q.solved = true; g.progress.record(q.sub, true, `calc_${q.type}`); g.progress.unlock({ '6.2': 'c_ph', '6.3': q.type === 'strength' ? 'c_strength' : 'c_basicity', '6.5': 'c_concentration' }[q.sub]); bus.emit('calc', { station: d.station, ok: true, n: q.type }); g.addEnergy(20); sound.play('good'); d.msg = fb('good', T(q.options ? `fb.${q.kind}` : 'fb.right')); } else {
        d.tries++; g.progress.record(q.sub, false); if (r.slip) g.progress.slip(r.slip, T(`q.${q.kind}`, q.vars)); sound.play('bad');
        const clue = r.slip && g.progress.mis[r.slip];
        if (d.tries >= 2 || q.options) { q.done = true; d.msg = fb('bad', `${T('fb.reveal')} ${clue ? LC(clue.clue) : ''}`); } else d.msg = fb('bad', `${T('fb.again')} ${clue ? LC(clue.clue) : T('fb.checkunit')}`);
      }
      render();
    };
    on(el, 'click', '[data-act=next]', () => { next(); render(); });
    on(el, 'click', '[data-act=check]', () => mark(el.querySelector('#ans').value));
    on(el, 'click', '[data-opt]', (b) => mark(b.dataset.opt));
    on(el, 'keydown', '#ans', (b, e) => { if (e.key === 'Enter') mark(b.value); });
    render();
  },
};
