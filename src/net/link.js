// The room itself. One player hosts, the others connect straight to that browser (WebRTC data channels).
// The PeerJS server only introduces the browsers to each other. It never sees the game.
import { PREFIX, PROTO, MAX_PLAYERS, server } from './config.js';
import { cleanName } from './protocol.js';

const SILENT = 12000, now = () => performance.now(), obj = (m) => m && typeof m === 'object' && typeof m.t === 'string';
/** claude.ai pages and very old browsers have no direct connections. */
export const canConnect = () => typeof RTCPeerConnection === 'function' && !globalThis.claude;

export class Link {
  /** on = { hello(name), peer(id, name), msg(id, m), left(id), lost() } */
  constructor(on) { this.on = on; this.gen = 0; this.key = Math.random().toString(36).slice(2, 12); this.shut(); }
  shut() { this.gen++; clearInterval(this.beat); clearTimeout(this.timer); this.stop?.('cancel'); this.stop = null; const P = this.P; this.P = this.hub = null; this.guests = new Map(); this.isHost = false; this.me = 0; this.open = false; try { P?.destroy(); } catch { /* already gone */ } }

  /** Runs fn(ok, no) with a time limit. Rejects with a short reason: net, path, gone, full, ver, taken or cancel. */
  attempt(fn) { return new Promise((ok, no) => { const end = (f) => (v) => { clearTimeout(this.timer); this.stop = null; f(v); }; this.stop = end(no); fn(end(ok), end(no)); }); }
  limit(ms, why, no) { clearTimeout(this.timer); this.timer = setTimeout(no, ms, why); }
  async peer(id) { this.shut(); const g = this.gen, { Peer } = await import('../../vendor/peerjs.min.js').catch(() => { throw 'net'; }); if (g !== this.gen) throw 'cancel'; this.P = new Peer(id, server()); return g; }

  async host(code) {
    const g = await this.peer(PREFIX + code), P = this.P; this.isHost = true;
    P.on('connection', (c) => { if (g === this.gen) this.greet(c); });
    try { await this.attempt((ok, no) => { this.limit(12000, 'net', no); P.on('open', ok); P.on('error', (e) => { if (!this.open) no(e.type === 'unavailable-id' ? 'taken' : 'net'); }); }); } catch (e) { if (g === this.gen) this.shut(); throw e; }
    this.open = true; let tried = 0;
    this.beat = setInterval(() => {
      for (const [id, q] of this.guests) { q.n = 0; if (now() - q.seen > SILENT) this.drop(id); }
      if (P.disconnected && !P.destroyed && now() - tried > 4000) { tried = now(); try { P.reconnect(); } catch { /* next beat */ } } // friends stay connected, only new ones need the server
    }, 1000);
  }
  greet(c) {
    let id = 0; const bye = () => { if (id && this.guests.get(id)?.c === c) this.drop(id); }; c.on('close', bye); c.on('error', bye);
    const no = (why) => { c.send({ t: 'no', why }); setTimeout(() => c.close(), 800); };
    c.on('data', (m) => {
      if (!obj(m)) return;
      if (id) { const q = this.guests.get(id); if (!q || q.c !== c) return; q.seen = now(); if (++q.n < 240) this.on.msg(id, m); return; }
      if (m.t !== 'hi') return; if (m.v !== PROTO) return no('ver');
      for (const [k, q] of this.guests) if (q.key === m.k) this.drop(k); // the same browser came back
      for (let i = 1; i < MAX_PLAYERS && !id; i++) if (!this.guests.has(i)) id = i; if (!id) return no('full');
      const name = cleanName(m.n); this.guests.set(id, { c, name, key: String(m.k), seen: now(), n: 0 }); c.send({ t: 'wel', id, ...this.on.hello(id) }); this.on.peer(id, name);
    });
  }
  drop(id) { const q = this.guests.get(id); if (!q) return; this.guests.delete(id); try { q.c.close(); } catch { /* closed */ } this.on.left(id); }

  /** Resolves with the host's welcome message. */
  async join(code, name) {
    const g = await this.peer(undefined), P = this.P; let wel;
    try {
      wel = await this.attempt((ok, no) => {
        this.limit(10000, 'net', no); P.on('error', (e) => no(e.type === 'peer-unavailable' ? 'gone' : 'net'));
        P.on('open', () => {
          if (this.hub) return; this.limit(16000, 'path', no); const c = this.hub = P.connect(PREFIX + code, { reliable: true, serialization: 'json' }), gone = () => { if (this.open) this.lose(g); else no('path'); };
          c.on('open', () => c.send({ t: 'hi', v: PROTO, n: name, k: this.key })); c.on('close', gone); c.on('error', gone);
          c.on('data', (m) => { if (g !== this.gen || !obj(m)) return; this.seen = now(); if (this.open) this.on.msg(0, m); else if (m.t === 'wel') { this.open = true; this.me = m.id; ok(m); } else if (m.t === 'no') no(m.why === 'full' ? 'full' : 'ver'); });
        });
      });
    } catch (e) { if (g === this.gen) this.shut(); throw e; }
    this.beat = setInterval(() => { if (now() - this.seen > SILENT) this.lose(g); }, 1000); return wel;
  }
  lose(g) { if (g !== this.gen) return; this.shut(); this.on.lost(); }

  send(id, m) { try { (this.isHost ? this.guests.get(id)?.c : this.hub)?.send(m); } catch { /* closing */ } }
  /** Host: to every guest except one. Guest: to the host. */
  all(m, except) { if (!this.isHost) return this.send(0, m); for (const id of this.guests.keys()) if (id !== except) this.send(id, m); }
}
