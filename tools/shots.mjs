// shots.mjs: look at the images as GitHub will show them.
//
//   node tools/shots.mjs 01                 every variant of the parts whose id starts with 01, at twice the size
//   node tools/shots.mjs 01 --at=3.2        with every animation moved to 3.2 seconds
//   node tools/shots.mjs 04 --only=wide-light --still
//
// Each image is shown as an <img>, the way a README shows it, on GitHub's own ground, and is served with the
// headers GitHub serves it with (the content security policy above all), so what cannot load there cannot load here.
// --at opens the file itself instead, because only a document's own animations can be moved by hand.
import { chromium, webkit, firefox } from '@playwright/test';
import { readdirSync, readFileSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { THEMES } from '../src/lib/tokens.mjs';

const args = process.argv.slice(2), ids = args.filter((a) => !a.startsWith('--'));
const flag = (name) => { const a = args.find((x) => x === `--${name}` || x.startsWith(`--${name}=`)); return a ? (a.includes('=') ? a.split('=')[1] : true) : null; };
const assets = new URL('../assets/', import.meta.url), out = new URL('../shots/', import.meta.url);
mkdirSync(out, { recursive: true });

const server = createServer((req, res) => {
  const name = decodeURIComponent(req.url.split('?')[0].slice(1));
  if (name.endsWith('.svg')) {
    try {
      res.writeHead(200, { 'content-type': 'image/svg+xml', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox", 'x-content-type-options': 'nosniff' });
      res.end(readFileSync(new URL(name, assets)));
    } catch { res.writeHead(404); res.end(); }
    return;
  }
  const q = new URL(req.url, 'http://x').searchParams, dark = q.get('theme') === 'dark', ground = dark ? THEMES.dark.page : THEMES.light.page;
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  // inline: the drawing set into the page itself, so that its animations are the page's own and can be moved by hand
  if (q.get('inline')) res.end(`<!doctype html><meta charset="utf-8"><body style="margin:0;background:${ground};font-size:0">${readFileSync(new URL(q.get('file'), assets), 'utf8')}</body>`);
  else res.end(`<!doctype html><meta charset="utf-8"><body style="margin:0;padding:${q.get('pad') || 24}px;background:${ground};font-size:0;width:${q.get('w')}px"><img src="/${q.get('file')}" width="100%"></body>`);
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const base = `http://127.0.0.1:${server.address().port}`;

const engine = { chromium, webkit, firefox }[flag('browser') || 'chromium'];
const browser = await engine.launch();
const files = readdirSync(assets).filter((f) => f.endsWith('.svg') && (!ids.length || ids.some((p) => f.startsWith(p))) && (!flag('only') || f.includes(flag('only')))).sort();
for (const file of files) {
  const dark = file.includes('-dark'), at = flag('at'), w = Math.round(+readFileSync(new URL(file, assets), 'utf8').match(/viewBox="0 0 ([\d.]+)/)[1]);   // shown at its own width
  const ctx = await browser.newContext({ viewport: { width: w + 48, height: 80 }, deviceScaleFactor: +(flag('scale') || 2), colorScheme: dark ? 'dark' : 'light', reducedMotion: flag('still') ? 'reduce' : 'no-preference' });
  const page = await ctx.newPage();
  const name = `${file.replace('.svg', '')}${at != null ? `@${at}` : flag('still') ? '@still' : ''}${flag('browser') ? `.${flag('browser')}` : ''}.png`;
  if (at != null || flag('still')) {
    // only a page's own animations can be moved by hand, and only a page is told that motion is to be reduced
    await page.goto(`${base}/?inline=1&file=${file}&theme=${dark ? 'dark' : 'light'}`);
    if (at != null) await page.evaluate((ms) => document.getAnimations().forEach((a) => { a.pause(); a.currentTime = ms; }), +at * 1000);
    const box = await page.evaluate(() => { const b = document.querySelector('svg').viewBox.baseVal; return { w: b.width, h: b.height }; });
    await page.setViewportSize({ width: Math.ceil(box.w), height: Math.ceil(box.h) });
    await page.waitForTimeout(120);
  } else {
    await page.goto(`${base}/?file=${file}&w=${w}&theme=${dark ? 'dark' : 'light'}`);
    await page.waitForFunction(() => document.images[0].complete && document.images[0].naturalWidth > 0);
    await page.waitForTimeout(+(flag('wait') || 1600));
  }
  await page.screenshot({ path: new URL(name, out).pathname, fullPage: true });
  console.log(name);
  await ctx.close();
}
await browser.close();
server.close();
