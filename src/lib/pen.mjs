// pen.mjs: what the desk draws by hand. These are the résumé site's own small functions (assets/js/paper.js,
// December 2026), carried over word for word so that a stroke under a link here is the stroke under it there:
// the seeded generator, the pen line, and the hatching.
import { r } from './svg.mjs';

function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0; return h; }

// a small seeded generator, so every drawing comes out the same on every build
export function rng(seed) {
  let a = typeof seed === 'number' ? seed >>> 0 : hash(String(seed));
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/* ---------- the pen ----------
   One stroke for each thing it sits under, at that thing's own length: it lands heavy, wavers a little, drifts up
   and flicks off at the end. Seeded by the words above it, so a link keeps its stroke. */
function strokePath(len, H, rnd) {
  const rise = 0.5 + rnd() * 1.3, wave = 0.16 + rnd() * 0.22, lambda = 64 + rnd() * 80, phase = rnd() * 6.283;
  const press = 1.2 + rnd() * 0.3, flick = 0.5 + rnd() * 0.9;
  const knots = Array.from({ length: Math.ceil((len * 1.6 + 40) / 8) + 4 }, () => rnd() - 0.5);
  const shake = (x) => { const t = x / 8, j = Math.floor(t), f = t - j, s = f * f * (3 - 2 * f); return knots[j] * (1 - s) + knots[j + 1] * s; };
  const n = Math.max(14, Math.ceil(len / 2.2)), top = [], bot = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = 1 + (len - 2) * t;
    const y = H * 0.56 - rise * t + wave * Math.sin((x / lambda) * 6.283 + phase) + shake(x) * 0.24 - flick * smooth(0.87, 1, t);
    const w = (press + 0.8 * Math.exp(-x / 5) + shake(x * 1.6 + 30) * 0.2) * (1 - 0.58 * smooth(0.8, 1, t)) * Math.min(1, 0.45 + x / 3);
    top.push(`${x.toFixed(1)} ${(y - w / 2).toFixed(2)}`); bot.push(`${x.toFixed(1)} ${(y + w / 2).toFixed(2)}`);
  }
  return `M${top.join('L')}L${bot.reverse().join('L')}Z`;
}

// the stroke for a piece of text of a given width. It starts a little before the text and runs a little past it;
// the box it is drawn in is 10 high and hangs 8 below the text's own box.
export function pen(text, width) {
  const rnd = rng(text.trim());
  const before = 1.5 + rnd() * 3, past = 3 + rnd() * 6, len = width + before + past, H = 10;
  return { d: strokePath(len, H, rnd), before, len, H };
}

/* ---------- hatching drawn by hand ----------
   Not a ruled pattern: each line bows a little, has its own weight, sits a little unevenly from its neighbours
   and now and then breaks where the pen lifts. gap sets how close the lines lie: closer reads as darker. */
export function hatchLines(o) {
  const rnd = rng(o.seed || 1), gap = o.gap || 4.5;
  const lines = (angle) => {
    const g = (angle * Math.PI) / 180, dx = Math.cos(g), dy = Math.sin(g), nx = Math.sin(g), ny = -Math.cos(g);
    const corners = [[0, 0], [o.w, 0], [0, o.h], [o.w, o.h]];
    const across = corners.map(([x, y]) => x * nx + y * ny), along = corners.map(([x, y]) => x * dx + y * dy);
    const t0 = Math.min(...across) - 3, t1 = Math.max(...across) + 3, u0 = Math.min(...along) - 3, u1 = Math.max(...along) + 3;
    const at = (u, t) => `${r(u * dx + t * nx, 1)} ${r(u * dy + t * ny, 1)}`;
    let d = '';
    for (let t = t0 + rnd() * gap; t < t1; t += gap * (0.78 + rnd() * 0.44)) {
      const bow = (rnd() - 0.5) * 1.1, weight = (0.5 + rnd() * 0.45).toFixed(2), op = (0.74 + rnd() * 0.26).toFixed(2);
      const lift = rnd() < 0.16 ? u0 + (u1 - u0) * (0.2 + rnd() * 0.6) : null, hole = 2 + rnd() * 3;
      const runs = lift == null ? [[u0, u1]] : [[u0, lift - hole / 2], [lift + hole / 2, u1]];
      for (const [a, b] of runs) d += `<path d="M${at(a, t)}Q${at((a + b) / 2, t + bow)} ${at(b, t + (rnd() - 0.5) * 0.5)}" stroke-width="${r(+weight)}" stroke-opacity="${r(+op)}"/>`;
    }
    return d;
  };
  return lines(o.angle == null ? 135 : o.angle) + (o.cross ? lines((o.angle == null ? 135 : o.angle) + 90) : '');
}

// a hatched box: the lines run past its edges and the box cuts them, as an element's own edge does on the site
export function hatchBox(x, y, w, h, o) {
  if (w < 1 || h < 1) return '';
  const W = Math.ceil(o.fullW || w), H = Math.ceil(h);
  return `<svg x="${r(x)}" y="${r(y)}" width="${r(w)}" height="${r(h)}" viewBox="0 0 ${r(w)} ${r(h)}" overflow="hidden">`
    + `<g fill="none" stroke="${o.color || '#F1ECE2'}" stroke-linecap="round">${hatchLines(Object.assign({}, o, { w: W + 4, h: H + 2 }))}</g></svg>`;
}
