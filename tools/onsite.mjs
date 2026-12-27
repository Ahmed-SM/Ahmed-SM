// onsite.mjs: the README as GitHub itself renders it, looked at without signing in.
//
//   node tools/onsite.mjs [branch] [window width] [light|dark]      default: desk 1440 light
//       --profile     the profile page instead of the repository page (shows the default branch only)
//       --mode=dark   then do what GitHub does for a reader who has fixed that theme, with GitHub's own element
//       --quiet       report only, no pictures      --strip=1500  --wait=4000
//
// It reports how GitHub rewrote the picture sources, whether every picture loaded, which drawing each picture
// chose, and cuts the README into strips in shots/.
import { chromium, webkit, firefox } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { REPO } from '../src/lib/tokens.mjs';

const args = process.argv.slice(2), plain = args.filter((a) => !a.startsWith('--'));
const flag = (name) => { const a = args.find((x) => x === `--${name}` || x.startsWith(`--${name}=`)); return a ? (a.includes('=') ? a.split('=')[1] : true) : null; };
const branch = plain[0] || 'desk', w = +(plain[1] || 1440), theme = plain[2] || 'light', mode = flag('mode');
const url = flag('profile') ? `https://github.com/${REPO.split('/')[0]}` : `https://github.com/${REPO}/tree/${branch}`;
mkdirSync(new URL('../shots/', import.meta.url), { recursive: true });
const browser = await { chromium, webkit, firefox }[flag('browser') || 'chromium'].launch();
const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, colorScheme: theme, deviceScaleFactor: +(flag('scale') || 1) });
const tab = await ctx.newPage();
await tab.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 });
await tab.waitForSelector('article.markdown-body', { timeout: 60000 });
const settle = async () => {
  await tab.waitForFunction(() => [...document.querySelectorAll('article.markdown-body img')].every((i) => i.complete), null, { timeout: 60000 }).catch(() => console.log('  some pictures were still loading'));
  await tab.waitForTimeout(+(flag('wait') || 4000));
};
await settle();
const report = () => tab.evaluate(() => {
  const art = document.querySelector('article.markdown-body'), imgs = [...art.querySelectorAll('img')];
  const shown = imgs.filter((i) => i.getBoundingClientRect().width > 1);
  const kinds = {};
  for (const i of shown) { const m = i.currentSrc.match(/-(wide|mid|narrow)-(light|dark)\.svg/); if (m) kinds[m[0].slice(1, -4)] = (kinds[m[0].slice(1, -4)] || 0) + 1; }
  return {
    column: Math.round(art.getBoundingClientRect().width), height: Math.round(art.getBoundingClientRect().height),
    pictures: art.querySelectorAll('picture').length, themed: art.querySelectorAll('themed-picture').length, defined: !!customElements.get('themed-picture'),
    colorMode: document.documentElement.getAttribute('data-color-mode'),
    imgs: imgs.length, failed: imgs.filter((i) => i.complete && i.naturalWidth === 0 && !i.currentSrc.endsWith('00-none.svg')).map((i) => i.currentSrc).slice(0, 6),
    kinds, source: (art.querySelector('source[srcset*="opening-wide"]') || {}).srcset, img: (art.querySelector('img[src*="opening-narrow"]') || {}).src,
    live: [...art.querySelectorAll('source, img')].map((e) => e.srcset || e.src).filter((s) => s.includes('/live/')).slice(0, 2),
    anchors: [...art.querySelectorAll('a[href^="#"]')].slice(0, 3).map((a) => `${a.getAttribute('href')} -> ${document.getElementById(`user-content-${a.getAttribute('href').slice(1)}`) || document.getElementsByName(`user-content-${a.getAttribute('href').slice(1)}`)[0] ? 'found' : 'MISSING'}`),
    slack: Math.max(...[...art.querySelectorAll('p')].filter((p) => p.querySelector('source[width]') && (!p.closest('details') || p.closest('details').open)).map((p) => p.getBoundingClientRect().height - Math.max(...[...p.querySelectorAll('img')].map((i) => i.getBoundingClientRect().height)))),
  };
});
console.log(url, `${w} ${theme}`); console.log(JSON.stringify(await report(), null, 1));
if (mode) {
  const how = await tab.evaluate(async (m) => {
    // GitHub loads its element lazily: give it a while to arrive
    await Promise.race([customElements.whenDefined('themed-picture'), new Promise((ok) => setTimeout(ok, 20000))]);
    document.documentElement.setAttribute('data-color-mode', m);
    const els = [...document.querySelectorAll('article.markdown-body themed-picture')];
    if (els[0] && typeof els[0].applyTheming === 'function') { for (const el of els) el.applyTheming(); return 'with GitHub’s own element'; }
    return 'GitHub’s element is not loaded for a reader who is not signed in: nothing done';
  }, mode);
  await settle();
  console.log(`a reader who has fixed the ${mode} theme (${how}):`); console.log(JSON.stringify((await report()).kinds));
}
if (!flag('quiet')) {
  const box = await tab.evaluate(() => { const b = document.querySelector('article.markdown-body').getBoundingClientRect(); return { x: b.x + scrollX, y: b.y + scrollY, w: b.width, h: b.height }; });
  const strip = +(flag('strip') || 1500);
  for (let y = 0, i = 1; y < box.h; y += strip, i++) {
    await tab.screenshot({ path: new URL(`../shots/github-${branch}-${w}-${theme}${mode ? `-as-${mode}` : ''}-${String(i).padStart(2, '0')}.png`, import.meta.url).pathname, fullPage: true, clip: { x: Math.max(0, box.x - 12), y: box.y + y - (i === 1 ? 12 : 0), width: Math.min(w, box.w + 24), height: Math.min(strip, box.h - y) + (i === 1 ? 12 : 0) } });
  }
}
await browser.close();
