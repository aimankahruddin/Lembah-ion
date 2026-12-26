import { T, L, LC, applyStatic } from '../core/i18n.js';
import { bus } from '../core/bus.js';
import { chem } from './format.js';
import { icon, lili } from './icons.js';
import { HEROES } from '../entities/heroes.js';
import { ZONES, SIZE } from '../world/layout.js';
import { indicatorBand } from '../chem/calc.js';

const RING = 'M18 2a16 16 0 1 1 0 32a16 16 0 1 1 0-32';
const skill = (k, cls, ic) => `<button class="skill ${cls}" data-key="${k}"><svg class="ring" viewBox="0 0 36 36"><path d="${RING}" fill="none" stroke="#ffc93c" stroke-width="3" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"/></svg>${ic}<span class="n"></span><kbd>${k.slice(3)}</kbd></button>`;
const HUE = { ionisation: '#d8663c', neutralisation: '#1e8a5a', acid_metal: '#c98a16', acid_carbonate: '#2f7fb8', alkali_metal_ion: '#7657d6', alkali_ammonium: '#8a6fc9', oxide: '#8a4b2a', heat_carbonate: '#c65a1e', heat_nitrate: '#a4521d' };

export class HUD {
  constructor(root, game) {
    this.root = root; this.g = game; this.queue = [];
    root.innerHTML = `
      <div id="hurt"></div>
      <div id="hTL"><canvas id="mini" width="200" height="200"></canvas><div id="room" hidden></div><div id="zone"></div><button id="quest" class="label"><b></b><span></span></button><div id="toasts"></div></div>
      <div id="hTR"><button class="ico" data-open="codex" data-ta="ui.codex">${icon.book}<kbd>J</kbd></button><button class="ico" data-open="map" data-ta="ui.map">${icon.map}<kbd>M</kbd></button><button class="ico" data-open="dash" data-ta="ui.dash">${icon.chart}<kbd>K</kbd></button><button class="ico" data-open="notebook" data-ta="ui.notebook">${icon.note}<kbd>N</kbd></button><button class="ico" data-open="friends" data-ta="ui.friends">${icon.friends}<kbd>P</kbd></button><button class="ico" data-open="settings" data-ta="ui.settings">${icon.gear}<kbd>Esc</kbd></button></div>
      <div id="bossbar" hidden><b></b><div class="bar"><i></i></div><small></small></div>
      <div id="party">${HEROES.map((h, i) => `<button class="slot" data-slot="${i}" style="--c:${h.main}"><span class="nm">${h.name}<small></small></span><span class="pic"><img alt="" src="${game.portraits?.[i] || ''}"><i class="cd"></i></span><kbd>${i + 1}</kbd></button>`).join('')}</div>
      <div id="cross"></div><div id="charge" class="label" hidden></div>
      <button id="prompt" class="label" hidden><kbd>F</kbd><span></span></button>
      <div id="say" class="label" hidden></div>
      <div id="hBL"><div id="phn"><b></b><span></span></div><div id="phb"><i></i></div><div id="pht"><span>0</span><span>7</span><span>14</span></div></div>
      <div id="hBC"><div class="bar hp"><i></i></div><div class="bar st"><i></i></div></div>
      <div id="hBR"><button id="stance" class="label"><i><span></span><kbd>R</kbd></i><b></b><span class="d"></span><div id="water"><span></span><u><i></i></u></div></button>${skill('KeyE', 'e', '<span class="ic"></span>')}${skill('KeyQ', 'q', '<span class="ic"></span>')}</div>`;
    const $ = (s) => root.querySelector(s);
    this.e = { zone: $('#zone'), q: $('#quest'), qb: $('#quest b'), qs: $('#quest span'), ph: $('#phn b'), phw: $('#phn span'), phi: $('#phb i'), hp: $('.hp i'), hpb: $('.bar.hp'), st: $('.st i'), prompt: $('#prompt'), pt: $('#prompt span'), say: $('#say'), toasts: $('#toasts'), stance: $('#stance'), si: $('#stance i span'), sb: $('#stance b'), sd: $('#stance .d'), wt: $('#water span'), wi: $('#water u i'), e: $('.skill.e'), qk: $('.skill.q'), charge: $('#charge'), cross: $('#cross'), boss: $('#bossbar'), hurt: $('#hurt'), mini: $('#mini').getContext('2d') };
    this.slots = [...root.querySelectorAll('.slot')];
    this.slots.forEach((s, i) => s.addEventListener('click', () => game.swap(i)));
    root.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', () => game.ui.show(b.dataset.open)));
    this.e.prompt.addEventListener('click', () => game.interact());
    this.e.stance.addEventListener('click', () => game.cycleStance());
    this.e.q.addEventListener('click', () => game.ui.show('map'));
    for (const b of [this.e.e, this.e.qk]) { const k = b.dataset.key; b.addEventListener('pointerdown', (ev) => { ev.preventDefault(); b.setPointerCapture(ev.pointerId); game.input.press(k); }); for (const n of ['pointerup', 'pointercancel']) b.addEventListener(n, () => game.input.release(k)); }
    bus.on('lang', () => this.refresh()); bus.on('quest_change', () => this.quest());
    this.refresh();
  }
  refresh() { applyStatic(this.root); this.last = {}; this.quest(); this.stance(); this.room(); }
  /** Who is in the room, beside the minimap. Names are cleaned in net/protocol.js. */
  room() {
    const c = this.g.coop, el = this.root.querySelector('#room'); el.hidden = !c || (!c.on && c.state !== 'retry'); if (el.hidden) return; this.mates = new Map();
    el.innerHTML = `<button class="code" data-r="room" aria-label="${T('ui.friends')}">${c.state === 'retry' ? T('co.connecting') : `${c.code} <span>${c.count}/4</span>`}</button>${[...c.friends.values()].map((f) => `<div class="m" data-m="${f.id}" style="--c:${f.color}"><b>${f.name}</b><u><i></i></u></div>`).join('')}${c.friends.size ? `<button class="say" data-r="say">${icon.chat}<span>${T('co.chat')}</span><kbd>T</kbd></button>` : ''}`;
    el.onclick = (e) => { const r = e.target.closest('[data-r]')?.dataset.r; if (r === 'room') this.g.ui.show('friends'); else if (r === 'say') this.g.quick.toggle(); }; el.querySelectorAll('[data-m]').forEach((d) => this.mates.set(+d.dataset.m, d.querySelector('i')));
  }
  set(el, key, v, fn) { if (this.last[key] !== v) { this.last[key] = v; fn ? fn(v) : (el.innerHTML = v); } }

  quest() {
    const Q = this.g.quests, q = Q?.active;
    if (!q) { this.e.qb.innerHTML = T('quest.none'); this.e.qs.innerHTML = T('quest.none2'); return; }
    const i = Q.current(q), s = q.steps[i], n = s.count > 1 ? ` <em>${Q.stepCount(q, i)}/${s.count}</em>` : '';
    this.e.qb.textContent = `${q.subtopic}  ${L(q.title)}`; this.e.qs.innerHTML = LC(s.text) + n;
  }
  stance() {
    const s = this.g.stanceInfo(); if (!s) return; const h = HEROES[this.g.player.active];
    this.root.querySelector('#hBR').style.setProperty('--c', h.main);
    this.e.si.innerHTML = s.kind; this.e.sb.innerHTML = s.formula; this.e.sd.innerHTML = s.desc; this.e.sd.className = `d${s.dry ? ' dry' : ''}`;
    const ic = icon[{ hydro: 'drop', acid: 'acid', alkali: 'alkali', heat: 'heat' }[h.role]]; for (const b of [this.e.e, this.e.qk]) b.querySelector('.ic').innerHTML = ic;
    this.slots.forEach((el, i) => { el.classList.toggle('on', i === this.g.player.active); el.querySelector('small').innerHTML = this.g.slotText(i); });
  }

  /** Lili speaks. kind 'clue' uses the yellow card. */
  /** Phones have no R, N or J keys, so messages show the button instead. */
  keys(html) { return this.g.input.touch ? html.replace(/\b(press|tekan) ([RNJ])\b/gi, (m, a, k) => `${a} <span class="ik">${icon[{ R: 'swap', N: 'note', J: 'book' }[k]]}</span>`) : html; }
  say(html, { time = 6, kind = '' } = {}) {
    if (this.sayT > 0 && this.sayKind === 'clue' && kind !== 'clue') { this.queue = [[html, time, kind]]; return; }
    const c = indicatorBand(this.g.data.indicators.indicators[0], this.g.phHere ?? 7).color;
    this.e.say.innerHTML = `${lili(c)}<div><b>Lili</b> ${this.keys(html)}</div>`; this.e.say.className = `label ${kind}`; this.e.say.hidden = false; this.sayT = time; this.sayKind = kind;
  }
  note(html, cls = '') { const d = document.createElement('div'); d.className = `label note ${cls}`; d.innerHTML = this.keys(html); this._toast(d, 3.6); }
  reaction(ev) {
    this.met = true;
    const d = document.createElement('div'); d.className = 'label rx'; d.style.setProperty('--c', ev.no_reaction ? '#5d6a67' : HUE[ev.family] || '#1f7a78');
    d.innerHTML = `<i><span>${LC(ev.name)}</span><span>${ev.subtopic_id}</span></i>${ev.balanced_equation ? `<p>${chem(ev.balanced_equation)}</p>` : ev.test ? '' : `<p>${T('rx.none')}</p>`}${ev.ionic_equation ? `<p class="io">${chem(ev.ionic_equation)}</p>` : ''}<span>${LC(ev.observation_text)}</span>`;
    this._toast(d, 6.5);
  }
  _toast(d, t) {
    const box = this.e.toasts; if (box.firstChild?.innerHTML === d.innerHTML) box.firstChild.remove(); box.prepend(d);
    const floor = this.root.querySelector('#hBL').getBoundingClientRect().top - 10; while (box.children.length > 1 && (box.children.length > 3 || (floor > 0 && box.getBoundingClientRect().bottom > floor))) box.lastChild.remove();
    setTimeout(() => { d.classList.add('out'); setTimeout(() => d.remove(), 320); }, t * 1000);
  }
  banner(a, b = '') { this.root.querySelector('#banner')?.remove(); const d = document.createElement('div'); d.id = 'banner'; d.innerHTML = `${a}${b ? `<small>${b}</small>` : ''}`; this.root.append(d); clearTimeout(this.bt); this.bt = setTimeout(() => d.remove(), 2800); }
  hurt() { this.hurtA = 0.8; }

  minimap(p, yaw) {
    const c = this.e.mini, img = this.g.mapImage; if (!img) return;
    const R = 100, S = 62, k = R / S; c.save(); c.clearRect(0, 0, 200, 200); c.beginPath(); c.arc(R, R, R, 0, 7); c.clip(); c.translate(R, R); c.rotate(yaw);
    c.fillStyle = '#c9c4b2'; c.fillRect(-160, -160, 320, 320); c.drawImage(img, (-SIZE / 2 - p.x) * k, (-SIZE / 2 - p.z) * k, SIZE * k, SIZE * k);
    const dot = (x, z, col, r, clampIt) => { let dx = (x - p.x) * k, dz = (z - p.z) * k; const l = Math.hypot(dx, dz); if (l > R - 9) { if (!clampIt) return; dx *= (R - 11) / l; dz *= (R - 11) / l; } c.beginPath(); c.arc(dx, dz, r, 0, 7); c.fillStyle = col; c.fill(); c.lineWidth = 2; c.strokeStyle = '#1f2a29'; c.stroke(); };
    for (const z of ZONES) dot(z.waypoint[0], z.waypoint[1], '#6fe0d2', 6); for (const e of this.g.enemies) if (!e.dead) dot(e.pos.x, e.pos.z, '#ef5a47', 4.5);
    const m = this.g.marker(); if (m) dot(m[0], m[1], '#ffc93c', 8, true); for (const f of this.g.coop.friends.values()) if (f.seen) dot(f.pos.x, f.pos.z, f.color, 8, true);
    c.restore(); c.save(); c.translate(R, R); c.beginPath(); c.moveTo(0, -11); c.lineTo(8, 9); c.lineTo(0, 4); c.lineTo(-8, 9); c.closePath(); c.fillStyle = '#fffdf4'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = '#1f2a29'; c.stroke(); c.restore();
  }

  update(dt) {
    const g = this.g, p = g.player, e = this.e;
    e.hp.style.transform = `scaleX(${p.hp / p.maxHp})`; this.set(null, 'low', p.hp < p.maxHp * 0.3, (v) => e.hpb.classList.toggle('low', v));
    e.st.style.transform = `scaleX(${p.stamina / 100})`;
    const ph = g.phHere; this.set(e.ph, 'ph', `pH ${ph.toFixed(1)}`); e.phi.style.left = `${(ph / 14) * 100}%`; this.set(e.phw, 'phw', T(ph < 6.5 ? 'ph.acid' : ph > 7.5 ? 'ph.alkali' : 'ph.neutral'));
    this.set(e.zone, 'zone', `${T(`zone.${g.zone}`)}`);
    this.set(e.wt, 'wt', `${T('hud.water')} ${Math.floor(p.hydration)}`); e.wi.style.transform = `scaleX(${p.hydration / p.maxHydration})`;
    const dry = p.hydration < 1; if (this.last.dry !== dry) { this.last.dry = dry; this.stance(); }
    const cd = g.cd[p.active], ring = (b, k) => { b.querySelector('.ring path').style.strokeDashoffset = 100 - k * 100; };
    ring(e.e, cd.e > 0 ? 1 - cd.e / cd.eMax : 0); this.set(null, 'en', cd.e > 0.1 ? cd.e.toFixed(1) : '', (v) => { e.e.querySelector('.n').textContent = v; });
    ring(e.qk, g.energy / 100); this.set(null, 'qr', g.energy >= 100 && cd.q <= 0, (v) => e.qk.classList.toggle('ready', v)); this.set(null, 'qn', cd.q > 0.1 ? Math.ceil(cd.q) : '', (v) => { e.qk.querySelector('.n').textContent = v; });
    this.slots.forEach((s, i) => { s.querySelector('.cd').style.transform = `scaleY(${g.cd[i].e > 0 ? g.cd[i].e / g.cd[i].eMax : 0})`; });
    const it = g.near; this.set(null, 'pr', it ? T(it.key) : '', (v) => { e.prompt.hidden = !v; e.pt.textContent = v; });
    const h = g.input.heldFor('KeyE'); this.set(null, 'ch', h > 0.12 ? (h >= 0.45 ? 2 : 1) : 0, (v) => { e.charge.hidden = !v; if (v) e.charge.innerHTML = g.chargeText(v === 2); });
    this.set(null, 'cr', !!g.aimTarget, (v) => e.cross.classList.toggle('on', v));
    if (this.sayT > 0) { this.sayT -= dt; if (this.sayT <= 0) { e.say.hidden = true; const n = this.queue.shift(); if (n) this.say(n[0], { time: n[1], kind: n[2] }); } }
    if (this.hurtA > 0 || this.last.hurt) { this.hurtA = Math.max(0, (this.hurtA || 0) - dt * 1.6); e.hurt.style.opacity = this.hurtA; this.last.hurt = this.hurtA > 0; }
    if (this.mates?.size) for (const f of g.coop.friends.values()) { const i = this.mates.get(f.id); if (i) i.style.transform = `scaleX(${f.hp})`; }
    const b = g.boss; this.set(null, 'bon', !!(b?.active && g.fight), (v) => { e.boss.hidden = !v; });
    if (b?.active && g.fight) { this.set(null, 'bn', T('boss.name'), (v) => { e.boss.children[0].textContent = v; }); e.boss.children[1].firstChild.style.transform = `scaleX(${b.shielded ? 1 : b.hp / b.maxHp})`; this.set(null, 'bs', T(b.shielded ? 'boss.shield' : 'boss.open'), (v) => { e.boss.children[2].textContent = v; e.boss.classList.toggle('open', !b.shielded); }); }
    this.mt = (this.mt || 0) - dt; if (this.mt <= 0) { this.mt = 0.06; this.minimap(p.pos, g.camera.yaw); }
  }
}
