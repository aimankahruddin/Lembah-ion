// Reaction Engine. Knows nothing about 3D: it takes a target's chemical state plus one hit, and returns events.
import { parseEquation, solutionPH, ionConcentration, clampPH, round } from './calc.js';

const AURA_TIME = 14, WET_TIME = 16, HOT_TIME = 7, DRY_TIME = 12;
const HIT_VOLUME = 50; // cm^3 of solution delivered by one hit

/** A fresh chemical state for an enemy or prop. */
export function makeTarget(o = {}) {
  return { solid: null, ions: [], dryCore: null, shield: 0, wet: 0, hot: 0, acid: null, alkali: null, dry: null, ...o };
}

export class ReactionEngine {
  constructor({ reagents, reactions, emit = () => {} }) {
    this.reagents = reagents;
    this.reactions = reactions;
    this.byId = Object.fromEntries(reactions.map((r) => [r.id, r]));
    this.emit = emit;
  }

  /** Every tag that is true for this target right now. */
  tags(t) {
    const s = new Set();
    if (t.solid) s.add(`solid:${t.solid}`);
    for (const i of t.ions) s.add(`ion:${i}`);
    if (t.wet > 0) s.add('water');
    if (t.hot > 0) s.add('heat');
    if (t.acid) s.add(`acid:${t.acid.reagent}`);
    if (t.alkali) s.add(`alkali:${t.alkali.reagent}`);
    if (t.dry) s.add(`dry:${t.dry.reagent}`);
    return s;
  }

  match(tags, mustInclude) {
    let best = null;
    for (const r of this.reactions) {
      const needs = r.trigger?.needs;
      if (!needs || !needs.every((n) => tags.has(n))) continue;
      if (mustInclude && !needs.some((n) => mustInclude.includes(n))) continue;
      if (!best || needs.length > best.trigger.needs.length) best = r;
    }
    return best;
  }

  /** The structured event the rest of the game listens to. */
  event(rx, ctx = {}) {
    const p = rx.balanced_equation ? parseEquation(rx.balanced_equation) : null;
    const states = {};
    if (p) for (const x of [...p.left, ...p.right]) states[x.formula] = x.state;
    return {
      type: 'reaction', id: rx.id, family: rx.family, subtopic_id: ctx.subtopic_id || rx.subtopic_id, name: rx.name,
      reactants: p ? p.left.map((x) => x.formula) : rx.trigger.needs.map((n) => n.split(':')[1]).filter(Boolean),
      products: p ? p.right.map((x) => x.formula) : [],
      balanced_equation: rx.balanced_equation, ionic_equation: rx.ionic_equation, state_symbols: states,
      observation_text: rx.observation, takeaway: rx.takeaway, gas: rx.gas || null,
      simplification: rx.simplification || null, no_reaction: !!rx.no_reaction, effect: rx.effect, ...ctx,
    };
  }

  pH(t) {
    if (t.acid) return clampPH(-Math.log10(Math.max(1e-7, this._free(t.acid))));
    if (t.alkali) return clampPH(14 + Math.log10(Math.max(1e-7, this._free(t.alkali))));
    return 7;
  }

  /** Free H+ or OH- in mol dm^-3 for an aura. */
  _free(a) {
    const g = this.reagents[a.reagent];
    const M = (a.mol / g.basicity) / (a.V / 1000);
    return ionConcentration(g, M);
  }

  /**
   * hit = { kind: 'water'|'acid'|'alkali'|'heat', reagent, M, aqueous, actor, action, power }
   * returns { events, damage, inactive }
   */
  apply(t, hit) {
    const out = { events: [], damage: 0, inactive: false };
    const push = (rx, ctx) => { const e = this.event(rx, { actor: hit.actor, action: hit.action, pH: round(this.pH(t), 1), ...ctx }); out.events.push(e); this.emit(e); return e; };
    const power = hit.power ?? 1;

    if (hit.kind === 'water') {
      t.wet = WET_TIME;
      out.damage = 2 * power;
      const dry = t.dry || (t.dryCore ? { reagent: t.dryCore, M: 1 } : null);
      if (dry) {
        t.dry = dry;
        const rx = this.match(this.tags(t), [`dry:${dry.reagent}`]);
        t.dry = null;
        t.dryCore = null;
        const g = this.reagents[dry.reagent];
        t[g.class] = { reagent: dry.reagent, mol: (dry.M ?? 1) * g.basicity * HIT_VOLUME / 1000, V: HIT_VOLUME, ttl: AURA_TIME };
        if (rx) { push(rx); out.damage += rx.effect.damage * power; }
      } else {
        const a = t.acid || t.alkali;
        if (a) { a.V *= 2; out.diluted = true; }
      }
      return out;
    }

    if (hit.kind === 'heat') {
      t.hot = HOT_TIME;
      out.damage = 7 * power;
      const rx = this.match(this.tags(t), ['heat']);
      if (rx) this._react(t, rx, hit, out, push, power);
      return out;
    }

    // acid or alkali
    const g = this.reagents[hit.reagent];
    const M = hit.M ?? 1;
    const aqueous = hit.aqueous || t.wet > 0;
    if (!aqueous) {
      t.dry = { reagent: hit.reagent, M, ttl: DRY_TIME };
      out.inactive = true;
      out.damage = 1;
      const e = { type: 'dry_inactive', subtopic_id: '6.1', reagent: hit.reagent, form: g.dry, actor: hit.actor, action: hit.action };
      out.events.push(e);
      this.emit(e);
      return out;
    }
    if (t.dryCore) { // a dry target meets a solution: the water in it ionises the core first
      const extra = this.apply(t, { kind: 'water', power: 0, actor: hit.actor });
      out.events.push(...extra.events);
    }

    const mol = (M * HIT_VOLUME / 1000) * g.basicity;
    const free = ionConcentration(g, M);
    out.damage = (g.strength === 'strong' ? 9 * Math.min(free, 2.5) : 2.5) * power;
    if (g.strength === 'weak') out.dot = { dps: 2.5, time: 8 };

    const other = g.class === 'acid' ? 'alkali' : 'acid';
    if (t[other]) {
      const acid = g.class === 'acid' ? hit.reagent : t[other].reagent;
      const alk = g.class === 'acid' ? t[other].reagent : hit.reagent;
      const rx = this.match(new Set([`acid:${acid}`, `alkali:${alk}`]));
      const left = t[other].mol - mol;
      const V = t[other].V + HIT_VOLUME;
      if (left > 1e-6) { t[other].mol = left; t[other].V = V; } else {
        t[other] = null;
        if (left < -1e-6) t[g.class] = { reagent: hit.reagent, mol: -left, V, ttl: AURA_TIME };
      }
      const excess = Math.abs(left) <= 1e-6 ? 'none' : left > 0 ? other : g.class;
      if (rx) { push(rx, { excess }); out.damage += rx.effect.damage * power; }
      return out;
    }

    const cur = t[g.class];
    t[g.class] = cur && cur.reagent === hit.reagent
      ? { ...cur, mol: cur.mol + mol, V: cur.V + HIT_VOLUME, ttl: AURA_TIME }
      : { reagent: hit.reagent, mol, V: HIT_VOLUME, ttl: AURA_TIME };
    const rx = this.match(this.tags(t), [`${g.class}:${hit.reagent}`]);
    if (rx) this._react(t, rx, hit, out, push, power);
    return out;
  }

  _react(t, rx, hit, out, push, power) {
    const e = push(rx);
    const fx = rx.effect;
    if (rx.no_reaction) { out.damage = Math.min(out.damage, 1); out.noReaction = true; return e; }
    out.damage += fx.damage * power;
    if (fx.type === 'shield_break') t.shield = Math.max(0, t.shield - fx.shield);
    if (fx.type === 'snare') out.snare = fx.duration_s;
    if (fx.type === 'transform') { t.solid = fx.becomes; t.hot = 0; }
    // the acid or alkali that reacted is used up
    if (rx.trigger.needs.some((n) => n.startsWith('acid:'))) t.acid = null;
    if (rx.trigger.needs.some((n) => n.startsWith('alkali:'))) t.alkali = null;
    if (rx.id.startsWith('ammonium_')) t.hot = 0;
    return e;
  }

  /** Count down auras. */
  tick(t, dt) {
    t.wet = Math.max(0, t.wet - dt);
    t.hot = Math.max(0, t.hot - dt);
    for (const k of ['acid', 'alkali', 'dry']) if (t[k] && (t[k].ttl -= dt) <= 0) t[k] = null;
  }

  /** pH of a plain solution, for HUD and tests. */
  solutionPH(id, M) { return solutionPH(this.reagents[id], M); }
}
