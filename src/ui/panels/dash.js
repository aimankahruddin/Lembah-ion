// Mastery dashboard: per-subtopic mastery, misconceptions, boss accuracy, lab report and save file.
import { T, LC } from '../../core/i18n.js';
import { chem } from '../format.js';
import { on, fb, btn } from '../dom.js';
import { SUBTOPICS } from '../../learn/codex.js';
import { saveFile } from '../save.js';

const esc = (s) => String(s || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export default {
  color: '#1f7a78',
  title: () => T('ui.dash'),
  tabs: () => [['m', T('dash.mastery')], ['x', T('dash.mis')], ['r', T('dash.report')]],
  draw(el, d, ui) {
    const g = ui.g, P = g.progress, s = P.s;
    const render = () => {
      if (ui.tab === 'm') {
        el.innerHTML = `<div class="f" style="align-items:center;gap:20px"><span class="big">${P.overall()}%</span><p style="flex:1">${T('dash.formula')}</p></div><div>${SUBTOPICS.map((k) => { const m = P.mastery(k), x = s.subs[k], [n, t] = P.codexCount(k); return `<div class="mrow" title="${T('dash.tip', { r: x.right, w: x.wrong })}"><b>${k}</b><span>${T(`sub.${k}`)}<small>${T('dash.row', { r: x.right, w: x.wrong, n, t })}</small></span><u role="img" aria-label="${m}%"><i style="width:${m}%"></i></u><em>${m}%</em></div>`; }).join('')}</div>`;
      } else if (ui.tab === 'x') {
        const list = Object.entries(s.mis).sort((a, b) => b[1].n - a[1].n), hide = g.fight && !g.fight.over;
        el.innerHTML = `<p>${T('dash.misHow')}</p>${list.length ? `<ul class="mis">${list.map(([id, m]) => { const it = P.mis[id]; return `<li><b>${m.n}x</b><div><strong>${it.subtopic_id} ${LC(it.title)}</strong>${m.details.length && !(hide && it.subtopic_id === '6.11') ? `<br>${m.details.map((x) => chem(esc(x))).join('<br>')}` : ''}${m.n >= 2 ? `<br><em>${T('dash.clue')} ${LC(it.clue)}</em>` : ''}</div></li>`; }).join('')}</ul>` : fb('good', T('dash.noMis'))}`;
      } else {
        const b = s.boss;
        el.innerHTML = `<div class="f"><label>${T('dash.name')}<input type="text" id="nm" maxlength="60" value="${esc(s.name)}"></label><label>${T('dash.class')}<input type="text" id="cl" maxlength="30" value="${esc(s.cls)}"></label></div><p>${T('dash.boss', { t: b.tries, c: b.solved, p: b.tries ? Math.round((100 * b.solved) / b.tries) : 0 })}</p><p>${T('dash.contents')}</p><div class="acts">${btn('csv', 'dash.csv', 'main')}${btn('json', 'dash.json')}</div>${d.msg || ''}<h3>${T('dash.save')}</h3><p>${T('dash.saveHow')}</p><div class="acts">${btn('export', 'dash.export')}<label class="btn" style="cursor:pointer">${T('dash.import')}<input type="file" id="imp" accept=".json,application/json" hidden></label>${btn(d.sure ? 'reset2' : 'reset', d.sure ? 'dash.sure' : 'dash.reset', 'warn')}</div>`;
      }
    };
    const stamp = () => new Date().toISOString().slice(0, 10), base = () => `lembah-ion-${(s.name || 'student').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'student'}-${stamp()}`;
    const out = async (name, data, mime) => { const r = await saveFile(name, data, mime); if (r.ok) d.msg = fb('good', T('dash.saved', { f: name })); else d.msg = `${fb('info', T('dash.copy'))}<textarea readonly style="width:100%;height:150px;border:2px solid var(--ink);border-radius:10px;padding:8px;font-size:14px">${esc(data)}</textarea>`; render(); };
    on(el, 'input', '#nm', (b) => { s.name = b.value; P.save(); }); on(el, 'input', '#cl', (b) => { s.cls = b.value; P.save(); });
    on(el, 'click', '[data-act=csv]', () => out(`${base()}-report.csv`, P.csv(), 'text/csv'));
    on(el, 'click', '[data-act=json]', () => out(`${base()}-report.json`, JSON.stringify(P.report(), null, 2), 'application/json'));
    on(el, 'click', '[data-act=export]', () => out(`${base()}-save.json`, JSON.stringify(s), 'application/json'));
    on(el, 'click', '[data-act=reset]', () => { d.sure = true; render(); });
    on(el, 'click', '[data-act=reset2]', () => { d.sure = false; P.reset(); g.afterLoad(); d.msg = fb('good', T('dash.wiped')); ui.draw(); });
    on(el, 'change', '#imp', async (b) => { try { P.importSave(await b.files[0].text()); g.afterLoad(); d.msg = fb('good', T('dash.loaded')); } catch { d.msg = fb('bad', T('dash.badfile')); } ui.draw(); });
    render();
  },
};
