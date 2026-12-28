// preview.mjs: the whole README, as a profile shows it, without publishing anything.
//
//   node tools/preview.mjs                       desktop and phone, light and dark
//   node tools/preview.mjs 1440 light            one window width, one scheme of the reader's system
//   node tools/preview.mjs 900 dark --open=3     with the third ledger slip opened
//   node tools/preview.mjs 390 light --mode=dark a reader whose system is light and who has fixed GitHub's dark theme
//   node tools/preview.mjs 1440 dark --mode=dark --then=light    ... who then changes the theme with the page open
//   node tools/preview.mjs 1440 dark --mode=dark --then=light --again   ... and GitHub's script meets the page again
//   node tools/preview.mjs 1440 light --browser=webkit --quiet   (or firefox); --quiet writes no pictures
//
// The README is set into a column as wide as GitHub's is at that window width (measured on a profile, see
// src/readme.mjs), with GitHub's spacing between paragraphs, and every picture is served with the headers GitHub
// serves it with. The page takes its colours and its color-scheme from <html data-color-mode> by GitHub's own
// rules, each <picture> is wrapped as GitHub wraps it, and the element that wraps it is GitHub's themed-picture,
// line for line (read from its source in December 2026; it arrives a moment after the page, as it does there).
// The page is then cut into strips a screen high, so each can be looked at closely, and what was fetched is counted.
import { chromium, webkit, firefox } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { drawAll, readme } from '../src/build.mjs';
import { THEMES } from '../src/lib/tokens.mjs';

const args = process.argv.slice(2), plain = args.filter((a) => !a.startsWith('--'));
const flag = (name) => { const a = args.find((x) => x === `--${name}` || x.startsWith(`--${name}=`)); return a ? (a.includes('=') ? a.split('=')[1] : true) : null; };
// how wide the README column is in a window this wide
const column = (w) => (w >= 1012 ? Math.min(846, w - 434) : w >= 768 ? w - 370 : w - 82);
const drawingFor = (w) => (w >= 1134 ? 'wide' : (w >= 562 && w < 768) || (w >= 820 && w < 1134) ? 'mid' : 'narrow');
const widths = plain[0] ? [+plain[0]] : [1440, 390], themes = plain[1] ? [plain[1]] : ['light', 'dark'], mode = flag('mode') || 'auto', then = flag('then');
const files = drawAll(), page = readme(files, { local: true }), out = new URL('../shots/', import.meta.url);
mkdirSync(out, { recursive: true });

// GitHub's themed-picture element
function element(late) {
  const size = /^\s*[1-9]\d*(?:\.\d{1,9})?(?:[a-z]+|%)$/i;
  class ThemedPicture extends HTMLElement {
    connectedCallback() { if (this.firstElementChild !== null) this.applyTheming(); this.seen = new MutationObserver(() => { this.applyTheming(); }); this.seen.observe(this, { childList: true, subtree: true, attributes: false }); }
    disconnectedCallback() { this.seen.disconnect(); }
    applyTheming() { const e = this.mode(), t = this.querySelector('img'), s = this.firstElementChild; if (e === 'auto') this.show(t); else if (this.themed()) { this.applyColorModeToPicture(s, e); this.whenLoaded(t); } else this.show(t); }
    mode() { return this.ownerDocument.querySelector('html[data-color-mode]')?.getAttribute('data-color-mode') ?? 'light'; }
    themed() { return Array.from(this.querySelectorAll('source')).some((e) => (e.getAttribute('media') ?? '').includes('prefers-color-scheme')); }
    whenLoaded(e) { if (e) { if (e.complete) this.show(e); else e.addEventListener('load', () => { this.show(e); }, { once: true }); } }
    show(e) { this.style.visibility = 'visible'; if (e) this.makeImageVisible(e); }
    applyColorModeToPicture(e, t) { const s = e.querySelectorAll('source'), i = [], r = []; this.saveSourceThemes(s, i, r); this.updatePictureTheme(t, i, r); }
    saveSourceThemes(e, t, s) {
      for (const i of e ?? []) {
        const r = this.getSourceTheme(i.getAttribute('media') ?? '');
        if (r === null) continue;
        if (!i.classList.contains('source-light') && !i.classList.contains('source-dark')) i.classList.add(`source-${r}`);
        if (i.classList.contains('source-light')) t.push(i); else if (i.classList.contains('source-dark')) s.push(i);
      }
    }
    updatePictureTheme(e, t, s) { if (e === 'light') this.toggleSources({ off: s, on: t }); else if (e === 'dark') this.toggleSources({ off: t, on: s }); }
    toggleSources({ off, on }) { for (const e of on) e.setAttribute('media', '(prefers-color-scheme: light),(prefers-color-scheme: dark)'); for (const e of off) e.setAttribute('media', 'not all'); }
    getSourceTheme(e) { return e?.match('(prefers-color-scheme: light)') ? 'light' : e?.match('(prefers-color-scheme: dark)') ? 'dark' : null; }
    makeImageVisible(e) { const t = e.ownerDocument.createElement('img').style, s = e.style.width; if (s && size.test(s)) t.width = s; const i = e.style.height; if (i && size.test(i)) t.height = i; t.visibility = 'visible'; t.maxWidth = '100%'; e.style.cssText = t.cssText; }
  }
  setTimeout(() => customElements.define('themed-picture', ThemedPicture), late);
}

let fetched = [];
const L = THEMES.light.page, D = THEMES.dark.page;
const light = `color-scheme:light;--page:${L};--text:#1f2328;--link:#0969da`, dark = `color-scheme:dark;--page:${D};--text:#f0f6fc;--link:#4493f8`;
const server = createServer((req, res) => {
  const url = new URL(req.url, 'http://x'), name = decodeURIComponent(url.pathname.slice(1));
  if (name.startsWith('assets/') && files[name.slice(7)]) {
    fetched.push(name.slice(7));
    res.writeHead(200, { 'content-type': 'image/svg+xml', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox", 'x-content-type-options': 'nosniff', 'cache-control': 'max-age=300' });
    res.end(files[name.slice(7)]);
    return;
  }
  const w = +url.searchParams.get('w');
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  // GitHub's own rules, as far as they bear on this page: the scheme of the page by its theme, paragraphs 16 apart,
  // images no wider than the column, a themed picture hidden until its element has seen to it
  res.end(`<!doctype html><html data-color-mode="${mode}" data-light-theme="light" data-dark-theme="dark"><meta charset="utf-8"><style>
    :root,[data-color-mode=light][data-light-theme*=light],[data-color-mode=dark][data-dark-theme*=light]{${light}}
    @media (prefers-color-scheme:light){[data-color-mode=auto][data-light-theme*=light]{${light}}}
    @media (prefers-color-scheme:dark){[data-color-mode=auto][data-dark-theme*=light]{${light}}}
    [data-color-mode=light][data-light-theme*=dark],[data-color-mode=dark][data-dark-theme*=dark]{${dark}}
    @media (prefers-color-scheme:light){[data-color-mode=auto][data-light-theme*=dark]{${dark}}}
    @media (prefers-color-scheme:dark){[data-color-mode=auto][data-dark-theme*=dark]{${dark}}}
    themed-picture:defined{visibility:hidden} [data-catalyst-inline]{display:inline}
    body{margin:0;padding:24px ${(w - column(w)) / 2}px;background:var(--page);color:var(--text);font:16px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
    article{width:${column(w)}px}
    p,details{margin:0 0 16px} img{max-width:100%;box-sizing:content-box;border-style:none} summary{cursor:pointer} a{color:var(--link);text-decoration:underline}
    h3{font-size:1.25em;margin:24px 0 16px;font-weight:600}
  </style><article>${page.replace(/<details>\n<summary>This page as plain text[\s\S]*$/, '<details><summary>This page as plain text</summary></details>').replace(/<picture>/g, '<themed-picture data-catalyst-inline="true"><picture>').replace(/<\/picture>/g, '</picture></themed-picture>')}</article><script>(${element})(${+(flag('late') ?? 120)})</script></html>`);
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await { chromium, webkit, firefox }[flag('browser') || 'chromium'].launch();
let wrong = 0;
for (const w of widths) for (const theme of themes) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, deviceScaleFactor: +(flag('scale') || 1), colorScheme: theme });
  const tab = await ctx.newPage();
  fetched = [];
  await tab.goto(`${base}/?w=${w}`);
  if (flag('open')) await tab.evaluate((n) => { document.querySelectorAll('details')[n - 1].open = true; }, +flag('open'));
  const settle = async () => {
    await tab.waitForFunction(() => customElements.get('themed-picture') && [...document.images].every((i) => i.complete && i.naturalWidth > 0), null, { timeout: 20000 }).catch(() => console.log('  some pictures did not load'));
    await tab.waitForTimeout(+(flag('wait') || 2500));
  };
  await settle();
  if (then) {
    // the reader changes GitHub's theme with the page open: GitHub sets the attribute, and its element is not told.
    // --again: the page is then met by the element once more, as when GitHub puts a kept page back
    await tab.evaluate(([m, again]) => { document.documentElement.setAttribute('data-color-mode', m); if (again) for (const el of document.querySelectorAll('themed-picture')) el.applyTheming(); }, [then, !!flag('again')]);
    await settle();
  }
  const total = await tab.evaluate(() => document.documentElement.scrollHeight), strip = +(flag('strip') || 1500), x = Math.floor((w - column(w)) / 2) - 12;
  const state = await tab.evaluate(() => {
    const open = (e) => !e.closest('details:not([open])') || e.closest('summary'), showing = (i) => open(i) && i.getBoundingClientRect().width > 1 && getComputedStyle(i).visibility === 'visible' && !i.currentSrc.endsWith('00-none.svg');
    // a thing of the page is a run of pictures with nothing between them
    const things = [...document.querySelectorAll('article p, article summary')].filter((p) => open(p)).map((p) => [...p.querySelectorAll('img')]).filter((imgs) => imgs.some((i) => i.closest('picture').querySelector('source[width]')));
    const shown = [...document.images].filter(showing).map((i) => i.currentSrc.split('/').pop());
    return {
      scheme: getComputedStyle(document.documentElement).colorScheme,
      shown, inDetails: [...document.images].filter((i) => !open(i)).map((i) => i.currentSrc.split('/').pop()),
      twice: things.filter((imgs) => imgs.filter(showing).length > 1).length, never: things.filter((imgs) => imgs.filter(showing).length < 1).length, things: things.length,
      hidden: [...document.images].filter((i) => open(i) && !i.currentSrc.endsWith('00-none.svg') && i.getBoundingClientRect().width > 1 && getComputedStyle(i).visibility !== 'visible').length,
      // a picture that is out of its width must take no room: each paragraph is as tall as its picture and the line's descent
      slack: Math.max(...[...document.querySelectorAll('article p')].filter((p) => p.querySelector('source[width]') && open(p)).map((p) => p.getBoundingClientRect().height - Math.max(...[...p.querySelectorAll('img')].map((i) => i.getBoundingClientRect().height)))),
    };
  });
  const kinds = [...new Set(state.shown.filter((s) => /-(wide|mid|narrow)-/.test(s)).map((s) => s.match(/-(wide|mid|narrow)-(light|dark)/)[0].slice(1)))];
  const files2 = [...new Set(state.shown.map((s) => (s.match(/-(light|dark)\.svg$/) || [])[1]))].filter(Boolean);
  const seen = [...new Set(fetched)], kb = seen.reduce((a, n) => a + files[n].length, 0) / 1024;
  const faults = [];
  if (state.twice) faults.push(`${state.twice} THINGS SHOW TWICE`);
  if (state.never) faults.push(`${state.never} THINGS DO NOT SHOW`);
  if (state.hidden) faults.push(`${state.hidden} PICTURES LEFT HIDDEN`);
  if (kinds.some((k) => !k.startsWith(drawingFor(w)))) faults.push(`THE WRONG WIDTH (${drawingFor(w)} is right)`);
  if (state.slack > 8) faults.push('ROOM LEFT UNDER A PICTURE');
  wrong += faults.length;
  // a picture whose file is of the other theme than the page is right all the same where it can tell (src/lib/schemes.mjs)
  const stale = files2.filter((f) => f !== state.scheme).length ? `, files of the ${files2.filter((f) => f !== state.scheme).join('')} theme on it (${flag('browser') === 'webkit' ? 'WebKit shows them as they are until the page is loaded again' : 'they follow the page'})` : '';
  const tag = `${w} system ${theme}${mode === 'auto' ? '' : `, GitHub ${mode}`}${then ? `, then ${then}${flag('again') ? ' and met again' : ''}` : ''}${flag('browser') ? ` ${flag('browser')}` : ''}`;
  console.log(`${tag}: a ${state.scheme} page${stale}; column ${column(w)}, ${total}px tall, shows ${kinds.join(' ')}, ${state.things} things each once${faults.length ? ` BUT ${faults.join(', ')}` : ''}, ${state.slack.toFixed(1)}px under a picture at most; fetched ${seen.length} files, ${kb.toFixed(0)} KB, ${seen.filter((n) => n.startsWith('05-replay')).length} of them replays, ${seen.filter((n) => !state.shown.includes(n) && !state.inDetails.includes(n) && n !== '00-none.svg').length} not shown`);
  if (!flag('quiet')) for (let y = 0, i = 1; y < total; y += strip, i++) {
    const file = new URL(`page-${w}-${theme}${mode === 'auto' ? '' : `-as-${mode}`}${then ? `-then-${then}${flag('again') ? '-again' : ''}` : ''}${flag('open') ? `-open${flag('open')}` : ''}${flag('browser') ? `.${flag('browser')}` : ''}-${String(i).padStart(2, '0')}.png`, out).pathname;
    await tab.screenshot({ path: file, fullPage: true, clip: { x: Math.max(0, x), y, width: Math.min(w, column(w) + 24), height: Math.min(strip, total - y) } });
  }
  await ctx.close();
}
await browser.close();
server.close();
process.exit(wrong ? 1 : 0);
