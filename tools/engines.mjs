// engines.mjs: is every drawing the same picture in Chromium, WebKit and Firefox?
//
//   node tools/engines.mjs [name-part ...]     default: the wide light and the narrow dark drawings, and the small ones
//
// Each drawing is set still (its resting frame) and photographed in the three engines. The photographs are then
// compared a pixel at a time: the share of pixels that differ by more than an edge's anti-aliasing would explain.
// Type and hairlines always differ a little at their edges; a drawing that is wrong in one engine stands far out.
import { chromium, webkit, firefox } from '@playwright/test';
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { THEMES } from '../src/lib/tokens.mjs';

const root = new URL('..', import.meta.url), want = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const all = readdirSync(new URL('assets/', root)).filter((f) => f.endsWith('.svg') && f !== '00-none.svg').map((f) => f.slice(0, -4));
const names = want.length ? all.filter((n) => want.some((w) => n.includes(w))) : all.filter((n) => n.endsWith('-wide-light') || n.endsWith('-narrow-dark') || (!/-(wide|mid|narrow)-/.test(n) && n.endsWith('-light')));
mkdirSync(new URL('shots/engines/', root), { recursive: true });
const shots = {};
for (const [engine, type] of [['chromium', chromium], ['webkit', webkit], ['firefox', firefox]]) {
  const browser = await type.launch(), page = await browser.newPage({ viewport: { width: 900, height: 700 }, deviceScaleFactor: 1 });
  shots[engine] = {};
  for (const name of names) {
    const svg = readFileSync(new URL(`assets/${name}.svg`, root), 'utf8'), [, W, H] = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/).map(Number);
    const bg = (name.endsWith('-dark') ? THEMES.dark : THEMES.light).page;
    await page.setViewportSize({ width: Math.ceil(W), height: Math.min(Math.ceil(H), 16000) });
    await page.emulateMedia({ colorScheme: name.endsWith('-dark') ? 'dark' : 'light' });   // or the drawing would take the other theme's inks
    await page.setContent(`<!doctype html><body style="margin:0;background:${bg}">${svg.replace('<svg ', `<svg width="${W}" height="${H}" style="display:block" `).replace('</style>', '*{animation:none!important}</style>')}`);
    shots[engine][name] = (await page.screenshot({ clip: { x: 0, y: 0, width: Math.ceil(W), height: Math.min(Math.ceil(H), 16000) } })).toString('base64');
  }
  await browser.close();
}
const browser = await chromium.launch(), page = await browser.newPage();
const rows = [];
for (const name of names) {
  const res = await page.evaluate(async ([a, b, c]) => {
    const load = (b64) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = `data:image/png;base64,${b64}`; });
    const px = async (b64) => { const i = await load(b64), cv = new OffscreenCanvas(i.width, i.height), g = cv.getContext('2d'); g.drawImage(i, 0, 0); return g.getImageData(0, 0, i.width, i.height); };
    const [A, B, C] = [await px(a), await px(b), await px(c)];
    const diff = (X, Y) => {
      if (X.width !== Y.width || X.height !== Y.height) return -1;
      let n = 0, rowsHit = new Set();
      for (let i = 0; i < X.data.length; i += 4) if (Math.abs(X.data[i] - Y.data[i]) + Math.abs(X.data[i + 1] - Y.data[i + 1]) + Math.abs(X.data[i + 2] - Y.data[i + 2]) > 150) { n += 1; }
      return n / (X.data.length / 4);
    };
    return [diff(A, B), diff(A, C)];
  }, [shots.chromium[name], shots.webkit[name], shots.firefox[name]]);
  rows.push([name, ...res]);
}
await browser.close();
rows.sort((a, b) => Math.max(b[1], b[2]) - Math.max(a[1], a[2]));
for (const [name, w, f] of rows) console.log(`${name.padEnd(34)} webkit ${(w * 100).toFixed(2).padStart(6)}%   firefox ${(f * 100).toFixed(2).padStart(6)}%`);
for (const [name] of rows.slice(0, 3)) for (const e of ['chromium', 'webkit', 'firefox']) writeFileSync(new URL(`shots/engines/${name}.${e}.png`, root), Buffer.from(shots[e][name], 'base64'));
console.log(`the three that differ most are kept in shots/engines/`);
