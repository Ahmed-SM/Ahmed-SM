// The page as a whole: what is drawn, what the README says of it, and what must never appear in either.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { drawAll, readme } from '../src/build.mjs';

const root = new URL('..', import.meta.url), files = drawAll(), page = readme(files), names = Object.keys(files);
const KB = 1024;

test('the same source draws the same bytes', () => {
  const again = drawAll();
  assert.deepEqual(Object.keys(again), names);
  for (const name of names) assert.ok(again[name] === files[name], `${name} came out differently the second time`);
  assert.equal(readme(again), page);
});

test('what is in the repository is what the code draws', () => {
  const kept = readdirSync(new URL('assets/', root)).filter((f) => f.endsWith('.svg')).sort();
  assert.deepEqual(kept, names.slice().sort(), 'assets/ holds other pictures than the build draws: run npm run build');
  for (const name of names) assert.ok(readFileSync(new URL(`assets/${name}`, root), 'utf8') === files[name], `assets/${name} is stale: run npm run build`);
  assert.ok(readFileSync(new URL('README.md', root), 'utf8') === page, 'README.md is stale: run npm run build');
});

test('every picture is a drawing and nothing else', () => {
  for (const [name, svg] of Object.entries(files)) {
    assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 [\d.]+ [\d.]+"/, name);
    for (const bad of ['<script', '<foreignObject', '<image', '<text', '<iframe', '<a ', '@import', '@font-face', 'font-family', 'javascript:', ' on']) {
      if (bad === ' on') assert.doesNotMatch(svg, / on[a-z]+=/, `${name} has an event handler`);
      else assert.ok(!svg.includes(bad), `${name} contains ${bad}`);
    }
    // it reaches for nothing outside itself: every reference is to something it defines
    for (const m of svg.matchAll(/(?:href|src)="([^"]*)"/g)) assert.match(m[1], /^#/, `${name} refers to ${m[1]}`);
    for (const m of svg.matchAll(/url\(([^)]*)\)/g)) assert.match(m[1], /^#/, `${name} loads ${m[1]}`);
  }
});

test('only opacity and transform ever move, and motion can be turned off', () => {
  for (const [name, svg] of Object.entries(files)) {
    if (!svg.includes('@keyframes')) { assert.ok(!svg.includes('animation'), `${name} animates without keyframes`); continue; }
    assert.ok(svg.includes('@media (prefers-reduced-motion:reduce){*{animation:none!important}}'), `${name} moves and does not honour reduced motion`);
    const css = svg.slice(svg.indexOf('<style>') + 7, svg.indexOf('</style>'));
    for (const frames of css.matchAll(/@keyframes [\w-]+\{((?:[^{}]*\{[^{}]*\})*)\}/g)) {
      for (const step of frames[1].matchAll(/\{([^{}]*)\}/g)) {
        for (const decl of step[1].split(';').filter(Boolean)) assert.match(decl.split(':')[0].trim(), /^(opacity|transform|animation-timing-function)$/, `${name} animates ${decl}`);
      }
    }
    assert.ok(!/<(filter|mask|clipPath)\b/.test(svg), `${name} moves and uses a filter, mask or clip path`);
  }
});

test('no picture is heavy, and no reader is sent a heavy page', () => {
  for (const [name, svg] of Object.entries(files)) assert.ok(svg.length <= 420 * KB, `${name} is ${(svg.length / KB).toFixed(0)} KB`);
  for (const width of ['wide', 'mid', 'narrow']) for (const theme of ['light', 'dark']) {
    // what one reader's browser fetches: this width's pictures in this theme, and the small ones. The replays are
    // among them: a browser fetches the pictures inside a closed <details> too (seen in Chromium, WebKit and Firefox)
    const fetched = names.filter((n) => n.endsWith(`-${theme}.svg`) && (n.includes(`-${width}-`) || !/-(wide|mid|narrow)-/.test(n)));
    const total = fetched.reduce((a, n) => a + files[n].length, 0);
    assert.ok(total <= 2800 * KB, `${width} ${theme}: ${(total / KB).toFixed(0)} KB`);
  }
});

test('the README shows only pictures that exist, each with its words', () => {
  const srcs = [...page.matchAll(/(?:src|srcset)="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(srcs.length > 100);
  for (const src of srcs) {
    const local = src.match(/^assets\/([\w.-]+\.svg)$/), live = src.match(/^https:\/\/raw\.githubusercontent\.com\/Ahmed-SM\/Ahmed-SM\/live\/(moon|ledger)\/([\w.-]+\.svg)$/);
    assert.ok(local || live, `an image from somewhere else: ${src}`);
    assert.ok(files[(local || live).at(-1)], `no such picture: ${src}`);
  }
  for (const name of names) assert.ok(srcs.some((s) => s.endsWith(`/${name}`)), `${name} is drawn and never shown`);
  // every picture has its words. Of the two pictures that make one thing, the light one has them and the dark one
  // is silent, so that a screen reader says them once
  const words = new Map([...page.matchAll(/<img src="([^"]+)"[^>]* alt="([^"]*)">/g)].map((m) => [m[1].split('/').pop(), m[2]]));
  assert.equal(words.size, [...page.matchAll(/<img /g)].length, 'an image is written some other way');
  for (const [name, alt] of words) {
    if (alt === '') assert.ok(name.endsWith('-narrow-dark.svg') && (words.get(name.replace('-dark.svg', '-light.svg')) || '').length > 3, `no words for ${name}`);
    else assert.ok(alt.length > 3, `no words for ${name}`);
  }
  assert.ok(!/<(script|style|iframe|svg)\b/i.test(page), 'the README has something GitHub would strip');
});

// GitHub rewrites any source that names a colour scheme when a reader has fixed a theme, and drops the rest of its
// query. So a source that goes by width never names a scheme, and each picture that goes by width opens with a
// source of no size for the scheme it is not for (src/readme.mjs).
test('a picture drawn for a width keeps its width whatever theme a reader has fixed', () => {
  const pics = [...page.matchAll(/<picture>(.*?)<\/picture>/g)].map((m) => m[1]);
  assert.ok(pics.length > 50);
  let pairs = 0;
  for (const [i, pic] of pics.entries()) {
    const sources = [...pic.matchAll(/<source media="([^"]+)" srcset="([^"]+)"( width="0" height="0")?>/g)];
    assert.equal(sources.length, [...pic.matchAll(/<source /g)].length, 'a source is written some other way');
    for (const [, media] of sources) assert.ok(!(media.includes('prefers-color-scheme') && media.includes('width')), `a source goes by scheme and by width at once: ${media}`);
    if (!sources.some(([, media]) => media.includes('width'))) { assert.equal(sources.length, 1); assert.equal(sources[0][1], '(prefers-color-scheme: dark)'); continue; }
    const theme = pic.match(/<img src="[^"]+-narrow-(light|dark)\.svg"/)[1], other = theme === 'light' ? 'dark' : 'light';
    assert.deepEqual(sources.map((s) => s[1]), [`(prefers-color-scheme: ${other})`, '(min-width: 1134px)', '(min-width: 820px) and (max-width: 1133px), (min-width: 562px) and (max-width: 767px)']);
    assert.ok(sources[0][3] && sources[0][2] === 'assets/00-none.svg', 'the picture for the other scheme must be nothing, at no size');
    assert.ok(sources[1][3] === undefined && sources[2][3] === undefined, 'a drawing must keep the size the page gives it');
    assert.ok(sources[1][2].endsWith(`-wide-${theme}.svg`) && sources[2][2].endsWith(`-mid-${theme}.svg`));
    // its other half is beside it: light first, then dark
    const twin = pics[theme === 'light' ? i + 1 : i - 1];
    assert.ok(twin && twin.includes(pic.match(/<img src="([^"]+)-narrow-/)[1].replace(/^.*\//, '') + `-narrow-${other}.svg`), 'a picture without its other half');
    pairs += 1;
  }
  assert.equal(pairs % 2, 0);
  assert.ok(page.includes('</picture><picture>'), 'the two halves must stand in one line, with nothing between them');
});

test('every link on the page leads somewhere', () => {
  const anchors = new Set([...page.matchAll(/<a name="([^"]+)">/g)].map((m) => m[1]));
  for (const name of ['top', 'profile', 'mandate', 'experience', 'projects', 'expertise', 'research', 'education', 'contact']) assert.ok(anchors.has(name), `no place called ${name}`);
  for (const m of page.matchAll(/href="#([^"]+)"/g)) assert.ok(anchors.has(m[1]), `a link to #${m[1]}, which is nowhere`);
  for (const m of page.matchAll(/\]\(#([^)]+)\)/g)) assert.ok(anchors.has(m[1]), `a link to #${m[1]}, which is nowhere`);
  const out = [...page.matchAll(/href="(https?:[^"]+)"/g)].map((m) => m[1].replace(/&amp;/g, '&'));
  for (const url of out) assert.match(url, /^https:\/\/(github\.com\/Ahmed-SM\/Ahmed-SM\/issues\/new\?title=approve%3A%20ledger\.append&body=|www\.linkedin\.com\/in\/ahmed-saadawi$)/, `a link out to ${url}`);
  assert.ok(out.some((u) => u.includes('/issues/new?')) && out.some((u) => u.includes('linkedin.com')));
});

// The one way to reach him from this page is LinkedIn. No address and no telephone number, in anything published.
test('no address and no telephone number anywhere', () => {
  const texts = { 'README.md': page };
  for (const [name, svg] of Object.entries(files)) texts[`assets/${name}`] = svg;
  const walk = (dir) => {
    for (const f of readdirSync(new URL(dir, root))) {
      if (f === 'node_modules' || f === '.git' || f === 'shots' || f === 'assets') continue;
      const rel = `${dir}${f}`, st = statSync(new URL(rel, root));
      if (st.isDirectory()) walk(`${rel}/`);
      else if (/\.(mjs|js|json|md|yml|yaml|svg|txt)$/.test(f) && rel !== 'tests/page.test.mjs' && f !== 'package-lock.json') texts[rel] = readFileSync(new URL(rel, root), 'utf8');
    }
  };
  walk('');
  assert.ok(Object.keys(texts).some((k) => k.startsWith('.github/')) && Object.keys(texts).some((k) => k.startsWith('vendor/')), 'the search missed a folder');
  const address = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g, allowed = new Set(['41898282+github-actions[bot]@users.noreply.github.com'.replace('[bot]', '')]);
  for (const [name, text] of Object.entries(texts)) {
    for (const m of text.matchAll(address)) {
      const whole = text.slice(Math.max(0, m.index - 30), m.index + m[0].length);
      assert.ok(whole.includes('github-actions[bot]@users.noreply.github.com') || allowed.has(m[0]), `${name} holds an address: ${m[0]}`);
    }
    assert.ok(!/mailto:/i.test(text), `${name} holds a mail link`);
    assert.ok(!/["'(\s]tel:/i.test(text), `${name} holds a telephone link`);
    assert.ok(!/outlook\.|gmail\.|hotmail\./i.test(text), `${name} names a mail service`);
    assert.ok(!/\+\s?971|\b0?50[\s-]?\d{3}[\s-]?\d{4}\b/.test(text), `${name} holds a telephone number`);
  }
});
