// The Unknown Salt Golem fight (6.11): turns skills into qualitative tests and judges the answer.
import { bus } from '../core/bus.js';
import { sound } from '../core/audio.js';
import { T, L } from '../core/i18n.js';
import { chem } from '../ui/format.js';
import { saltColour } from '../chem/solubility.js';

export class QAFight {
  constructor(game) { this.g = game; this.state = null; this.active(false); game.boss.onDead = () => { game.coop.raidOver(); this.win(); }; game.boss.onShake = (v) => { if (game.fight) game.camera.shake = v; }; }
  active(v) { for (const i of this.g.world.interact) { if (i.kind === 'pillar' || i.kind === 'confirm') i.on = v; if (i.kind === 'arena') i.on = !v; } }

  /** Solo: wake the golem. In a room the host picks the salt, so everyone meets the same one. */
  start(formula) { const c = this.g.coop; if (c.on) c.askRaid(formula); else { const s = this.choose(formula); this.wake(s); this.enter(s, !!formula); } }
  choose(formula) { const qa = this.g.qa; let s = formula ? qa.find(formula) : null; if (!s) do s = qa.random(); while (s.formula === this.last && qa.salts.length > 1); this.last = s.formula; return s; }
  /** The golem itself stands up. */
  wake(s, hp) { const g = this.g; g.boss.start(s, saltColour(g.data.solubility, s.formula).hex, hp); g.boss.tint('#cdb8ff'); for (const p of g.world.pillars) p.m.reset(); }
  /** This player joins the fight. */
  enter(s, forced) {
    const g = this.g; this.state = g.fight = { salt: s, evidence: new Map(), out: new Set(), entries: new Set(), cat: null, an: null, over: false, tries: 0, details: [], forced, started: Date.now() };
    g.progress.muted = forced; g.camera.dist = Math.max(g.camera.dist, 9); this.active(true);
    bus.emit('boss_start', {}); g.hud.banner(T('boss.name'), T('boss.intro')); g.hud.say(T(s.soluble ? 'boss.brief' : 'boss.briefInsoluble'), { time: 11 }); g.boss.mute = false; g.boss.play('slam'); g.camera.shake = 1; if (forced) g.hud.note(T('dbg.muted'));
  }
  /** What a test shows for this salt. key is 'NaOH:few', a confirmatory reagent or a pillar name. */
  outcome(key, heated) {
    const g = this.g, Q = g.data.qa, s = this.state.salt, an = Object.keys(Q.anions).find((a) => Q.anions[a].pillar === key);
    if (an) { const r = g.qa.anionTest(s, an); return { kind: 'anion', an, r, title: L(Q.anions[an].reagents), entry: r.positive ? `an_${an}` : null }; }
    if (Q.confirmatory[key]) return { kind: 'confirm', r: g.qa.confirm(s, key), title: L(Q.confirmatory[key].name), entry: `conf_${key}_${s.cat}` };
    const [reagent, amount] = key.split(':'), warm = s.cat === 'NH4' && key === 'NaOH:excess'; // ammonium shows nothing until it is heated
    if (warm && heated) { const n = Q.cations.NH4.naoh; return { kind: 'cation', r: { ...n.in_excess, gas: true, ionic_equation: n.ionic_equation }, title: `${chem('NaOH(aq)')} + ${T('boss.warm')}`, entry: 'qa_NH4_NaOH', heated: true }; }
    return { kind: 'cation', r: warm ? { ...Q.cations.NH4.naoh.few_drops, ionic_equation: null } : g.qa.cationTest(s, reagent, amount), title: `${chem(`${reagent}(aq)`)}, ${T(amount === 'few' ? 'nb.few' : 'nb.excess').toLowerCase()}`, entry: amount === 'excess' && !warm ? `qa_${s.cat}_${reagent}` : null };
  }
  /** Runs one test. mate = the friend who did it, or null when it was you. */
  test(key, heated = false, mate = null, quiet = false) {
    const g = this.g, F = this.state, b = g.boss, x = this.outcome(key, heated), at = { x: b.pos.x, y: b.pos.y + 5, z: b.pos.z };
    if (x.heated) F.heated = true; if (x.entry) this.keep(x.entry); if (x.an) g.world.pillars.find((p) => p.an === x.an).m.setColor(x.r.positive ? { CO3: '#ffffff', Cl: '#ffffff', SO4: '#ffffff', NO3: '#8a4b20' }[x.an] : '#8d9aa0');
    if (quiet) { F.evidence.set(key, x.r); return; }
    if (x.an) { const p = g.world.pillars.find((q) => q.an === x.an), ok = x.r.positive; g.vfx.play(ok ? (x.an === 'CO3' ? 'fizz' : 'precipitate') : 'dry', { x: p.pos.x, y: p.pos.y + 3, z: p.pos.z }, x.an === 'NO3' ? '#8a4b20' : '#ffffff'); sound.play(ok ? 'fizz' : 'dry'); } else if (x.heated) { g.vfx.play('ammonia', at); sound.play('fizz'); } else this.mark(x.kind === 'confirm' ? { ...x.r, precipitate: x.r.positive } : x.r);
    this.log(key, x.kind, x.r, mate ? `${mate.name}: ${x.title}` : x.title, mate); if (!mate) g.coop.op({ o: 'ev', k: key, h: x.heated ? 1 : 0 });
  }
  log(key, kind, r, title, mate) {
    const g = this.g, F = this.state, first = !F.evidence.has(key); F.evidence.set(key, r); if (!mate) bus.emit('boss_test', { kind, key }); // a friend's test helps the notebook, not your own quest
    g.toastTest(title, r.observation); // the equation would name the ion, so it waits until the salt is solved
    if (first) g.addEnergy(18);
  }
  /** Codex entries name the ion too, so they unlock when the salt is solved or the fight ends. */
  keep(id) { this.state.entries.add(id); }
  release() { const F = this.state; for (const id of F.entries) this.g.progress.unlock(id); F.entries.clear(); }
  mark(r) { const g = this.g, b = g.boss, at = { x: b.pos.x, y: b.pos.y + 3.2, z: b.pos.z }; b.bump(); if (r.hex) b.tint(r.hex); else b.tint('#cdb8ff'); if (r.precipitate || r.positive && r.hex) g.vfx.play('precipitate', at, r.hex); else g.vfx.play('water', at); sound.play(r.precipitate ? 'dry' : 'water'); }

  /** A party attack lands on the golem. */
  hit(pay) {
    const g = this.g, b = g.boss, F = this.state, at = { x: b.pos.x, y: b.pos.y + 5, z: b.pos.z }; if (!F || F.over) return;
    if (!b.shielded) { const base = pay.action === 'burst' ? 95 : pay.action === 'skill' ? 42 : 15, d = Math.round(base * (b.state === 'stun' ? 1.8 : 1) * (pay.aqueous ? 1 : 0.2)); b.hurt(d); g.coop.op({ o: 'hit', d }); g.labels.float(at, String(d), { color: '#ffd257', size: pay.action === 'normal' ? 24 : 38 }); g.addEnergy(pay.action === 'normal' ? 4 : 0); g.vfx.play(pay.kind === 'heat' ? 'heat' : 'ions', { x: b.pos.x, y: b.pos.y + 3, z: b.pos.z }, g.combat.color()); return; }
    if (pay.action === 'normal' || pay.action === 'burst') { b.bump(); if (!this.hint || g.time - this.hint > 4) { this.hint = g.time; g.labels.float(at, T('boss.shielded'), { size: 20 }); if (pay.kind === 'alkali') g.hud.note(T('boss.useE')); } return; }
    if (pay.kind === 'heat') { if (F.salt.cat === 'NH4' && F.evidence.has('NaOH:excess')) this.test('NaOH:excess', true); else { g.vfx.play('heat', at); g.hud.note(T(F.evidence.has('NaOH:excess') ? 'boss.warmNothing' : 'boss.warmFirst')); } return; }
    if (pay.kind !== 'alkali') { b.bump(); g.hud.note(T(pay.kind === 'acid' ? 'boss.noAcid' : 'boss.noWater')); return; }
    if (!pay.aqueous) { g.hud.note(T('boss.dry'), 'bad'); return g.progress.slip('dry_reagent', `${pay.reagent} on the golem`); }
    if (pay.reagent === 'KOH') { g.hud.note(chem(T('boss.koh'))); return; }
    const amount = pay.amount === 'excess' ? 'excess' : 'few'; this.test(`${pay.reagent}:${amount}`, F.heated);
    if (F.salt.cat === 'NH4' && pay.reagent === 'NaOH' && amount === 'excess' && !F.heated) g.hud.say(T('boss.tryWarm'), { time: 6 });
  }
  get ready() { return this.state && !this.state.over && this.g.boss.shielded; }
  confirm(reagent) { if (!this.ready) return; this.test(reagent); this.g.player.model.attack(3); }
  pillar(an) { if (this.ready) this.test(this.g.data.qa.anions[an].pillar); }
  /** A friend's result arrives. */
  mateTest(key, heated, mate) { if (this.ready) this.test(key, heated, mate); }

  submit(cat, an) {
    const g = this.g, F = this.state, P = g.progress; if (!F || F.over || !g.boss.shielded) return; const j = g.qa.judge(F.salt, { cat, an }, new Set(F.evidence.keys())); F.tries++;
    if (!P.muted) { P.s.boss.tries++; P.s.boss.log = [...P.s.boss.log, { t: new Date().toISOString(), salt: F.salt.formula, guess: j.guess, correct: j.correct, tests: [...F.evidence.keys()] }].slice(-60); }
    P.record('6.11', j.cation, `cat_${F.salt.cat}`); P.record('6.11', j.anion, `an_${F.salt.an}`);
    if (j.correct) { if (!P.muted) P.s.boss.solved++; g.coop.op({ o: 'ok' }); return this.solved(); }
    for (const m of j.mistakes) {
      const id = m.type === 'anion' ? 'qa_anion' : { 'Al,Pb': 'al_pb', 'Fe2,Fe3': 'fe2_fe3' }[[m.guessed, m.actual].sort().join()] || 'qa_cation'; P.slip(id); const Q = g.data.qa, C = m.type === 'anion' ? Q.anions : Q.cations;
      const by = !m.test ? '' : m.test.kind === 'confirm' ? ` using ${Q.confirmatory[m.test.reagent].formula.replace('(aq)', '')}` : m.test.kind === 'cation' ? ` using ${m.test.reagent}(aq) ${m.test.amount === 'few' ? 'a few drops' : 'in excess'}` : ` using ${Q.anions[m.test.anion].reagents.en.toLowerCase()}`; F.details.push([id, `Failed to distinguish ${C[m.actual].ion} from ${C[m.guessed].ion}${by}${m.done ? ' (test done, result misread)' : ' (test not done)'}`]);
    }
    sound.play('bad'); g.coop.op({ o: 'no' }); if (!g.boss.net) g.boss.counter(); g.hud.banner(T('boss.wrong'), T(!j.cation && !j.anion ? 'boss.wrongBoth' : j.cation ? 'boss.wrongAnion' : 'boss.wrongCation'));
  }
  /** The shield breaks for everyone in the arena. Mastery only counts for the player who answered. */
  solved(mate) {
    const g = this.g, F = this.state; if (!F || F.solved) return; F.solved = true; g.progress.unlock('c_qa'); this.release(); this.reveal(); bus.emit('boss_solved', { formula: F.salt.formula }); g.boss.breakShield(); g.camera.shake = 1.2; g.combat.energy = 100; for (const c of g.combat.cd) c.e = c.q = 0;
    g.hud.banner(chem(F.salt.formula), mate ? T('co.solved', { n: mate.name }) : T('boss.correct')); this.active(false); for (const i of g.world.interact) if (i.kind === 'arena') i.on = false; if (mate && g.ui.name === 'notebook') g.ui.close();
  }
  /** Arrived after the shield broke: join the fight, but no credit for the answer. */
  late() { this.state.solved = true; this.reveal(); this.active(false); for (const i of this.g.world.interact) if (i.kind === 'arena') i.on = false; }
  mateWrong() { if (!this.state) return; sound.play('bad'); this.g.hud.banner(T('boss.wrong'), T('co.teamWrong')); }
  /** Shows the ionic equations behind the evidence once the answer is known. */
  reveal() { const { cat, an } = this.state.salt, Q = this.g.data.qa, a = Q.anions[an]; this.g.toastTest(T('boss.equations', { f: this.state.salt.formula }), T('boss.recorded'), Q.cations[cat].naoh.ionic_equation, a.ionic_equation); }
  flush() { const F = this.state, P = this.g.progress; if (!F || P.muted) return; for (const [id, d] of F.details) { const m = P.s.mis[id]; if (m && !m.details.includes(d)) m.details = [...m.details, d].slice(-5); } F.details = []; }
  win() {
    const g = this.g, F = this.state; if (!F) return; F.over = true; this.flush(); if (!g.progress.muted) g.progress.s.boss.defeated++; bus.emit('boss_defeated', { formula: F.salt.formula, tries: F.tries }); g.hud.banner(T('boss.down'), T('boss.summary', { f: chem(F.salt.formula), n: F.tries, t: F.evidence.size })); sound.play('good'); this.end();
  }
  end() { const g = this.g; if (this.state) this.release(); if (!g.coop.raid) g.boss.stop(); this.active(false); this.state = g.fight = null; g.progress.muted = false; g.progress.save(); }
  leave() { if (!this.state) return; this.flush(); this.end(); this.g.hud.note(T('boss.left')); }
}
