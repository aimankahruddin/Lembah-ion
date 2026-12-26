import { T, lang, setLang } from '../core/i18n.js';
import { btn } from './dom.js';
export function showTitle(g) {
  const el = document.querySelector('#title'); el.hidden = false;
  const draw = () => { const has = Object.keys(g.progress.s.codex).length > 0, code = g.coop.mine || g.coop.invite; el.innerHTML = `<div class="in"><h1>Lembah<br>Ion</h1><p>${T('title.sub')}</p><div class="row">${code ? `<button class="btn main" data-act="room">${T(g.coop.mine ? 'title.reopen' : 'title.joinRoom', { c: code })}</button><button class="btn" data-act="play">${T('title.solo')}</button>` : `<button class="btn main" data-act="play">${T(has ? 'title.continue' : 'title.start')}</button>`}</div><div class="row">${code ? '' : btn('friends', 'ui.friends')}${btn('lang', 'title.lang')}${btn('settings', 'title.controls')}${has ? btn('dash', 'ui.dash') : ''}</div></div>`; };
  el.onclick = (e) => { const b = e.target.closest('[data-act]'); if (!b) return; const a = b.dataset.act; if (a === 'play') g.start(); else if (a === 'friends') g.ui.show('friends'); else if (a === 'room') { if (g.coop.mine) { const c = g.coop.mine; g.ui.show('friends'); g.coop.create(c); } else g.ui.show('friends', { code: g.coop.invite }); } else if (a === 'lang') { setLang(lang.cur === 'en' ? 'ms' : 'en'); g.progress.save(); draw(); } else if (a === 'settings') g.ui.show('settings', { tab: 'c' }); else g.ui.show('dash'); };
  g.redrawTitle = draw; draw(); el.querySelector('.main').focus({ preventScroll: true });
}
