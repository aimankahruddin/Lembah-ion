// Procedural building parts. Every function works on a floor plan: a list of [x, z] corners. No graphics library, so it runs in the tests.
export const ngon = (n, r, rot = 0) => Array.from({ length: n }, (_, i) => { const a = rot + (i / n) * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r]; });
export const star = (n, r1, r2, rot = 0) => Array.from({ length: n * 2 }, (_, i) => { const a = rot + (i / n) * Math.PI, r = i % 2 ? r2 : r1; return [Math.cos(a) * r, Math.sin(a) * r]; });
export const rect = (w, d, rot = 0) => { const c = Math.cos(rot), s = Math.sin(rot); return [[w, -d], [w, d], [-w, d], [-w, -d]].map(([x, z]) => [x * c - z * s, x * s + z * c]); };
export const scale = (poly, k) => poly.map(([x, z]) => [x * k, z * k]);
const spin = (poly, a) => { const c = Math.cos(a), s = Math.sin(a); return poly.map(([x, z]) => [x * c - z * s, x * s + z * c]); };

/** Moves every edge outwards by d and keeps the corners sharp. */
export function offset(poly, d) {
  const n = poly.length, nor = (a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); return [dz / l, -dx / l]; };
  return poly.map((p, i) => { const a = nor(poly[(i + n - 1) % n], p), b = nor(p, poly[(i + 1) % n]), k = d / Math.max(0.35, 1 + a[0] * b[0] + a[1] * b[1]); return [p[0] + (a[0] + b[0]) * k, p[1] + (a[1] + b[1]) * k]; });
}

export class Shape {
  constructor(x = 0, y = 0, z = 0) { this.at = [x, y, z]; this.pos = []; this.nor = []; this.uv = []; this.col = []; this.pbr = []; this.c = [1, 1, 1]; this.m = [0.8, 0, 0]; }
  move(x, y, z) { this.at = [x, y, z]; return this; }
  /** Colour as linear [r, g, b] and surface as [roughness, metalness, glow]. */
  paint(c, m = this.m) { this.c = c; this.m = m; return this; }
  tri(a, b, c, na, nb, nc, ua = [0, 0], ub = [0, 0], uc = [0, 0]) { for (const [p, n, u] of [[a, na, ua], [b, nb, ub], [c, nc, uc]]) { this.pos.push(p[0] + this.at[0], p[1] + this.at[1], p[2] + this.at[2]); this.nor.push(...n); this.uv.push(...u); this.col.push(...this.c); this.pbr.push(...this.m); } }
  /** Corners run anticlockwise seen from outside. */
  quad(a, b, c, d, n, ua, ub, uc, ud) { this.tri(a, b, c, n, n, n, ua, ub, uc); this.tri(a, c, d, n, n, n, ua, uc, ud); }

  /** One flat triangle that works out its own direction. */
  facet(a, b, c) { const u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n); if (l < 1e-7) return; const N = n.map((v) => v / l); this.tri(a, b, c, N, N, N); }

  /** Upright walls. One unit of uv is one window bay by one storey; `from` is the number of the lowest storey. */
  wall(poly, y0, y1, { bay = 1.9, floors = 1, seed = 0, from = 0 } = {}) {
    let u = seed * 64; poly.forEach((p, i) => { const q = poly[(i + 1) % poly.length], dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz), n = Math.max(1, Math.round(l / bay)), N = [dz / l, 0, -dx / l]; this.quad([q[0], y0, q[1]], [p[0], y0, p[1]], [p[0], y1, p[1]], [q[0], y1, q[1]], N, [u + n, from], [u, from], [u, from + floors], [u + n, from + floors]); u += n; });
    return this;
  }
  /** Sweeps a profile of [out, up] steps round the plan: ledges, cornices, plinths. */
  ledge(poly, y, profile) {
    for (let k = 1; k < profile.length; k++) {
      const [o0, u0] = profile[k - 1], [o1, u1] = profile[k], A = offset(poly, o0), B = offset(poly, o1), l = Math.hypot(o1 - o0, u1 - u0) || 1, up = (o0 - o1) / l, out = (u1 - u0) / l;
      A.forEach((a0, i) => { const j = (i + 1) % A.length, a1 = A[j], b0 = B[i], b1 = B[j], dx = poly[j][0] - poly[i][0], dz = poly[j][1] - poly[i][1], e = Math.hypot(dx, dz); this.quad([a1[0], y + u0, a1[1]], [a0[0], y + u0, a0[1]], [b0[0], y + u1, b0[1]], [b1[0], y + u1, b1[1]], [(dz / e) * out, up, (-dx / e) * out], [0, 0], [0, 0], [0, 0], [0, 0]); });
    }
    return this;
  }
  cap(poly, y, face = 1) { const c = [0, y, 0], n = [0, face, 0]; poly.forEach((p, i) => { const q = poly[(i + 1) % poly.length], a = [p[0], y, p[1]], b = [q[0], y, q[1]]; if (face > 0) this.tri(c, b, a, n, n, n); else this.tri(c, a, b, n, n, n); }); return this; }
  block(poly, y0, y1) { return this.wall(poly, y0, y1).cap(poly, y1).cap(poly, y0, -1); }
  /** Rings of the plan that shrink to a point. bulge > 0 gives an onion dome, twist turns the ribs. */
  spire(poly, y, h, { steps = 12, twist = 0, bulge = 0, power = 1.25 } = {}) {
    const r = (t) => Math.max(0.012, (1 - t ** power) * (1 + bulge * Math.sin(Math.min(1, t * 1.5) * Math.PI)) * (bulge ? 1 - t * 0.12 : 1)), ring = (t) => spin(scale(poly, r(t)), twist * t).map(([x, z]) => [x, y + h * t, z]), n = poly.length;
    let a = ring(0); for (let k = 1; k <= steps; k++) {
      const b = ring(k / steps); for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.facet(a[j], a[i], b[i]); this.facet(a[j], b[i], b[j]); } a = b;
    }
    return this;
  }
  get count() { return this.pos.length / 3; }
}
