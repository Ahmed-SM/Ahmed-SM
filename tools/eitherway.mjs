// eitherway.mjs: does every drawing turn into its other theme when the page it sits on is of the other scheme?
//
//   node tools/eitherway.mjs [name-part ...] [--browser=chromium|firefox|webkit]
//
// Each drawing is shown as GitHub shows it, an <img> served with GitHub's headers, on a page whose color-scheme is
// set the way GitHub sets it from its theme, while the reader's system is of the opposite scheme. In a second tab,
// in the same place on the same page, is the drawing it ought to be, with its rules for the other scheme taken
// out. The two are photographed, still, and compared a pixel at a time:
//
//   the light file on a dark page   must be   the dark drawing        (Chromium, Firefox)
//   the dark file on a light page   must be   the light drawing       (Chromium, Firefox)
//   and when the page changes scheme while it is open, the drawing must follow without being fetched again
//
// In WebKit a picture is told the system's scheme, not the page's, so there the rules must stay off: each file
// must be its own theme's drawing whatever the page and the system say (src/lib/schemes.mjs).
import { chromium, webkit, firefox } from '@playwright/test';
import { createServer } from 'node:http';
import { mkdirSync, writeFileSync } from 'node:fs';
import { drawAll } from '../src/build.mjs';
import { THEMES } from '../src/lib/tokens.mjs';

const args = process.argv.slice(2), want = args.filter((a) => !a.startsWith('--'));
const flag = (name) => { const a = args.find((x) => x === `--${name}` || x.startsWith(`--${name}=`)); return a ? (a.includes('=') ? a.split('=')[1] : true) : null; };
const engines = { chromium, firefox, webkit }, chosen = flag('browser') ? [flag('browser')] : ['chromium', 'firefox', 'webkit'];
const files = drawAll(), other = (s) => (s === 'dark' ? 'light' : 'dark');
const ids = Object.keys(files).filter((n) => n.endsWith('-light.svg') && files[n] !== files[n.replace('-light.svg', '-dark.svg')]).map((n) => n.slice(0, -10)).filter((id) => !want.length || want.some((w) => id.includes(w)));
const bare = (svg) => svg.replace(/@supports [^{]*\{@media \(prefers-color-scheme:(?:light|dark)\)\{(?:\.[\w-]+\{[^}]*\})*\}\}/, '');
const out = new URL('../shots/eitherway/', import.meta.url);
mkdirSync(out, { recursive: true });

let served = [];
const server = createServer((req, res) => {
  const url = new URL(req.url, 'http://x'), name = decodeURIComponent(url.pathname.slice(1));
  if (files[name]) {
    served.push(name);
    // still: the picture at rest, so that two photographs do not differ by the moment they were taken
    const svg = (url.searchParams.has('bare') ? bare(files[name]) : files[name]).replace('</style>', '*{animation:none!important}</style>');
    res.writeHead(200, { 'content-type': 'image/svg+xml', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox", 'x-content-type-options': 'nosniff', 'cache-control': 'max-age=300' });
    res.end(svg);
    return;
  }
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  res.end(`<!doctype html><html data-scheme="${url.searchParams.get('page')}"><meta charset="utf-8"><style>
    [data-scheme=light]{color-scheme:light;--page:${THEMES.light.page}} [data-scheme=dark]{color-scheme:dark;--page:${THEMES.dark.page}}
    body{margin:0;background:var(--page)} img{display:block}
  </style><img></html>`);
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const base = `http://127.0.0.1:${server.address().port}`;

// a browser of its own to count the pixels that differ between two photographs
const counter = await chromium.launch(), bench = await counter.newPage();
const differ = (a, b) => (a.equals(b) ? 0 : bench.evaluate(async ([x, y]) => {
  const px = async (b64) => { const i = new Image(); await new Promise((ok) => { i.onload = ok; i.src = `data:image/png;base64,${b64}`; }); const cv = new OffscreenCanvas(i.width, i.height), g = cv.getContext('2d'); g.drawImage(i, 0, 0); return g.getImageData(0, 0, i.width, i.height); };
  const [A, B] = [await px(x), await px(y)];
  if (A.width !== B.width || A.height !== B.height) return 1;
  let n = 0;
  for (let i = 0; i < A.data.length; i += 4) if (Math.abs(A.data[i] - B.data[i]) + Math.abs(A.data[i + 1] - B.data[i + 1]) + Math.abs(A.data[i + 2] - B.data[i + 2]) > 3) n += 1;
  return n / (A.data.length / 4);
}, [a.toString('base64'), b.toString('base64')]));
const settle = (tab) => tab.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(ok, 30)))));
const show = async (tab, src) => {
  await tab.evaluate(async (s) => { const i = document.querySelector('img'); i.src = s; await new Promise((ok, no) => { if (i.complete && i.naturalWidth) ok(); else { i.onload = ok; i.onerror = no; } }); }, src);
  await settle(tab);
};
const photo = async (tab) => tab.screenshot({ fullPage: true, clip: await tab.locator('img').boundingBox() });

let failed = 0;
for (const engine of chosen) {
  const browser = await engines[engine].launch(), follows = engine !== 'webkit';
  for (const system of ['light', 'dark']) for (const file of ['light', 'dark']) {
    const ctx = await browser.newContext({ viewport: { width: 900, height: 900 }, colorScheme: system, reducedMotion: 'reduce', deviceScaleFactor: 1 });
    const tab = await ctx.newPage(), ref = await ctx.newPage();
    const rows = { same: [], turned: [], flipped: [] };
    for (const id of ids) {
      for (const [kind, page] of [['same', file], ['turned', other(file)]]) {
        // the drawing this file must be on a page of this scheme: the page's own where a picture can tell, else the file's own
        const must = follows ? page : file;
        await tab.goto(`${base}/?page=${page}`); await ref.goto(`${base}/?page=${page}`);
        await show(tab, `/${id}-${file}.svg`); await show(ref, `/${id}-${must}.svg?bare`);
        const [a, b] = [await photo(tab), await photo(ref)], d = await differ(a, b);
        rows[kind].push([id, d, a, b]);
        if (kind === 'turned' || !follows) continue;
        // the theme is changed with the page open: the page's scheme flips under a picture that is not fetched again
        served = [];
        await tab.evaluate((o) => { document.documentElement.dataset.scheme = o; }, other(file)); await ref.evaluate((o) => { document.documentElement.dataset.scheme = o; }, other(file));
        await settle(tab); await show(ref, `/${id}-${other(file)}.svg?bare`);
        const [c, e] = [await photo(tab), await photo(ref)], d2 = await differ(c, e);
        rows.flipped.push([id, served.includes(`${id}-${file}.svg`) ? 1 : d2, c, e]);
      }
    }
    for (const [kind, what] of [['same', `on a ${file} page`], ['turned', `on a ${other(file)} page`], ['flipped', `on a ${file} page that turns ${other(file)} while open`]]) {
      if (!rows[kind].length) continue;
      const bad = rows[kind].filter((r) => r[1] > 0).sort((p, q) => q[1] - p[1]);
      for (const [id, , a, b] of bad.slice(0, 2)) { writeFileSync(new URL(`${engine}-${file}-file-${kind}-${system}-system-${id}-got.png`, out), a); writeFileSync(new URL(`${engine}-${file}-file-${kind}-${system}-system-${id}-want.png`, out), b); }
      failed += bad.length;
      const must = kind === 'same' ? file : follows ? other(file) : file;
      console.log(`${engine.padEnd(8)} system ${system.padEnd(5)} the ${file.padEnd(5)} file ${what.padEnd(46)} is the ${must.padEnd(5)} drawing: ${bad.length ? `${bad.length} of ${ids.length} DIFFER, worst ${(bad[0][1] * 100).toFixed(3)}% of pixels: ${bad.slice(0, 4).map((r) => `${r[0]} ${(r[1] * 100).toFixed(3)}%`).join(', ')}` : `all ${ids.length}, to the pixel`}`);
    }
    await ctx.close();
  }
  await browser.close();
}
await counter.close();
server.close();
console.log(failed ? `${failed} comparisons differ: the worst are kept in shots/eitherway/` : 'every drawing is the right one on either page');
process.exit(failed ? 1 : 0);
