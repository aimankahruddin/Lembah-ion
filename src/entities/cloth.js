// A small cloth solver (Verlet points held by distance rules). No graphics, so it runs in the tests too.
const STEP = 1 / 60;

export class Cloth {
  /** rest(i, j) gives the resting place of column i, row j. Row 0 is pinned. */
  constructor(cols, rows, rest) {
    this.cols = cols; this.rows = rows; const n = this.n = cols * rows;
    this.p = new Float32Array(n * 3); this.q = new Float32Array(n * 3); this.nrm = new Float32Array(n * 3); this.rest = new Float32Array(n * 3);
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) this.rest.set(rest(i, j), (j * cols + i) * 3);
    const links = [], R = this.rest, add = (a, b, k) => links.push([a, b, Math.hypot(R[a * 3] - R[b * 3], R[a * 3 + 1] - R[b * 3 + 1], R[a * 3 + 2] - R[b * 3 + 2]), k]);
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const a = j * cols + i; if (i + 1 < cols) add(a, a + 1, 1); if (j + 1 < rows) add(a, a + cols, 1);
      if (i + 1 < cols && j + 1 < rows) { add(a, a + cols + 1, 0.5); add(a + 1, a + cols, 0.5); }
      if (i + 2 < cols) add(a, a + 2, 0.22); if (j + 2 < rows) add(a, a + 2 * cols, 0.22);
    }
    this.la = Uint16Array.from(links, (l) => l[0]); this.lb = Uint16Array.from(links, (l) => l[1]); this.ll = Float32Array.from(links, (l) => l[2]); this.lk = Float32Array.from(links, (l) => l[3]);
    // how far each point may ever be from the pin above it, so a sprint cannot stretch the cloth like rubber
    this.reach = new Float32Array(n); for (let j = 1; j < rows; j++) for (let i = 0; i < cols; i++) { const a = (j * cols + i) * 3, b = a - cols * 3; this.reach[a / 3] = this.reach[b / 3] + Math.hypot(R[a] - R[b], R[a + 1] - R[b + 1], R[a + 2] - R[b + 2]) * 1.015; }
    this.pins = new Float32Array(cols * 3); this.last = new Float32Array(cols * 3); this.home = new Float32Array(n * 3); this.acc = 0; this.ready = false;
  }
  /** Lays the cloth out from the pins, keeping its resting shape. frame(x, y, z, out) maps rest space to world space. */
  lay(frame) { this.aim(frame); this.p.set(this.home); this.q.set(this.home); this.last.set(this.p.subarray(0, this.cols * 3)); this.pins.set(this.last); this.ready = true; this.normals(); }

  /** Where the resting shape would be now. The cloth is drawn gently towards it, so a tangle works itself out. */
  aim(frame) { const o = [0, 0, 0]; for (let k = 0; k < this.n; k++) { frame(this.rest[k * 3], this.rest[k * 3 + 1], this.rest[k * 3 + 2], o); this.home.set(o, k * 3); } }

  /**
   * around = { wind(x, y, z, out), balls: [x, y, z, r, ...], posts: [x, z, r, top, ...], ground(x, z), weight, drag }
   * front = [nx, nz, d] keeps the sheet behind a plane, so it never wraps round to the wearer's face.
   * weight is 1 when dry; wet cloth is heavier, so the wind lifts it less.
   */
  update(dt, around) {
    const c3 = this.cols * 3, P = this.pins, L = this.last; let jump = 0; for (let k = 0; k < 3; k++) jump += (P[k] - L[k]) ** 2;
    if (jump > 1.3) { for (let k = 0; k < this.n * 3; k++) { const d = P[k % 3] - L[k % 3]; this.p[k] += d; this.q[k] += d; } L.set(P); } // a teleport carries the cape along
    this.acc = Math.min(this.acc + dt, STEP * 4); const n = Math.floor(this.acc / STEP); if (!n) return; this.acc -= n * STEP;
    for (let s = 1; s <= n; s++) { for (let k = 0; k < c3; k++) this.p[k] = this.q[k] = L[k] + (P[k] - L[k]) * (s / n); this.step(around); }
    L.set(P); this.normals();
  }
  step({ wind, balls = [], posts = [], front, ground, weight = 1, drag = 0.985, memory = 0 }) {
    const { p, q, nrm, cols, n } = this, h2 = STEP * STEP, w = [0, 0, 0], air = 3.4 / weight;
    for (let k = cols; k < n; k++) {
      const a = k * 3, vx = p[a] - q[a], vy = p[a + 1] - q[a + 1], vz = p[a + 2] - q[a + 2]; w[0] = w[1] = w[2] = 0; wind?.(p[a], p[a + 1], p[a + 2], w);
      let f = (nrm[a] * (w[0] - vx / STEP) + nrm[a + 1] * (w[1] - vy / STEP) + nrm[a + 2] * (w[2] - vz / STEP)) * air; f = Math.max(-46, Math.min(46, f));
      q[a] = p[a]; q[a + 1] = p[a + 1]; q[a + 2] = p[a + 2];
      p[a] += vx * drag + nrm[a] * f * h2; p[a + 1] += vy * drag + (nrm[a + 1] * f - 9.8) * h2; p[a + 2] += vz * drag + nrm[a + 2] * f * h2;
      if (memory) for (let c = a; c < a + 3; c++) p[c] += (this.home[c] - p[c]) * memory;
    }
    const { la, lb, ll, lk, reach } = this;
    for (let it = 0; it < 5; it++) {
      for (let k = 0; k < la.length; k++) {
        const a = la[k] * 3, b = lb[k] * 3, dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, fa = la[k] < cols ? 0 : 1, fb = lb[k] < cols ? 0 : 1; if (!(fa + fb)) continue;
        const e = ((d - ll[k]) / d / (fa + fb)) * lk[k]; p[a] += dx * e * fa; p[a + 1] += dy * e * fa; p[a + 2] += dz * e * fa; p[b] -= dx * e * fb; p[b + 1] -= dy * e * fb; p[b + 2] -= dz * e * fb;
      }
      for (let k = cols; k < n; k++) {
        const a = k * 3, t = (k % cols) * 3; let dx = p[a] - p[t], dy = p[a + 1] - p[t + 1], dz = p[a + 2] - p[t + 2]; const d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d > reach[k]) { const e = reach[k] / d; p[a] = p[t] + dx * e; p[a + 1] = p[t + 1] + dy * e; p[a + 2] = p[t + 2] + dz * e; }
        for (let b = 0; b < balls.length; b += 4) { dx = p[a] - balls[b]; dy = p[a + 1] - balls[b + 1]; dz = p[a + 2] - balls[b + 2]; const m = dx * dx + dy * dy + dz * dz, r = balls[b + 3]; if (m < r * r && m > 1e-9) { const e = r / Math.sqrt(m); p[a] = balls[b] + dx * e; p[a + 1] = balls[b + 1] + dy * e; p[a + 2] = balls[b + 2] + dz * e; } }
        if (front) { const e = p[a] * front[0] + p[a + 2] * front[1] - front[2]; if (e > 0) { p[a] -= front[0] * e; p[a + 2] -= front[1] * e; } }
        for (let b = 0; b < posts.length; b += 4) { dx = p[a] - posts[b]; dz = p[a + 2] - posts[b + 1]; const m = dx * dx + dz * dz, r = posts[b + 2]; if (m < r * r && m > 1e-9 && p[a + 1] < posts[b + 3]) { const e = r / Math.sqrt(m); p[a] = posts[b] + dx * e; p[a + 2] = posts[b + 1] + dz * e; } }
      }
    }
    if (ground) for (let k = cols * (this.rows >> 1); k < n; k++) { const a = k * 3, y = ground(p[a], p[a + 2]) + 0.03; if (p[a + 1] < y) { p[a + 1] = y; q[a] += (p[a] - q[a]) * 0.6; q[a + 2] += (p[a + 2] - q[a + 2]) * 0.6; } } // the hem drags on the ground
    if (!Number.isFinite(p[n * 3 - 1])) { for (let k = 0; k < n * 3; k++) p[k] = q[k] = this.last[k % (cols * 3)] - (Math.floor(k / (cols * 3)) * 0.05) * (k % 3 === 1); }
  }
  normals() {
    const { p, nrm, cols, rows } = this;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const a = (j * cols + i) * 3, l = (j * cols + Math.max(0, i - 1)) * 3, r = (j * cols + Math.min(cols - 1, i + 1)) * 3, u = (Math.max(0, j - 1) * cols + i) * 3, d = (Math.min(rows - 1, j + 1) * cols + i) * 3;
      const ax = p[r] - p[l], ay = p[r + 1] - p[l + 1], az = p[r + 2] - p[l + 2], bx = p[d] - p[u], by = p[d + 1] - p[u + 1], bz = p[d + 2] - p[u + 2];
      const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, m = Math.sqrt(x * x + y * y + z * z) || 1; nrm[a] = x / m; nrm[a + 1] = y / m; nrm[a + 2] = z / m;
    }
  }
}
