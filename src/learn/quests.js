// Quest steps are data. Every quest listens all the time, so students may do them in any order.
import { bus } from '../core/bus.js';

export class Quests {
  constructor(defs, progress) {
    this.defs = defs; this.p = progress;
    bus.on('*', (d, type) => this.feed(type, d));
  }
  st(q) { return (this.p.s.quests[q.id] ||= {}); }
  stepCount(q, i) { return Object.keys(this.st(q)[i] || {}).length; }
  stepDone(q, i) { return this.stepCount(q, i) >= (q.steps[i].count || 1); }
  done(q) { return q.steps.every((_, i) => this.stepDone(q, i)); }
  get active() { const pick = this.defs.find((q) => q.id === this.p.s.quest); return pick && !this.done(pick) ? pick : this.defs.find((q) => !this.done(q)) || null; }
  current(q) { return q ? q.steps.findIndex((_, i) => !this.stepDone(q, i)) : -1; }
  pick(id) { this.p.s.quest = id; bus.emit('quest_change'); }

  feed(type, d) {
    if (this.p.muted) return;
    for (const q of this.defs) q.steps.forEach((s, i) => {
      if (s.on !== type || this.stepDone(q, i)) return;
      if (s.where && !Object.entries(s.where).every(([k, v]) => (Array.isArray(v) ? v.includes(d[k]) : d[k] === v))) return;
      const m = (this.st(q)[i] ||= {}), key = s.distinct ? String(d[s.distinct]) : `n${Object.keys(m).length}`;
      if (m[key]) return;
      m[key] = 1;
      const fin = this.done(q);
      queueMicrotask(() => { bus.emit('quest_change', { q, i, step: this.stepDone(q, i) }); if (fin) bus.emit('quest_done', { q }); });
    });
  }
}
