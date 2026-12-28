// Student record: mastery per subtopic, misconceptions, codex unlocks, save file and lab report.
import { bus } from '../core/bus.js';
import { SUBTOPICS } from './codex.js';
import { chemText } from '../ui/format.js';

const KEY = 'lembah-ion.save.v1';
/** How many different successes count as full coverage of a subtopic. */
export const TARGETS = { 6.1: 4, 6.2: 6, 6.3: 3, 6.4: 5, 6.5: 3, 6.6: 3, 6.7: 2, 6.8: 6, 6.9: 3, '6.10': 5, 6.11: 4 };

const fresh = () => ({
  v: 1, name: '', cls: '', created: Date.now(), play: 0, quest: null,
  subs: Object.fromEntries(SUBTOPICS.map((s) => [s, { keys: {}, right: 0, wrong: 0, recent: [] }])),
  codex: {}, mis: {}, quests: {}, boss: { tries: 0, solved: 0, defeated: 0, log: [] }, bag: { flask: null, crystals: {}, salts: {} }, world: { gate: false },
  settings: { nick: '', lang: 'en', ize: false, sound: true, music: true, sens: 1, invert: false, quality: 'auto', time: 'cycle', weather: 'auto' },
});

export class Progress {
  constructor(data, codex) { this.data = data; this.codex = codex; this.mis = Object.fromEntries(data.misconceptions.items.map((m) => [m.id, m])); this.s = fresh(); this.load(); this.muted = false; }

  load() { try { const j = JSON.parse(localStorage.getItem(KEY)); if (j?.v === 1) this.s = this.merge(j); this.hadSave = !!j; } catch { this.hadSave = false; } }
  merge(j) { const f = fresh(); for (const k in f) if (f[k] && typeof f[k] === 'object' && !Array.isArray(f[k])) f[k] = { ...f[k], ...j[k] }; else if (k in j) f[k] = j[k]; for (const s of SUBTOPICS) f.subs[s] = { keys: {}, right: 0, wrong: 0, recent: [], ...f.subs[s] }; return f; }
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.s)); return true; } catch { return false; } }
  reset() { const set = this.s.settings; this.s = fresh(); this.s.settings = set; this.save(); }
  importSave(text) { const j = JSON.parse(text); if (j?.v !== 1 || !j.subs) throw new Error('not a save file'); this.s = this.merge(j); this.save(); }

  /** One assessed action. key names the distinct success, so repeating one task cannot fill the bar. */
  record(sub, ok, key) {
    if (this.muted) return;
    const x = this.s.subs[sub]; if (ok) { x.right++; if (key) x.keys[key] = (x.keys[key] || 0) + 1; } else x.wrong++;
    x.recent = [...x.recent, ok ? 1 : 0].slice(-10);
    bus.emit('mastery', { sub, ok, value: this.mastery(sub) });
  }
  accuracy(sub) { const r = this.s.subs[sub].recent; return r.length ? r.reduce((a, b) => a + b, 0) / r.length : 0; }
  /** mastery = coverage x (40% + 60% of accuracy over the last 10 tries) */
  mastery(sub) { const c = Math.min(1, Object.keys(this.s.subs[sub].keys).length / TARGETS[sub]); return Math.round(100 * c * (0.4 + 0.6 * this.accuracy(sub))); }
  overall() { return Math.round(SUBTOPICS.reduce((a, s) => a + this.mastery(s), 0) / SUBTOPICS.length); }

  /** Logs a misconception. From the second time on, asks the UI to show its clue. */
  slip(id, detail = '') {
    if (this.muted) return;
    const m = (this.s.mis[id] ||= { n: 0, details: [] }); m.n++; m.last = Date.now();
    if (detail && !m.details.includes(detail)) m.details = [...m.details, detail].slice(-5);
    bus.emit('misconception', { id, n: m.n, item: this.mis[id] });
    if (m.n >= 2) bus.emit('clue', { id, item: this.mis[id] });
  }

  unlock(id, extra) {
    if (!this.codex.byId[id] || this.muted) return false;
    const was = this.s.codex[id]; this.s.codex[id] = { t: was?.t || Date.now(), ...(was || {}), ...(extra || {}) };
    if (!was) bus.emit('codex', { id, entry: this.codex.byId[id] });
    return !was;
  }
  codexCount(sub) { const l = this.codex.entries.filter((e) => e.subs.includes(sub)); return [l.filter((e) => this.s.codex[e.id]).length, l.length]; }

  report() {
    const s = this.s, title = (k) => this.data.en[`sub.${k}`];
    return {
      report: 'Lembah Ion lab report', syllabus: 'KSSM Chemistry Form 4, Chapter 6: Acid, Base and Salt', generated: new Date().toISOString(),
      student: { name: s.name || '', class: s.cls || '' }, minutes_played: Math.round(s.play / 60), overall_mastery_percent: this.overall(),
      subtopics: SUBTOPICS.map((k) => ({ id: k, title: title(k), mastery_percent: this.mastery(k), correct: s.subs[k].right, incorrect: s.subs[k].wrong, codex_unlocked: this.codexCount(k)[0], codex_total: this.codexCount(k)[1] })),
      equations_unlocked: Object.keys(s.codex).map((id) => this.codex.byId[id]).filter((e) => e && (e.equation || e.ionic)).map((e) => ({ subtopic: e.subs[0], title: e.title.en, equation: s.codex[e.id].eq || e.equation || null, ionic_equation: s.codex[e.id].ionic || e.ionic || null })),
      qualitative_analysis_boss: { submissions: s.boss.tries, correct: s.boss.solved, accuracy_percent: s.boss.tries ? Math.round((100 * s.boss.solved) / s.boss.tries) : null, log: s.boss.log },
      misconceptions: Object.entries(s.mis).sort((a, b) => b[1].n - a[1].n).map(([id, m]) => ({ id, subtopic: this.mis[id].subtopic_id, title: this.mis[id].title.en, times: m.n, details: m.details })),
    };
  }
  csv() {
    const r = this.report(), rows = [], q = (v) => { let x = v == null ? '' : String(v); if (/^[=+\-@]/.test(x) && Number.isNaN(+x)) x = `'${x}`; return /[",\n]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x; }, add = (...c) => rows.push(c.map(q).join(','));
    add('Lembah Ion lab report'); add('Syllabus', r.syllabus); add('Generated', r.generated); add('Name', r.student.name); add('Class', r.student.class); add('Minutes played', r.minutes_played); add('Overall mastery %', r.overall_mastery_percent); add('');
    add('Subtopic', 'Title', 'Mastery %', 'Correct', 'Incorrect', 'Codex unlocked', 'Codex total'); r.subtopics.forEach((x) => add(x.id, x.title, x.mastery_percent, x.correct, x.incorrect, x.codex_unlocked, x.codex_total)); add('');
    const b = r.qualitative_analysis_boss; add('Unknown Salt Golem submissions', b.submissions); add('Correct', b.correct); add('Accuracy %', b.accuracy_percent); add('');
    add('Misconception', 'Subtopic', 'Times', 'Details'); r.misconceptions.forEach((m) => add(m.title, m.subtopic, m.times, m.details.map(chemText).join('; '))); add('');
    add('Subtopic', 'Entry', 'Equation', 'Ionic equation'); r.equations_unlocked.forEach((e) => add(e.subtopic, chemText(e.title), chemText(e.equation), chemText(e.ionic_equation)));
    return `\ufeff${rows.join('\r\n')}\r\n`;
  }
}
