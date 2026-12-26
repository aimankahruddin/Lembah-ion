// Bundles the whole game into one HTML file that opens with a double-click, without a server.
// Needs esbuild once: npm install
import { build } from 'esbuild';
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = process.argv[2] || `${root}play-offline.html`;
const text = (p) => readFile(root + p, 'utf8');

const js = (await build({ entryPoints: [`${root}src/main.js`], bundle: true, format: 'esm', minify: true, target: 'es2022', write: false, legalComments: 'inline' })).outputFiles[0].text;
let css = await text('css/ui.css');
for (const [ref, file] of css.matchAll(/url\(\.\.\/(fonts\/[\w-]+\.woff2)\)/g)) css = css.replace(ref, `url(data:font/woff2;base64,${(await readFile(root + file)).toString('base64')})`);

const data = {};
for (const dir of ['', 'locale/']) for (const f of await readdir(`${root}data/${dir}`)) if (f.endsWith('.json')) data[dir + f] = JSON.parse(await text(`data/${dir}${f}`));

const safe = (s) => s.replace(/<\/(script)/gi, '<\\/$1');
let html = await text('index.html');
const swap = (from, to) => { if (!html.includes(from)) throw new Error(`index.html no longer contains ${from}`); html = html.replace(from, () => to); };
swap('<link rel="stylesheet" href="css/ui.css">', `<style>${css}</style>`);
swap('<script type="module" src="src/main.js"></script>', `<script>window.__LEMBAH_DATA__=${safe(JSON.stringify(data)).replace(/<!--/g, '\\u003c!--')}</script>\n<script type="module">${safe(js)}</script>`);
await writeFile(out, html);
console.log(`${out}  ${(html.length / 1e6).toFixed(2)} MB`);
