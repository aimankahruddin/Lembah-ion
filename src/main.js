import { loadData } from './core/data.js';
import { initI18n, setLang, applyStatic } from './core/i18n.js';
import { Input } from './core/input.js';
import { bus } from './core/bus.js';
import { icon } from './ui/icons.js';
import { showTitle } from './ui/title.js';

const $ = (s) => document.querySelector(s), msg = $('#bootmsg');
const paint = () => new Promise((r) => { setTimeout(r, 30); });
try {
  const data = await loadData((p) => { $('#bootbar').style.width = `${p * 40}%`; }); initI18n(data.en, data.ms);
  let want = 'en'; try { want = JSON.parse(localStorage.getItem('lembah-ion.save.v1'))?.settings?.lang || 'en'; } catch { /* storage blocked */ } setLang(want); msg.textContent = data[want]['boot.world'] || ''; await paint();
  const { Game } = await import('./game/game.js'); $('#bootbar').style.width = '60%'; await paint();
  const input = new Input($('#view')), game = new Game(data, input); $('#bootbar').style.width = '100%';
  const ic = { Attack: 'sword', Space: 'jump', ShiftLeft: 'run', KeyR: 'swap' }; for (const b of document.querySelectorAll('#touch [data-key]')) b.innerHTML = icon[ic[b.dataset.key]]; input.bindTouch($('#touch')); applyStatic();
  game.showTitle = () => showTitle(game); game.heroesOnShow(true); showTitle(game); bus.on('lang', () => { if (!game.playing) game.redrawTitle(); });
  const loop = (t) => { requestAnimationFrame(loop); game.frame(t); }; requestAnimationFrame(loop);
  await paint(); $('#boot').classList.add('gone'); setTimeout(() => $('#boot').remove(), 600);
  globalThis.LembahIon = game; // handy in the console and for automated playtests
} catch (e) {
  console.error(e); msg.textContent = `${location.protocol === 'file:' ? 'Run "npm start" and open http://localhost:8080, or open play-offline.html.' : 'The game could not start.'} (${e.message})`;
}
