// Builds the region and answers spatial questions. Chemistry results arrive as method calls from game.js.
import { THREE, clamp, dist2, smooth, lerp } from './util3d.js';
import { Terrain } from './terrain.js';
import { Environment } from './environment.js';
import * as P from './props.js';
import { City } from './city.js';
import { Rain } from './rain.js';
import { ZONES, LAKE, POND, PATCHES, PLACES, VENTS, CRYSTALS, ORES, WATER_Y, ENEMY_SPAWNS } from './layout.js';
import { makeTarget } from '../chem/engine.js';
import { indicatorBand } from '../chem/calc.js';
import { saltColour } from '../chem/solubility.js';
import { formulaText } from '../ui/format.js';
import { AROUND } from '../entities/cape.js';

export const HAZARD_LOOK = { acid: ['#b33a24', '#ef9a2c'], alkali: ['#5b46b8', '#b9aaf2'], neutral: ['#3f9fb0', '#8fe0d6'] };
const FULL_GAS = 18;

export class World {
  constructor(scene, data) {
    this.scene = scene; this.data = data;
    this.terrain = new Terrain(); scene.add(this.terrain.mesh);
    this.env = new Environment(scene, this.terrain);
    this.colliders = this.env.colliders; this.anim = []; this.interact = []; this.targets = []; this.hazards = {}; this.patchPH = {};
    this._cells = null;
    this._props(); this.city = new City(this, data, this.env); this.rain = new Rain(scene, this.terrain.heightTex);
    this._index(); this._around();
  }
  heightAt(x, z) { return this.terrain.heightAt(x, z); }
  /** What capes feel here: the same gusts as the grass, and whatever is solid next to them. */
  _around() {
    let foot = 0; const out = []; this.time = 0;
    AROUND.wind = (x, y, z, o) => { const s = this.env.clock.storm, g = 0.5 + this.env.gust(x, z, this.time) * (2.6 + s * 2), k = g * (1 + Math.max(0, y - this.heightAt(x, z)) * 0.03); o[0] = k * 1.6; o[1] = g * 0.12; o[2] = k * 0.8; };
    AROUND.posts = (x, y, z) => { foot = y; out.length = 0; for (const c of this._near(x, z)) if (!c.off && c.y0 < y + 1.2 && c.top > y + 0.1 && Math.hypot(x - c.x, z - c.z) < c.r + 2) out.push(c.x, c.z, c.r, c.top); return out; };
    AROUND.ground = (x, z) => this.groundAt(x, z, foot + 0.4);
  }

  /* ---------- collision: a coarse grid over circle colliders ---------- */
  _index() { this._cells = new Map(); for (const c of this.colliders) for (let i = Math.floor((c.x - c.r) / 8); i <= Math.floor((c.x + c.r) / 8); i++) for (let j = Math.floor((c.z - c.r) / 8); j <= Math.floor((c.z + c.r) / 8); j++) { const k = i * 1000 + j; (this._cells.get(k) || this._cells.set(k, []).get(k)).push(c); } }
  _near(x, z) { return this._cells.get(Math.floor(x / 8) * 1000 + Math.floor(z / 8)) || []; }
  pushOut(p, r, feet = p.y) {
    for (const c of this._near(p.x, p.z)) {
      if (c.off || feet > c.top - 0.45 || feet < c.y0 - 3) continue;
      const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), m = c.r + r;
      if (d < m) { const k = d > 0.001 ? m / d : 1; p.x = c.x + (d > 0.001 ? dx * k : m); p.z = c.z + dz * k; }
    }
  }
  groundAt(x, z, y) { let g = this.heightAt(x, z); for (const c of this._near(x, z)) if (!c.off && c.top < 90 && Math.hypot(x - c.x, z - c.z) < c.r && y > c.top - 0.5 && c.top > g) g = c.top; return g; }
  solidAt(x, y, z, pad = 0) { for (const c of this._near(x, z)) if (!c.off && !c.soft && y < c.top && y > c.y0 && Math.hypot(x - c.x, z - c.z) < c.r + pad) return true; return false; }
  collide(x, z, r, h, o = {}) { const y = this.heightAt(x, z), c = { x, z, r, y0: y - 1, top: y + h, ...o }; this.colliders.push(c); return c; }
  waterAt(x, z) { return (dist2(x, z, LAKE.x, LAKE.z) < LAKE.r + 7 || dist2(x, z, POND.x, POND.z) < POND.r + 6) && this.heightAt(x, z) < WATER_Y; }

  zoneAt(x, z) { let b = null, bd = 1e9; for (const q of ZONES) { const d = dist2(x, z, q.x, q.z) / q.r; if (d < bd) { bd = d; b = q; } } return b.id; }

  /** pH of the ground, for the live meter. */
  phAt(x, z) {
    for (const h of Object.values(this.hazards)) { const d = dist2(x, z, h.x, h.z); if (d < h.r + 3) return lerp(h.pH, 7, smooth(h.r, h.r + 3, d)); }
    for (const p of PATCHES) { const d = dist2(x, z, p.x, p.z); if (d < p.r + 2) return lerp(p.pH, 7, smooth(p.r - 4, p.r + 2, d)); }
    return 7;
  }

  add(o, x, z, { y = 0, ry = 0, s = 1 } = {}) { o.root.position.set(x, this.heightAt(x, z) + y, z); o.root.rotation.y = ry; o.root.scale.setScalar(s); this.scene.add(o.root); if (o.update) this.anim.push(o); return o; }
  use(id, x, z, r, key, data = {}) { const it = { id, x, z, r, key, y: this.heightAt(x, z), on: true, ...data }; this.interact.push(it); return it; }

  _props() {
    const D = this.data;
    ZONES.forEach((z) => { this.add(P.waypoint(), ...z.waypoint); this.collide(...z.waypoint, 0.9, 1.2); this.use(`wp_${z.id}`, ...z.waypoint, 3, 'use.waypoint', { kind: 'waypoint', zone: z.id }); });

    // zone 1
    const sf = this.add(P.springFlask(), LAKE.x, LAKE.z - LAKE.r + 1); sf.root.position.y = 0; this.spring = { x: LAKE.x, y: 0.2, z: LAKE.z - LAKE.r + 6 };
    this.collide(0, LAKE.z - LAKE.r - 9, 6, 6); this.collide(5.6, LAKE.z - LAKE.r - 6, 2.6, 3); this.collide(-5.6, LAKE.z - LAKE.r - 6, 2.4, 3);
    const [tx, tz] = PLACES.totem;
    this.totem = this.add(P.litmusTotem(), tx, tz); this.collide(tx, tz, 0.95, 3.5);
    this.targets.push({ id: 'totem', kind: 'totem', pos: new THREE.Vector3(tx, this.heightAt(tx, tz), tz), radius: 1, h: 3.4, chem: makeTarget() });
    this.racks = PATCHES.map((p) => { const k = this.add(P.indicatorRack(D.indicators.indicators), p.x, p.z, { ry: Math.atan2(-p.x, 100 - p.z) }); k.setColors(D.indicators.indicators.map((i) => indicatorBand(i, p.pH).color)); this.collide(p.x, p.z, 1.3, 1.1); this.use(`rack_${p.id}`, p.x, p.z, 3.4, 'use.indicators', { kind: 'indicators', patch: p }); return k; });
    this.add(P.shrine(), ...PLACES.shrine, { ry: 0.2 }); this.collide(...PLACES.shrine, 1.4, 3); this.use('shrine', ...PLACES.shrine, 3.6, 'use.shrine', { kind: 'shrine' });
    this.lanterns = [0, 1, 2].map((i) => {
      const x = PLACES.lanterns[0] + (i - 1) * 3.6, z = PLACES.lanterns[1] + Math.abs(i - 1) * -1, l = this.add(P.lantern(), x, z); this.collide(x, z, 0.6, 2.9);
      l.want = ['HCl', 'H2SO4', 'CH3COOH'][i]; l.lit = false;
      const tag = P.label(`[H\u207a] ${['1.0', '2.0', '0.004'][i]}`, { size: 0.9 }); tag.position.set(0, 3.55, 0); l.root.add(tag);
      this.targets.push({ id: `lantern${i}`, kind: 'lantern', lantern: l, index: i, pos: new THREE.Vector3(x, this.heightAt(x, z), z), radius: 0.8, h: 2.9, chem: makeTarget() });
      return l;
    });
    this.use('lanterns', PLACES.lanterns[0], PLACES.lanterns[1] + 3, 3.4, 'use.lanterns', { kind: 'lantern_info' });

    // zone 2
    this.add(P.obelisk(), ...PLACES.obelisk); this.collide(...PLACES.obelisk, 1.1, 4); this.use('obelisk', ...PLACES.obelisk, 3.6, 'use.obelisk', { kind: 'obelisk' });
    this.add(P.bench(), ...PLACES.bench, { ry: 0.5 }); this.collide(...PLACES.bench, 1.7, 1.2); this.use('bench', ...PLACES.bench, 3.8, 'use.bench', { kind: 'bench' });
    const [gx, gz] = PLACES.gate; this.gate = this.add(P.gate(), gx, gz, { ry: 0.35 }); this.gateCol = this.collide(gx, gz, 2, 5); for (const s of [-1, 1]) this.collide(gx + s * 2.6 * Math.cos(0.35), gz - s * 2.6 * Math.sin(0.35), 0.9, 5); this.collide(gx - 1.3, gz - 3.7, 3.2, 3);
    this.use('gate', gx + 0.9, gz + 2.4, 3.6, 'use.gate', { kind: 'gate' });
    this.add(P.buretteTower(), ...PLACES.burette, { ry: 0.5 }); this.collide(...PLACES.burette, 2.2, 0.5);
    for (const [id, r, kind] of [['spill', 8, 'acid'], ['bog', 8, 'alkali']]) {
      const [x, z] = PLACES[id], ry = id === 'spill' ? 1.2 : -0.3, m = this.add(P.hazardPool(r), x, z, { ry });
      const cx = x + Math.sin(ry) * m.console[1], cz = z + Math.cos(ry) * m.console[1]; this.collide(cx, cz, 0.95, 1.2);
      this.hazards[id] = { id, x, z, r, model: m, state: kind, start: kind, pH: kind === 'acid' ? 1 : 13 };
      this.use(id, cx, cz, 3.4, `use.${id}`, { kind: 'hazard', hazard: id }); this.setHazard(id, kind, kind === 'acid' ? 0.7 : 13);
    }

    // zone 3
    this.add(P.forge(), ...PLACES.forge); this.collide(...PLACES.forge, 1.7, 3.4); for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.52; this.collide(PLACES.forge[0] + Math.cos(a) * 5.7, PLACES.forge[1] + Math.sin(a) * 5.7, 0.5, 6); }
    this.use('forge', ...PLACES.forge, 4.2, 'use.forge', { kind: 'forge' });
    this.crystals = CRYSTALS.map(([id, x, z], i) => { const s = D.salts.collectibles.find((c) => c.id === id), m = this.add(P.crystal(s.shape, s.hex), x, z); const it = this.use(`crystal${i}`, x, z, 2.6, 'use.crystal', { kind: 'crystal', salt: s, model: m }); return it; });

    // zone 4
    const [ox, oz] = PLACES.ores;
    this.ores = ORES.map((salt, i) => {
      const a = (i / ORES.length) * 6.283 + 0.4, x = ox + Math.sin(a) * 14, z = oz + Math.cos(a) * 14, hex = saltColour(D.solubility, salt).hex, m = this.add(P.orePillar(hex), x, z); this.collide(x, z, 0.95, 1.6);
      const tag = P.label(formulaText(salt)); tag.position.y = 3.35; m.root.add(tag);
      const o = { salt, hex, model: m, state: 'cold', t: 0, gases: [], pos: new THREE.Vector3(x, this.heightAt(x, z), z) };
      this.targets.push({ id: `ore_${salt}`, kind: 'ore', ore: o, pos: o.pos, radius: 1, h: 2.6, chem: makeTarget({ solid: salt }) });
      o.use = this.use(`gas_${salt}`, x, z, 3.6, 'use.gas', { kind: 'gas', ore: o, on: false }); return o;
    });
    this.vents = VENTS.map(([x, z], i) => { this.add(P.vent(), x, z); this.collide(x, z, 1.3, 1); const v = { x, z, y: this.heightAt(x, z) + 1.2, gas: ['SO2', 'Cl2', 'H2'][i], t: i * 0.4 }; v.use = this.use(`vent${i}`, x, z, 3.8, 'use.vent', { kind: 'gas', vent: v }); return v; });

    // zone 5
    const [ax, az] = PLACES.arena; this.add(P.arena(), ax, az);
    const pc = { CO3: '#cfe9e2', Cl: '#dfe6ea', SO4: '#ffe0b8', NO3: '#e8c39a' };
    this.pillars = Object.keys(D.qa.anions).map((an, i) => { const a = i * Math.PI / 2 + Math.PI / 4, x = ax + Math.sin(a) * 18.5, z = az + Math.cos(a) * 18.5, m = this.add(P.anionPillar(pc[an]), x, z, { y: 0.2 }); this.collide(x, z, 0.85, 3); const tag = P.label(`${formulaText(D.qa.anions[an].ion)} ?`, { size: 1.25 }); tag.position.y = 5.5; m.root.add(tag); this.use(`pillar_${an}`, x, z, 3.8, 'use.pillar', { kind: 'pillar', anion: an }); return { an, m, pos: new THREE.Vector3(x, this.heightAt(x, z), z) }; });
    const names = { KI: 'KI', K4FeCN6: 'K4Fe(CN)6', K3FeCN6: 'K3Fe(CN)6', KSCN: 'KSCN', Nessler: 'Nessler' }, bc = { KI: '#f7f3dc', K4FeCN6: '#ead35a', K3FeCN6: '#d06a2c', KSCN: '#f3dfe0', Nessler: '#e4c873' };
    Object.keys(D.qa.confirmatory).forEach((k, i) => { const a = Math.PI + (i - 2) * 0.26, x = ax + Math.sin(a) * 19.4, z = az + Math.cos(a) * 19.4, m = this.add(P.bottle(bc[k]), x, z, { y: 0.2 }); this.collide(x, z, 0.65, 1.4); const tag = P.label(formulaText(names[k]), { size: 0.92 }); tag.position.y = 2.55; m.root.add(tag); this.use(`conf_${k}`, x, z, 2.5, 'use.confirm', { kind: 'confirm', reagent: k }); });
    this.use('arena', ax, az + 20, 5, 'use.arena', { kind: 'arena' });
  }

  setQuality(q, half) { this.env.setQuality(q); this.city.setQuality(q, half); this.rain.setQuality(q); }

  setHazard(id, state, pH) {
    const h = this.hazards[id]; h.state = state; h.pH = pH; h.model.setColors(...HAZARD_LOOK[state]);
    this.terrain.paint(h.x, h.z, h.r + 6, { acid: '#b5573a', alkali: '#a79ae0', neutral: '#79b24a' }[state], 0.7);
  }

  /** Heat one ore pillar. rx is the engine event, or null when the salt is stable. */
  decompose(ore, rx, heating, gases) {
    ore.heating = heating; ore.state = 'hot'; ore.t = 0; ore.gases = [...gases]; ore.model.setHeat(1);
    if (heating.residue) ore.model.setColor(heating.hot_hex); else ore.vanish = true;
    ore.use.on = gases.length > 0; ore.gasT = FULL_GAS;
  }

  update(dt, t, focus, vfx) {
    this.time = t; AROUND.wet = this.env.clock.wet; for (const a of this.anim) a.update(dt, t);
    this._drip = (this._drip || 0) - dt;
    if (this._drip <= 0 && dist2(focus.x, focus.z, 0, 50) < 70) { this._drip = 0.09; vfx.emit('soft', { x: this.spring.x, y: 0.25, z: this.spring.z }, 2, { color: '#ffffff', speed: 1.8, up: 1.6, g: -2, s0: 0.5, s1: 1.1, a: 0.55, life: 0.9, spread: 1.1 }); }
    for (const o of this.ores) {
      if (o.state === 'cold') continue;
      o.t += dt; const h = o.heating;
      if (o.state === 'hot' && o.t > 6) { o.state = 'cooled'; o.model.setHeat(0); if (h.residue) o.model.setColor(h.cold_hex); o.justCooled = true; }
      if (o.vanish) { const s = clamp(1 - o.t / 3, 0.001, 1); o.model.ore.scale.setScalar(s); }
      if (o.gasT > 0) { o.gasT -= dt; o.puff = (o.puff || 0) - dt; if (o.puff <= 0) { o.puff = 0.32; const p = { x: o.pos.x, y: o.pos.y + 2.4, z: o.pos.z }; if (o.gases.includes('NO2')) vfx.emit('soft', p, 2, { color: ['#a4521d', '#c06a28'], speed: 0.8, up: 1.3, g: 0.3, s0: 0.6, s1: 2.1, a: 0.55, life: 2 }); else if (o.gases.length) vfx.emit('bubble', p, 2, { color: '#ffffff', speed: 0.6, up: 1.3, g: 0.4, s0: 0.24, s1: 0.5, life: 1.8 }); } if (o.gasT <= 0) o.use.on = false; }
      if (o.t > 34) { o.state = 'cold'; o.vanish = false; o.model.ore.scale.setScalar(1); o.model.setColor(o.hex); this.targets.find((x) => x.ore === o).chem = makeTarget({ solid: o.salt }); }
    }
    this.city.update(dt, t, this.env.cam, this.env.clock, this.env.cur.mid); this.rain.update(dt, this.env.clock.rain, this.env.cam, this.env.gust(focus.x, focus.z, t));
    const GC = { SO2: '#f2f4ec', Cl2: '#c9e06a', H2: '#ffffff', NH3: '#e8e2ff', HCl: '#f6f3ee', CO2: '#ffffff', O2: '#ffffff', NO2: '#a4521d' };
    for (const v of this.vents) { v.t -= dt; if (v.t <= 0 && dist2(focus.x, focus.z, v.x, v.z) < 60) { v.t = 0.28; const col = ['Cl2', 'NO2'].includes(v.gas); vfx.emit(col ? 'soft' : 'bubble', { x: v.x, y: v.y, z: v.z }, 2, { color: GC[v.gas], speed: 0.7, up: 2.2, g: 0.3, s0: 0.45, s1: 1.4, a: col ? 0.6 : 0.85, life: 2, spread: 0.35 }); } }
  }
}
export { ENEMY_SPAWNS };
