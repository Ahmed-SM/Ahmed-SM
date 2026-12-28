// sheet.mjs: several drawings side by side in one picture, to compare them or to look at a few closely.
//
//   node tools/sheet.mjs out.png 07-plate-narrow-dark 13-plate-narrow-dark:0,0,340,120 ...
//       name[:x,y,w,h]  a part of the drawing, in its own units     --scale=2  --browser=webkit  --wait=ms
//       --still  each drawing at rest, as a reader who has asked for no motion sees it
//
// Each drawing is shown as an <img>, as GitHub shows it, on the page colour and in the color-scheme of its theme.
import { chromium, webkit, firefox } from '@playwright/test';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { THEMES } from '../src/lib/tokens.mjs';

const args = process.argv.slice(2), flag = (n, d) => { const a = args.find((x) => x.startsWith(`--${n}=`)); return a ? a.split('=')[1] : d; };
const [out, ...names] = args.filter((a) => !a.startsWith('--')), root = new URL('..', import.meta.url);
mkdirSync(new URL('shots/', root), { recursive: true });
const cells = names.map((spec) => {
  const [name, clip] = spec.split(':'), svg = readFileSync(new URL(`assets/${name}.svg`, root), 'utf8');
  const [, W, H] = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/).map(Number), [x, y, w, h] = clip ? clip.split(',').map(Number) : [0, 0, W, H];
  const bg = (name.endsWith('-dark') ? THEMES.dark : THEMES.light).page;
  const src = args.includes('--still') ? `data:image/svg+xml;base64,${Buffer.from(svg.replace('</style>', '*{animation:none!important}</style>')).toString('base64')}` : `assets/${name}.svg`;
  // the cell is of the drawing's scheme, as GitHub's page is: on a page of the other one the drawing would take the other theme's inks
  return `<div style="background:${bg};padding:10px;color-scheme:${name.endsWith('-dark') ? 'dark' : 'light'}"><div style="width:${w}px;height:${h}px;overflow:hidden;position:relative"><img src="${src}" style="position:absolute;left:${-x}px;top:${-y}px;width:${W}px;height:${H}px"></div></div>`;
});
const html = new URL('shots/.sheet.html', root);
writeFileSync(html, `<!doctype html><base href="${root.href}"><body style="margin:0;display:flex;flex-wrap:wrap;align-items:flex-start;gap:6px;background:#888;width:max-content;max-width:1700px">${cells.join('')}`);
const browser = await { chromium, webkit, firefox }[flag('browser', 'chromium')].launch();
const page = await browser.newPage({ viewport: { width: 1700, height: 900 }, deviceScaleFactor: +flag('scale', 1) });
await page.goto(html.href);
await page.waitForFunction(() => [...document.images].every((i) => i.complete && i.naturalWidth > 0));
await page.waitForTimeout(+flag('wait', 1500));
await page.locator('body').screenshot({ path: new URL(`shots/${out}`, root).pathname });
await browser.close();
console.log(`shots/${out}`);
