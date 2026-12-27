// plates.mjs: the engravings, drawn by the résumé site's own code.
// vendor/plates.js is the file the site ships, untouched. It is run here against a stand-in for the page (one
// canvas, the desk's seeded generator) and a canvas that keeps its lines, so a plate in the README is the plate on
// the site: the same seeds, the same dunes, the same ridges.
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { rng, smooth } from './pen.mjs';
import { VectorCanvas, PathRec } from './vector-canvas.mjs';
import { r } from './svg.mjs';

const source = readFileSync(new URL('../../vendor/plates.js', import.meta.url), 'utf8');
const memo = new Map();

// name: dunes, jebel or falaj. dark: the night plate. toEdge: its right side runs to the edge instead of thinning out.
export function plate(name, W, H, { dark = false, toEdge = false } = {}) {
  const key = [name, W, H, dark, toEdge].join('|');
  if (memo.has(key)) return memo.get(key);
  const vc = new VectorCanvas(W, H);
  const canvas = { dataset: { plate: name }, width: 0, height: 0, getBoundingClientRect: () => ({ width: W, height: H, right: toEdge ? 1e6 : W }), getContext: () => vc.context() };
  const page = {
    Path2D: PathRec, console, setTimeout, clearTimeout, devicePixelRatio: 1,
    document: { createElement: () => vc.maskCanvas(), querySelectorAll: () => [canvas], documentElement: { clientWidth: 1e6 }, addEventListener() {} },
    getComputedStyle: () => ({ getPropertyValue: () => '#000' }),
    addEventListener() {},
    Desk: { rng, smooth, theme: () => (dark ? 'dark' : 'light') },
  };
  page.window = page;
  vm.runInNewContext(source, page, { filename: 'vendor/plates.js' });
  if (!canvas._drawn) throw new Error(`The plate “${name}” did not draw.`);
  memo.set(key, vc);
  return vc;
}

// the plate's lines as a group in one ink
export function plateMarkup(vc, ink, o) {
  return `<g stroke="${ink}" stroke-linecap="round" stroke-linejoin="round">${vc.markup(o)}</g>`;
}

/* The sun warms the paper around it. On the site a mask thins that warmth out with the rest of the plate; here it
   is four quarters of one glow, each reaching as far as its own side of the plate allows, so it ends before the
   plate does and the quarters meet without a seam. */
export function washMarkup(doc, vc, colour, strength) {
  const w = vc.washes[0];
  if (!w) return '';
  const { x1: cx, y1: cy, r1: R, r0 } = w.g, W = vc.W, H = vc.H;
  const reach = { left: Math.min(R, cx), right: Math.min(R, (W - cx) * 0.94), up: Math.min(R, cy * 0.96), down: Math.min(R, H - cy) };
  const quarter = (rx, ry, x, y, ww, hh) => {
    const id = doc.def(`wash${r(rx)}.${r(ry)}.${colour}.${strength}`, (id) => `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" gradientTransform="translate(${r(cx)} ${r(cy)}) scale(${r(rx)} ${r(ry)})">`
      + `<stop offset="${r(r0 / R, 3)}" stop-color="${colour}" stop-opacity="${r(strength)}"/><stop offset=".5" stop-color="${colour}" stop-opacity="${r(strength * 0.42)}"/><stop offset="1" stop-color="${colour}" stop-opacity="0"/></radialGradient>`);
    return `<rect x="${r(x)}" y="${r(y)}" width="${r(ww)}" height="${r(hh)}" fill="url(#${id})"/>`;
  };
  return quarter(reach.left, reach.up, cx - reach.left, cy - reach.up, reach.left, reach.up)
    + quarter(reach.right, reach.up, cx, cy - reach.up, reach.right, reach.up)
    + quarter(reach.left, reach.down, cx - reach.left, cy, reach.left, reach.down)
    + quarter(reach.right, reach.down, cx, cy, reach.right, reach.down);
}
