// The Salt Forge (6.9): choose a salt, a method, the reactants, then the steps in order.
import { T, L, LC } from '../../core/i18n.js';
import { chem } from '../format.js';
import { on, fb, btn, opt, dots, eqBox, hold, shuffle } from '../dom.js';
import { FORGE_SALTS, SOLIDS, SOLUTIONS, PROCEDURES } from '../../chem/forge.js';
import { solubility, saltColour } from '../../chem/solubility.js';
import { bus } from '../../core/bus.js';
import { sound } from '../../core/audio.js';
import { svg, conical, burette, stand, bench as table, beaker, dish, tripod, burner, funnel, text, bubbles } from '../lab.js';

const TRAPS = { A: ['with_indicator', 'heat_dry'], B: ['add_limited', 'heat_dry'], C: ['evaporate', 'add_excess'] };
const SLIP = { path_insoluble: 'wrong_salt_method', path_group1: 'wrong_salt_method', path_soluble: 'wrong_salt_method', copper_acid: 'cu_dilute_acid', insoluble_reactant: 'insoluble_reactant' };
const SOLN = { Cu: '#69aef0', Fe2: '#cfe8c4', CrO4: '#f5d33c' };

function scene(d, rules) {
  const W = 420, b = 270, S = d.salt, hex = S ? saltColour(rules, S.formula).hex : '#ffffff', sol = S ? SOLN[S.cat] || '#dcebf0' : '#dcebf0', n = d.done?.length ?? 0, now = d.done?.at(-1); let x = '';
  if (d.step < 3) x = S ? dish(210, b, 0, '#fff', { s: 2.2, crystals: 9, hex }) : beaker(210, b, 0.4, '#dcebf0', { s: 1.7 });
  else if (d.path === 'A') { if (!n || now === 'titrate' && d.titr) x = titrArt(d, b); else if (now === 'titrate' || now === 'repeat_no_indicator') x = conical(210, b, 0.6, now === 'titrate' ? (d.meth ? '#f4a04a' : '#f3f8f8') : '#dcebf0', { s: 1.9 }) + text(210, b - 30, now === 'titrate' ? '' : T('forge.pure'), { s: 13 }); }
  if (d.step >= 3 && !x) {
    if (now === 'add_excess' || (d.path === 'B' && !n)) x = beaker(210, b, 0.55, n ? sol : '#dcebf0', { s: 1.9, ppt: n ? SOLIDC[d.choice.solid] || '#eee' : null }) + (n ? bubbles(210, b - 26, 8, 60, 50) : '');
    else if (now === 'filter_excess') x = funnel(210, b - 112, SOLIDC[d.choice.solid] || '#eee', { s: 1.2 }) + beaker(210, b, 0.4, sol, { s: 1.3 });
    else if (now === 'evaporate') x = tripod(210, b, { s: 1.15 }) + burner(210, b, true, { s: 1.1 }) + dish(210, b - 116, 0.7, sol, { s: 1.4 }) + bubbles(210, b - 160, 9, 80, 60);
    else if (now === 'cool') x = dish(210, b, 0.5, sol, { s: 2.2, crystals: 7, hex });
    else if (now === 'filter_dry' || now === 'dry') x = dish(210, b, 0, '#fff', { s: 2.2, crystals: 13, hex });
    else if (now === 'mix') x = beaker(210, b, 0.6, '#dcebf0', { s: 1.9, ppt: hex });
    else if (now === 'filter_ppt' || now === 'wash') x = funnel(210, b - 112, hex, { s: 1.2 }) + beaker(210, b, 0.35, '#e6eff2', { s: 1.3 }) + (now === 'wash' ? '<path d="M210 40v40" stroke="#58b8dc" stroke-width="5" stroke-dasharray="7 5"/>' : '');
    else if (d.path === 'C') x = beaker(130, b, 0.5, SOLN.x || '#dcebf0', { s: 1.4 }) + beaker(290, b, 0.5, d.choice.s2?.includes('CrO4') || d.choice.s1?.includes('CrO4') ? SOLN.CrO4 : '#dcebf0', { s: 1.4 });
  }
  return svg(W, 300, table(W, b) + x);
}
const SOLIDC = { Mg: '#cfd5da', Zn: '#a9b4c2', Cu: '#d07a45', CuO: '#2b2b30', CuCO3: '#4ba877', PbO: '#f0c92f' };
function titrArt(d, b) {
  const t = d.titr || { v: 0, end: 20 }, over = t.v - t.end, pink = d.meth ? ['#f6dc4e', '#f4a04a', '#e2402f'] : ['#f0368f', '#f9b9d6', '#f7fbfb'];
  const col = over < -0.6 ? pink[0] : over < 0 ? (Math.sin(performance.now() / 90) > 0 ? pink[1] : pink[0]) : d.meth ? (over < 0.3 ? pink[1] : pink[2]) : pink[2];
  return stand(270, b, 252) + burette(270, b - 86, Math.max(0, 1 - t.v / 50), '#dcebf0', { s: 0.88, open: t.open }) + conical(270, b, 0.35 + t.v / 90, col, { s: 0.88 }) + text(118, 88, `${t.v.toFixed(2)}`, { s: 34 }) + `<text x="118" y="112" text-anchor="middle" font-size="15" font-weight="600" fill="#1f2a29">cm³</text>` + text(118, 142, T('forge.reading'), { s: 14 });
}

export default {
  color: '#a34a24',
  title: () => T('forge.title'),
  draw(el, d, ui) {
    const g = ui.g, P = g.progress, F = g.forge, rules = g.data.solubility; d.step ??= 0; d.choice ??= {};
    const made = P.s.bag.salts;
    const wrong = (reason, vars = {}) => { const id = SLIP[reason]; P.record('6.9', false); if (id) P.slip(id, `${d.salt.formula}${vars.f ? `: ${vars.f}` : ''}`); sound.play('bad'); d.msg = fb('bad', chem(T(`forge.err_${reason}`, vars))); render(); };
    const render = () => {
      let r = '';
      if (d.step === 0) r = `<h3>${T('forge.pick')}</h3><div class="opts">${FORGE_SALTS.map((s) => opt(s.formula, `<i style="background:${saltColour(rules, s.formula).hex}"></i><b>${chem(s.formula)}</b>`, { cls: made[s.formula] ? 'done' : '' })).join('')}</div><p>${T('forge.pickHint')}</p>`;
      else if (d.step === 1) r = `<h3>${chem(T('forge.method', { f: d.salt.formula }))}</h3><div class="opts" style="grid-template-columns:1fr">${['A', 'B', 'C'].map((p) => opt(p, `<b>${T(`forge.${p}`)}</b><br>${T(`forge.${p}when`)}`)).join('')}</div>`;
      else if (d.step === 2) {
        const c = d.choice, R = g.data.reagents, acid = `<p><b>${T('forge.acid')}</b></p><div class="opts">${['HCl', 'HNO3', 'H2SO4'].map((a) => opt(`acid:${a}`, `${chem(`${a}(aq)`)}<br>${L(R[a].name)}`, { pressed: c.acid === a })).join('')}</div>`;
        if (d.path === 'A') r = `${acid}<p><b>${T('forge.alkali')}</b></p><div class="opts">${['NaOH', 'KOH', 'NH3'].map((a) => opt(`alkali:${a}`, `${chem(`${a}(aq)`)}<br>${L(R[a].name)}`, { pressed: c.alkali === a })).join('')}</div>`;
        else if (d.path === 'B') r = `${acid}<p><b>${T('forge.solid')}</b></p><div class="opts">${SOLIDS.map((s) => opt(`solid:${s.id}`, chem(`${s.id}(s)`), { pressed: c.solid === s.id })).join('')}</div>`;
        else r = `<p><b>${T('forge.two')}</b></p><div class="opts">${SOLUTIONS.map((s) => opt(`sol:${s.formula}`, `${chem(s.formula)}`, { pressed: c.s1 === s.formula || c.s2 === s.formula })).join('')}</div>`;
        r = `<h3>${chem(T('forge.reactants', { f: d.salt.formula }))}</h3>${r}<div class="acts">${btn('mix', 'forge.use', 'main')}</div>`;
      } else if (d.step === 3) {
        const titr = d.path === 'A' && !d.done.length;
        r = titr ? `<h3>${T('forge.titrate')}</h3><p>${T(d.meth ? 'forge.titrateMO' : 'forge.titratePP')}</p><div class="acts"><button class="btn main" data-hold="run">${T('forge.run')}</button><button class="btn" data-hold="drop">${T('forge.drop')}</button></div><div class="acts">${btn('end', 'forge.endpoint', 'main')}</div>` : `<h3>${T('forge.next')}</h3><div class="opts" style="grid-template-columns:1fr">${d.pool.map((s) => opt(`step:${s}`, chem(T(`forge.s_${s}`)), { cls: d.done.includes(s) ? 'done' : '', dis: d.done.includes(s) })).join('')}</div>`;
      } else r = `${fb('good', chem(T('forge.made', { f: d.salt.formula })))}${eqBox(d.res.full, d.res.ionic)}<p>${LC(d.rule.text)}</p>${d.res.solid?.kind ? `<p>${T('forge.excessWhy')}</p>` : ''}<div class="acts">${btn('again', 'forge.another', 'main')}${btn('close', 'ui.close')}</div>`;
      el.innerHTML = `${dots(5, d.step)}<div class="two"><div class="art">${scene(d, rules)}</div><div class="col">${r}${d.msg || ''}</div></div>`;
      if (d.msg && d.step < 4) el.querySelector('.col .fb')?.scrollIntoView({ block: 'nearest' });
    };
    const finish = () => {
      d.step = 4; d.msg = ''; const f = d.salt.formula; made[f] = (made[f] || 0) + 1; d.rule = solubility(rules, d.salt.cat, d.salt.an).rule; P.record('6.9', true, `path${d.path}`);
      P.unlock(`salt_${f}`, { eq: d.res.full, ionic: d.res.ionic }); P.unlock('c_methods'); P.unlock('c_crystal'); sound.play('unlock'); g.addEnergy(40); g.saltEvent(d.salt, d.res, d.path); bus.emit('salt_made', { path: d.path, formula: f });
    };
    on(el, 'click', '[data-opt]', (b) => {
      const v = b.dataset.opt; d.msg = ''; sound.play('ui');
      if (d.step === 0) { d.salt = FORGE_SALTS.find((s) => s.formula === v); d.step = 1; } else if (d.step === 1) { const need = F.pathFor(d.salt); if (need.path !== v) return wrong(need.path === 'C' ? 'path_insoluble' : need.path === 'A' ? 'path_group1' : 'path_soluble'); d.path = v; d.step = 2; d.choice = {}; } else if (d.step === 2) {
        const [k, id] = [v.slice(0, v.indexOf(':')), v.slice(v.indexOf(':') + 1)], c = d.choice;
        if (k !== 'sol') c[k] = id; else if (c.s1 === id) { c.s1 = c.s2; c.s2 = null; } else if (c.s2 === id) c.s2 = null; else if (!c.s1) c.s1 = id; else c.s2 = id;
      } else {
        const s = v.slice(5), need = PROCEDURES[d.path][d.done.length];
        if (s !== need) { P.record('6.9', false); P.slip('salt_procedure', `${d.salt.formula}: ${T(`forge.s_${s}`)}`); sound.play('bad'); d.msg = fb('bad', T(TRAPS[d.path].includes(s) ? `forge.t_${s}` : `forge.h_${need}`)); return render(); }
        d.done.push(s); sound.play({ evaporate: 'heat', mix: 'fizz', add_excess: 'fizz' }[s] || 'water'); d.msg = fb('good', T(`forge.w_${s}`)); if (d.done.length === PROCEDURES[d.path].length) finish();
      }
      render();
    });
    on(el, 'click', '[data-act=mix]', () => {
      const c = d.choice, full = d.path === 'A' ? c.acid && c.alkali : d.path === 'B' ? c.acid && c.solid : c.s1 && c.s2; if (!full) { d.msg = fb('info', T('forge.pickTwo')); return render(); }
      const r = F.check(d.salt, d.path, c); if (!r.ok) { if (r.reason === 'copper_acid') g.chemEvent(`metal_Cu_${c.acid}`, { subtopic_id: '6.9' }); return wrong(r.reason, { f: r.formula || c.solid || '' }); }
      d.res = r; d.step = 3; d.done = []; d.meth = c.alkali === 'NH3'; d.pool = shuffle([...PROCEDURES[d.path].filter((s) => s !== 'titrate'), ...TRAPS[d.path]]); d.titr = { v: 0, end: 17 + Math.random() * 9 }; d.titr.end = Math.round(d.titr.end * 20) / 20; d.msg = ''; render();
    });
    on(el, 'click', '[data-act=end]', () => {
      const t = d.titr, o = t.v - t.end;
      if (o < 0) d.msg = fb('info', T('forge.early')); else if (o > 0.45) { P.record('6.9', false); P.slip('overshoot', `${d.salt.formula}: ${t.v.toFixed(2)} cm^3`); sound.play('bad'); d.msg = fb('bad', T('forge.overshot')); t.v = 0; } else { d.done.push('titrate'); d.titre = t.v; d.titr = null; sound.play('good'); d.msg = fb('good', chem(T('forge.w_titrate', { v: t.v.toFixed(2) }))); }
      render();
    });
    on(el, 'click', '[data-act=again]', () => { for (const k of Object.keys(d)) delete d[k]; ui.draw(); });
    on(el, 'click', '[data-act=close]', () => ui.close());
    const end = hold(el, '[data-hold]', (dt, b) => {
      const t = d.titr; if (!t) return false; const gap = t.end - t.v; t.open = true;
      t.v = Math.min(50, t.v + (b.dataset.hold === 'run' ? (gap > 1.5 ? 6 : 2.2) : 0.55) * dt); el.querySelector('.art').innerHTML = scene(d, rules); return true;
    }, () => { if (d.titr) { d.titr.open = false; const a = el.querySelector('.art'); if (a) a.innerHTML = scene(d, rules); } });
    render(); return end;
  },
};

