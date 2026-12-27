// preview.mjs: the whole README, as a profile shows it, without publishing anything.
//
//   node tools/preview.mjs                       desktop and phone, light and dark
//   node tools/preview.mjs 1440 light            one window width, one scheme of the reader's system
//   node tools/preview.mjs 900 dark --open=3     with the third ledger slip opened
//   node tools/preview.mjs 390 light --mode=dark a reader whose system is light and who has fixed GitHub's dark theme
//   node tools/preview.mjs 1440 light --browser=webkit --quiet   (or firefox); --quiet writes no pictures
//
// The README is set into a column as wide as GitHub's is at that window width (measured on a profile, see
// src/readme.mjs), with GitHub's spacing between paragraphs, and every picture is served with the headers GitHub
// serves it with. Each <picture> is wrapped as GitHub wraps it, and the script below does to it what GitHub's own
// themed-picture element does (read from its source in December 2026). The page is then cut into strips a screen
// high, so each can be looked at closely, and what was fetched is counted.
import { chromium, webkit, firefox } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { drawAll, readme } from '../src/build.mjs';
import { THEMES } from '../src/lib/tokens.mjs';

const args = process.argv.slice(2), plain = args.filter((a) => !a.startsWith('--'));
const flag = (name) => { const a = args.find((x) => x === `--${name}` || x.startsWith(`--${name}=`)); return a ? (a.includes('=') ? a.split('=')[1] : true) : null; };
// how wide the README column is in a window this wide
const column = (w) => (w >= 1012 ? Math.min(846, w - 434) : w >= 768 ? w - 370 : w - 82);
const widths = plain[0] ? [+plain[0]] : [1440, 390], themes = plain[1] ? [plain[1]] : ['light', 'dark'], mode = flag('mode') || 'auto';
const files = drawAll(), page = readme(files, { local: true }), out = new URL('../shots/', import.meta.url);
mkdirSync(out, { recursive: true });

// GitHub's themed-picture, as it treats a README's pictures
function themed() {
  const mode = document.documentElement.getAttribute('data-color-mode') ?? 'light';
  const themeOf = (media) => (media?.match('(prefers-color-scheme: light)') ? 'light' : media?.match('(prefers-color-scheme: dark)') ? 'dark' : null);
  for (const el of document.querySelectorAll('themed-picture')) {
    const sources = [...el.querySelectorAll('source')];
    if (mode === 'auto' || !sources.some((s) => (s.getAttribute('media') ?? '').includes('prefers-color-scheme'))) continue;
    const light = [], dark = [];
    for (const s of el.firstElementChild.querySelectorAll('source')) {
      const t = themeOf(s.getAttribute('media') ?? '');
      if (t === null) continue;
      if (!s.classList.contains('source-light') && !s.classList.contains('source-dark')) s.classList.add(`source-${t}`);
      if (s.classList.contains('source-light')) light.push(s); else if (s.classList.contains('source-dark')) dark.push(s);
    }
    const [on, off] = mode === 'light' ? [light, dark] : [dark, light];
    for (const s of on) s.setAttribute('media', '(prefers-color-scheme: light),(prefers-color-scheme: dark)');
    for (const s of off) s.setAttribute('media', 'not all');
  }
}

let fetched = [];
const server = createServer((req, res) => {
  const url = new URL(req.url, 'http://x'), name = decodeURIComponent(url.pathname.slice(1));
  if (name.startsWith('assets/') && files[name.slice(7)]) {
    fetched.push(name.slice(7));
    res.writeHead(200, { 'content-type': 'image/svg+xml', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox", 'x-content-type-options': 'nosniff' });
    res.end(files[name.slice(7)]);
    return;
  }
  const shown = url.searchParams.get('theme'), dark = shown === 'dark', t = dark ? THEMES.dark : THEMES.light, w = +url.searchParams.get('w');
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  // GitHub's own rules for a README, as far as they bear on this page: paragraphs 16 apart, images no wider than the column
  res.end(`<!doctype html><html data-color-mode="${mode}"><meta charset="utf-8"><style>
    body{margin:0;padding:24px ${(w - column(w)) / 2}px;background:${t.page};color:${dark ? '#f0f6fc' : '#1f2328'};font:16px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
    article{width:${column(w)}px}
    p,details{margin:0 0 16px} img{max-width:100%;box-sizing:content-box;border-style:none} summary{cursor:pointer} a{color:${dark ? '#4493f8' : '#0969da'};text-decoration:underline}
    h3{font-size:1.25em;margin:24px 0 16px;font-weight:600} [data-catalyst-inline]{display:inline}
  </style><article>${page.replace(/<details>\n<summary>This page as plain text[\s\S]*$/, '<details><summary>This page as plain text</summary></details>').replace(/<picture>/g, '<themed-picture data-catalyst-inline="true"><picture>').replace(/<\/picture>/g, '</picture></themed-picture>')}</article><script>(${themed})()</script></html>`);
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await { chromium, webkit, firefox }[flag('browser') || 'chromium'].launch();
for (const w of widths) for (const theme of themes) {
  const shownAs = mode === 'auto' ? theme : mode;                 // the theme of the page itself
  const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, deviceScaleFactor: +(flag('scale') || 1), colorScheme: theme });
  const tab = await ctx.newPage();
  fetched = [];
  await tab.goto(`${base}/?theme=${shownAs}&w=${w}`);
  if (flag('open')) await tab.evaluate((n) => { document.querySelectorAll('details')[n - 1].open = true; }, +flag('open'));
  await tab.waitForFunction(() => [...document.images].every((i) => i.complete && i.naturalWidth > 0), null, { timeout: 20000 }).catch(() => console.log('  some pictures did not load'));
  await tab.waitForTimeout(+(flag('wait') || 2500));
  const total = await tab.evaluate(() => document.documentElement.scrollHeight), strip = +(flag('strip') || 1500), x = Math.floor((w - column(w)) / 2) - 12;
  const shown = await tab.evaluate(() => [...document.images].filter((i) => i.getBoundingClientRect().width > 1 || i.closest('details:not([open])')).map((i) => i.currentSrc.split('/').pop()));
  const kinds = [...new Set(shown.filter((s) => /-(wide|mid|narrow)-/.test(s)).map((s) => s.match(/-(wide|mid|narrow)-(light|dark)/)[0]))].join(' ');
  // a picture that is not for this scheme must take no room: each paragraph is as tall as its picture and the line's descent
  const slack = await tab.evaluate(() => Math.max(...[...document.querySelectorAll('article p')].filter((p) => p.querySelector('source[width]') && (!p.closest('details') || p.closest('details').open)).map((p) => p.getBoundingClientRect().height - Math.max(...[...p.querySelectorAll('img')].map((i) => i.getBoundingClientRect().height)))));
  const seen = [...new Set(fetched)], kb = seen.reduce((a, n) => a + files[n].length, 0) / 1024;
  const tag = `${w} ${theme}${mode === 'auto' ? '' : ` (GitHub set to ${mode})`}${flag('browser') ? ` ${flag('browser')}` : ''}`;
  console.log(`${tag}: column ${column(w)}, ${total}px tall, shows ${kinds}, ${slack.toFixed(1)}px under a picture at most; fetched ${seen.length} files, ${kb.toFixed(0)} KB, ${seen.filter((n) => n.startsWith('05-replay')).length} of them replays, ${seen.filter((n) => !shown.includes(n) && n !== '00-none.svg').length} not shown`);
  if (!flag('quiet')) for (let y = 0, i = 1; y < total; y += strip, i++) {
    const file = new URL(`page-${w}-${theme}${mode === 'auto' ? '' : `-as-${mode}`}${flag('open') ? `-open${flag('open')}` : ''}${flag('browser') ? `.${flag('browser')}` : ''}-${String(i).padStart(2, '0')}.png`, out).pathname;
    await tab.screenshot({ path: file, fullPage: true, clip: { x: Math.max(0, x), y, width: Math.min(w, column(w) + 24), height: Math.min(strip, total - y) } });
  }
  await ctx.close();
}
await browser.close();
server.close();
