// Developer and teacher tools: self-tests, reaction tester, forced golem salts, teleport.
import { ReactionEngine, makeTarget } from '../chem/engine.js';
import { runSelfTests } from '../chem/selftest.js';
import { checkBalance } from '../chem/calc.js';
import { chem } from './format.js';
import { L } from '../core/i18n.js';
import { ZONES } from '../world/layout.js';

const TARGETS = { empty: {}, 'dry HCl core': { dryCore: 'HCl' }, 'dry CH3COOH core': { dryCore: 'CH3COOH' }, Mg: { solid: 'Mg' }, Zn: { solid: 'Zn' }, Fe: { solid: 'Fe' }, Cu: { solid: 'Cu' }, CuO: { solid: 'CuO' }, CaCO3: { solid: 'CaCO3', shield: 100 }, CuCO3: { solid: 'CuCO3', shield: 100 }, ZnCO3: { solid: 'ZnCO3', shield: 100 }, 'Cu2+ ion': { ions: ['Cu'] }, 'Fe2+ ion': { ions: ['Fe2'] }, 'Fe3+ ion': { ions: ['Fe3'] }, 'Zn2+ ion': { ions: ['Zn'] }, 'NH4+ ion': { ions: ['NH4'] }, 'Pb(NO3)2': { solid: 'Pb(NO3)2' }, Na2CO3: { solid: 'Na2CO3' } };
let tgt = null, key = 'empty', log = '';

export function showDebug(g, open) {
  const el = document.querySelector('#debug'); el.hidden = !open; if (!open) { el.innerHTML = ''; return; }
  const eng = new ReactionEngine({ reagents: g.data.reagents, reactions: g.data.reactions.reactions }), R = Object.keys(g.data.reagents).filter((k) => k[0] !== '_');
  const draw = () => {
    el.innerHTML = `<button data-d="close" style="float:right">Close (\`)</button><h3 style="margin-top:4px">Self-tests</h3><button data-d="tests">Run all</button><div id="dt"></div>
      <h3>Reaction tester</h3><select id="dk" aria-label="Target">${Object.keys(TARGETS).map((k) => `<option ${k === key ? 'selected' : ''}>${k}</option>`).join('')}</select><select id="dm" aria-label="Concentration"><option value="1">1 mol/dm3</option><option value="2">2 mol/dm3</option><option value="0.1">0.1 mol/dm3</option></select><br>
      <button data-hit="water">Water</button><button data-hit="heat">Heat</button><br>${R.map((r) => `<button data-hit="${r}">${chem(`${r}(aq)`)}</button>`).join('')}<br>${R.map((r) => `<button data-hit="${r}!">${chem(g.data.reagents[r].dry.formula)}</button>`).join('')}<br><button data-d="wipe">Reset target</button><pre id="dl">${log || 'Pick a target, then apply reagents.'}</pre>
      <h3>Unknown Salt Golem</h3><select id="ds" aria-label="Salt">${g.qa.salts.map((s) => `<option>${s.formula}</option>`).join('')}</select><button data-d="boss">Spawn</button><br><button data-salt="Pb(NO3)2">${chem('Pb(NO3)2')}</button><button data-salt="ZnSO4">${chem('ZnSO4')}</button><button data-salt="CuCO3">${chem('CuCO3')}</button><p>Forced fights are not recorded in the student's report.</p>
      <h3>World</h3>${ZONES.map((z) => `<button data-go="${z.id}">Zone ${z.id.slice(1)}</button>`).join('')}<br><button data-d="fill">Fill water and energy</button><button data-d="codex">Unlock Codex</button><pre id="df"></pre>`;
    info();
  };
  const info = () => { const f = el.querySelector('#df'); if (!f) return; const i = g.renderer.info.render, p = g.player.pos; f.textContent = `pos ${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)}\ndraw calls ${i.calls}, triangles ${i.triangles}\nquality ${g.q}, pixel ratio ${g.pr?.toFixed(2)}`; };
  el.onchange = (e) => { if (e.target.id === 'dk') { key = e.target.value; tgt = null; } };
  el.onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.hit) {
      tgt ||= makeTarget(structuredClone(TARGETS[key])); const dry = d.hit.endsWith('!'), r = d.hit.replace('!', ''), kind = r === 'water' || r === 'heat' ? r : g.data.reagents[r].class, out = eng.apply(tgt, { kind, reagent: g.data.reagents[r] ? r : undefined, M: +el.querySelector('#dm').value, aqueous: !dry });
      const lines = out.events.map((x) => (x.type === 'reaction' ? `<span class="ok">${x.subtopic_id} ${chem(L(x.name))}</span>\n${x.balanced_equation ? `${chem(x.balanced_equation)}\n${x.ionic_equation ? `${chem(x.ionic_equation)}\n` : ''}balanced: ${checkBalance(x.balanced_equation).ok}` : 'No reaction'}\n${chem(L(x.observation_text))}` : `<span class="no">No water: ${chem(x.form.formula)} stays as it is, litmus does not change</span>`));
      log = `<b>${chem(b.textContent)} on ${chem(key)}</b>\n${lines.join('\n') || 'Aura only, no reaction yet'}\npH ${eng.pH(tgt).toFixed(2)}, damage ${out.damage.toFixed(1)}\n\n${log}`.slice(0, 6000); el.querySelector('#dl').innerHTML = log; return;
    }
    if (d.go) { g.travel(d.go); return; } if (d.salt || d.d === 'boss') { const f = d.salt || el.querySelector('#ds').value; if (g.fight) g.qaFight.end(); g.toggleDebug(false); g.travel('z5', true); g.player.teleport(72, -86); g.camera.first = true; g.qaFight.start(f); return; }
    if (d.d === 'close') g.toggleDebug(false); else if (d.d === 'wipe') { tgt = null; log = ''; draw(); } else if (d.d === 'fill') { g.player.hydration = g.player.maxHydration; g.combat.energy = 100; g.heal(100); } else if (d.d === 'codex') { for (const x of g.codex.entries) g.progress.s.codex[x.id] ||= { t: Date.now() }; b.textContent = 'Codex unlocked'; } else if (d.d === 'tests') { const r = runSelfTests(g.data), bad = r.filter((x) => !x.ok); el.querySelector('#dt').innerHTML = `<pre><span class="${bad.length ? 'no' : 'ok'}">${r.length - bad.length} of ${r.length} passed</span>\n${r.map((x) => `<span class="${x.ok ? 'ok' : 'no'}">${x.ok ? 'pass' : 'FAIL'}</span> ${x.subtopic} ${x.name}${x.ok ? '' : ` ${x.detail}`}`).join('\n')}</pre>`; }
    info();
  };
  draw();
}
