// Keyboard, mouse (pointer lock with a drag fallback) and touch, folded into one state object.
export class Input {
  constructor(canvas) {
    this.canvas = canvas; this.keys = new Set(); this.pressed = new Set(); this.released = new Set();
    this.look = { x: 0, y: 0 }; this.move = { x: 0, y: 0 }; this.zoom = 0; this.enabled = false; this.locked = false; this.sens = 1; this.invert = false;
    this.touch = matchMedia('(pointer: coarse)').matches; this.noLock = false;
    this.held = {}; this.spans = {}; // times come from the events, so a slow frame cannot turn a tap into a hold
    addEventListener('keydown', (e) => {
      if (e.target.closest?.('input,textarea,select')) return;
      if (this.enabled && ['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'F1'].includes(e.code)) e.preventDefault();
      if (!e.repeat) { this.keys.add(e.code); this.pressed.add(e.code); this.held[e.code] = e.timeStamp; }
    });
    addEventListener('keyup', (e) => { if (this.keys.delete(e.code)) this.spans[e.code] = e.timeStamp - this.held[e.code]; this.released.add(e.code); });
    addEventListener('blur', () => this.keys.clear());
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === canvas; if (this.locked) this.everLocked = true; });
    // A browser may refuse a lock for a second after Esc, so only give up when it never worked.
    document.addEventListener('pointerlockerror', () => { if (!this.everLocked) this.noLock = true; });
    canvas.addEventListener('mousedown', (e) => {
      if (!this.enabled || this.touch) return;
      if (!this.locked && !this.noLock) { this.lock(); this.dragging = true; return; }
      if (e.button === 0) { this.dragStart = performance.now(); this.moved = 0; this.press('Attack'); }
      if (e.button === 2 || this.noLock) this.dragging = true;
    });
    addEventListener('mouseup', () => { this.release('Attack'); this.dragging = false; });
    addEventListener('mousemove', (e) => { if (this.enabled && (this.locked || this.dragging)) { this.look.x += e.movementX; this.look.y += e.movementY; } });
    canvas.addEventListener('wheel', (e) => { this.zoom += Math.sign(e.deltaY); e.preventDefault(); }, { passive: false });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  async lock() { try { await this.canvas.requestPointerLock?.(); } catch { if (!this.everLocked) this.noLock = true; } }
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); }
  press(k, t = performance.now()) { if (!this.keys.has(k)) { this.keys.add(k); this.pressed.add(k); this.held[k] = t; } }
  release(k, t = performance.now()) { if (this.keys.delete(k)) { this.released.add(k); this.spans[k] = t - this.held[k]; } }
  /** Seconds the key was down, once it is up again. */
  span(k) { return (this.spans[k] || 0) / 1000; }
  down(...k) { return k.some((x) => this.keys.has(x)); }
  hit(...k) { return k.some((x) => this.pressed.has(x)); }
  up(...k) { return k.some((x) => this.released.has(x)); }
  heldFor(k) { return this.keys.has(k) ? (performance.now() - this.held[k]) / 1000 : 0; }
  axis() {
    let x = (this.down('KeyD', 'ArrowRight') ? 1 : 0) - (this.down('KeyA', 'ArrowLeft') ? 1 : 0) + this.move.x;
    let y = (this.down('KeyW', 'ArrowUp') ? 1 : 0) - (this.down('KeyS', 'ArrowDown') ? 1 : 0) + this.move.y;
    const l = Math.hypot(x, y); return l > 1 ? [x / l, y / l] : [x, y];
  }
  endFrame() { this.pressed.clear(); this.released.clear(); this.look.x = this.look.y = 0; this.zoom = 0; }
  clear() { this.keys.clear(); this.move.x = this.move.y = 0; this.endFrame(); }

  /** Touch controls, only built on touch devices. */
  bindTouch(root) {
    const pad = root.querySelector('.stick'), nub = pad.firstElementChild; let id = null;
    const set = (e) => { const b = pad.getBoundingClientRect(), r = b.width / 2; let x = (e.clientX - b.left - r) / r, y = (e.clientY - b.top - r) / r; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } this.move.x = x; this.move.y = -y; nub.style.transform = `translate(${x * r * 0.6}px,${y * r * 0.6}px)`; };
    pad.addEventListener('pointerdown', (e) => { id = e.pointerId; pad.setPointerCapture(id); set(e); });
    pad.addEventListener('pointermove', (e) => { if (e.pointerId === id) set(e); });
    const end = (e) => { if (e.pointerId === id) { id = null; this.move.x = this.move.y = 0; nub.style.transform = ''; } };
    pad.addEventListener('pointerup', end); pad.addEventListener('pointercancel', end);
    let look = null, lx = 0, ly = 0;
    this.canvas.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse' && look === null) { look = e.pointerId; lx = e.clientX; ly = e.clientY; } });
    addEventListener('pointermove', (e) => { if (e.pointerId === look && this.enabled) { this.look.x += (e.clientX - lx) * 2.2; this.look.y += (e.clientY - ly) * 2.2; lx = e.clientX; ly = e.clientY; } });
    for (const n of ['pointerup', 'pointercancel']) addEventListener(n, (e) => { if (e.pointerId === look) look = null; });
    root.querySelectorAll('[data-key]').forEach((b) => {
      const k = b.dataset.key;
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); this.press(k, e.timeStamp); });
      for (const n of ['pointerup', 'pointercancel']) b.addEventListener(n, (e) => this.release(k, e.timeStamp));
    });
  }
}
