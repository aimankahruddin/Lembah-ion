// All sound is synthesised, so there is nothing to download. Music is a slow gamelan-like pattern.
export class Sound {
  constructor() { this.on = true; this.music = true; }
  start() {
    if (this.c) { this.c.resume(); return; }
    try {
      this.c = new (window.AudioContext || window.webkitAudioContext)();
      this.out = this.c.createGain(); this.out.gain.value = this.on ? 0.5 : 0; this.out.connect(this.c.destination);
      this.bus = this.c.createGain(); this.bus.gain.value = this.music ? 0.32 : 0;
      const d = this.c.createDelay(1), f = this.c.createGain(); d.delayTime.value = 0.37; f.gain.value = 0.32; this.bus.connect(this.out); this.bus.connect(d); d.connect(f); f.connect(d); f.connect(this.out);
      const n = this.c.sampleRate; this.noise = this.c.createBuffer(1, n, n); const a = this.noise.getChannelData(0); for (let i = 0; i < n; i++) a[i] = Math.random() * 2 - 1;
      this.next = this.c.currentTime + 0.3; this.step = 0; this.zone = 'z1';
    } catch { this.c = null; }
  }
  setOn(v) { this.on = v; if (this.out) this.out.gain.value = v ? 0.5 : 0; }
  setMusic(v) { this.music = v; if (this.bus) this.bus.gain.value = v ? 0.32 : 0; }
  tone(f, t, len, g, type = 'sine', to = this.out, slide) {
    const o = this.c.createOscillator(), a = this.c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + len);
    a.gain.setValueAtTime(0.0001, t); a.gain.exponentialRampToValueAtTime(g, t + 0.008); a.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(a).connect(to); o.start(t); o.stop(t + len + 0.05);
  }
  hiss(t, len, g, freq, q = 1, type = 'bandpass', to) {
    const s = this.c.createBufferSource(), f = this.c.createBiquadFilter(), a = this.c.createGain(); s.buffer = this.noise; s.loop = true; f.type = type; f.frequency.setValueAtTime(freq, t); if (to) f.frequency.exponentialRampToValueAtTime(to, t + len); f.Q.value = q;
    a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(f).connect(a).connect(this.out); s.start(t, Math.random()); s.stop(t + len + 0.02);
  }
  play(n) {
    if (!this.c || !this.on) return; const t = this.c.currentTime;
    switch (n) {
      case 'water': this.hiss(t, 0.28, 0.3, 900, 1.2, 'bandpass', 2600); this.tone(520, t, 0.14, 0.1, 'sine', this.out, 920); break;
      case 'acid': this.hiss(t, 0.22, 0.25, 3200, 2); this.tone(300, t, 0.12, 0.08, 'triangle', this.out, 180); break;
      case 'alkali': this.tone(660, t, 0.2, 0.09, 'triangle', this.out, 440); this.hiss(t, 0.12, 0.12, 1800, 2); break;
      case 'heat': this.hiss(t, 0.4, 0.4, 500, 0.7, 'lowpass', 180); break;
      case 'pop': this.tone(190, t, 0.22, 0.5, 'sine', this.out, 48); this.hiss(t, 0.1, 0.4, 1400, 0.8); break;
      case 'fizz': for (let i = 0; i < 9; i++) this.tone(700 + Math.random() * 1500, t + i * 0.045, 0.05, 0.05, 'sine', this.out, 1900); this.hiss(t, 0.6, 0.15, 5200, 0.8, 'highpass'); break;
      case 'dry': this.hiss(t, 0.09, 0.14, 700, 1.5); break;
      case 'jump': this.tone(260, t, 0.14, 0.07, 'sine', this.out, 420); break;
      case 'dash': this.hiss(t, 0.22, 0.16, 1200, 0.8, 'bandpass', 400); break;
      case 'hurt': this.tone(150, t, 0.18, 0.22, 'square', this.out, 80); break;
      case 'swap': this.tone(620, t, 0.09, 0.07, 'triangle'); this.tone(930, t + 0.05, 0.12, 0.07, 'triangle'); break;
      case 'ui': this.tone(880, t, 0.06, 0.05, 'triangle'); break;
      case 'good': [523, 659, 784, 1046].forEach((f, i) => this.tone(f, t + i * 0.08, 0.4, 0.09, 'triangle')); break;
      case 'bad': this.tone(233, t, 0.22, 0.12, 'triangle'); this.tone(185, t + 0.13, 0.32, 0.12, 'triangle'); break;
      case 'unlock': [784, 988, 1318].forEach((f, i) => this.tone(f, t + i * 0.06, 0.5, 0.05)); break;
      case 'shatter': for (let i = 0; i < 12; i++) this.tone(1200 + Math.random() * 3000, t + Math.random() * 0.3, 0.3, 0.05); this.hiss(t, 0.7, 0.5, 2600, 0.5); this.tone(110, t, 0.6, 0.4, 'sine', this.out, 40); break;
      case 'slam': this.tone(90, t, 0.5, 0.6, 'sine', this.out, 34); this.hiss(t, 0.35, 0.4, 260, 0.6, 'lowpass'); break;
      default: break;
    }
  }
  /** A soft bed of rain that follows the shower. */
  rain(v) {
    if (!this.c || !this.noise) return; if (!this.wash) { if (v < 0.02) return; const s = this.c.createBufferSource(), f = this.c.createBiquadFilter(), h = this.c.createBiquadFilter(), a = this.wash = this.c.createGain(); s.buffer = this.noise; s.loop = true; f.type = 'lowpass'; f.frequency.value = 2600; h.type = 'highpass'; h.frequency.value = 420; a.gain.value = 0; s.connect(f).connect(h).connect(a).connect(this.out); s.start(); }
    if (Math.abs(v - (this.rv ?? -1)) > 0.02) { this.rv = v; this.wash.gain.setTargetAtTime(v * 0.1, this.c.currentTime, 0.6); }
  }
  /** Call every frame: schedules a few bell notes ahead. */
  tick(zone, tense) {
    if (!this.c || !this.on || !this.music || this.c.state !== 'running') return;
    if (this.next < this.c.currentTime - 1) this.next = this.c.currentTime + 0.1;
    const scale = { z1: [0, 2, 4, 7, 9], z2: [0, 2, 5, 7, 9], z3: [0, 4, 5, 7, 11], z4: [0, 1, 5, 7, 8], z5: [0, 1, 3, 7, 8], z6: [0, 3, 5, 7, 10] }[zone] || [0, 2, 4, 7, 9];
    const beat = tense ? 0.21 : 0.36;
    while (this.next < this.c.currentTime + 0.3) {
      const s = this.step++, t = this.next, hz = (i, o) => 146.8 * 2 ** ((scale[((i % 5) + 5) % 5] + 12 * (o + Math.floor(i / 5))) / 12);
      const bell = (f, g, l) => { this.tone(f, t, l, g, 'sine', this.bus); this.tone(f * 2.76, t, l * 0.35, g * 0.25, 'sine', this.bus); };
      if (s % 16 === 0) bell(hz([0, 3, 1, 4][(s / 16) % 4], -1), 0.5, 4);
      if (s % 8 === 4) bell(hz([2, 0, 4, 3][Math.floor(s / 8) % 4], 0), 0.2, 2);
      const m = [0, 2, 4, 2, 5, 4, 2, 1, 0, 3, 5, 7, 5, 3, 2, 0];
      if ((s * 7 + Math.floor(s / 16) * 3) % 5 < (tense ? 4 : 2)) bell(hz(m[(s + Math.floor(s / 32) * 5) % 16], 1), 0.1, 1.3);
      if (tense && s % 4 === 0) this.tone(73, t, 0.18, 0.3, 'sine', this.bus, 45);
      this.next += beat;
    }
  }
}
export const sound = new Sound();
