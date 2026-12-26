/** Tiny event bus. Systems talk through this and never import each other. */
export class Bus {
  constructor() { this.map = new Map(); }
  on(type, fn) { (this.map.get(type) || this.map.set(type, new Set()).get(type)).add(fn); return () => this.map.get(type).delete(fn); }
  emit(type, data = {}) { for (const k of [type, '*']) this.map.get(k)?.forEach((fn) => fn(data, type)); }
}
export const bus = new Bus();
