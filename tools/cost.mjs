// cost.mjs: what the moving pictures cost a reader's machine.
//
//   node tools/cost.mjs [window width] [light|dark]
//
// The page is opened as a profile shows it and scrolled a screen at a time. At each stop, for four seconds: how many
// frames a second the page still gets, and how much of the main thread the page is using (from Chromium's own
// counters). A still page costs nothing; a page of moving pictures should stay near sixty frames and far from 100%.
import { chromium } from '@playwright/test';
import { createServer } from 'node:http';
import { drawAll, readme } from '../src/build.mjs';
import { THEMES } from '../src/lib/tokens.mjs';

const w = +(process.argv[2] || 1440), theme = process.argv[3] || 'light', files = drawAll(), page = readme(files, { local: true });
const column = (x) => (x >= 1012 ? Math.min(846, x - 434) : x >= 768 ? x - 370 : x - 82);
const server = createServer((req, res) => {
  const name = decodeURIComponent(new URL(req.url, 'http://x').pathname.slice(1));
  if (name.startsWith('assets/') && files[name.slice(7)]) { res.writeHead(200, { 'content-type': 'image/svg+xml', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox" }); res.end(files[name.slice(7)]); return; }
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  res.end(`<!doctype html><meta charset="utf-8"><style>body{margin:0;padding:24px ${(w - column(w)) / 2}px;background:${THEMES[theme].page};font:16px/1.5 sans-serif}article{width:${column(w)}px}p,details{margin:0 0 16px}img{max-width:100%}</style><article>${page}</article>`);
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const browser = await chromium.launch(), ctx = await browser.newContext({ viewport: { width: w, height: 900 }, colorScheme: theme }), tab = await ctx.newPage();
const cdp = await ctx.newCDPSession(tab);
await cdp.send('Performance.enable');
await tab.goto(`http://127.0.0.1:${server.address().port}/`);
await tab.waitForFunction(() => [...document.images].every((i) => i.complete));
const total = await tab.evaluate(() => document.documentElement.scrollHeight);
const metric = async (name) => (await cdp.send('Performance.getMetrics')).metrics.find((m) => m.name === name).value;
console.log(`${w} ${theme}: ${total}px tall`);
for (let y = 0; y < total; y += 900) {
  await tab.evaluate((yy) => scrollTo(0, yy), y);
  await tab.waitForTimeout(400);
  const t0 = await metric('TaskDuration'), s0 = Date.now();
  const frames = await tab.evaluate(() => new Promise((ok) => { let n = 0; const end = performance.now() + 4000; const tick = () => { n += 1; if (performance.now() < end) requestAnimationFrame(tick); else ok(n); }; requestAnimationFrame(tick); }));
  const busy = ((await metric('TaskDuration')) - t0) / ((Date.now() - s0) / 1000);
  const seen = await tab.evaluate(() => [...document.images].filter((i) => { const b = i.getBoundingClientRect(); return b.width > 1 && b.bottom > 0 && b.top < innerHeight; }).map((i) => i.currentSrc.split('/').pop().replace(/-(wide|mid|narrow)-(light|dark)\.svg|-(light|dark)\.svg/, '')).filter((s, i, a) => a.indexOf(s) === i).join(' '));
  console.log(`  at ${String(y).padStart(5)}  ${(frames / 4).toFixed(0).padStart(3)} frames/s  main thread ${(busy * 100).toFixed(0).padStart(3)}%   ${seen.slice(0, 96)}`);
}
await browser.close(); server.close();
