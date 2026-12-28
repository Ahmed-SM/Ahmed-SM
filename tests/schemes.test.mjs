// A drawing is right on the light page and on the dark one, whichever of its two files a browser was handed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { both, eitherWay, seenOn } from '../src/lib/schemes.mjs';
import { drawAll } from '../src/build.mjs';

const head = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 4">';
const light = `${head}<style>.a{opacity:0}</style><g fill="#111111"><path d="M0 0h4" class="a" stroke="#111111"/><rect width="4" height="4" fill="#EEEEEE"/></g><g stroke="#111111" display="none"><path d="M1 1h1"/></g></svg>`;
const dark = `${head}<style>.a{opacity:0}</style><g fill="#EEEEEE"><path d="M0 0h4" class="a" stroke="#EEEEEE"/><rect width="4" height="4" fill="#222222" stroke="#EEEEEE" stroke-width=".5"/></g><g stroke="#EEEEEE"><path d="M1 1h1"/></g></svg>`;
const same = (p, q) => assert.deepEqual(p, q);

test('each of the two drawings can turn into the other', () => {
  const [L, D] = both(light, dark);
  // what stands in the file is still its own theme's drawing
  same(seenOn(L), seenOn(light)); same(seenOn(D), seenOn(dark));
  same(seenOn(L, 'light'), seenOn(light)); same(seenOn(D, 'dark'), seenOn(dark));
  // and on a page of the other scheme it is the other drawing
  same(seenOn(L, 'dark'), seenOn(dark)); same(seenOn(D, 'light'), seenOn(light));
  // a class the drawing already had is kept; what the dark drawing alone has is taken away again by day
  assert.match(L, /class="a u\d"/);
  assert.match(D, /stroke:inherit;stroke-width:inherit/);
  assert.match(L, /stroke-width:\.5px/);
  assert.match(L, /display:initial/); assert.match(D, /display:none/);
});

test('the rules are off wherever a picture cannot know the page it is on', () => {
  for (const svg of both(light, dark)) {
    const rules = svg.match(/@supports (.*?)\{@media \(prefers-color-scheme:(light|dark)\)\{/);
    assert.ok(rules, 'the other theme’s inks must wait behind @supports and @media');
    // true in Chromium and in Firefox; never in WebKit, which gives a picture the scheme of the system and not of the page
    assert.equal(rules[1], '((-webkit-app-region:none) or (-moz-appearance:none)) and (not (font:-apple-system-body)) and selector(:has(a))');
    assert.equal(svg.split('prefers-color-scheme').length, 2, 'one block of rules, and no other mention of a scheme');
  }
});

test('two drawings that differ in more than ink stop the build', () => {
  assert.throws(() => both(light, dark.replace('<path d="M1 1h1"/>', '<path d="M1 1h1"/><path d="M2 2h1"/>')), /not the same shape/);
  assert.throws(() => both(light, dark.replace('d="M1 1h1"', 'd="M1 1h2"')), /a style cannot change that/);
  assert.throws(() => both(light, dark.replace('<rect width="4" height="4" fill="#222222" stroke="#EEEEEE" stroke-width=".5"/>', '<circle r="2" fill="#222222"/>')), /part ways/);
  assert.throws(() => eitherWay({ 'x-light.svg': light }), /no dark drawing/);
  assert.deepEqual(both(light, light), [light, light]);
});

test('every drawing of the page says the same thing on either page, from either file', () => {
  const files = drawAll(), names = Object.keys(files).filter((n) => n.endsWith('-light.svg'));
  assert.ok(names.length > 70);
  let turned = 0;
  for (const name of names) {
    const L = files[name], D = files[name.replace('-light.svg', '-dark.svg')];
    assert.ok(D, `${name} has no dark drawing`);
    for (const scheme of ['light', 'dark']) same(seenOn(L, scheme), seenOn(D, scheme), `${name} on a ${scheme} page`);
    if (L === D) continue;
    turned += 1;
    for (const svg of [L, D]) {
      const rules = svg.match(/@supports [^{]*\{@media \(prefers-color-scheme:(?:light|dark)\)\{((?:\.[\w-]+\{[^}]*\})*)\}\}<\/style>/);
      assert.ok(rules, `${name}: the rules must close the drawing’s style, so that nothing written before them wins`);
      // nothing that moves is touched: a rule here would fight the animation for it
      for (const d of rules[1].matchAll(/([\w-]+):/g)) assert.match(d[1], /^(fill|stroke|fill-opacity|stroke-opacity|stroke-width|stop-color|stop-opacity|display)$/, `${name} turns ${d[1]}`);
    }
  }
  assert.ok(turned > 70, 'nearly every drawing has two sets of inks');
});
