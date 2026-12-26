// Ready-made messages between players. They arrive in each reader's own language, and nobody can type anything unkind.
import { T } from '../core/i18n.js';
import { QUICK } from '../net/protocol.js';

export class QuickChat {
  constructor(game) { this.g = game; this.el = document.createElement('div'); this.el.id = 'quick'; this.el.className = 'label'; this.el.hidden = true; document.body.append(this.el); this.el.addEventListener('click', (e) => { const b = e.target.closest('[data-n]'); if (b) this.send(+b.dataset.n); }); }
  toggle(v = this.el.hidden) {
    const c = this.g.coop; if (v && (!c.on || !c.friends.size)) { this.g.hud.note(T('co.alone')); return; }
    this.el.hidden = !v; if (v) this.el.innerHTML = `<b>${T('co.quick')}</b>${Array.from({ length: QUICK }, (_, i) => `<button data-n="${i + 1}"><kbd>${i + 1}</kbd>${T(`co.q${i + 1}`)}</button>`).join('')}`;
  }
  /** Number keys belong to the list while it is open. */
  keys(I) { if (this.el.hidden) return false; for (let i = 1; i <= QUICK; i++) if (I.hit(`Digit${i}`)) this.send(i); if (I.hit('Escape')) { this.toggle(false); I.pressed.delete('Escape'); } return true; }
  send(n) { this.toggle(false); if (this.g.time - (this.last ?? -9) < 1) return; this.last = this.g.time; this.g.coop.chat(n); }
}
