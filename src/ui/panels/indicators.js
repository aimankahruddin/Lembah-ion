import { T, L, LC } from '../../core/i18n.js';
import { on, fb, opt } from '../dom.js';
import { indicatorBand } from '../../chem/calc.js';
import { bus } from '../../core/bus.js';
import { sound } from '../../core/audio.js';
import { svg, tube, text, bench as table } from '../lab.js';

const CHOICES = [2, 5, 7, 9, 12];
export default {
  color: '#1f7a78',
  title: () => T('ind.title'),
  draw(el, d, ui) {
    const g = ui.g, list = g.data.indicators.indicators, ph = d.patch.pH;
    const render = () => {
      const tubes = list.map((ind, i) => { const b = indicatorBand(ind, ph), x = 80 + i * 145; return tube(x, 170, 0.72, b.color, { s: 1.25 }) + text(x, 205, L(ind.name).split(' ').slice(0, 2).join(' '), { s: 15, c: '#fffdf4' }) + text(x, 224, L(b.label), { s: 14, c: '#fffdf4' }); }).join('');
      el.innerHTML = `<div class="art">${svg(600, 236, table(600, 172) + tubes)}</div><h3>${T('ind.ask')}</h3>
        <div class="opts">${CHOICES.map((c) => opt(c, `<b>pH ${c}</b><br>${T(`ind.${c}`)}`, { cls: d.done && c === ph ? 'done' : (d.out || []).includes(c) ? 'out' : '', dis: d.done || (d.out || []).includes(c) })).join('')}</div>${d.msg || ''}
        ${d.done ? `<table class="ev"><tr><th>${T('ind.indicator')}</th><th>${T('ph.acid')}</th><th>${T('ph.neutral')}</th><th>${T('ph.alkali')}</th></tr>${list.map((i) => `<tr><td>${L(i.name)}</td>${[2, 7, 12].map((p) => { const b = indicatorBand(i, p); return `<td><i class="sw" style="display:inline-block;background:${b.color}"></i> ${L(b.label)}</td>`; }).join('')}</tr>`).join('')}</table>` : ''}`;
    };
    on(el, 'click', '[data-opt]', (b) => {
      const c = +b.dataset.opt, ok = c === ph; g.progress.record('6.2', ok, `patch_${d.patch.id}`);
      if (ok) { d.done = true; sound.play('good'); g.addEnergy(15); for (const i of list) g.progress.unlock(`ind_${i.id}`); g.progress.unlock('c_ph'); bus.emit('indicator_read', { patch: d.patch.id, ok: true }); d.msg = fb('good', T(`ind.ok_${d.patch.id}`)); } else { (d.out ||= []).push(c); sound.play('bad'); g.progress.slip('indicator_misread', `pH ${ph} read as pH ${c}`); d.msg = fb('bad', LC(g.progress.mis.indicator_misread.clue)); }
      render();
    });
    render();
  },
};
