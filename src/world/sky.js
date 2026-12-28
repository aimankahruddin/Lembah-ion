// Time of day and weather as plain numbers. In a room it follows the wall clock, so everyone sees the same sky without sending it.
export const DAY = 600; // seconds in a full day, about 57% of it light
const START = 0.39 * DAY, SLOT = 150, RAMP = 14, RAINY = 0.36;
const clamp = (x) => Math.min(1, Math.max(0, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const unit = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
const hash = (n) => { let t = Math.imul(n ^ 136, 0x85ebca6b); t ^= t >>> 13; t = Math.imul(t, 0xc2b2ae35); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };

/** t: 0 = midnight, 0.5 = noon. day and dusk run from 0 to 1. */
export function sunAt(t) {
  const a = 2 * Math.PI * (t - 0.25), up = Math.sin(a) * 0.8 + 0.18;
  return { up, sun: unit([Math.cos(a) * 0.8, up * 0.75, 0.42]), moon: unit([-Math.cos(a) * 0.7, Math.max(0.34, 0.5 - up * 0.35), 0.45]), day: smooth(-0.08, 0.24, up), dusk: Math.exp(-(((up - 0.05) / 0.17) ** 2)) };
}
/** Showers come in blocks of 150 s. The first block of a new game is always dry. */
const rainy = (slot) => (slot > 0 && hash(slot) < RAINY ? 1 : 0);
export function rainAt(sec) { const i = Math.floor(sec / SLOT), k = smooth(0, RAMP, sec - i * SLOT), was = rainy(i - 1); return was + (rainy(i) - was) * k; }

export class SkyClock {
  constructor() { this.sec = 0; this.time = 'cycle'; this.weather = 'auto'; this.shared = false; this.t = START / DAY; this.rain = 0; this.wet = 0; this.storm = 0; }
  /** shadow = 1 where the valley stays dry (Anhydrous Valley, Ember Field). */
  update(dt, shadow = 0) {
    this.sec += dt; const s = this.shared ? Date.now() / 1000 : this.sec;
    this.t = this.time === 'day' ? 0.44 : this.time === 'night' ? 0.93 : ((this.shared ? s : s + START) / DAY) % 1;
    this.storm = this.weather === 'rain' ? 1 : this.weather === 'clear' ? 0 : rainAt(s);
    const want = this.storm * (1 - shadow), step = dt / 2.5; this.rain += Math.max(-step, Math.min(step, want - this.rain));
    this.wet = clamp(this.wet + (this.rain > 0.05 ? (dt / 14) * this.rain : -dt / 80));
  }
}
