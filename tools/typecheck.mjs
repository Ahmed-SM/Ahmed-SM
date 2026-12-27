// typecheck.mjs: lay the outlined type over the same words set by a browser in the same fonts. Red is the outline,
// cyan is the browser; where they agree the two make black. Each line is hung from the baseline the browser gives it.
import { chromium } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import { Doc } from '../src/lib/svg.mjs';
import { line, measure, up, T } from '../src/lib/type.mjs';

const nm = new URL('../node_modules/', import.meta.url).href;
const samples = [
  ['Ahmed Elsaadawi Builds Gates', T.display(56, { track: -0.025 }), `font: 300 56px Fraunces; letter-spacing: -.025em`],
  ['Cut database reads by 50% with a single-table DynamoDB design, officially.', T.body, `font: 350 17px Fraunces`],
  ['Plate I · Abu Dhabi · 24.45° N, 54.38° E', T.label, `font: 500 11px 'JetBrains Mono'; letter-spacing: .1em; text-transform: uppercase`],
  ['Senior Software Engineer. Agentic AI systems and cloud.', up(T.dek, { stroke: 0 }), `font: 400 15.5px 'Cutive Mono'`],
  ['judge 0.98 > 0.90 · payments.send', T.mono(13), `font: 400 13px 'JetBrains Mono'`],
  ['أحمد السعداوي', { face: 'arabic', size: 43, lh: 1.1 }, `font: 400 43px 'Aref Ruqaa'`],
  ['Code Decides by Default.', T.display(40, { track: -0.02 }), `font: 300 40px Fraunces; letter-spacing: -.02em`],
];
let html = '', y = 70;
for (const [text, st, css] of samples) {
  html += `<div data-y="${y}" style="position:absolute;left:20px;top:${y - 60}px;line-height:1;white-space:nowrap;color:#0ff;mix-blend-mode:multiply;${css}"><i style="display:inline-block;width:0;height:0"></i>${text}</div>`;
  y += 70;
}
const H = 60 + samples.length * 70;
const css = `<style>
@font-face{font-family:Fraunces;font-weight:100 900;src:url(${nm}@fontsource-variable/fraunces/files/fraunces-latin-opsz-normal.woff2)}
@font-face{font-family:"Cutive Mono";src:url(${nm}@fontsource/cutive-mono/files/cutive-mono-latin-400-normal.woff2)}
@font-face{font-family:"JetBrains Mono";font-weight:100 800;src:url(${nm}@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2)}
@font-face{font-family:"Aref Ruqaa";src:url(${nm}@fontsource/aref-ruqaa/files/aref-ruqaa-arabic-400-normal.woff2)}
body{margin:0;background:#fff;font-optical-sizing:auto;-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility}
svg{position:absolute;left:0;top:0;mix-blend-mode:multiply}</style>`;
const out = (name) => new URL(`../shots/${name}`, import.meta.url);
writeFileSync(out('typecheck.html'), `<!doctype html><meta charset="utf-8">${css}<body>${html}`);
const browser = await chromium.launch();
const p = await browser.newPage({ viewport: { width: 760, height: H }, deviceScaleFactor: 2 });
await p.goto(out('typecheck.html').href);
await p.evaluate(() => document.fonts.ready);
// where the browser put each baseline, and how wide it set each line
const seen = await p.evaluate(() => [...document.querySelectorAll('div[data-y]')].map((d) => ({ base: d.querySelector('i').getBoundingClientRect().bottom, width: d.getBoundingClientRect().width, family: getComputedStyle(d).fontFamily })));
const doc = new Doc(760, H);
samples.forEach(([text, st], i) => {
  doc.add(line(doc, text, st, 20, seen[i].base, { fill: '#f00' }));
  console.log(`${seen[i].family.slice(0, 16).padEnd(17)} width: outline ${measure(text, st).toFixed(2).padStart(7)}  browser ${seen[i].width.toFixed(2).padStart(7)}`);
});
await p.evaluate((svg) => document.body.insertAdjacentHTML('beforeend', svg), String(doc));
await p.waitForTimeout(200);
await p.screenshot({ path: out('typecheck.png').pathname });
await browser.close();
