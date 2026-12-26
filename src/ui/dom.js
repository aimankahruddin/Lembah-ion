// Three helpers used by every panel.
import { chem } from './format.js';
import { T, LC } from '../core/i18n.js';

export const on = (root, type, sel, fn) => root.addEventListener(type, (e) => { const t = e.target.closest?.(sel); if (t && root.contains(t)) fn(t, e); });
export const eqBox = (full, ionic) => `${full ? `<p class="eq"><small>${T('eq.full')}</small>${chem(full)}</p>` : ''}${ionic ? `<p class="eq"><small>${T('eq.ionic')}</small>${chem(ionic)}</p>` : ''}`;
export const fb = (kind, html) => (html ? `<div class="fb ${kind}" role="status">${html}</div>` : '');
export const btn = (act, key, cls = '', extra = '') => `<button class="btn ${cls}" data-act="${act}" ${extra}>${T(key)}</button>`;
export const opt = (val, html, { pressed, cls = '', dis } = {}) => `<button class="opt ${cls}" data-opt="${val}" ${pressed === undefined ? '' : `aria-pressed="${!!pressed}"`} ${dis ? 'disabled' : ''}>${html}</button>`;
export const note = (o) => (o ? `<p class="fb info">${T('ui.simplified')} ${LC(o)}</p>` : '');
export const shuffle = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
export const pick = (a) => a[Math.floor(Math.random() * a.length)];
export const dl = (rows) => `<dl class="given">${rows.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>`;
export const dots = (n, cur) => `<ol class="steps">${Array.from({ length: n }, (_, i) => `<li class="${i < cur ? 'on' : i === cur ? 'cur' : ''}"></li>`).join('')}</ol>`;
/** Hold a button down: fn(dt) runs each frame until release. */
export function hold(root, sel, fn, end) {
  let raf = 0, last = 0;
  const stop = () => { if (raf) { cancelAnimationFrame(raf); raf = 0; end?.(); } };
  on(root, 'pointerdown', sel, (b, e) => { e.preventDefault(); if (raf) return; last = performance.now(); const step = (t) => { const dt = Math.min(0.05, (t - last) / 1000); last = t; if (!b.isConnected || fn(dt, b) === false) return stop(); raf = requestAnimationFrame(step); }; raf = requestAnimationFrame(step); });
  for (const n of ['pointerup', 'pointercancel', 'blur']) addEventListener(n, stop);
  on(root, 'keydown', sel, (b, e) => { if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) { e.preventDefault(); fn(0.06, b); end?.(); } });
  return () => { stop(); for (const n of ['pointerup', 'pointercancel', 'blur']) removeEventListener(n, stop); };
}
