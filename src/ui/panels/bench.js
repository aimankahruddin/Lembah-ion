// Dilution bench (6.6): make a standard solution from a solid, then dilute it for the Molarity Gate.
import { T } from '../../core/i18n.js';
import { chem } from '../format.js';
import { on, fb, btn, opt, dl, dots, hold, pick, shuffle } from '../dom.js';
import { massForSolution, molarMass, dilutionV1, dilutedM, round } from '../../chem/calc.js';
import { parseNumber, conc, relMasses } from '../../learn/questions.js';
import { bus } from '../../core/bus.js';
import { sound } from '../../core/audio.js';
import { svg, balance, beaker, volumetric, bench as table, text } from '../lab.js';

export const GATE = { M: 0.2, V: 100, solute: 'Na2CO3' };
const ORDER = ['dissolve', 'transfer', 'rinse', 'fill', 'drop', 'invert'];
const Mr = molarMass(GATE.solute), BLUE = '#bfe3ee';
const has = (g) => g.progress.s.bag.flask;

function art(d, g) {
  const s = d.s, k = d.step, w = 420, base = 250;
  if (d.mode === 'dilute') return svg(w, 270, table(w, base) + volumetric(120, base, 0.94, '#9fd0e6', { s: 1.05 }) + text(120, base - 24, `${conc(has(g)?.M ?? 0)}`, { s: 20 }) + text(210, base - 90, '→', { s: 36 }) + volumetric(310, base, d.made ? 1 : 0.1, d.made ? '#d6edf3' : '#9fd0e6', { s: 0.86 }) + (d.made ? text(310, base - 20, conc(d.made), { s: 18 }) : ''));
  if (k === 0) return svg(w, 270, table(w, base) + balance(210, base, d.massOk ? `${d.mass.toFixed(2)} g` : '0.00 g', d.massOk ? 1 : 0, { s: 1.7 }));
  const n = d.done?.length || 0;
  return svg(w, 270, table(w, base) + (n < 3 ? beaker(110, base, n ? 0.45 : 0.1, n ? BLUE : '#f4f4ef', { s: 1.25 }) : '') + volumetric(290, base, n < 2 ? 0 : n === 2 ? 0.4 : n === 3 ? 0.55 : d.fill ?? 0.9, BLUE, { s: 1.2 }) + (k === 2 && n < 5 ? text(258, base - 168, T('bench.mark'), { a: 'end', s: 13, c: '#a3271f' }) : ''));
}

export default {
  color: '#1f7a78',
  title: () => T('bench.title'),
  tabs: (ui) => [['std', T('bench.tab1')], ['dil', T('bench.tab2')]],
  draw(el, d, ui) {
    const g = ui.g, P = g.progress;
    d.mode = ui.tab === 'dil' ? 'dilute' : 'std';
    if (!d.s) { d.s = { M: pick([0.5, 0.8, 1]), V: 250 }; d.step = 0; d.msg = ''; d.val = ''; }
    const target = round(massForSolution(d.s.M, d.s.V, Mr), 2);
    const std = () => {
      const s = d.s; let right = '';
      if (d.step === 0) right = `<h3>${chem(T('bench.goal', { V: s.V, M: conc(s.M), f: GATE.solute }))}</h3>${dl([[T('calc.ram'), relMasses(GATE.solute)]])}<div class="f"><label>${T('bench.mass')}<input type="text" inputmode="decimal" id="ans" autocomplete="off" value="${d.val}"></label><span class="unit">g</span></div>${d.msg}<div class="acts">${btn('mass', 'bench.weigh', 'main')}</div>`;
      else if (d.step === 1) right = `<h3>${T('bench.order')}</h3><div class="opts" style="grid-template-columns:1fr">${d.shuf.map((id) => opt(id, chem(T(`bench.${id}`)), { cls: d.done.includes(id) ? 'done' : '', dis: d.done.includes(id) })).join('')}</div>${d.msg}`;
      else if (d.step === 2) right = `<h3>${T('bench.top')}</h3><p>${T('bench.topHow')}</p><div class="acts"><button class="btn main" data-hold="pour">${T('bench.pour')}</button><button class="btn" data-hold="drop">${T('bench.dropper')}</button></div>${d.msg}<div class="acts">${btn('stop', 'bench.stop', 'main')}</div>`;
      else right = `${fb('good', chem(T('bench.done', { V: s.V, M: conc(s.M), f: GATE.solute })))}<p class="eq"><small>${T('calc.working')}</small>${chem(`n = ${conc(s.M)} x ${s.V} / 1000 = ${conc(s.M * s.V / 1000)} mol`)}<br>${chem(`m = ${conc(s.M * s.V / 1000)} x ${Mr} = ${target} g`)}</p><p>${T('bench.gm', { g: round(s.M * Mr, 1) })}</p><div class="acts">${btn('todil', 'bench.toDilute', 'main')}${btn('again', 'ui.again')}</div>`;
      el.innerHTML = `${dots(3, d.step)}<div class="two"><div class="art">${art(d, g)}</div><div class="col">${right}</div></div>`;
    };
    const dil = () => {
      const f = has(g);
      if (!f || f.M <= GATE.M) { el.innerHTML = `<div class="two"><div class="art">${svg(420, 270, table(420, 250) + volumetric(210, 250, f ? 1 : 0, '#d6edf3', { s: 1.1 }))}</div><div class="col">${f ? fb('good', chem(T('bench.ready', { V: f.V, M: conc(f.M) }))) : fb('info', T('bench.needStock'))}<div class="acts">${btn('tostd', 'bench.tab1', 'main')}</div></div></div>`; return; }
      el.innerHTML = `<div class="two"><div class="art">${art(d, g)}</div><div class="col"><h3>${chem(T('bench.dilGoal', { V: GATE.V, M: conc(GATE.M) }))}</h3>${dl([[T('bench.stock'), chem(`${conc(f.M)} mol dm^-3 ${f.solute}(aq)`)], [T('bench.volFlask'), chem(`${GATE.V} cm^3`)]])}<p class="eq"><small>${T('calc.formulae')}</small>${chem('M1V1 = M2V2')}</p><div class="f"><label>${chem(T('bench.v1'))}<input type="text" inputmode="decimal" id="ans" autocomplete="off" value="${d.v1 ?? ''}"></label><span class="unit">${chem('cm^3')}</span></div>${d.dmsg || ''}<div class="acts">${btn('dilute', 'bench.dilute', 'main')}</div></div></div>`;
    };
    const render = () => { if (d.mode === 'dilute') dil(); else std(); el.querySelector('#ans')?.focus({ preventScroll: true }); };

    const weigh = () => {
      const v = parseNumber(el.querySelector('#ans').value), s = d.s; d.val = el.querySelector('#ans').value; if (Number.isNaN(v)) { d.msg = fb('info', T('calc.number')); return render(); }
      if (Math.abs(v - target) <= target * 0.01) { d.mass = target; d.massOk = true; P.record('6.6', true, 'mass'); sound.play('good'); d.step = 1; d.shuf = shuffle(ORDER.filter((x) => x !== 'drop' && x !== 'invert')); d.done = []; d.msg = fb('good', T('bench.massOk', { m: target.toFixed(2) })); render(); return; }
      const close = (x) => Math.abs(v - x) <= Math.abs(x) * 0.02; P.record('6.6', false); sound.play('bad');
      if (close(s.M * s.V * Mr)) { P.slip('volume_unit', `mass ${v} g for ${s.V} cm^3`); d.msg = fb('bad', T('bench.err1000')); } else if (close(s.M * Mr)) { P.slip('volume_unit', `mass ${v} g for ${s.V} cm^3`); d.msg = fb('bad', chem(T('bench.errVol', { V: s.V }))); } else d.msg = fb('bad', T('bench.errMass'));
      render();
    };
    const order = (id) => {
      const need = ORDER[d.done.length];
      if (id === need) { d.done.push(id); sound.play('water'); d.msg = fb('good', T(`bench.${id}Why`)); if (d.done.length === 4) { P.record('6.6', true, 'procedure'); d.step = 2; d.fill = 0.9; d.msg = ''; } } else { P.record('6.6', false); sound.play('bad'); d.msg = fb('bad', T(`bench.${need}Hint`)); }
      render();
    };
    on(el, 'click', '[data-act=mass]', weigh);
    on(el, 'click', '[data-opt]', (b) => order(b.dataset.opt));
    on(el, 'click', '[data-act=again]', () => { d.s = null; ui.draw(); });
    on(el, 'click', '[data-act=todil]', () => { ui.tab = 'dil'; ui.draw(); });
    on(el, 'click', '[data-act=tostd]', () => { ui.tab = 'std'; d.s = null; ui.draw(); });
    on(el, 'click', '[data-act=stop]', () => {
      if (d.fill > 1.012) { P.slip('calibration_mark', T('bench.over')); P.record('6.6', false); sound.play('bad'); d.fill = 0.9; d.msg = fb('bad', T('bench.over')); return render(); }
      if (d.fill < 0.99) { d.msg = fb('info', T('bench.under')); return render(); }
      P.record('6.6', true, 'standard'); P.unlock('c_standard'); P.unlock('c_concentration'); P.s.bag.flask = { M: d.s.M, V: d.s.V, solute: GATE.solute }; bus.emit('standard', { ok: true }); sound.play('good'); g.addEnergy(30); d.step = 3; render();
    });
    on(el, 'click', '[data-act=dilute]', () => {
      const f = has(g), inp = el.querySelector('#ans').value, v = parseNumber(inp); d.v1 = inp; if (Number.isNaN(v) || v <= 0) { d.dmsg = fb('info', T('calc.number')); return render(); }
      const need = dilutionV1(f.M, GATE.M, GATE.V); if (v > GATE.V) { P.record('6.6', false); P.slip('dilution_moles', `V1 = ${v} cm^3`); sound.play('bad'); d.dmsg = fb('bad', chem(T('bench.tooBig', { V: GATE.V }))); return render(); }
      d.made = round(dilutedM(f.M, v, GATE.V), 3); sound.play('water');
      if (Math.abs(v - need) <= need * 0.01) { P.record('6.6', true, 'dilution'); P.unlock('c_dilution'); P.s.bag.flask = { M: GATE.M, V: GATE.V, solute: GATE.solute }; bus.emit('dilution', { ok: true }); sound.play('good'); g.addEnergy(30); d.dmsg = ''; } else { P.record('6.6', false); P.slip('dilution_moles', `V1 = ${v} cm^3`); sound.play('bad'); d.dmsg = fb('bad', chem(T('bench.wrongM', { got: conc(d.made), M: conc(GATE.M) }))); }
      render();
    });
    on(el, 'keydown', '#ans', (b, e) => { if (e.key === 'Enter') el.querySelector('[data-act=mass],[data-act=dilute]').click(); });
    const redraw = () => { el.querySelector('.art').innerHTML = art(d, g); };
    const end = hold(el, '[data-hold]', (dt, b) => { d.fill = Math.min(1.1, d.fill + (b.dataset.hold === 'pour' ? 0.05 : 0.0105) * dt * (b.dataset.hold === 'pour' ? 1 : 1.4)); redraw(); return d.fill < 1.1; });
    render(); return end;
  },
};
