// The conductor. Builds every system, runs the loop, and connects events. Chemistry, UI and world never import each other.
import { THREE, dist2 } from '../world/util3d.js';
import { World } from '../world/world.js';
import { VFX } from '../world/vfx.js';
import { EnvLight } from '../world/pbr.js';
import { Post } from '../world/post.js';
import { ZONES, ENEMY_SPAWNS, PLACES, SPAWN, PATCHES, SIZE, CITY } from '../world/layout.js';
import { Player, OrbitCamera } from '../entities/player.js';
import { Enemy } from '../entities/enemies.js';
import { Boss } from '../entities/boss.js';
import { HeroModel, HEROES } from '../entities/heroes.js';
import { ReactionEngine } from '../chem/engine.js';
import { QA } from '../chem/qa.js';
import { Forge } from '../chem/forge.js';
import { round } from '../chem/calc.js';
import { Progress } from '../learn/progress.js';
import { buildCodex } from '../learn/codex.js';
import { Quests } from '../learn/quests.js';
import { bus } from '../core/bus.js';
import { sound } from '../core/audio.js';
import { T, L, LC, lang, setLang } from '../core/i18n.js';
import { Labels } from '../ui/labels.js';
import { HUD } from '../ui/hud.js';
import { UI } from '../ui/ui.js';
import { chem } from '../ui/format.js';
import { Combat } from './combat.js';
import { Stations } from './stations.js';
import { QAFight } from './fight.js';
import { Coop } from './coop.js';
import { QuickChat } from '../ui/quick.js';

const RESPAWN = 24, $ = (s) => document.querySelector(s);

export class Game {
  constructor(data, input) {
    this.data = data; this.input = input; this.time = 0; this.playing = false; this.onceKeys = new Set(); this.hazardState = {}; this.lastRx = {}; this.phHere = 7; this.zone = 'z1'; this.calm = 9;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas: input.canvas, antialias: true, powerPreference: 'high-performance' }); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(55, 1, 0.1, 900);
    this.light = new EnvLight(r); this.post = new Post(r); this.portraits = this.makePortraits();
    this.world = new World(this.scene, data); this.light.sky.material = this.world.env.sky.material; this.vfx = this.world.vfx = new VFX(this.scene);
    this.player = new Player(this.scene, this.world); this.camera = new OrbitCamera(this.cam, this.world);
    this.enemies = ENEMY_SPAWNS.map(([k, x, z, c]) => { const e = new Enemy(k, c, x, z, this.world); this.scene.add(e.root); return e; }); this.enemies.forEach((e, i) => { e.index = i; });
    this.boss = new Boss(this.scene, this.world, this.vfx);
    this.engine = new ReactionEngine({ reagents: data.reagents, reactions: data.reactions.reactions, emit: (e) => this.onChem(e) });
    this.qa = new QA(data.qa, data.solubility); this.forge = new Forge(data.solubility);
    this.codex = buildCodex(data); this.progress = new Progress(data, this.codex); this.quests = new Quests(data.quests.quests, this.progress);
    this.mapImage = this.makeMap(); this.labels = new Labels($('#labels'), this.cam);
    this.coop = new Coop(this); this.combat = new Combat(this); this.stations = new Stations(this); this.qaFight = new QAFight(this);
    this.applySettings(); this.hud = new HUD($('#hud'), this); this.ui = new UI(this, $('#modal')); this.quick = new QuickChat(this); this.wire(); this.resize(); this.afterLoad(true); addEventListener('resize', () => this.resize());
  }
  get energy() { return this.combat.energy; }
  get cd() { return this.combat.cd; }
  addEnergy(n) { this.combat.gain(n); }
  stanceInfo() { return this.combat.stanceInfo(); }
  slotText(i) { return this.combat.slotText(i); }
  cycleStance() { this.combat.cycle(); }
  chargeText(full) { return T(`charge.${this.player.hero.role}.${full ? 1 : 0}`); }
  heal(n) { this.player.hp = Math.min(this.player.maxHp, this.player.hp + n); }
  once(k) { if (this.onceKeys.has(k)) return false; this.onceKeys.add(k); return true; }

  /* ---------- one-off images ---------- */
  makePortraits() {
    const r = this.renderer, s = new THREE.Scene(), c = new THREE.PerspectiveCamera(26, 1, 0.1, 20); s.environment = this.light.make(true); r.setPixelRatio(1); r.setSize(128, 128, false); s.add(new THREE.HemisphereLight('#ffffff', '#b9a88a', 2.2)); const d = new THREE.DirectionalLight('#fff3d6', 2.4); d.position.set(2, 3, 4); s.add(d);
    return HEROES.map((h) => { const m = new HeroModel(h); s.add(m.root); s.background = new THREE.Color(h.main); const head = new THREE.Box3().setFromObject(m.root), y = Math.min(head.max.y, 1.9) - 0.62; c.position.set(0.45, y + 0.1, 2.9); c.lookAt(0, y, 0); r.render(s, c); const url = r.domElement.toDataURL('image/png'); s.remove(m.root); m.dispose(); return url; });
  }
  makeMap() {
    const N = 400, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), im = x.createImageData(N, N), W = this.world, a = W.terrain.mesh.geometry.attributes.color, w = Math.sqrt(a.count), col = new THREE.Color();
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const wx = (i / N - 0.5) * SIZE, wz = (j / N - 0.5) * SIZE, h = W.heightAt(wx, wz), k = (Math.min(w - 1, Math.round((j / N) * (w - 1))) * w + Math.min(w - 1, Math.round((i / N) * (w - 1)))), sh = 1 + Math.max(-0.35, Math.min(0.3, (h - W.heightAt(wx + 2, wz + 2)) * 0.16)), o = (j * N + i) * 4;
      col.setRGB(a.getX(k), a.getY(k), a.getZ(k)); let { r, g, b } = col.convertLinearToSRGB(); if (W.waterAt(wx, wz) || h < -0.4) [r, g, b] = [0.33, 0.7, 0.86]; im.data[o] = r * 255 * sh; im.data[o + 1] = g * 255 * sh; im.data[o + 2] = b * 255 * sh; im.data[o + 3] = 255;
    }
    x.putImageData(im, 0, 0); const at = (v) => (v / SIZE + 0.5) * N; x.lineWidth = 0.8; x.strokeStyle = '#2c3a44'; for (const b of W.city.plots) { x.fillStyle = b.color; x.beginPath(); b.plan.forEach(([px, pz], i) => x[i ? 'lineTo' : 'moveTo'](at(b.x + px), at(b.z + pz))); x.closePath(); x.fill(); x.stroke(); } return c;
  }

  /* ---------- settings and save ---------- */
  applySettings() {
    const s = this.progress.s.settings; sound.setOn(s.sound); sound.setMusic(s.music); this.input.sens = s.sens; this.input.invert = s.invert; const q = s.quality === 'auto' ? this.tier ?? (matchMedia('(pointer: coarse)').matches ? 1 : 2) : +s.quality; this.setQuality(q); Object.assign(this.world.env.clock, { time: s.time, weather: s.weather });
  }
  setQuality(q) { if (this.q === q) return; this.q = q; this.world.setQuality(q, this.post.ok); this.post.setQuality(q); this.pr = Math.min(devicePixelRatio || 1, [0.8, 1.15, 1.75][q]); this.resize(); }
  resize() { const w = innerWidth, h = innerHeight; this.renderer.setPixelRatio(this.pr || 1); this.renderer.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.vfx?.setHeight(h * (this.pr || 1)); if (this.labels) { this.labels.w = w; this.labels.h = h; } }
  /** Puts the saved state back into the world. */
  afterLoad(first) {
    const s = this.progress.s; this.openGate(s.world.gate, true); lang.ize = s.settings.ize; if (!first || lang.cur !== s.settings.lang) setLang(s.settings.lang); this.applySettings(); this.player.maxHydration = s.world.gate ? 30 : 24; bus.emit('quest_change', {});
    for (const l of this.world.lanterns) { l.lit = false; l.set(0); } const done = s.quests.q3?.[0] || {}; this.world.lanterns.forEach((l, i) => { if (done[i]) { l.lit = true; l.set(1.2); } });
    for (const id of ['spill', 'bog']) { const i = id === 'spill' ? 0 : 1; if (s.quests.q7?.[i]) this.applyHazard(id, 7); else this.world.setHazard(id, this.world.hazards[id].start, id === 'spill' ? 0.7 : 13); }
  }
  openGate(v, quiet) { this.world.gate.setOpen(v); this.world.gateCol.off = v; if (v) { this.player.maxHydration = 30; if (!quiet) { this.camera.shake = 0.6; this.hud.note(T('gate.reward'), 'good'); } } }
  applyHazard(id, pH) { this.world.setHazard(id, pH < 6.5 ? 'acid' : pH > 7.5 ? 'alkali' : 'neutral', pH); }
  fizz(id, kind) { const h = this.world.hazards[id]; this.vfx.play('fizz', { x: h.x, y: this.world.heightAt(h.x, h.z) + 1, z: h.z }); this.hud?.note(T(`haz.flip_${kind}`), 'bad'); }

  /* ---------- events ---------- */
  onChem(e) {
    const t = this.hitTarget; e.target = t?.kind || null; bus.emit(e.type, e); if (e.type !== 'reaction') return;
    const P = this.progress; P.unlock(e.id); const id = e.id, now = performance.now(), at = t ? { x: t.pos.x, y: t.pos.y + (t.h || 2), z: t.pos.z } : null, stale = !this.lastRx[id] || now - this.lastRx[id] > 9000;
    if (e.no_reaction) { if (e.subtopic_id === '6.4') { P.record('6.4', false); P.slip('cu_dilute_acid', `${id.split('_')[2]}(aq) on Cu`); } } else if (t && t.kind !== 'ore') P.record(e.subtopic_id, true, e.subtopic_id === '6.1' ? id : e.family);
    if (id === 'carb_Ca_H2SO4') P.slip('caso4_coating', 'H2SO4(aq) on CaCO3');
    if (stale) { this.lastRx[id] = now; this.hud.reaction(e); if (at && e.balanced_equation) this.labels.equation(at, e.balanced_equation); }
  }
  /** A reaction that happens inside a panel still sends the same structured event. */
  chemEvent(id, ctx) { const rx = this.engine.byId[id]; if (rx) this.engine.emit(this.engine.event(rx, { actor: 'bench', action: 'panel', ...ctx })); }
  saltEvent(salt, res, path) { this.engine.emit(this.engine.event({ id: `salt_${salt.formula}`, subtopic_id: '6.9', family: 'salt_preparation', name: { en: `Preparing ${salt.formula}`, ms: `Penyediaan ${salt.formula}` }, balanced_equation: res.full, ionic_equation: res.ionic, observation: this.codex.byId[`salt_${salt.formula}`].observation, takeaway: this.codex.byId[`salt_${salt.formula}`].takeaway, trigger: { needs: [] }, effect: { type: 'none', damage: 0, vfx: 'none' } }, { actor: 'forge', action: `method_${path}`, pH: null })); }
  toastTest(title, obs, eq, eq2) { this.hud.reaction({ name: title, subtopic_id: '6.11', balanced_equation: eq || '', ionic_equation: eq2 || null, observation_text: obs, family: 'alkali_metal_ion', test: true }); }
  dryLesson(slip) { this.hud.say(chem(T('lili.dry')), { time: 7 }); if (slip) this.progress.slip('dry_reagent', this.combat.reagent() || ''); }

  wire() {
    bus.on('room', () => { this.hud?.room(); if (this.ui?.name === 'friends') this.ui.draw(); if (!this.playing) this.redrawTitle?.(); });
    bus.on('clue', ({ item }) => { if (!this.ui.open) this.hud.say(`${T('lili.clue')} ${LC(item.clue)}`, { time: 12, kind: 'clue' }); });
    bus.on('codex', ({ entry }) => { this.newCodex = true; const n = Object.keys(this.progress.s.codex).length; if (this.once('codexTip')) this.hud.note(T('cx.new'), 'good'); else if (n % 10 === 0) this.hud.note(T('cx.milestone', { n })); this.lastEntry = entry.id; });
    bus.on('quest_change', (d) => { if (d.step && this.playing) { sound.play('good'); this.hud.note(T('quest.step'), 'good'); } });
    bus.on('quest_done', ({ q }) => { if (!this.playing) return; sound.play('unlock'); this.hud.banner(T('quest.done'), `${q.subtopic} ${L(q.title)}`); this.addEnergy(50); });
    bus.on('hydrated', ({ by }) => { if (by === 'spring' && this.once('spring')) this.hud.say(T('lili.spring'), { time: 7 }); });
    bus.on('swap', () => { this.hud.stance(); const i = this.player.active; if (this.once(`hero${i}`) && Object.keys(this.progress.s.codex).length < 12) this.hud.say(T(`lili.hero${i}`), { time: 7 }); });
    bus.on('lang', () => { this.progress.s.settings.lang = lang.cur; this.world.city.relabel(); if (this.hud) this.hud.sayT = 0; });
    addEventListener('pagehide', () => this.progress.save()); document.addEventListener('visibilitychange', () => { if (document.hidden) this.progress.save(); });
    document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement) { if (this.ui.open || this.debugOpen || !this.playing) this.input.unlock(); return; } if (!document.pointerLockElement && this.playing && !this.ui.open && !this.debugOpen) this.ui.show('settings'); });
    addEventListener('keydown', (e) => { if (e.code === 'Backquote' && this.playing && !e.target.closest('input')) { e.preventDefault(); this.toggleDebug(); } });
  }
  onPanel(open) { this.input.clear(); this.input.enabled = !open && this.playing; if (open) this.input.unlock(); else if (this.playing) { if (!this.input.touch && !this.input.noLock) this.input.lock(); $('#view').focus({ preventScroll: true }); this.progress.save(); this.hud.stance(); } }
  toggleDebug(v = !this.debugOpen) { this.debugOpen = v; this.input.clear(); if (v) this.input.unlock(); import('../ui/debug.js').then((m) => m.showDebug(this, v)); }

  /* ---------- start, travel ---------- */
  start() {
    this.playing = true; $('#title').hidden = true; $('#title').innerHTML = ''; $('#hud').hidden = false; document.body.classList.toggle('touch', this.input.touch); $('#touch').hidden = !this.input.touch; sound.start(); this.heroesOnShow(false);
    this.player.teleport(...SPAWN); this.player.yaw = Math.PI; this.camera.first = true; this.camera.yaw = 0; this.camera.pitch = 0.16; this.camera.dist = 6; this.input.enabled = !this.ui.open; if (!this.input.touch && !this.ui.open) this.input.lock(); this.hud.stance(); this.hud.room(); this.hud.banner(T('zone.z1'), T('zone.z1.sub'));
    const fresh = Object.keys(this.progress.s.codex).length < 3; [0, 1, 2].slice(fresh ? 0 : 3).forEach((i) => setTimeout(() => { if (this.playing && this.zone === 'z1' && !this.fight && (i === 0 || !this.hud.met)) this.hud.say(T(`lili.intro${i}`), { time: 8.5 }); }, 1200 + i * 9000)); if (!fresh) this.hud.say(T('lili.back'), { time: 6 });
  }
  /** E: tap for a few drops, hold for excess. Down and up can land in the same frame on a slow computer. */
  skillKey(I, C, p) {
    const press = () => { if (I.hit('KeyE')) this.eDown = C.cd[p.active].e <= 0; }, lift = () => { if (I.up('KeyE') && this.eDown) { this.eDown = false; C.skill(I.span('KeyE') >= 0.45); } };
    if (I.down('KeyE')) { lift(); press(); } else { press(); lift(); }
  }
  toTitle() { this.coop.leave(); this.playing = false; this.qaFight.leave(); this.progress.save(); this.input.enabled = false; this.input.unlock(); $('#hud').hidden = true; $('#touch').hidden = true; this.labels.clear(); this.showTitle?.(); this.heroesOnShow(true); }
  heroesOnShow(v) { this.show = v; const at = [[-2.7, 0], [-0.95, 0.9], [0.95, 0.9], [2.7, 0]]; this.player.models.forEach((m, i) => { m.root.visible = v || i === this.player.active; if (v) { const x = 3.4 + at[i][0], z = 127 - at[i][1]; m.root.position.set(x, this.world.heightAt(x, z), z); m.root.rotation.y = -0.12 * (i - 1.5) - 0.1; } }); }
  travel(z, quiet) { const w = ZONES.find((x) => x.id === z).waypoint; if (this.fight && z !== 'z5') this.qaFight.leave(); this.player.teleport(w[0] + 1.6, w[1] + 1.8); const [cx, cz] = z === 'z1' ? [0, 100] : z === 'z2' ? PLACES.bench : z === 'z3' ? PLACES.forge : z === 'z4' ? PLACES.ores : z === 'z6' ? [CITY.x, CITY.z] : PLACES.arena; this.camera.yaw = Math.atan2(this.player.pos.x - cx, this.player.pos.z - cz); this.camera.pitch = 0.2; this.camera.first = true; this.player.yaw = this.camera.yaw + Math.PI; this.heal(100); if (!quiet) sound.play('unlock'); this.vfx.play('ions', { x: this.player.pos.x, y: this.player.pos.y + 1, z: this.player.pos.z }, '#8ff0e0'); }

  swap(i) { if (this.player.swap(i)) this.vfx.play('ions', { x: this.player.pos.x, y: this.player.pos.y + 1, z: this.player.pos.z }, HEROES[i].main); }
  /** Where the current quest step is, for the minimap and the world marker. */
  marker() {
    const q = this.quests.active; if (!q) return null; const a = q.steps[this.quests.current(q)].at; if (Array.isArray(a)) { const near = q.id === 'q2' ? PATCHES.filter((p) => !this.quests.st(q)[0]?.[p.id]).map((p) => [p.x, p.z])[0] : null; return near || a; }
    if (a === 'crystal') { const got = this.quests.st(q)[0] || {}; let b = null, d = 1e9; for (const c of this.world.crystals) if (c.on && !got[c.salt.id]) { const k = dist2(c.x, c.z, this.player.pos.x, this.player.pos.z); if (k < d) { d = k; b = [c.x, c.z]; } } return b; }
    return PLACES[a] || null;
  }

  interact() {
    const it = this.near; if (!it || this.ui.open) return; const U = this.ui;
    switch (it.kind) {
      case 'waypoint': this.heal(100); U.show('map'); break;
      case 'indicators': U.show('indicators', { patch: it.patch }); break;
      case 'shrine': case 'obelisk': U.show('calc', { station: it.kind }); break;
      case 'lantern_info': U.show('lanterns'); break;
      case 'bench': U.show('bench', this.benchData ||= {}); break;
      case 'gate': U.show('gate'); break;
      case 'hazard': U.show('hazard', { id: it.hazard }); break;
      case 'forge': U.show('forge', {}); break;
      case 'crystal': U.show('crystal', { salt: it.salt, item: it }); break;
      case 'gas': { const g = it.ore ? it.ore.gases : [it.vent.gas]; U.show('gas', { samples: (it.samples ||= g.map((x) => ({ gas: x }))).map((s, i) => (s.gas === g[i] ? s : { gas: g[i] })), from: it.ore?.salt }); if (it.samples.every((s) => s.named)) it.samples = null; break; }
      case 'pillar': this.qaFight.pillar(it.anion); break;
      case 'confirm': this.qaFight.confirm(it.reagent); break;
      case 'arena': this.qaFight.start(); break;
      default: break;
    }
  }
  takeCrystal(it) { it.on = false; it.model.root.visible = false; it.back = this.time + 60; this.vfx.play('ions', { x: it.x, y: it.y + 1, z: it.z }, it.salt.hex); }

  /* ---------- damage ---------- */
  hurtPlayer(d, from) {
    const p = this.player; if (p.inv > 0 || this.dead || this.ui.open) return; p.hp -= d; p.inv = 0.55; this.calm = 0; this.hud.hurt(); sound.play('hurt'); this.camera.shake = Math.max(this.camera.shake, 0.6);
    if (from) { const a = Math.atan2(p.pos.x - from.x, p.pos.z - from.z); p.vel.x += Math.sin(a) * 7; p.vel.z += Math.cos(a) * 7; } if (p.hp <= 0) this.down();
  }
  down() { this.dead = true; this.hud.banner(T('hud.down'), T('hud.down2')); setTimeout(() => { this.dead = false; this.player.hp = this.player.maxHp; this.travel(this.fight ? 'z5' : this.zone, true); }, 1500); }
  kill(e) { const at = { x: e.pos.x, y: e.pos.y + 0.8, z: e.pos.z }; const credit = e.mine || !this.coop.on; e.dead = e.gone = true; e.deadAt = performance.now(); e.root.visible = false; e.back = RESPAWN; this.coop.killed(e); this.labels.drop(e); this.vfx.emit('soft', at, 20, { color: ['#ffffff', '#ffe9a8'], speed: 4, up: 3, g: -5, s0: 0.5, life: 0.8 }); this.vfx.emit('glow', at, 16, { color: '#ffd257', speed: 3, up: 4, g: 0, s0: 0.5, life: 1 }); if (credit) { this.addEnergy(12); bus.emit('defeat', { kind: e.kind, core: e.core }); } }

  /* ---------- the loop ---------- */
  frame(now) {
    const raw = Math.min(0.25, (now - (this.lastT || now)) / 1000); this.lastT = now; const dt = Math.min(0.05, raw); this.perf(raw);
    if (!this.playing) this.idle(dt); else if (!this.ui.open || this.coop.on) this.play(dt); else { const w = this.world, p = this.player.pos; w.env.update(dt * 0.3, this.time, p, this.cam, this.zone); w.rain.update(dt, w.env.clock.rain, this.cam, 0); }
    this.draw(dt); this.input.endFrame();
  }
  /** Reflections first, then the puddles' mirror image, then the picture itself. */
  draw(dt) {
    const { env, city } = this.world, n = env.night, town = this.playing && this.zone === 'z6' && n > 0.35; this.light.town.visible = town; this.light.update(dt, this.scene, `${Math.round(n * 6)},${Math.round(env.clock.rain * 2)},${town}`, n, this.q ? 2.5 : 8);
    city.reflect(this.renderer, this.scene, this.cam, innerHeight * (this.pr || 1)); this.post.render(this.scene, this.cam, n);
  }
  idle(dt) {
    this.time += dt; const a = Math.sin(this.time * 0.09) * 0.09, x = 3.2, z = 126.6, y = this.world.heightAt(x, z) + 1.25, wide = innerWidth / innerHeight, side = wide > 1.15 ? 2.4 : 0, d = wide > 1.15 ? 8.6 : 13;
    this.cam.position.set(x - side + Math.sin(a) * d, y + 0.95, z + Math.cos(a) * d); this.cam.lookAt(x - side, y + (wide > 1.15 ? 0.15 : 0.9), z); for (const m of this.player.models) m.animate(dt, { speed: 0, grounded: true, gliding: false, vy: 0 });
    const f = { x, y, z }; this.world.env.update(dt, this.time, f, this.cam, 'z1'); this.world.update(dt, this.time, f, this.vfx); this.vfx.update(dt);
  }
  play(dt) {
    this.time += dt; const I = this.input, p = this.player, C = this.combat, g = this; this.world.env.clock.shared = this.coop.on; this.progress.s.play += dt; this.calm += dt;
    if (I.enabled && !this.dead) {
      if (I.hit('KeyT')) this.quick.toggle(); if (!this.quick.keys(I)) for (let i = 0; i < 4; i++) if (I.hit(`Digit${i + 1}`)) this.swap(i);
      if (I.hit('KeyR')) this.cycleStance(); if (I.down('Attack') || I.hit('Attack')) C.normal(); this.skillKey(I, C, p); if (I.hit('KeyQ')) C.burst();
      if (I.hit('KeyF')) this.interact(); if (I.hit('KeyJ')) this.ui.show('codex', { tab: this.codexTab(), id: this.lastEntry }); else if (I.hit('KeyM')) this.ui.show('map'); else if (I.hit('KeyK')) this.ui.show('dash'); else if (I.hit('KeyN')) this.ui.show('notebook'); else if (I.hit('KeyP')) this.ui.show('friends'); else if (I.hit('Escape')) this.ui.show('settings');
      if (this.ui.open) return;
    }
    const reading = this.ui.open; p.update(dt, I, this.camera.yaw, this.dead || reading); this.camera.update(dt, I, p, reading); p.model.root.visible = this.camera.cur > 1.25 && !(p.inv > 0.6 && Math.floor(this.time * 14) % 2);
    const ions = p.hero.role === 'hydro' || p.hero.role === 'heat' || p.hydration >= 1; p.model.tint(C.color(), ions ? 1 : 0.12);
    C.update(dt); this.world.env.update(dt, this.time, p.pos, this.cam, this.zone); this.world.update(dt, this.time, p.pos, this.vfx); this.stations.update(dt);
    // ground pH and damage
    this.phHere = this.world.phAt(p.pos.x, p.pos.z); const burn = p.grounded && (this.phHere < 3.5 || this.phHere > 10.5); if (burn && !reading) { this.calm = 0; const deep = this.phHere < 1.5 || this.phHere > 12.6; p.hp -= (deep ? 6 : 2.2) * dt; if (this.once(this.phHere < 7 ? 'burnA' : 'burnB')) this.hud.say(chem(T(this.phHere < 7 ? 'lili.acidSoil' : 'lili.alkaliSoil')), { time: 6 }); if (p.hp <= 0 && !this.dead) this.down(); } else if (this.calm > 5) this.heal(5 * dt);
    const z = this.world.zoneAt(p.pos.x, p.pos.z); if (z !== this.zone) { this.zone = z; if (!this.fight) this.hud.banner(T(`zone.${z}`), T(`zone.${z}.sub`)); if (z === 'z6' && this.once('city')) this.hud.say(chem(T('lili.city')), { time: 9 }); }
    if (p.rained && this.once('rain')) this.hud.say(T('lili.rain'), { time: 7 });
    // enemies
    const co = this.coop, away = co.guest, prey = co.targets(), bite = (x, who) => co.bite(x, who); co.update(dt);
    for (const e of this.enemies) {
      if (e.dead) { if (!e.gone) this.kill(e); if (away) continue; e.back -= dt; if (e.back <= 0 && dist2(e.home[0], e.home[1], p.pos.x, p.pos.z) > 14 && co.clear(e.home[0], e.home[1], 14)) e.revive(); continue; }
      const d = dist2(e.pos.x, e.pos.z, p.pos.x, p.pos.z), near = d < 75; e.root.visible = near; if (!near) { this.labels.plate(e, {}); if (!co.watched(e, 80)) continue; } this.engine.tick(e.chem, dt); if (away) e.follow(dt); else e.update(dt, prey, bite); if (near) this.labels.plate(e, { show: d < 24, name: `${T(e.name)} <span class="fx">${e.label}</span>`, hp: e.hp < e.maxHp ? e.hp / e.maxHp : null, shield: e.chem.shield / 100, auras: this.auras(e.chem), y: e.h + 0.35 });
    }
    if (this.boss.active) { this.engine.tick(this.boss.chem, dt); this.boss.update(dt, p, (b, d) => g.hurtPlayer(d, b.pos), prey); if (this.fight && dist2(p.pos.x, p.pos.z, ...PLACES.arena) > 62) this.qaFight.leave(); }
    for (const t of this.world.targets) if (t.kind === 'totem') this.labels.plate(t, { show: dist2(t.pos.x, t.pos.z, p.pos.x, p.pos.z) < 18, name: T('totem.name'), hp: null, shield: 0, auras: this.auras(t.chem), y: t.h + 0.7 });
    for (const c of this.world.crystals) if (!c.on && c.back < this.time) { c.on = true; c.model.root.visible = true; }
    // nearest thing to use
    let best = null, bd = 9; for (const it of this.world.interact) if (it.on && Math.abs(it.y - p.pos.y) < 4) { const d = dist2(it.x, it.z, p.pos.x, p.pos.z) - it.r; if (d < 0 && d < bd) { bd = d; best = it; } } this.near = best;
    this.mark(); this.vfx.update(dt); this.labels.update(dt); this.hud.update(dt); sound.tick(this.zone, !!this.fight); sound.rain(this.world.env.clock.rain);
    this.saveT = (this.saveT || 0) + dt; if (this.saveT > 12) { this.saveT = 0; this.progress.save(); }
  }
  codexTab() { return this.lastEntry ? this.codex.byId[this.lastEntry].subs[0] : null; }
  mark() {
    const m = this.marker(), el = this.markEl ||= (() => { const d = document.createElement('div'); d.className = 'mark'; d.innerHTML = '<i></i><span></span>'; $('#labels').append(d); return d; })(); if (!m || this.fight) { el.style.display = 'none'; return; }
    const d = dist2(m[0], m[1], this.player.pos.x, this.player.pos.z), q = d > 7 ? this.labels.project(m[0], this.world.heightAt(m[0], m[1]) + 5.2, m[1]) : null; el.style.display = q ? '' : 'none'; if (q) { const x = Math.max(60, Math.min(innerWidth - 60, q[0])), y = Math.max(this.input.touch ? 128 : 70, Math.min(innerHeight - 160, q[1])); el.style.transform = `translate(${x.toFixed(0)}px,${y.toFixed(0)}px) translate(-50%,-100%)`; const t = `${Math.round(d)} m`; if (this.mT !== t) { this.mT = t; el.lastChild.textContent = t; } }
  }
  auras(c) {
    const o = [], tag = (col, t) => o.push(`<span style="--c:${col}">${t}</span>`), R = this.data.reagents; if (c.wet > 0) tag('#2f7fb0', chem('H2O')); if (c.hot > 0) tag('#c65a1e', T('stance.heat')); if (c.dry) tag('#7d7052', chem(R[c.dry.reagent].dry.formula));
    const a = c.acid || c.alkali; if (a) tag(c.acid ? '#c5352c' : '#6246c4', `${chem(`${a.reagent}(aq)`)} pH ${round(this.engine.pH(c), 1).toFixed(1)}`); return o.join('');
  }
  /** Drops quality when frames are slow, only in auto mode. */
  perf(dt) {
    if (document.hidden || this.progress.s.settings.quality !== 'auto') return; this.pt = (this.pt || 0) + dt; this.pn = (this.pn || 0) + 1; if (this.pt < 2.5) return; const ms = (this.pt / this.pn) * 1000; this.pt = this.pn = 0; if (!this.warm) { this.warm = 1; return; }
    if (ms > 27 && this.q > 0) { this.tier = this.q - 1; this.setQuality(this.tier); this.warm = 0; } else if (ms > 34 && this.q === 0 && this.pr > 0.5) { this.pr = Math.max(0.5, this.pr * 0.8); this.resize(); }
  }
  submitSalt(c, a) { this.qaFight.submit(c, a); }
}
