// svg.mjs: the smallest thing that can write an SVG file. Strings in, one string out.
// Everything a README image needs is here: numbers kept short, attributes, a document that owns its ids, defs and
// styles. Nothing is ever fetched by these files: GitHub serves them with `default-src 'none'`, so every image is
// plain vector and carries only its own inline style.

// a number as SVG wants it: no trailing zeros, no "-0"
export function r(x, d = 2) {
  if (typeof x !== 'number') return String(x);
  if (!Number.isFinite(x)) throw new Error(`A number went wrong on its way into an SVG: ${x}`);
  let s = x.toFixed(d);
  if (s.includes('.')) s = s.replace(/0+$/, '').replace(/\.$/, '');
  if (s === '-0') s = '0';
  return s.replace(/^(-?)0\./, '$1.');
}

export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function attrs(o) {
  let s = '';
  for (const k in o) {
    const v = o[k];
    if (v == null || v === false || v === '') continue;
    s += ` ${k}="${typeof v === 'number' ? r(v) : esc(v)}"`;
  }
  return s;
}

export function el(name, a, kids) {
  const body = Array.isArray(kids) ? kids.join('') : kids;
  return body == null || body === '' ? `<${name}${attrs(a || {})}/>` : `<${name}${attrs(a || {})}>${body}</${name}>`;
}

export const g = (a, kids) => el('g', a, kids);
export const at = (x, y, kids, more) => el('g', Object.assign({ transform: `translate(${r(x)} ${r(y)})` }, more), kids);

// a straight hairline. Half a pixel wide, as every rule on the desk is
export function hair(x1, y1, x2, y2, stroke, more) {
  return el('path', Object.assign({ d: `M${r(x1)} ${r(y1)}L${r(x2)} ${r(y2)}`, stroke, 'stroke-width': 0.5 }, more));
}

export function rect(x, y, w, h, more) { return el('rect', Object.assign({ x, y, width: w, height: h }, more)); }

// base-36 counters, so ids and class names stay a few bytes long
const name = (i) => { let s = ''; do { s = 'abcdefghijklmnopqrstuvwxyz'[i % 26] + s; i = Math.floor(i / 26) - 1; } while (i >= 0); return s; };

export class Doc {
  constructor(w, h) {
    this.w = w; this.h = h;
    this.defs = new Map();     // key -> { id, markup }
    this.css = [];
    this.kids = [];
    this.count = 0;
  }
  id() { return name(this.count++); }
  // one definition per key, however often it is asked for
  def(key, make) {
    let d = this.defs.get(key);
    if (!d) { d = { id: this.id() }; this.defs.set(key, d); d.markup = make(d.id); }
    return d.id;
  }
  add(...s) { for (const x of s) if (x) this.kids.push(Array.isArray(x) ? x.join('') : x); return this; }
  style(s) { if (s && !this.css.includes(s)) this.css.push(s); return this; }
  toString() {
    const defs = [...this.defs.values()].map((d) => d.markup).join('');
    const css = this.css.join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${r(this.w)} ${r(this.h)}" width="${r(this.w)}" height="${r(this.h)}" fill="none">`
      + (css ? `<style>${css}</style>` : '')
      + (defs ? `<defs>${defs}</defs>` : '')
      + this.kids.join('')
      + '</svg>\n';
  }
}

/* ---------- path data, kept short ----------
   A polyline as one "M x y l dx dy ..." run. Points are rounded first and the steps taken between the rounded
   points, so a long line never drifts. */
export function polyline(pts, d = 1, close = false) {
  const k = Math.pow(10, d);
  let px = Math.round(pts[0] * k), py = Math.round(pts[1] * k);
  let s = `M${num(px, k)} ${num(py, k)}`, any = false;
  for (let i = 2; i < pts.length; i += 2) {
    const x = Math.round(pts[i] * k), y = Math.round(pts[i + 1] * k);
    if (x === px && y === py) continue;
    const dx = num(x - px, k), dy = num(y - py, k);
    s += (any ? (dx[0] === '-' ? '' : ' ') : 'l') + dx + (dy[0] === '-' ? '' : ' ') + dy;
    any = true; px = x; py = y;
  }
  if (!any) s += 'h.01';
  return s + (close ? 'z' : '');
}
function num(v, k) {
  if (v === 0) return '0';
  const neg = v < 0; v = Math.abs(v);
  const whole = Math.floor(v / k), frac = v % k;
  let s = whole ? String(whole) : '';
  if (frac) s += '.' + String(frac).padStart(String(k).length - 1, '0').replace(/0+$/, '');
  return (neg ? '-' : '') + s;
}

// Ramer-Douglas-Peucker: drop the points a line does not need
export function simplify(pts, eps) {
  const n = pts.length / 2;
  if (n < 3) return pts;
  const keep = new Uint8Array(n); keep[0] = keep[n - 1] = 1;
  const stack = [[0, n - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const ax = pts[a * 2], ay = pts[a * 2 + 1], bx = pts[b * 2], by = pts[b * 2 + 1], dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy);
    let far = -1, most = eps;
    for (let i = a + 1; i < b; i++) {
      // a line that ends where it began (a ring) has no chord to measure from: measure from its start instead
      const dist = len < 1e-9 ? Math.hypot(pts[i * 2] - ax, pts[i * 2 + 1] - ay) : Math.abs((pts[i * 2] - ax) * dy - (pts[i * 2 + 1] - ay) * dx) / len;
      if (dist > most) { most = dist; far = i; }
    }
    if (far > 0) { keep[far] = 1; stack.push([a, far], [far, b]); }
  }
  const out = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push(pts[i * 2], pts[i * 2 + 1]);
  return out;
}
