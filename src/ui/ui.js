// Panel manager. A panel is { title(data), color, slim, tabs, draw(body, data, ui) }; draw runs again on language change.
import { T } from '../core/i18n.js';
import { bus } from '../core/bus.js';
import { sound } from '../core/audio.js';
import codex from './panels/codex.js';
import dash from './panels/dash.js';
import map from './panels/map.js';
import settings from './panels/settings.js';
import calc from './panels/calc.js';
import indicators from './panels/indicators.js';
import bench from './panels/bench.js';
import gate from './panels/gate.js';
import hazard from './panels/hazard.js';
import forge from './panels/forge.js';
import gas from './panels/gas.js';
import crystal from './panels/crystal.js';
import notebook from './panels/notebook.js';
import lanterns from './panels/lanterns.js';
import friends from './panels/friends.js';

const PANELS = { codex, dash, map, settings, calc, indicators, bench, gate, hazard, forge, gas, crystal, notebook, lanterns, friends };

export class UI {
  constructor(game, root) {
    this.g = game; this.root = root; this.name = null;
    bus.on('lang', () => { if (this.name) this.draw(); });
    root.addEventListener('pointerdown', (e) => { if (e.target === root) this.close(); });
    addEventListener('keydown', (e) => {
      if (!this.name) return;
      if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); this.close(); return; }
      if (e.code === 'Tab') { const f = [...root.querySelectorAll('button:not([disabled]),input,select,[tabindex="0"]')].filter((x) => x.offsetParent); if (!f.length) return; const a = f[0], b = f.at(-1); if (e.shiftKey && document.activeElement === a) { e.preventDefault(); b.focus(); } else if (!e.shiftKey && document.activeElement === b) { e.preventDefault(); a.focus(); } }
      const same = { KeyJ: 'codex', KeyM: 'map', KeyK: 'dash', KeyN: 'notebook', KeyP: 'friends' }[e.code];
      if (same && same === this.name && !e.target.closest('input')) { e.stopPropagation(); this.close(); }
    }, true);
  }
  get open() { return !!this.name; }

  show(name, data = {}) {
    if (!PANELS[name]) return;
    this.end?.(); this.name = name; this.data = data; this.p = PANELS[name]; this.tab = data.tab || this.p.tabs?.(this)?.[0][0];
    this.root.hidden = false; document.body.classList.add('modal'); sound.play('ui'); this.g.onPanel?.(true); this.draw();
    const f = this.root.querySelector('.body input:not([type=file]), .body .btn.main') || this.root.querySelector('.x'); if (!this.g.input.touch) f?.focus({ preventScroll: true });
  }
  draw() {
    this.end?.(); const P = this.p, d = this.data, tabs = P.tabs?.(this);
    this.root.innerHTML = `<div class="sheet ${P.slim ? 'slim' : ''}" role="dialog" aria-modal="true" aria-label="${T('ui.panel')}" style="--c:${P.color || 'var(--teal)'}"><header><h2>${P.title(d, this)}</h2><button class="x" aria-label="${T('ui.close')}">&times;</button></header>${tabs ? `<div class="tabs" role="tablist">${tabs.map(([id, label]) => `<button role="tab" data-tab="${id}" aria-selected="${id === this.tab}">${label}</button>`).join('')}</div>` : ''}<div class="${P.bare ? 'cx' : 'body'}" id="${this.name}"></div></div>`;
    this.root.querySelector('.x').onclick = () => this.close();
    this.root.querySelectorAll('[data-tab]').forEach((b) => { b.onclick = () => { this.tab = b.dataset.tab; sound.play('ui'); this.draw(); }; });
    this.body = this.root.querySelector(`#${this.name}`);
    this.end = P.draw(this.body, d, this) || null;
  }
  close() {
    if (!this.name) return;
    this.end?.(); this.end = null; const n = this.name; this.name = null; this.root.hidden = true; this.root.innerHTML = ''; document.body.classList.remove('modal'); sound.play('ui'); this.g.onPanel?.(false, n);
  }
}
