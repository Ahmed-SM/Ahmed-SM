// onsite.mjs: the README as GitHub itself renders it, looked at without signing in.
//
//   node tools/onsite.mjs [branch] [window width] [light|dark]      default: desk 1440 light (the reader's system)
//       --profile      the profile page instead of the repository page (shows the default branch only)
//       --mode=dark    a reader who has fixed that theme: GitHub's page is served with the attribute it gives them
//       --then=light   ... who then changes the theme with the page open, as GitHub does it: the attribute alone
//       --browser=webkit|firefox      --quiet  report only, no pictures      --strip=1500  --wait=4000
//
// It reports how GitHub rewrote the picture sources, whether every picture loaded and is to be seen, that each
// thing on the page shows once and in the drawing for its width, and cuts the README into strips in shots/.
import { chromium, webkit, firefox } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { REPO } from '../src/lib/tokens.mjs';

const args = process.argv.slice(2), plain = args.filter((a) => !a.startsWith('--'));
const flag = (name) => { const a = args.find((x) => x === `--${name}` || x.startsWith(`--${name}=`)); return a ? (a.includes('=') ? a.split('=')[1] : true) : null; };
const branch = plain[0] || 'desk', w = +(plain[1] || 1440), theme = plain[2] || 'light', mode = flag('mode'), then = flag('then'), engine = flag('browser') || 'chromium';
const url = flag('profile') ? `https://github.com/${REPO.split('/')[0]}` : `https://github.com/${REPO}/tree/${branch}`;
const drawingFor = (width) => (width >= 1134 ? 'wide' : (width >= 562 && width < 768) || (width >= 820 && width < 1134) ? 'mid' : 'narrow');
mkdirSync(new URL('../shots/', import.meta.url), { recursive: true });
const browser = await { chromium, webkit, firefox }[engine].launch();
const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, colorScheme: theme, deviceScaleFactor: +(flag('scale') || 1) });
const tab = await ctx.newPage();
// a reader who is signed in and has fixed a theme is served the page with that theme in <html data-color-mode>
if (mode) await tab.route((u) => u.hostname === 'github.com', async (route) => {
  if (route.request().resourceType() !== 'document') return route.continue();
  const res = await route.fetch();
  await route.fulfill({ response: res, body: (await res.text()).replace(/data-color-mode="[^"]*"/, `data-color-mode="${mode}"`) });
});
await tab.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 });
await tab.waitForSelector('article.markdown-body', { timeout: 60000 });
const settle = async () => {
  await tab.evaluate(() => Promise.race([customElements.whenDefined('themed-picture'), new Promise((ok) => setTimeout(ok, 20000))]));
  await tab.waitForFunction(() => [...document.querySelectorAll('article.markdown-body img')].every((i) => i.complete), null, { timeout: 60000 }).catch(() => console.log('  some pictures were still loading'));
  await tab.waitForTimeout(+(flag('wait') || 4000));
};
await settle();
if (then) { await tab.evaluate((m) => { document.documentElement.setAttribute('data-color-mode', m); }, then); await settle(); }
const s = await tab.evaluate(() => {
  const art = document.querySelector('article.markdown-body'), imgs = [...art.querySelectorAll('img')], none = (i) => (i.currentSrc || '').endsWith('00-none.svg');
  const open = (e) => !e.closest('details:not([open])') || e.closest('summary'), showing = (i) => open(i) && !none(i) && i.getBoundingClientRect().width > 1 && getComputedStyle(i).visibility === 'visible';
  const things = [...art.querySelectorAll('p, summary')].filter(open).map((p) => [...p.querySelectorAll('img')]).filter((list) => list.some((i) => i.closest('picture') && i.closest('picture').querySelector('source[width]')));
  const shown = imgs.filter(showing).map((i) => i.currentSrc.split('/').pop());
  return {
    column: Math.round(art.getBoundingClientRect().width), height: Math.round(art.getBoundingClientRect().height),
    pictures: art.querySelectorAll('picture').length, themed: art.querySelectorAll('themed-picture').length, defined: !!customElements.get('themed-picture'),
    colorMode: document.documentElement.getAttribute('data-color-mode'), scheme: getComputedStyle(document.documentElement).colorScheme, ground: getComputedStyle(document.body).backgroundColor,
    shown, things: things.length, twice: things.filter((l) => l.filter(showing).length > 1).length, never: things.filter((l) => l.filter(showing).length < 1).length,
    hidden: imgs.filter((i) => open(i) && !none(i) && i.getBoundingClientRect().width > 1 && getComputedStyle(i).visibility !== 'visible').length,
    failed: imgs.filter((i) => i.complete && i.naturalWidth === 0 && !none(i)).map((i) => i.currentSrc).slice(0, 6),
    source: (art.querySelector('source[srcset*="opening-wide-dark"]') || {}).srcset, img: (art.querySelector('img[src*="opening-wide-light"]') || {}).src,
    live: [...new Set([...art.querySelectorAll('source, img')].map((e) => e.srcset || e.src).filter((x) => x.includes('/live/')).map((x) => x.replace(/-(wide|mid|narrow)-(light|dark)\.svg$/, '-*.svg')))],
    anchors: [...new Set([...art.querySelectorAll('a[href^="#"]')].map((a) => a.getAttribute('href')))].map((h) => `${h} ${document.getElementById(`user-content-${h.slice(1)}`) || document.getElementsByName(`user-content-${h.slice(1)}`)[0] ? 'found' : 'MISSING'}`),
    slack: Math.max(...[...art.querySelectorAll('p')].filter((p) => p.querySelector('source[width]') && open(p)).map((p) => p.getBoundingClientRect().height - Math.max(...[...p.querySelectorAll('img')].map((i) => i.getBoundingClientRect().height)))),
  };
});
const kinds = [...new Set(s.shown.filter((x) => /-(wide|mid|narrow)-/.test(x)).map((x) => x.match(/-(wide|mid|narrow)-(light|dark)/)[0].slice(1)))];
const stale = [...new Set(s.shown.map((x) => (x.match(/-(light|dark)\.svg$/) || [])[1]))].filter((f) => f && f !== s.scheme);
const faults = [];
if (s.twice) faults.push(`${s.twice} THINGS SHOW TWICE`);
if (s.never) faults.push(`${s.never} THINGS DO NOT SHOW`);
if (s.hidden) faults.push(`${s.hidden} PICTURES LEFT HIDDEN`);
if (s.failed.length) faults.push(`${s.failed.length} PICTURES DID NOT LOAD: ${s.failed.join(' ')}`);
if (kinds.some((k) => !k.startsWith(drawingFor(w)))) faults.push(`THE WRONG WIDTH (${drawingFor(w)} is right)`);
if (s.slack > 8) faults.push('ROOM LEFT UNDER A PICTURE');
if (s.anchors.some((a) => a.endsWith('MISSING'))) faults.push(`A LINK TO NOWHERE: ${s.anchors.filter((a) => a.endsWith('MISSING')).join(' ')}`);
console.log(`${url}  ${engine}, window ${w}, system ${theme}${mode ? `, GitHub fixed to ${mode}` : ''}${then ? `, then changed to ${then} with the page open` : ''}`);
console.log(`  GitHub: data-color-mode ${s.colorMode}, a ${s.scheme} page on ${s.ground}; its element is ${s.defined ? 'at work' : 'NOT LOADED'}; ${s.pictures} pictures, ${s.themed} of them wrapped; column ${s.column}, README ${s.height}px tall`);
console.log(`  shows ${kinds.join(' ')}${stale.length ? ` (files of the ${stale.join('')} theme on a ${s.scheme} page: ${engine === 'webkit' ? 'WebKit shows them as they are until the page is loaded again' : 'the drawings follow the page'})` : ''}; ${s.things} things, each once${faults.length ? ` BUT ${faults.join(', ')}` : ''}; ${s.slack.toFixed(1)}px under a picture at most`);
if (!flag('brief')) console.log(`  a source: ${s.source}\n  an image: ${s.img}\n  live: ${s.live.join('  ')}\n  links: ${s.anchors.join('  ')}`);
if (!flag('quiet')) {
  const box = await tab.evaluate(() => { const b = document.querySelector('article.markdown-body').getBoundingClientRect(); return { x: b.x + scrollX, y: b.y + scrollY, w: b.width, h: b.height }; });
  const strip = +(flag('strip') || 1500);
  for (let y = 0, i = 1; y < box.h; y += strip, i++) {
    await tab.screenshot({ path: new URL(`../shots/github-${branch}-${w}-${theme}${mode ? `-as-${mode}` : ''}${then ? `-then-${then}` : ''}${engine === 'chromium' ? '' : `.${engine}`}-${String(i).padStart(2, '0')}.png`, import.meta.url).pathname, fullPage: true, clip: { x: Math.max(0, box.x - 12), y: box.y + y - (i === 1 ? 12 : 0), width: Math.min(w, box.w + 24), height: Math.min(strip, box.h - y) + (i === 1 ? 12 : 0) } });
  }
}
await browser.close();
process.exit(faults.length ? 1 : 0);
