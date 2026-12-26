// World objects that react to attacks: the Litmus Totem (6.1), Ion Lanterns (6.3) and heat ores (6.10).
import { bus } from '../core/bus.js';
import { sound } from '../core/audio.js';
import { T, L } from '../core/i18n.js';
import { indicatorBand, ionConcentration } from '../chem/calc.js';
import { chem } from '../ui/format.js';

export class Stations {
  constructor(game) { this.g = game; this.litmus = game.data.indicators.indicators.find((i) => i.id === 'litmus'); this.totemState = 'dry'; }
  top(t) { return { x: t.pos.x, y: t.pos.y + t.h, z: t.pos.z }; }

  totem(t, pay) {
    const g = this.g; if (pay.kind === 'heat') { g.labels.float(this.top(t), T('fx.none'), { color: '#e6d9bd', size: 18 }); return; }
    g.hitTarget = t; const out = g.engine.apply(t.chem, pay); g.hitTarget = null;
    if (out.inactive) { g.labels.float(this.top(t), T('fx.litmusDry'), { color: '#e6d9bd', size: 18 }); g.progress.unlock('c_dry'); bus.emit('dry_hit', { target: 'totem', reagent: pay.reagent }); g.hud.say(chem(T('lili.totemDry', { f: g.data.reagents[pay.reagent].dry.formula })), { time: 8 }); return; }
    this.readTotem(t);
  }
  readTotem(t, quiet) {
    const g = this.g, c = t.chem, s = c.acid ? 'acid' : c.alkali ? 'alkali' : 'neutral'; if (s === this.totemState) return; this.totemState = s;
    g.world.totem.setColor(s === 'neutral' ? '#c9a6dc' : indicatorBand(this.litmus, g.engine.pH(c)).color);
    if (quiet || s === 'neutral') return; bus.emit('totem', { result: s }); g.progress.record('6.1', true, `totem_${s}`); sound.play('unlock'); g.vfx.ring(t.pos, 4, s === 'acid' ? '#ff6a5a' : '#6a8bff'); g.hud.say(chem(T(`lili.totem_${s}`)), { time: 7 });
  }

  lantern(t, pay) {
    const g = this.g, l = t.lantern, R = g.data.reagents; if (pay.kind === 'water') { if (!l.lit) l.set(0); return; }
    if (pay.kind !== 'acid') { g.labels.float(this.top(t), T('fx.lanternAcid'), { size: 17 }); return; }
    if (!pay.aqueous) { g.labels.float(this.top(t), T('fx.dry'), { color: '#e6d9bd', size: 18 }); return g.dryLesson(true); }
    if (pay.M > 1) { g.hud.note(chem(T('lan.tap'))); return; }
    const h = ionConcentration(R[pay.reagent], 1), want = ionConcentration(R[l.want], 1), ok = Math.abs(h - want) < 0.02 * want; if (l.lit) return;
    g.labels.float(this.top(t), chem(`[H^+] = ${h < 0.1 ? h.toFixed(3) : h.toFixed(1)}`), { cls: 'dmg eq', life: 2.2, up: 0.6 }); l.set(ok ? 1.2 : 0.3); g.progress.record('6.3', ok, `lantern_${t.index}`);
    if (ok) { l.lit = true; g.progress.unlock('c_strength'); if (l.want === 'H2SO4') g.progress.unlock('c_basicity'); bus.emit('lantern', { index: t.index, reagent: pay.reagent }); sound.play('good'); g.addEnergy(20); g.hud.say(chem(T(`lili.lantern_${l.want}`)), { time: 8 }); } else { sound.play('bad'); setTimeout(() => { if (!l.lit) l.set(0); }, 2200); if (l.want === 'H2SO4' && pay.reagent !== 'CH3COOH') g.progress.slip('diprotic_ignored', `${pay.reagent}`); else if (l.want === 'CH3COOH' || pay.reagent === 'CH3COOH') g.progress.slip('weak_means_dilute', `${pay.reagent}`); g.hud.note(chem(T(h > want ? 'lan.tooMuch' : 'lan.tooLittle')), 'bad'); }
  }

  ore(t, pay) {
    const g = this.g, o = t.ore; if (o.state !== 'cold') return; if (pay.kind !== 'heat') { if (pay.kind === 'water') return; if (g.once(`oreHeat${Math.floor(g.time / 6)}`)) g.hud.note(T('fx.needHeat')); return; }
    g.hitTarget = t; const out = g.engine.apply(t.chem, pay); g.hitTarget = null; const ev = out.events.find((e) => e.type === 'reaction'); if (!ev) return;
    const rx = g.engine.byId[ev.id]; if (ev.no_reaction) { if (g.time - (o.last || -9) < 3) return; o.last = g.time; g.labels.float(this.top(t), T('fx.stable'), { size: 18 }); o.model.setHeat(1); setTimeout(() => o.model.setHeat(0), 1500); bus.emit('ore_heated', { salt: o.salt }); g.progress.record('6.10', !o.tried, `heat_${o.salt}`); if (o.tried) g.progress.slip('stable_carbonate', o.salt); o.tried = true; return; }
    g.world.decompose(o, ev, rx.heating, rx.gases || (rx.gas ? [rx.gas] : [])); g.vfx.play(ev.effect.vfx, this.top(t)); sound.play('heat'); g.progress.record('6.10', true, `heat_${o.salt}`); g.addEnergy(15); bus.emit('ore_heated', { salt: o.salt });
    if (rx.heating.residue) g.hud.say(chem(T('lili.hot', { f: rx.heating.residue, c: L(rx.heating.hot) })), { time: 6 });
  }
  update(dt) {
    const g = this.g; for (const t of g.world.targets) { if (t.kind !== 'totem') continue; g.engine.tick(t.chem, dt); if (this.totemState !== 'neutral' && this.totemState !== 'dry' && !t.chem.acid && !t.chem.alkali) this.readTotem(t, true); }
    for (const o of g.world.ores) if (o.justCooled) { o.justCooled = false; if (o.heating.residue && Math.hypot(o.pos.x - g.player.pos.x, o.pos.z - g.player.pos.z) < 26) g.hud.say(chem(T('lili.cold', { f: o.heating.residue, h: L(o.heating.hot), c: L(o.heating.cold) })), { time: 7 }); }
  }
}
