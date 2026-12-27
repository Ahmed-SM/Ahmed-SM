// platecheck.mjs: draw the three plates as vectors and look at them on GitHub's two grounds.
import { chromium } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import { Doc } from '../src/lib/svg.mjs';
import { plate, plateMarkup, washMarkup } from '../src/lib/plates.mjs';

const out = (name) => new URL(`../shots/${name}`, import.meta.url);
const sizes = { dunes: [520, 358], jebel: [640, 320], falaj: [560, 350] };
let html = '';
for (const dark of [false, true]) {
  for (const [name, [W, H]] of Object.entries(sizes)) {
    const t0 = performance.now();
    const vc = plate(name, W, H, { dark });
    const doc = new Doc(W, H);
    doc.add(washMarkup(doc, vc, dark ? '#ECE6DA' : '#E9A23B', dark ? 0.09 : 0.26), plateMarkup(vc, dark ? '#ECE6DA' : '#182233'));
    const svg = String(doc), file = `plate-${name}-${dark ? 'dark' : 'light'}.svg`;
    writeFileSync(out(file), svg);
    const pieces = vc.strokes.reduce((n, s) => n + s.a.length, 0);
    console.log(`${file.padEnd(26)} ${(svg.length / 1024).toFixed(0).padStart(5)} KB  ${String(vc.strokes.length).padStart(6)} strokes ${String(pieces).padStart(7)} pieces  ${(performance.now() - t0).toFixed(0).padStart(5)} ms`);
    html += `<div style="background:${dark ? '#0d1117' : '#fff'};padding:16px;display:inline-block"><img src="${file}" width="${W}" height="${H}"></div>`;
  }
  html += '<br>';
}
writeFileSync(out('platecheck.html'), `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#888;font-size:0">${html}`);
const browser = await chromium.launch();
const p = await browser.newPage({ viewport: { width: 1840, height: 800 }, deviceScaleFactor: 1 });
await p.goto(out('platecheck.html').href);
await p.waitForTimeout(400);
await p.screenshot({ path: out('platecheck.png').pathname, fullPage: true });
await browser.close();
