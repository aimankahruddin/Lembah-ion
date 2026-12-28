import { icon } from '../icons.js';
import { T, lang, setLang } from '../../core/i18n.js';
import { on, btn } from '../dom.js';
import { sound } from '../../core/audio.js';

export const KEYS = [['WASD', 'key.move'], ['key.mouse', 'key.look'], ['Shift', 'key.sprint'], ['Space', 'key.jump'], ['1 2 3 4', 'key.swap'], ['key.click', 'key.attack'], ['E', 'key.skill'], ['key.holdE', 'key.skill2'], ['Q', 'key.burst'], ['R', 'key.stance'], ['F', 'key.use'], ['J', 'ui.codex'], ['M', 'ui.map'], ['K', 'ui.dash'], ['N', 'ui.notebook'], ['P', 'ui.friends'], ['T', 'co.quick'], ['`', 'key.debug']];
const TOUCH = [['sword', 'key.attack'], ['jump', 'key.jump'], ['run', 'key.sprint'], ['swap', 'key.stance']];
const touchList = () => `<p>${T('key.drag')}</p><div class="keys touchkeys">${TOUCH.map(([k, t]) => `<div><span>${T(t)}</span><kbd>${icon[k]}</kbd></div>`).join('')}<div><span>${T('key.skill')}</span><kbd>E</kbd></div><div><span>${T('key.skill2')}</span><kbd>${T('key.holdE')}</kbd></div><div><span>${T('key.burst')}</span><kbd>Q</kbd></div></div>`;
export const keyList = () => `<div class="keys">${KEYS.map(([k, t]) => `<div><span>${T(t)}</span><kbd>${k.startsWith('key.') ? T(k) : k}</kbd></div>`).join('')}</div>`;
const seg = (name, items, cur) => `<div class="opts seg" style="grid-template-columns:repeat(${items.length},minmax(0,1fr))">${items.map(([v, t]) => `<button class="opt" data-set="${name}:${v}" aria-pressed="${String(cur) === String(v)}">${t}</button>`).join('')}</div>`;

export default {
  color: '#4c5b63',
  title: () => T('ui.settings'),
  tabs: () => [['s', T('set.options')], ['c', T('set.controls')]],
  draw(el, d, ui) {
    const g = ui.g, S = g.progress.s.settings;
    if (ui.tab === 'c') { el.innerHTML = `<p>${T('set.goal')}</p>${ui.g.input.touch ? touchList() : keyList()}<div class="acts">${btn('close', 'set.resume', 'main')}</div>`; } else {
      const yn = [[true, T('set.on')], [false, T('set.off')]];
      el.innerHTML = `<div class="two"><div class="col"><h3>${T('set.lang')}</h3>${seg('lang', [['en', 'English'], ['ms', 'Bahasa Melayu']], lang.cur)}${lang.cur === 'en' ? `<h3>${T('set.spelling')}</h3>${seg('ize', [[false, 'neutralisation'], [true, 'neutralization']], lang.ize)}` : ''}<h3>${T('set.quality')}</h3>${seg('quality', [['auto', T('set.auto')], ['2', T('set.high')], ['1', T('set.mid')], ['0', T('set.low')]], S.quality)}<h3>${T('set.time')}</h3>${seg('time', [['cycle', T('set.auto')], ['day', T('set.day')], ['night', T('set.night')]], S.time)}<h3>${T('set.weather')}</h3>${seg('weather', [['auto', T('set.auto')], ['clear', T('set.clear')], ['rain', T('set.rain')]], S.weather)}</div>
      <div class="col"><h3>${T('set.sound')}</h3>${seg('sound', yn, S.sound)}<h3>${T('set.music')}</h3>${seg('music', yn, S.music)}<h3>${T('set.invert')}</h3>${seg('invert', yn, S.invert)}<h3><label for="sens">${T('set.sens')}</label></h3><input type="range" id="sens" min="0.3" max="2.5" step="0.1" value="${S.sens}" style="width:100%;height:44px;accent-color:#1f7a78"></div></div><div class="acts">${btn('close', 'set.resume', 'main')}${g.playing ? btn('title', 'set.title') : ''}${btn('debug', 'set.debug')}</div>`;
    }
    on(el, 'click', '[data-set]', (b) => { const [k, v] = b.dataset.set.split(':'), val = v === 'true' ? true : v === 'false' ? false : v; S[k] = val; sound.play('ui'); g.applySettings(); if (k === 'lang') setLang(val); else if (k === 'ize') { lang.ize = val; setLang(lang.cur); } else ui.draw(); g.progress.save(); });
    on(el, 'input', '#sens', (b) => { S.sens = +b.value; g.applySettings(); g.progress.save(); });
    on(el, 'click', '[data-act=close]', () => ui.close());
    on(el, 'click', '[data-act=title]', () => { ui.close(); g.toTitle(); });
    on(el, 'click', '[data-act=debug]', () => { ui.close(); g.toggleDebug(true); });
  },
};
