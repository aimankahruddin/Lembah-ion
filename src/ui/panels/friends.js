// Online rooms: start one, join one, see who is here.
import { T } from '../../core/i18n.js';
import { on, btn, fb } from '../dom.js';
import { codeFrom, cleanName } from '../../net/protocol.js';
import { COLORS, MAX_PLAYERS } from '../../game/coop.js';
import { SITE } from '../../net/config.js';

const attr = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
export default {
  color: '#1f6f8b',
  title: () => T('ui.friends'),
  draw(el, d, ui) {
    const g = ui.g, C = g.coop; d.code ??= ''; d.nick ??= C.nick;
    if (!C.supported) el.innerHTML = fb('info', T('co.err.unsupported')) + (SITE ? `<p><a href="${SITE}" target="_blank" rel="noopener">${SITE.replace('https://', '')}</a></p>` : ''); else if (C.state === 'wait' || C.state === 'retry') el.innerHTML = `<p>${T(C.state === 'retry' ? 'co.lost' : 'co.connecting')}</p><div class="acts">${btn('cancel', 'co.cancel')}</div>`; else if (C.on) {
      const url = C.url, row = (id, name, extra) => `<li style="--c:${COLORS[id]}"><i></i><b>${name}</b>${extra}</li>`;
      el.innerHTML = `<div class="two"><div class="col"><h3>${T(url ? 'co.send' : 'co.sendCode')}</h3><p class="roomcode">${C.code}</p>${url ? `<input type="text" id="roomlink" readonly value="${attr(url)}" aria-label="${T('co.copyLink')}" style="width:100%">` : ''}<div class="acts">${btn('copy', url ? 'co.copyLink' : 'co.copyCode', 'main')}${btn('close', 'co.play')}</div>${d.copied ? fb('good', T('co.copied')) : ''}
        <h3>${T('co.players', { n: C.count, m: MAX_PLAYERS })}</h3><ul class="mates">${row(C.link.me, C.name, `<span>${T('co.you')}${C.link.isHost ? `, ${T('co.host')}` : ''}</span>`)}${[...C.friends.values()].map((f) => row(f.id, f.name, `<span>${f.id === 0 ? T('co.host') : ''}</span><button class="btn" data-go="${f.id}">${T('co.goto')}</button>`)).join('')}</ul></div>
        <div class="col"><h3>${T('co.how')}</h3><ul class="how">${[1, 2, 3, 4].map((i) => `<li>${T(`co.how${i}`)}</li>`).join('')}</ul><div class="acts">${btn('leave', C.link.isHost ? 'co.close' : 'co.leave', 'warn')}</div></div></div>`;
    } else el.innerHTML = `${C.error ? fb('bad', T(`co.err.${C.error}`)) : d.msg || ''}<div class="f"><label>${T('co.name')}<input type="text" id="nick" maxlength="14" autocomplete="off" value="${attr(d.nick)}" style="width:240px"></label><p class="unit" style="font-weight:400;color:var(--mute)">${T('co.nameHint')}</p></div>
      <div class="two"><div class="col card"><h3>${T('co.make')}</h3><p>${T('co.makeHow')}</p><div class="acts">${btn('create', 'co.create', d.code ? '' : 'main')}</div></div><div class="col card"><h3>${T('co.join')}</h3><div class="f"><label>${T('co.code')}<input type="text" id="roomin" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${attr(d.code)}" style="width:190px"></label>${btn('join', 'co.joinBtn', d.code ? 'main' : '')}</div></div></div><p style="color:var(--mute)">${T('co.private')}</p>`;
    const save = () => { const a = el.querySelector('#nick'), b = el.querySelector('#roomin'); if (a) { d.nick = a.value; C.nick = a.value.trim() ? cleanName(a.value) : ''; } if (b) d.code = b.value; };
    const go = () => { save(); const c = codeFrom(d.code); d.msg = c ? '' : fb('bad', T('co.err.code')); C.error = null; if (c) { d.code = c; C.join(c); } else ui.draw(); };
    const act = { create: () => { save(); C.create(); }, join: go, cancel: () => C.cancel(), close: () => ui.close(), leave: () => { d.code = ''; d.copied = false; C.leave(); }, copy: async () => { const i = el.querySelector('#roomlink'); try { await navigator.clipboard.writeText(C.url || C.code); d.copied = true; } catch { if (i) { i.select(); d.copied = document.execCommand?.('copy'); } } ui.draw(); } };
    on(el, 'input', 'input', save); on(el, 'click', '[data-act]', (b) => act[b.dataset.act]?.()); on(el, 'click', '[data-go]', (b) => { ui.close(); C.visit(+b.dataset.go); });
    on(el, 'keydown', '#roomin', (b, e) => { if (e.key === 'Enter') go(); }); on(el, 'keydown', '#nick', (b, e) => { if (e.key === 'Enter' && d.code) go(); });
  },
};
