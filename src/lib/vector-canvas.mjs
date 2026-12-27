// vector-canvas.mjs: a canvas that keeps lines as lines.
// The résumé's plates are drawn on a <canvas>, and they rely on erasing: a nearer ridge rubs out what stands behind
// it, a soft mask thins the edges of the plate into the paper. A README image has no pixels to rub out, and its
// ground is whatever colour GitHub's page is. So this stands in for the 2D context and does the same work on the
// lines themselves: every stroke is kept as short pieces, an eraser cuts or fades the pieces it covers, and what is
// left is written out as plain paths. No masks, no filters, no pixels: the picture is the same in every renderer.
import { polyline, simplify, r } from './svg.mjs';

const TAU = Math.PI * 2, PIECE = 1.5;

/* ---------- a path, flattened to points as it is built ---------- */
export class PathRec {
  constructor() { this.subs = []; this.cur = null; }
  moveTo(x, y) {
    const c = this.cur;
    // a new stroke that starts where the last one ended is the same line going on
    if (c && !c.closed && c.pts.length >= 4 && Math.abs(c.pts[c.pts.length - 2] - x) < 1e-6 && Math.abs(c.pts[c.pts.length - 1] - y) < 1e-6) return;
    this.cur = { pts: [x, y], closed: false }; this.subs.push(this.cur);
  }
  lineTo(x, y) { if (!this.cur) this.moveTo(x, y); else this.cur.pts.push(x, y); }
  closePath() {
    if (!this.cur || this.cur.pts.length < 4) return;
    const p = this.cur.pts; this.cur.closed = true;
    this.cur = { pts: [p[0], p[1]], closed: false }; this.subs.push(this.cur);
  }
  quadraticCurveTo(cx, cy, x, y) {
    if (!this.cur) this.moveTo(cx, cy);
    const p = this.cur.pts, x0 = p[p.length - 2], y0 = p[p.length - 1];
    const n = Math.max(4, Math.ceil((Math.hypot(cx - x0, cy - y0) + Math.hypot(x - cx, y - cy)) / 1.6));
    for (let i = 1; i <= n; i++) { const t = i / n, a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, c = t * t; p.push(a * x0 + b * cx + c * x, a * y0 + b * cy + c * y); }
  }
  arc(x, y, rad, a0, a1, ccw) { this.ellipse(x, y, rad, rad, 0, a0, a1, ccw); }
  ellipse(x, y, rx, ry, rot, a0, a1, ccw) {
    let d = a1 - a0;
    if (!ccw) d = d >= TAU ? TAU : ((d % TAU) + TAU) % TAU || (d ? TAU : 0); else d = d <= -TAU ? -TAU : -((((-d) % TAU) + TAU) % TAU);
    const n = Math.max(10, Math.ceil((Math.abs(d) * Math.max(rx, ry)) / 1.2)), cr = Math.cos(rot), sr = Math.sin(rot);
    for (let i = 0; i <= n; i++) {
      const a = a0 + (d * i) / n, ex = rx * Math.cos(a), ey = ry * Math.sin(a), px = x + ex * cr - ey * sr, py = y + ex * sr + ey * cr;
      if (i === 0 && !(this.cur && this.cur.pts.length)) this.moveTo(px, py); else this.lineTo(px, py);
    }
  }
  // the outlines that enclose something
  rings() { return this.subs.filter((s) => s.pts.length >= 6).map((s) => s.pts); }
  lines() { return this.subs.filter((s) => s.pts.length >= 4); }
}

/* ---------- shapes that erase ---------- */
function boxOf(rings) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const p of rings) for (let i = 0; i < p.length; i += 2) { if (p[i] < x0) x0 = p[i]; if (p[i] > x1) x1 = p[i]; if (p[i + 1] < y0) y0 = p[i + 1]; if (p[i + 1] > y1) y1 = p[i + 1]; }
  return [x0, y0, x1, y1];
}
function insideRing(p, x, y) {
  let on = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const yi = p[i + 1], yj = p[j + 1];
    if ((yi > y) !== (yj > y) && x < ((p[j] - p[i]) * (y - yi)) / (yj - yi) + p[i]) on = !on;
  }
  return on;
}
// a solid shape: inside any of its outlines
function solid(rings) {
  const each = rings.map((p) => ({ p, b: boxOf([p]) })), box = boxOf(rings);
  const inside = (x, y) => {
    if (x < box[0] || x > box[2] || y < box[1] || y > box[3]) return false;
    for (const e of each) if (x >= e.b[0] && x <= e.b[2] && y >= e.b[1] && y <= e.b[3] && insideRing(e.p, x, y)) return true;
    return false;
  };
  return { box, inside, thin: Math.min(...each.map((e) => Math.min(e.b[2] - e.b[0], e.b[3] - e.b[1]))) < 9 };
}
const alphaOf = (colour) => { const m = /rgba?\(([^)]+)\)/.exec(colour); if (!m) return 1; const v = m[1].split(/[\s,/]+/).filter(Boolean); return v.length > 3 ? parseFloat(v[3]) : 1; };

class Gradient {
  constructor(x0, y0, r0, x1, y1, r1) { Object.assign(this, { x0, y0, r0, x1, y1, r1, stops: [] }); }
  addColorStop(at, colour) { this.stops.push({ at, colour, alpha: alphaOf(colour) }); this.stops.sort((a, b) => a.at - b.at); }
  alphaAt(x, y) {
    const t = Math.min(1, Math.max(0, (Math.hypot(x - this.x1, y - this.y1) - this.r0) / (this.r1 - this.r0))), s = this.stops;
    if (t <= s[0].at) return s[0].alpha;
    for (let i = 1; i < s.length; i++) if (t <= s[i].at) return s[i - 1].alpha + ((s[i].alpha - s[i - 1].alpha) * (t - s[i - 1].at)) / (s[i].at - s[i - 1].at);
    return s[s.length - 1].alpha;
  }
}

/* ---------- the recorder ---------- */
export class VectorCanvas {
  constructor(W, H) { this.W = W; this.H = H; this.strokes = []; this.washes = []; }

  addStroke(path, width, alpha, clip) {
    if (!(alpha > 0) || !(width > 0)) return;
    for (const sub of path.lines()) {
      const src = sub.pts, pts = [src[0], src[1]];
      const to = (x, y) => {
        const x0 = pts[pts.length - 2], y0 = pts[pts.length - 1], n = Math.max(1, Math.ceil(Math.hypot(x - x0, y - y0) / PIECE));
        for (let k = 1; k <= n; k++) pts.push(x0 + ((x - x0) * k) / n, y0 + ((y - y0) * k) / n);
      };
      for (let i = 2; i < src.length; i += 2) to(src[i], src[i + 1]);
      if (sub.closed) to(src[0], src[1]);
      const s = { w: width, pts, a: new Array(pts.length / 2 - 1).fill(alpha), box: boxOf([pts]) };
      if (clip) this.cut(s, clip, true);
      this.strokes.push(s);
    }
  }
  // cut a stroke by a solid shape: keep what is outside it (or, for a clip, what is inside)
  cut(s, shape, keepInside) {
    const b = shape.box;
    if (s.box[2] < b[0] || s.box[0] > b[2] || s.box[3] < b[1] || s.box[1] > b[3]) { if (keepInside) s.a.fill(0); return; }
    const p = s.pts, n = p.length / 2, at = new Array(n);
    for (let i = 0; i < n; i++) at[i] = shape.inside(p[i * 2], p[i * 2 + 1]);
    const pts = [p[0], p[1]], a = [];
    for (let i = 0; i < n - 1; i++) {
      const x0 = p[i * 2], y0 = p[i * 2 + 1], x1 = p[i * 2 + 2], y1 = p[i * 2 + 3], keep = (inside) => (inside === keepInside ? s.a[i] : 0);
      if (s.a[i] > 0 && at[i] !== at[i + 1]) {
        let lo = 0, hi = 1;                                  // where along the piece does it cross the edge?
        for (let k = 0; k < 7; k++) { const mid = (lo + hi) / 2; if (shape.inside(x0 + (x1 - x0) * mid, y0 + (y1 - y0) * mid) === at[i]) lo = mid; else hi = mid; }
        const t = (lo + hi) / 2;
        pts.push(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t); a.push(keep(at[i]));
        pts.push(x1, y1); a.push(keep(at[i + 1]));
      } else {
        let inside = at[i];
        if (s.a[i] > 0 && shape.thin && !inside) inside = shape.inside((x0 + x1) / 2, (y0 + y1) / 2);
        pts.push(x1, y1); a.push(keep(inside));
      }
    }
    s.pts = pts; s.a = a;
  }
  erase(shape) { for (const s of this.strokes) this.cut(s, shape, false); }
  // fade every piece by a field of alpha (0 keeps nothing)
  fade(field, box) {
    for (const s of this.strokes) {
      if (box && (s.box[2] < box[0] || s.box[0] > box[2] || s.box[3] < box[1] || s.box[1] > box[3])) continue;
      const p = s.pts;
      for (let i = 0; i < s.a.length; i++) if (s.a[i] > 0) s.a[i] *= field((p[i * 2] + p[i * 2 + 2]) / 2, (p[i * 2 + 1] + p[i * 2 + 3]) / 2);
    }
  }

  context() { return new Ctx(this); }
  maskCanvas() {
    const m = { width: 0, height: 0, alpha: null };
    m.getContext = () => ({
      createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
      putImageData: (img) => { m.alpha = img; },
    });
    return m;
  }

  /* what is left, as paths: one for each weight and strength of line */
  paths({ levels = 12, eps = 0.11, digits = 1 } = {}) {
    const groups = new Map();
    for (const s of this.strokes) {
      const p = s.pts, w = Math.round(s.w * 20) / 20;
      let run = null, level = 0;
      const flush = () => {
        if (!run) return;
        const key = `${w}|${level}`;
        if (!groups.has(key)) groups.set(key, { w, a: level / levels, d: [] });
        groups.get(key).d.push(polyline(simplify(run, eps), digits));
        run = null;
      };
      for (let i = 0; i < s.a.length; i++) {
        const l = Math.min(levels, Math.round(s.a[i] * levels));
        if (l !== level || !run) { flush(); level = l; if (l > 0) run = [p[i * 2], p[i * 2 + 1]]; }
        if (l > 0) run.push(p[i * 2 + 2], p[i * 2 + 3]);
      }
      flush();
    }
    return [...groups.values()].sort((a, b) => a.a - b.a || a.w - b.w).map((g) => ({ w: g.w, a: g.a, d: g.d.join('') }));
  }
  markup(o) {
    return this.paths(o).map((g) => `<path d="${g.d}" stroke-width="${r(g.w)}"${g.a < 1 ? ` stroke-opacity="${r(g.a)}"` : ''}/>`).join('');
  }
}

class Ctx {
  constructor(vc) {
    this.vc = vc; this.path = new PathRec(); this.stack = []; this.clipShape = null;
    this.globalAlpha = 1; this.lineWidth = 1; this.globalCompositeOperation = 'source-over';
    this.fillStyle = '#000'; this.strokeStyle = '#000'; this.lineCap = 'butt'; this.lineJoin = 'miter';
  }
  save() { this.stack.push({ a: this.globalAlpha, w: this.lineWidth, op: this.globalCompositeOperation, f: this.fillStyle, s: this.strokeStyle, clip: this.clipShape }); }
  restore() { const t = this.stack.pop(); if (!t) return; this.globalAlpha = t.a; this.lineWidth = t.w; this.globalCompositeOperation = t.op; this.fillStyle = t.f; this.strokeStyle = t.s; this.clipShape = t.clip; }
  setTransform() {} clearRect() {}
  beginPath() { this.path = new PathRec(); }
  moveTo(x, y) { this.path.moveTo(x, y); } lineTo(x, y) { this.path.lineTo(x, y); } closePath() { this.path.closePath(); }
  quadraticCurveTo(a, b, c, d) { this.path.quadraticCurveTo(a, b, c, d); }
  arc(...v) { this.path.arc(...v); } ellipse(...v) { this.path.ellipse(...v); }
  createRadialGradient(...v) { return new Gradient(...v); }
  stroke(path) { this.vc.addStroke(path || this.path, this.lineWidth, this.globalAlpha, this.clipShape); }
  clip(path) { this.clipShape = solid((path || this.path).rings()); }
  fill(path) {
    const p = path || this.path;
    if (this.globalCompositeOperation !== 'destination-out') return;   // the plates fill only to erase
    const rings = p.rings();
    if (!rings.length) return;
    const shape = solid(rings);
    if (this.fillStyle instanceof Gradient) {
      const g = this.fillStyle, k = this.globalAlpha;
      this.vc.fade((x, y) => (shape.inside(x, y) ? 1 - k * g.alphaAt(x, y) : 1), shape.box);
    } else this.vc.erase(shape);
  }
  fillRect(x, y, w, h) { if (this.fillStyle instanceof Gradient) this.vc.washes.push({ g: this.fillStyle, x, y, w, h }); }
  drawImage(m, sx, sy, sw, sh, dx, dy, dw, dh) {
    if (this.globalCompositeOperation !== 'destination-in' || !m.alpha) return;
    const { width: w, height: h, data } = m.alpha, kx = sw / dw, ky = sh / dh;
    const px = (x, y) => data[(Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))) * 4 + 3] / 255;
    this.vc.fade((X, Y) => {                                 // the mask is scaled up smoothly, as the browser scales it
      const fx = (X - dx) * kx - 0.5, fy = (Y - dy) * ky - 0.5, x = Math.floor(fx), y = Math.floor(fy), u = fx - x, v = fy - y;
      return px(x, y) * (1 - u) * (1 - v) + px(x + 1, y) * u * (1 - v) + px(x, y + 1) * (1 - u) * v + px(x + 1, y + 1) * u * v;
    });
  }
}
