// frames.mjs: one story, several moments, side by side.
//
//   node tools/frames.mjs 04-mandate-wide-light 3,9.2,17.5 [--clip=423,84,423,900] [--scale=1]
//
// The drawing is set into one page as many times as there are moments, and each copy's animations are moved to its
// own moment. --clip shows only a part of the drawing (x,y,w,h in its own units).
import { chromium } from '@playwright/test';
import { readFileSync, mkdirSync } from 'node:fs';
import { THEMES } from '../src/lib/tokens.mjs';

const args = process.argv.slice(2), plain = args.filter((a) => !a.startsWith('--'));
const flag = (name) => { const a = args.find((x) => x.startsWith(`--${name}=`)); return a ? a.split('=')[1] : null; };
const name = plain[0].replace(/\.svg$/, ''), times = (plain[1] || '0').split(',').map(Number), dark = name.includes('-dark');
const svg = readFileSync(new URL(`../assets/${name}.svg`, import.meta.url), 'utf8');
const [, , , vw, vh] = svg.match(/viewBox="([\d.]+) ([\d.]+) ([\d.]+) ([\d.]+)"/).map(Number);
const [cx, cy, cw, ch] = (flag('clip') || `0,0,${vw},${vh}`).split(',').map(Number);
const out = new URL('../shots/', import.meta.url); mkdirSync(out, { recursive: true });

const cell = `<div class="cell" style="width:${cw}px;height:${ch}px;overflow:hidden;flex:none;position:relative"><div style="position:absolute;left:${-cx}px;top:${-cy}px;width:${vw}px">${svg}</div></div>`;
const html = `<!doctype html><meta charset="utf-8"><body style="margin:0;padding:12px;display:flex;gap:12px;background:${dark ? THEMES.dark.page : THEMES.light.page};font-size:0;width:max-content">${times.map(() => cell).join('')}</body>`;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: Math.ceil(times.length * (cw + 12) + 12), height: Math.ceil(ch + 24) }, deviceScaleFactor: +(flag('scale') || 1), colorScheme: dark ? 'dark' : 'light' });   // the page is of the drawing's scheme, or the drawing would take the other theme's inks
await page.setContent(html);
await page.evaluate((times) => {
  const cells = [...document.querySelectorAll('.cell')];
  for (const a of document.getAnimations()) { const i = cells.indexOf(a.effect.target.closest('.cell')); a.pause(); a.currentTime = times[i] * 1000; }
}, times);
await page.waitForTimeout(150);
const file = new URL(`${name}@${times.join('_')}.png`, out).pathname;
await page.screenshot({ path: file, fullPage: true });
console.log(file);
await browser.close();
