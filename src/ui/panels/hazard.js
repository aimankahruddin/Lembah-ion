// Neutralisation hazards (6.7). The pool keeps every volume you add, so overshooting flips it.
import { T } from '../../core/i18n.js';
import { chem } from '../format.js';
import { on, fb, btn, opt, dl, eqBox, pick } from '../dom.js';
import { mixPH, indicatorBand } from '../../chem/calc.js';
import { neutralise } from '../../chem/equations.js';
import { parseNumber, conc, dp } from '../../learn/questions.js';
import { bus } from '../../core/bus.js';
import { sound } from '../../core/audio.js';
import { svg, conical, bench as table, burette, stand, text } from '../lab.js';

const B = { HCl: 1, H2SO4: 2, NaOH: 1 };
const deal = (id) => (id === 'spill'
  ? { pool: { r: 'H2SO4', M: pick([0.05, 0.1, 0.2]), V: pick([20, 25, 40, 50]) }, tanks: [{ r: 'NaOH', M: pick([0.2, 0.25, 0.4, 0.5]) }] }
  : { pool: { r: 'NaOH', M: pick([0.1, 0.2, 0.4]), V: pick([20, 25, 30, 50]) }, tanks: [{ r: 'HCl', M: pick([0.2, 0.25, 0.5]) }, { r: 'H2SO4', M: pick([0.1, 0.2, 0.25]) }] });

/** Total acid and alkali, folded into one equivalent monoprotic acid and alkali. */
function status(d) {
  let nA = 0, nB = 0, V = d.pool.V; const add = (r, M, v) => { if (r === 'NaOH') nB += M * v; else nA += B[r] * M * v; }; add(d.pool.r, d.pool.M, d.pool.V);
  for (const a of d.added) { add(a.r, a.M, a.V); V += a.V; }
  return { ...mixPH({ basicity: 1, M: nA / V, V: V * 1000 }, { basicity: 1, M: nB / V, V: V * 1000 }), nA, nB, V };
}
// mixPH doubles the volume because both parts are given as V, so correct the pH by log 2.
function pHof(d) { const s = status(d); return s.excess === 'none' ? 7 : s.excess === 'acid' ? Math.max(0, s.pH - 0.301) : Math.min(14, s.pH + 0.301); }

const acidOf = (d) => (d.pool.r !== 'NaOH' ? d.pool.r : d.added.find((a) => a.r !== 'NaOH')?.r);

export default {
  color: '#8d3f2b',
  title: (d) => T(`haz.${d.id}`),
  draw(el, d, ui) {
    const g = ui.g, P = g.progress;
    if (!d.pool) { Object.assign(d, g.hazardState[d.id] ||= { ...deal(d.id), added: [], tank: 0, msg: '', val: '' }); }
    const keep = () => { const { pool, tanks, added, tank, msg, val, done } = d; g.hazardState[d.id] = { pool, tanks, added, tank, msg, val, done }; };
    const tanks = () => { const t = [...d.tanks]; const s = status(d); if (s.excess !== 'none' && d.added.length) { const flipped = (s.excess === 'acid') !== (d.pool.r !== 'NaOH'); if (flipped) return [{ r: d.pool.r, M: d.pool.M }]; } return t; };
    const render = () => {
      const ph = pHof(d), U = g.data.indicators.indicators.find((i) => i.id === 'universal'), col = indicatorBand(U, ph).color, ts = tanks(), t = ts[Math.min(d.tank, ts.length - 1)], s = status(d);
      const e = neutralise(acidOf(d) || 'HCl', 'NaOH');
      el.innerHTML = `<div class="two"><div class="col"><div class="art">${svg(360, 264, `${table(360, 238)}${stand(262, 238, 214)}${burette(262, 200, 0.75, '#dcebf0', { s: 0.86, open: d.pouring })}${conical(130, 238, Math.min(0.95, 0.4 + (s.V - d.pool.V) / (s.V * 1.6)), col, { s: 1.6 })}${text(130, 216, `pH ${ph.toFixed(1)}`, { s: 21, c: ph > 3 && ph < 8 ? '#1f2a29' : '#ffffff' })}`)}</div>${dl([[T('haz.pool'), chem(`${d.pool.V} dm^3, ${conc(d.pool.M)} mol dm^-3 ${d.pool.r}(aq)`)], ...d.added.map((a) => [T('haz.added'), chem(`${dp(a.V, 3)} dm^3, ${conc(a.M)} mol dm^-3 ${a.r}(aq)`)])])}</div>
      <div class="col">${d.done ? `${fb('good', T('haz.clean'))}${eqBox(e.full, e.ionic)}<p class="eq"><small>${T('calc.working')}</small>${d.work}</p><div class="acts">${btn('close', 'ui.close', 'main')}${btn('new', 'haz.new')}</div>` : `<h3>${T(s.excess === 'acid' ? 'haz.isAcid' : 'haz.isAlkali')}</h3><p>${T(`haz.${d.id}Goal`)}</p><p class="eq"><small>${T('calc.formulae')}</small>M<sub>a</sub>V<sub>a</sub> / M<sub>b</sub>V<sub>b</sub> = a / b</p><div class="opts">${ts.map((x, i) => opt(i, chem(`${conc(x.M)} mol dm^-3 ${x.r}(aq)`), { pressed: i === Math.min(d.tank, ts.length - 1) })).join('')}</div><div class="f"><label>${T('haz.volume')}<input type="text" inputmode="decimal" id="ans" autocomplete="off" value="${d.val}"></label><span class="unit">${chem('dm^3')}</span></div>${d.msg}<div class="acts">${btn('add', 'haz.pump', 'main')}${d.added.length ? btn('reset', 'haz.reset') : ''}</div>`}</div></div><p class="fb info">${T('ui.simplified')} ${chem(T('haz.simple'))}</p>`;
      el.querySelector('#ans')?.focus({ preventScroll: true });
    };
    const need = (t) => { const s = status(d), diff = Math.abs(s.nA - s.nB); return diff / (B[t.r] * t.M); };
    on(el, 'click', '[data-opt]', (b) => { d.tank = +b.dataset.opt; d.val = el.querySelector('#ans').value; render(); });
    on(el, 'click', '[data-act=close]', () => ui.close());
    on(el, 'click', '[data-act=reset]', () => { d.added = []; d.msg = ''; d.val = ''; g.applyHazard(d.id, pHof(d)); keep(); render(); });
    on(el, 'click', '[data-act=new]', () => { Object.assign(d, deal(d.id), { added: [], tank: 0, msg: '', val: '', done: false }); g.applyHazard(d.id, pHof(d)); keep(); render(); });
    on(el, 'keydown', '#ans', (b, e) => { if (e.key === 'Enter') el.querySelector('[data-act=add]').click(); });
    on(el, 'click', '[data-act=add]', () => {
      const inp = el.querySelector('#ans').value, v = parseNumber(inp); d.val = inp; if (!(v > 0)) { d.msg = fb('info', T('calc.number')); return render(); }
      const ts = tanks(), t = ts[Math.min(d.tank, ts.length - 1)], want = need(t), before = status(d), first = !d.added.length;
      let vol = v; if (Math.abs(v - want) <= Math.max(0.006 * want, 0.005)) vol = want; // rounding in the answer is fine
      d.added.push({ r: t.r, M: t.M, V: vol }); const s = status(d), ph = pHof(d); g.applyHazard(d.id, ph); sound.play(s.excess === 'none' ? 'good' : 'water'); d.val = '';
      if (s.excess === 'none') {
        const acid = acidOf(d), e = neutralise(acid, 'NaOH'); d.done = true; P.record('6.7', true, d.id); P.unlock('c_titration'); P.unlock('c_daily_neut'); g.chemEvent(`neut_${acid}_NaOH`, { subtopic_id: '6.7' }); g.addEnergy(40); bus.emit('hazard', { id: d.id, result: 'neutral' });
        const [Ma, Va, Mb, Vb] = d.pool.r === 'NaOH' ? [t.M, d.added[0].V, d.pool.M, d.pool.V] : [d.pool.M, d.pool.V, t.M, d.added[0].V];
        d.work = d.added.length === 1 ? chem(`${conc(Ma)} x ${dp(Va, 3)} / (${conc(Mb)} x ${dp(Vb, 3)}) = ${e.a} / ${e.b}`) : chem(`n(H^+) = n(OH^-) = ${dp(s.nA, 3)} mol`);
      } else {
        const crossed = before.excess !== s.excess, dip = first && (d.pool.r === 'H2SO4' || t.r === 'H2SO4'), ratio1 = first && Math.abs(v - (d.pool.M * d.pool.V) / t.M) < 0.02 * v;
        P.record('6.7', false); bus.emit('hazard', { id: d.id, result: crossed ? 'over' : 'under' });
        if (dip && ratio1) { P.slip('diprotic_ignored', `${dp(v, 2)} dm^3 ${t.r} for ${d.pool.r}`); d.msg = fb('bad', chem(T(crossed ? 'haz.dipOver' : 'haz.dipUnder'))); } else if (crossed) { P.slip('overshoot', `${dp(v, 2)} dm^3, pH ${ph.toFixed(1)}`); d.msg = fb('bad', chem(T(s.excess === 'alkali' ? 'haz.overAlkali' : 'haz.overAcid', { pH: ph.toFixed(1) }))); } else d.msg = fb('info', chem(T(s.excess === 'acid' ? 'haz.underAcid' : 'haz.underAlkali', { pH: ph.toFixed(1) })));
        if (crossed) { sound.play('bad'); g.fizz(d.id, s.excess); }
      }
      keep(); render();
    });
    render();
  },
};
