import { T, L, LC } from '../../core/i18n.js';
import { on } from '../dom.js';
import { ZONES, SIZE } from '../../world/layout.js';

export default {
  color: '#2f7a4c',
  title: () => T('ui.map'),
  draw(el, d, ui) {
    const g = ui.g, Q = g.quests, pct = (v) => ((v + 176) / 352) * 100;
    el.innerHTML = `<div class="two"><div class="mapwrap"><canvas width="704" height="704"></canvas>${ZONES.map((z) => [z, ...(z.tag || z.waypoint)]).map(([z, px, pz]) => `<button class="pin" data-z="${z.id}" style="left:${pct(px)}%;top:${pct(pz)}%">${T(`zone.${z.id}`)}</button>`).join('')}${[...g.coop.friends.values()].filter((f) => f.seen).map((f) => `<span class="mate here" style="--c:${f.color};left:${pct(f.to.x)}%;top:${pct(f.to.z)}%">${f.name}</span>`).join('')}</div>
      <div class="col"><p>${T('map.how')}</p>${Q.defs.map((q) => { const i = Q.current(q), done = i < 0, on1 = Q.active === q; return `<button class="opt ${done ? 'done' : ''}" style="width:100%;margin-top:8px" data-q="${q.id}" aria-pressed="${on1}"><b>${q.subtopic} ${L(q.title)}</b><br>${done ? T('map.done') : LC(q.steps[i].text)}</button>`; }).join('')}</div></div>`;
    const c = el.querySelector('canvas').getContext('2d'), k = 2; c.fillStyle = '#5ba7cf'; c.fillRect(0, 0, 704, 704); c.imageSmoothingQuality = 'high'; if (g.mapImage) c.drawImage(g.mapImage, (176 - SIZE / 2) * k, (176 - SIZE / 2) * k, SIZE * k, SIZE * k);
    const p = g.player.pos, m = g.marker(), X = (v) => (v + 176) * k;
    if (m) { c.save(); c.translate(X(m[0]), X(m[1])); c.rotate(0.785); c.fillStyle = '#ffc93c'; c.strokeStyle = '#1f2a29'; c.lineWidth = 4; c.fillRect(-9, -9, 18, 18); c.strokeRect(-9, -9, 18, 18); c.restore(); }
    c.save(); c.translate(X(p.x), X(p.z)); c.rotate(Math.PI - g.player.yaw); c.beginPath(); c.moveTo(0, -17); c.lineTo(12, 13); c.lineTo(0, 6); c.lineTo(-12, 13); c.closePath(); c.fillStyle = '#e2483f'; c.strokeStyle = '#fffdf4'; c.lineWidth = 4; c.stroke(); c.fill(); c.restore();
    on(el, 'click', '[data-z]', (b) => { ui.close(); g.travel(b.dataset.z); });
    on(el, 'click', '[data-q]', (b) => { Q.pick(b.dataset.q); ui.draw(); });
  },
};
