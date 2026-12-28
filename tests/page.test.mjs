// The page as a whole: what is drawn, what the README says of it, and what must never appear in either.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { drawAll, readme } from '../src/build.mjs';
import { HIDE } from '../src/readme.mjs';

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
  // every picture has its words. Of the three pictures that make one thing, the wide one has them and the other
  // two are silent over an image that is nothing, so that a screen reader says them once
  const imgs = [...page.matchAll(/<img src="([^"]+)"[^>]* alt="([^"]*)">/g)].map((m) => [m[1].split('/').pop(), m[2]]);
  assert.equal(imgs.length, [...page.matchAll(/<img /g)].length, 'an image is written some other way');
  for (const [i, [name, alt]] of imgs.entries()) {
    if (name !== '00-none.svg') { assert.ok(alt.length > 3, `no words for ${name}`); continue; }
    assert.equal(alt, '', 'an image that is nothing must say nothing');
    const wide = imgs.slice(0, i).reverse().find(([n]) => n !== '00-none.svg');
    assert.ok(wide && /-wide-light\.svg$/.test(wide[0]) && wide[1].length > 3, 'a silent picture with no worded one before it');
  }
  assert.ok(!/<(script|style|iframe|svg)\b/i.test(page), 'the README has something GitHub would strip');
});

// GitHub rewrites any source that names a colour scheme when a reader has fixed a theme, and drops the rest of its
// query. So a source never goes by scheme and by width at once: each picture that goes by width opens with a source
// of no size for the widths it is not for, and then is a plain dark source over its light drawing (src/readme.mjs).
const sourcesOf = (pic) => [...pic.matchAll(/<source(?: media="([^"]+)")? srcset="([^"]+)"( width="0" height="0")?>/g)].map((m) => ({ media: m[1], src: m[2], none: !!m[3] }));
test('a picture drawn for a width keeps its width whatever theme a reader has fixed', () => {
  const pics = [...page.matchAll(/<picture>(.*?)<\/picture>/g)].map((m) => m[1]);
  assert.ok(pics.length > 70);
  const order = ['wide', 'mid', 'narrow'];
  let sets = 0;
  for (const [i, pic] of pics.entries()) {
    const sources = sourcesOf(pic), img = pic.match(/<img src="([^"]+)" width="[^"]+"(?: height="[^"]+")?(?: align="[^"]+")? alt="([^"]*)">$/);
    assert.equal(sources.length, [...pic.matchAll(/<source /g)].length, 'a source is written some other way');
    assert.ok(img, 'a picture must end with its image');
    for (const { media } of sources) assert.ok(!(media && media.includes('prefers-color-scheme') && media.includes('width')), `a source goes by scheme and by width at once: ${media}`);
    // a small picture, the same at every width: GitHub's own plain form
    if (!sources.some((x) => x.media && x.media.includes('width'))) { assert.deepEqual(sources.map((x) => x.media), ['(prefers-color-scheme: dark)']); continue; }
    const w = order.find((k) => sources[0].media === HIDE[k]);
    assert.ok(w, `a picture that goes by width must open with the source that hides it: ${sources[0].media}`);
    assert.ok(sources[0].none && sources[0].src === 'assets/00-none.svg', 'out of its width a picture must be nothing, at no size');
    assert.ok(sources[1].media === '(prefers-color-scheme: dark)' && !sources[1].none && sources[1].src.endsWith(`-${w}-dark.svg`), 'then its dark drawing');
    const id = sources[1].src.slice(0, -`-${w}-dark.svg`.length);
    if (w === 'wide') {
      assert.equal(sources.length, 2);
      assert.equal(img[1], `${id}-wide-light.svg`, 'the wide picture’s image is its light drawing');
      sets += 1;
    } else {
      assert.equal(sources.length, 3);
      assert.ok(sources[2].media === undefined && !sources[2].none && sources[2].src === `${id}-${w}-light.svg`, 'then its light drawing, always');
      assert.ok(img[1] === 'assets/00-none.svg' && img[2] === '', 'and an image that is nothing');
      // it stands right after the picture for the width before it
      assert.ok(sourcesOf(pics[i - 1])[1].src === `${id}-${order[order.indexOf(w) - 1]}-dark.svg`, `${id} ${w} is not beside its other widths`);
    }
  }
  assert.ok(sets > 15);
  assert.equal(page.split('</picture><picture>').length - 1, sets * 2, 'the three widths of a thing must stand in one line, with nothing between them');
});

// The README column is not simply as wide as the window (src/readme.mjs). At every window width, whole or not, one
// picture of the three is left standing, and it is the one drawn for that column.
test('at any window width one of the three pictures shows, and it is the right one', () => {
  const holds = (query, w) => query.split(',').some((q) => {
    q = q.trim();
    const not = q.startsWith('not all and '), parts = (not ? q.slice(12) : q).split(' and ').map((x) => x.trim());
    const all = parts.every((x) => { const m = x.match(/^\((min|max)-width: ([\d.]+)px\)$/); assert.ok(m, `a query this test cannot read: ${x}`); return m[1] === 'min' ? w >= +m[2] : w <= +m[2]; });
    return not ? !all : all;
  });
  const right = (w) => (w >= 1134 ? 'wide' : (w >= 562 && w < 768) || (w >= 820 && w < 1134) ? 'mid' : 'narrow');
  const widths = [];
  for (let w = 240; w <= 2600; w++) widths.push(w, w + 0.25, w + 0.5, w + 0.75, w + 0.97);
  for (const w of widths) {
    const standing = Object.keys(HIDE).filter((k) => !holds(HIDE[k], w));
    assert.deepEqual(standing, [right(w)], `at ${w} wide`);
  }
  // the only places two could stand at once: the two hundredths before 768 and before 820
  for (const w of [767.99, 819.99]) assert.ok(Object.keys(HIDE).filter((k) => !holds(HIDE[k], w)).length >= 1, `nothing shows at ${w}`);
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
