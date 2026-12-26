// Gas tests (6.10). Test first, name second.
import { T, L, LC } from '../../core/i18n.js';
import { chem } from '../format.js';
import { on, fb, opt, btn } from '../dom.js';
import { bus } from '../../core/bus.js';
import { sound } from '../../core/audio.js';
import { svg, tube, paper, splinter, bench as table, bubbles } from '../lab.js';

const TINT = { NO2: '#b5652c', Cl2: '#cfe06a' };
function art(d, s, data) {
  const t = d.last, r = t && data.qa.gas_tests[t].results[s.gas], x = 170, y = 226; let tool = '', liquid = 0, col = '#dfeef2', ppt = null;
  if (t === 'limewater') { liquid = 0.45; col = r ? '#eef1ee' : '#dff0f5'; ppt = r ? '#ffffff' : null; } else if (t === 'acidified_kmno4') { liquid = 0.45; col = r?.positive ? '#eef4f6' : r ? '#c79ad8' : '#9a3fb8'; } else if (t === 'glowing_splinter') tool = splinter(x, y - 118, r?.positive ? 'flame' : r ? 'out' : 'glow', { s: 0.9 }); else if (t === 'burning_splinter') tool = splinter(x, y - 118, r && s.gas === 'CO2' ? 'out' : 'flame', { s: 0.9 }); else if (t === 'moist_red_litmus') tool = paper(x, y - 60, s.gas === 'NH3' ? '#3f6fd8' : s.gas === 'Cl2' ? '#ffffff' : '#e46a62', { s: 1.1 }); else if (t === 'moist_blue_litmus') tool = paper(x, y - 60, s.gas === 'Cl2' ? '#ffffff' : ['NO2', 'HCl', 'SO2'].includes(s.gas) ? '#e0453e' : s.gas === 'CO2' ? '#b06fa8' : '#3f6fd8', { s: 1.1 }); else if (t === 'conc_ammonia_rod') tool = `<path d="M${x} ${y - 120}v-70" stroke="#a9c6d2" stroke-width="8" stroke-linecap="round"/>${r ? bubbles(x, y - 100, 14, 90, 60, '#ffffff') : ''}`;
  return svg(340, 250, `${table(340, 226)}${tube(x, y, liquid, col, { s: 1.6, gas: TINT[s.gas] || '#eef6f8', ppt })}${tool}${r?.positive && t === 'burning_splinter' ? `<text x="238" y="86" font-size="34" font-weight="700" fill="#c5551c">pop</text>` : ''}`);
}
export default {
  color: '#8a4b2a',
  title: () => T('gas.title'),
  tabs: (ui) => (ui.data.samples.length > 1 ? ui.data.samples.map((s, i) => [String(i), T('gas.sample', { n: i + 1 })]) : null),
  draw(el, d, ui) {
    const g = ui.g, Q = g.data.qa, P = g.progress, s = d.samples[+ui.tab || 0]; s.done ??= []; const look = L(Q.gases[s.gas].look);
    d.last = s.done.at(-1) || null;
    const render = () => {
      el.innerHTML = `<div class="two"><div class="col"><div class="art">${art(d, s, g.data)}</div><p><b>${T('gas.look')}</b> ${look}.</p>${d.from ? `<p>${chem(T('gas.from', { f: d.from }))}</p>` : ''}</div><div class="col"><h3>${T('gas.test')}</h3><div class="opts">${Object.keys(Q.gas_tests).map((k) => opt(`t:${k}`, L(Q.gas_tests[k].name), { pressed: d.last === k, cls: s.done.includes(k) && d.last !== k ? 'done' : '', dis: s.named })).join('')}</div>
      ${s.done.length ? `<table class="ev">${s.done.map((k) => { const r = Q.gas_tests[k].results[s.gas]; return `<tr><td>${L(Q.gas_tests[k].name)}</td><td>${LC(r?.observation || Q.no_change)}</td></tr>`; }).join('')}</table>` : ''}
      <h3>${T('gas.name')}</h3><div class="opts" style="grid-template-columns:repeat(auto-fill,minmax(118px,1fr))">${Object.keys(Q.gases).map((k) => opt(`g:${k}`, `<b>${chem(k)}</b><br>${L(Q.gases[k].name)}`, { dis: !s.done.length || s.named, cls: s.named && k === s.gas ? 'done' : '' })).join('')}</div>${s.msg || (s.done.length ? '' : `<p>${T('gas.first')}</p>`)}${s.named ? `<div class="acts">${btn('close', 'ui.close', 'main')}</div>` : ''}</div></div>`;
    };
    on(el, 'click', '[data-act=close]', () => ui.close());
    on(el, 'click', '[data-opt]', (b) => {
      const [k, v] = b.dataset.opt.split(':');
      if (k === 't') { d.last = v; if (!s.done.includes(v)) s.done.push(v); s.msg = ''; const r = Q.gas_tests[v].results[s.gas]; sound.play(v === 'burning_splinter' && r?.positive ? 'pop' : v.includes('splinter') ? 'heat' : 'water'); return render(); }
      const proof = s.done.some((x) => Q.gas_tests[x].results[s.gas]?.positive);
      if (v === s.gas && !proof) s.msg = fb('info', T('gas.prove')); else if (v === s.gas) { s.named = true; P.record('6.10', true, `gas_${v}`); P.unlock(`gas_${v}`); bus.emit('gas_tested', { gas: v, ok: true }); sound.play('good'); g.addEnergy(20); const eq = Q.gas_tests[Q.gases[v].test].results[v].equation; s.msg = fb('good', `${T('gas.right', { g: L(Q.gases[v].name) })}${eq ? `<br>${chem(eq)}` : ''}`); } else { P.record('6.10', false); P.slip('gas_test_mixup', `${s.gas} named as ${v}`); sound.play('bad'); s.msg = fb('bad', LC(P.mis.gas_test_mixup.clue)); }
      render();
    });
    render();
  },
};
