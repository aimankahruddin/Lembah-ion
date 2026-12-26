import { T, L, LC } from '../../core/i18n.js';
import { chem } from '../format.js';
import { on, fb, opt, dl, btn, shuffle } from '../dom.js';
import { bus } from '../../core/bus.js';
import { sound } from '../../core/audio.js';
import { svg } from '../lab.js';

const I = 'stroke="#1f2a29" stroke-width="3" stroke-linejoin="round"';
const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = (s) => Math.max(0, Math.min(255, Math.round(((n >> s) & 255) * k))); return `rgb(${f(16)},${f(8)},${f(0)})`; };
const SHAPE = {
  cube: (a, b, c) => `<path d="M160 50 L230 85 L160 120 L90 85Z" fill="${a}" ${I}/><path d="M90 85 L160 120 V200 L90 165Z" fill="${b}" ${I}/><path d="M230 85 L160 120 V200 L230 165Z" fill="${c}" ${I}/>`,
  rhomb: (a, b, c) => `<path d="M130 52 L256 70 L222 108 L88 90Z" fill="${a}" ${I}/><path d="M88 90 L222 108 L196 200 L62 176Z" fill="${b}" ${I}/><path d="M222 108 L256 70 L232 158 L196 200Z" fill="${c}" ${I}/>`,
  prism: (a, b, c) => `<path d="M160 22 L205 72 L160 86 L115 72Z" fill="${a}" ${I}/><path d="M115 72 L160 86 V208 L115 190Z" fill="${b}" ${I}/><path d="M205 72 L160 86 V208 L205 190Z" fill="${c}" ${I}/>`,
  needles: (_, b, c) => [[-46, -14, 0.8], [38, 16, 0.86], [0, 0, 1]].map(([x, r, s]) => `<g transform="translate(${160 + x} 205) rotate(${r}) scale(${s})"><path d="M0 -180 L14 -150 L14 0 L0 6Z" fill="${c}" ${I}/><path d="M0 -180 L-14 -150 L-14 0 L0 6Z" fill="${b}" ${I}/></g>`).join(''),
  blades: (a, b, c) => `<path d="M96 60 L214 36 L252 120 L142 196 L72 150Z" fill="${a}" ${I}/><path d="M142 196 L252 120 L256 134 L146 212Z" fill="${c}" ${I}/><path d="M72 150 L142 196 L146 212 L74 164Z" fill="${b}" ${I}/><path d="M112 78 L200 60 M108 112 L214 88" stroke="#1f2a29" stroke-width="1.5" opacity=".35"/>`,
  clusters: (a, b, c) => [[96, 168, -24, 0.9], [226, 170, 20, 0.95], [160, 196, 4, 1.2], [128, 206, -40, 0.7], [200, 208, 36, 0.7]].map(([x, y, r, k]) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${k})"><path d="M-24 -104 L4 -118 L30 -100 L2 -86Z" fill="${a}" ${I}/><path d="M-24 -104 L2 -86 V0 L-24 -10Z" fill="${b}" ${I}/><path d="M30 -100 L2 -86 V0 L30 -12Z" fill="${c}" ${I}/></g>`).join(''),
};
export default {
  slim: true, color: '#33689c',
  title: (d) => L(d.salt.name),
  draw(el, d, ui) {
    const g = ui.g, P = g.progress, S = d.salt, all = g.data.salts.collectibles; d.opts ??= shuffle([S, ...shuffle(all.filter((x) => x.id !== S.id)).slice(0, 3)]).map((x) => x.id); d.out ??= [];
    const draw = SHAPE[S.shape] || SHAPE.cube, was = d.was ??= !!P.s.codex[`cry_${S.id}`];
    const render = () => {
      el.innerHTML = `<div class="art">${svg(320, 222, draw(shade(S.hex, 1.06), shade(S.hex, 0.86), shade(S.hex, 0.72)))}</div>${dl([[T('cry.formula'), chem(S.formula)], [T('cry.colour'), L(S.colour)], [T('cry.shape'), L(S.shape_name)]])}<h3>${T('cry.ask')}</h3><div class="opts" style="grid-template-columns:1fr">${d.opts.map((id) => { const x = all.find((y) => y.id === id); return opt(id, `<b>${L(x.field)}</b><br>${LC(x.use)}`, { cls: d.done && id === S.id ? 'done' : d.out.includes(id) ? 'out' : '', dis: d.done || d.out.includes(id) }); }).join('')}</div>${d.msg || ''}${d.done ? `<p class="fb info">${LC(g.data.salts._meta.note)}</p><div class="acts">${btn('close', 'ui.close', 'main')}</div>` : ''}`;
      if (d.msg) el.scrollTop = el.scrollHeight;
    };
    on(el, 'click', '[data-act=close]', () => ui.close());
    on(el, 'click', '[data-opt]', (b) => {
      const id = b.dataset.opt, ok = id === S.id; P.record('6.8', ok, S.id);
      if (ok) { d.done = true; P.s.bag.crystals[S.id] = (P.s.bag.crystals[S.id] || 0) + 1; P.unlock(`cry_${S.id}`); bus.emit('crystal', { id: S.id }); sound.play('unlock'); g.addEnergy(15); g.takeCrystal(d.item); d.msg = fb('good', T(was ? 'cry.again' : 'cry.got')); } else { d.out.push(id); sound.play('bad'); d.msg = fb('bad', chem(T('cry.wrong', { f: all.find((x) => x.id === id).formula }))); }
      render();
    });
    render();
  },
};
