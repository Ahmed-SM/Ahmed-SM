// overview.mjs: the strips of one screenshot run, set side by side as columns, so the whole page is seen at once.
//
//   node tools/overview.mjs github-desk-1440-light [--scale=0.5] [--columns=4]
import { chromium } from '@playwright/test';
import { readdirSync, readFileSync } from 'node:fs';

const args = process.argv.slice(2), name = args.find((a) => !a.startsWith('--')), flag = (n, d) => { const a = args.find((x) => x.startsWith(`--${n}=`)); return a ? +a.split('=')[1] : d; };
const dir = new URL('../shots/', import.meta.url), strips = readdirSync(dir).filter((f) => new RegExp(`^${name}-\\d\\d\\.png$`).test(f)).sort();
const scale = flag('scale', 0.5), columns = flag('columns', 4), per = Math.ceil(strips.length / columns);
const cols = [];
for (let c = 0; c < columns; c++) cols.push(strips.slice(c * per, (c + 1) * per).map((f) => `<img src="data:image/png;base64,${readFileSync(new URL(f, dir)).toString('base64')}" style="display:block;zoom:${scale}">`).join(''));
const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 2400, height: 1200 } });
await page.setContent(`<body style="margin:0;display:flex;gap:10px;align-items:flex-start;width:max-content;background:#777;padding:10px">${cols.map((c) => `<div>${c}</div>`).join('')}`);
await page.waitForFunction(() => [...document.images].every((i) => i.complete));
await page.screenshot({ path: new URL(`overview-${name}.png`, dir).pathname, fullPage: true });
await browser.close();
console.log(`shots/overview-${name}.png  (${strips.length} strips)`);
