import { T } from '../../core/i18n.js';
import { chem } from '../format.js';
import { on, fb, btn, dl } from '../dom.js';
import { GATE } from './bench.js';
import { conc } from '../../learn/questions.js';
import { bus } from '../../core/bus.js';
import { sound } from '../../core/audio.js';
import { svg, volumetric, bench as table, text } from '../lab.js';

export default {
  slim: true, color: '#2c62a8',
  title: () => T('gate.title'),
  draw(el, d, ui) {
    const g = ui.g, P = g.progress, f = P.s.bag.flask, open = P.s.world.gate;
    el.innerHTML = `<div class="art">${svg(560, 210, table(560, 196) + volumetric(280, 196, f ? 1 : 0, '#cfeaf2', { s: 0.85 }) + (f ? text(280, 178, `${conc(f.M)} M`, { s: 15 }) : ''))}</div>
      ${open ? fb('good', T('gate.opened')) : `<p>${chem(T('gate.need', { V: GATE.V, M: conc(GATE.M), f: GATE.solute }))}</p>${dl([[T('gate.flask'), f ? chem(`${f.V} cm^3, ${conc(f.M)} mol dm^-3 ${f.solute}(aq)`) : T('gate.empty')]])}${d.msg || ''}<div class="acts">${f ? btn('pour', 'gate.pour', 'main') : btn('close', 'ui.close', 'main')}</div>`}`;
    on(el, 'click', '[data-act=close]', () => ui.close());
    on(el, 'click', '[data-act=pour]', () => {
      if (Math.abs(f.M - GATE.M) < 1e-6) { P.s.world.gate = true; P.record('6.6', true, 'gate'); bus.emit('gate', {}); g.openGate(true); sound.play('unlock'); } else { P.record('6.6', false); sound.play('bad'); d.msg = fb('bad', chem(T('gate.wrong', { got: conc(f.M), M: conc(GATE.M) }))); }
      ui.draw();
    });
  },
};
