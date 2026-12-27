// paper.mjs: the paper craft. A sheet with its binding line, punched holes and tick marks; the grain; the star;
// a label with its short rule; a rubber stamp. Each is the résumé site's own utility (src/styles.css), redrawn as
// plain shapes.
import { r, el, hair } from './svg.mjs';
import { rng } from './pen.mjs';
import { line, measure, T, up, para, baseOf, capOf, leadOf } from './type.mjs';

export const rgba = ([c, a]) => { const n = parseInt(c.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
export const ch = (st, n = 1) => measure('0', up(st, { upper: false, track: 0 })) * n;

/* ---------- grain ----------
   The site lays fractal noise over the whole desk. An image that animates would have to compute that noise again
   on every frame, so here the grain is a small tile of seeded specks, repeated. */
export function grain(doc, t) {
  const [colour, k] = t.grain;
  return doc.def(`grain${colour}`, (id) => {
    const rnd = rng(11), S = 168, levels = [[0.05, ''], [0.09, ''], [0.14, '']];
    for (let i = 0; i < 330; i++) {
      const x = rnd() * S, y = rnd() * S, s = 0.5 + rnd() * 0.7, l = levels[Math.min(2, Math.floor(rnd() * rnd() * 3.4))];
      l[1] += `M${r(x, 1)} ${r(y, 1)}h${r(s, 1)}v${r(s, 1)}h-${r(s, 1)}z`;
    }
    return `<pattern id="${id}" patternUnits="userSpaceOnUse" width="${S}" height="${S}">${levels.map(([o, d]) => `<path d="${d}" fill="${colour}" fill-opacity="${r(o * k)}"/>`).join('')}</pattern>`;
  });
}

/* ---------- a sheet ----------
   holes: punched down the binding edge and cut clean through, so the page shows in them. hairs: hairlines down the
   sheet, measured from its left edge (the binding line is at 40). ticks: marks at its right edge, each level with a
   line of its type. */
export function sheet(doc, t, o) {
  const { x, y, w, h, fill } = o, ink = o.ink || t.ink;
  let d = `M${r(x)} ${r(y)}h${r(w)}v${r(h)}h${r(-w)}z`;
  if (o.holes) {
    const n = Math.max(1, Math.floor(h / 74)), gap = n > 1 ? (h - n * 74) / (n - 1) : 0, R = 6.2;
    for (let i = 0; i < n; i++) {
      const cy = y + i * (74 + gap) + 37, cx = x + 22;
      d += `M${r(cx - R)} ${r(cy)}a${R} ${R} 0 1 0 ${r(2 * R)} 0a${R} ${R} 0 1 0 ${r(-2 * R)} 0z`;
    }
  }
  const plain = fill === t.sheet || fill === t.sheet2;
  let s = el('path', { d, fill, 'fill-rule': 'evenodd', stroke: plain && t.edge ? ink : null, 'stroke-opacity': plain && t.edge ? t.edge : null, 'stroke-width': plain && t.edge ? 0.5 : null });
  if (o.grain !== false) s += el('path', { d, fill: `url(#${grain(doc, t)})`, 'fill-rule': 'evenodd' });
  for (const hx of o.hairs || [40]) s += hair(x + hx + 0.25, y + 36, x + hx + 0.25, y + h - 34, ink);
  for (const ty of o.ticks || []) if (ty > y + 6 && ty < y + h - 6) s += hair(x + w - 24, Math.round(ty * 2) / 2 + 0.25, x + w - 7, Math.round(ty * 2) / 2 + 0.25, ink);
  return s;
}

/* ---------- the mark: an eight-pointed star, two squares overlaid, and a point at its heart ---------- */
export function mark(x, y, size, colour, weight = 7) {
  const k = size / 110;
  return `<g transform="translate(${r(x)} ${r(y)}) scale(${r(k, 4)}) translate(5 5)"><g fill="none" stroke="${colour}" stroke-width="${weight}"><path d="M14.64 14.64H85.36V85.36H14.64Z"/><path d="M50 0 100 50 50 100 0 50Z"/></g><circle cx="50" cy="50" r="8.5" fill="${colour}"/></g>`;
}
// the same star filled: the bullet on every list
const STAR = 'M50 0 64.64 14.64H85.36V35.36L100 50 85.36 64.64V85.36H64.64L50 100 35.36 85.36H14.64V64.64L0 50 14.64 35.36V14.64H35.36Z';
export function star(x, y, size, colour) {
  return `<path d="${STAR}" fill="${colour}" transform="translate(${r(x)} ${r(y)}) scale(${r(size / 100, 4)})"/>`;
}

/* ---------- a plate's caption ----------
   Its parts are divided by a centred dot, and a line may end only between two parts: never inside one, and never on
   a dot. The lines are set flush right, one under another. Give `top`, where the first line starts, or `bottom`,
   where the last one ends (a plate under them then keeps its place however many lines there are). */
export function caption(doc, texts, x, width, fill, o = {}) {
  const st = T.label, L = 17, lines = [];
  texts.forEach((text, i) => {
    let now = '';
    for (const part of text.split(' · ')) {
      const next = now ? `${now} · ${part}` : part;
      if (now && measure(next, st) > width) { lines.push([now, i]); now = part; } else now = next;
    }
    lines.push([now, i]);
  });
  const top = o.bottom != null ? o.bottom - lines.length * L : o.top || 0, dim = o.opacity || [0.6];
  const svg = lines.map(([text, i], n) => line(doc, text, st, x + width, top + n * L + baseOf(st), { anchor: 'end', fill, opacity: dim[i] ?? dim[0] })).join('');
  return { svg, lines: lines.length, top, bottom: top + lines.length * L };
}

/* ---------- a label: mono capitals, with a short rule before it where a draughtsman would mark a dimension ---------- */
export function label(doc, text, x, y, fill, o = {}) {
  const st = o.st || T.label;
  let s = '', tx = x;
  if (o.rule) { s += hair(x, y - st.size * 0.32, x + 9, y - st.size * 0.32, fill, o.opacity != null ? { opacity: o.opacity } : null); tx += 16; }
  const w = measure(text, st);
  if (o.anchor === 'end') tx = x - w;
  s += line(doc, text, st, tx, y, { fill, opacity: o.opacity });
  return { svg: s, width: tx - x + w };
}

/* ---------- a rubber stamp, slightly off square, its ink uneven ----------
   The uneven ink is the sheet showing through: flecks of the sheet's own colour laid over the stamp. */
export function stamp(doc, lines, cx, cy, colour, paper, o = {}) {
  const st = up(T.label, { wght: 600, size: o.size || 11.2, track: 0.16 }), pad = o.small ? [10, 6] : [14, 9];
  const ws = lines.map((l) => measure(l, st)), w = Math.max(...ws) + pad[0] * 2, lh = st.size * 1.1, h = lines.length * lh + (lines.length - 1) * 3 + pad[1] * 2 - 1;
  let s = `<rect x="${r(-w / 2)}" y="${r(-h / 2)}" width="${r(w)}" height="${r(h)}" stroke="${colour}" stroke-width="1.5"/>`
    + `<rect x="${r(-w / 2 - 3.25)}" y="${r(-h / 2 - 3.25)}" width="${r(w + 6.5)}" height="${r(h + 6.5)}" stroke="${colour}" stroke-width=".5"/>`;
  lines.forEach((l, i) => { s += line(doc, l, st, -ws[i] / 2 + st.size * 0.08, -h / 2 + pad[1] + i * (lh + 3) + st.size * 0.86, { fill: colour }); });
  const rnd = rng(`stamp ${lines.join(' ')}`);
  let flecks = '';
  for (let i = 0; i < Math.round((w * h) / 9); i++) {
    const fx = (rnd() - 0.5) * (w + 10), fy = (rnd() - 0.5) * (h + 10), fs = 0.5 + rnd() * rnd() * 2.2;
    flecks += `M${r(fx, 1)} ${r(fy, 1)}h${r(fs, 1)}v${r(0.5 + rnd() * 1.1, 1)}h-${r(fs, 1)}z`;
  }
  s += `<path d="${flecks}" fill="${paper}"/>`;
  return `<g transform="translate(${r(cx)} ${r(cy)}) rotate(${o.turn == null ? -4 : o.turn})" opacity=".9">${s}</g>`;
}

/* ---------- an arrow, as the signature lines draw it: a hairline and a small solid head ---------- */
export function arrow(x, y, len, colour, o = {}) {
  return `<path d="M${r(x)} ${r(y)}h${r(len - 2)}" stroke="${colour}" stroke-width=".5"${o.opacity ? ` opacity="${o.opacity}"` : ''}/><path d="M${r(x + len)} ${r(y)}l-6-3.5v7z" fill="${colour}"${o.opacity ? ` opacity="${o.opacity}"` : ''}/>`;
}

/* ---------- a column of type on a sheet ----------
   What a sheet's text column does on the site, top to bottom: a label, a heading, a typewritten line, a list of
   points with a star before each. It keeps its own place down the page, and remembers where the sheet's tick marks
   belong: level with a heading's capitals, with a list's last line. */
export class Col {
  constructor(doc, t, o) {
    this.doc = doc; this.t = t; this.x = o.x; this.y = o.y; this.w = o.w; this.ink = o.ink || t.ink;
    this.plain = !o.ink; this.svg = ''; this.ticks = [];
  }
  gap(n) { this.y += n; return this; }
  put(s) { this.svg += s; return this; }
  label(text, o = {}) {
    const ruled = o.rule !== false, p = para(this.doc, text, T.label, { x: this.x + (ruled ? 16 : 0), y: this.y, width: this.w - (ruled ? 16 : 0), fill: this.ink, wrap: 'greedy' });
    const mark = ruled ? hair(this.x, p.firstBase - T.label.size * 0.32, this.x + 9, p.firstBase - T.label.size * 0.32, this.ink) : '';
    this.svg += `<g opacity="${o.opacity == null ? 0.7 : o.opacity}">${mark}${p.svg}</g>`;
    this.y = p.bottom;
    return this;
  }
  // a label at each end of one line; on two lines where the column cannot hold both
  between(left, right, o = {}) {
    const lw = 16 + measure(left, T.label), rw = measure(right, T.label), one = lw + 24 + rw <= this.w;
    this.svg += label(this.doc, left, this.x, this.y + baseOf(T.label), this.ink, { rule: true, opacity: o.opacity == null ? 1 : o.opacity }).svg;
    if (!one) this.y += leadOf(T.label) + 4;
    this.svg += label(this.doc, right, one ? this.x + this.w : this.x, this.y + baseOf(T.label), this.ink, { anchor: one ? 'end' : null, opacity: o.dim == null ? 0.65 : o.dim }).svg;
    this.y += leadOf(T.label);
    return this;
  }
  // set in the display face, its lines balanced. tick: a mark at the sheet's edge, level with its capitals
  head(text, size, o = {}) {
    const st = T.display(size, { lh: o.lh == null ? 1 : o.lh, track: o.track == null ? -0.02 : o.track });
    const p = para(this.doc, text, st, { x: this.x, y: this.y, width: Math.min(this.w, o.ch ? ch(st, o.ch) : 1e6), fill: this.ink, wrap: 'balance' });
    this.svg += p.svg; this.y = p.bottom;
    if (o.tick !== false) this.ticks.push(p.capTop);
    return p;
  }
  dek(text, o = {}) { return this.text(text, o.st || T.dek, Object.assign({ ch: 40 }, o)); }
  text(text, st, o = {}) {
    const p = para(this.doc, text, st, { x: this.x + (o.dx || 0), y: this.y, width: Math.min(this.w - (o.dx || 0), o.ch ? ch(st, o.ch) : 1e6), fill: this.ink, wrap: o.wrap, indent: o.indent, marker: this.plain ? rgba(this.t.marker) : null });
    this.svg += o.opacity ? `<g opacity="${o.opacity}">${p.svg}</g>` : p.svg;
    this.y = p.bottom;
    if (o.tick === 'base') this.ticks.push(p.lastBase);
    return p;
  }
  // a list: a star, then the point, hairlines between. tick: a mark level with its last line
  points(items, o = {}) {
    const st = o.st || T.body;
    let last = null;
    items.forEach((item, i) => {
      if (i) this.svg += hair(this.x, this.y + 0.25, this.x + this.w, this.y + 0.25, this.ink, { opacity: 0.34 });
      this.y += 12;
      this.svg += star(this.x, this.y + st.size * 0.42 + (leadOf(st) - st.size * 1.2) / 2, st.size * 0.72, this.ink);
      last = this.text(item, st, { dx: 24 });
      this.y += 12;
    });
    if (o.tick !== false && last) this.ticks.push(last.lastBase);
    return this;
  }
  rule(opacity = 0.35) { this.svg += hair(this.x, this.y + 0.25, this.x + this.w, this.y + 0.25, this.ink, { opacity }); return this; }
}

/* ---------- a signature line: how a project's parts hand work to one another ---------- */
export const SIG = { face: 'mono', wght: 500, size: 11.52, lh: 1.5, track: 0.02 };
export function sig(doc, parts, x, y, w, ink) {
  let cx = x, cy = y, s = '';
  const stops = [], words = [];
  parts.forEach((p, i) => {
    const pw = measure(p, SIG), need = (i ? 38 : 0) + pw;
    if (i && cx + need > x + w + 0.5) { cx = x; cy += leadOf(SIG) + 6; }
    const base = cy + baseOf(SIG);
    if (i) {
      // the arrow: a hairline and a small solid head, 22 long, with 8 either side
      const ax = cx + 8, ay = base - SIG.size * 0.08 - 3.5;
      s += `<g opacity=".8"><path d="M${r(ax)} ${r(ay)}h20" stroke="${ink}" stroke-width=".5"/><path d="M${r(ax + 22)} ${r(ay)}l-6-3.5v7z" fill="${ink}"/></g>`;
      stops.push({ x: ax, y: ay });
      cx += 38;
    }
    s += line(doc, p, SIG, cx, base, { fill: ink });
    words.push({ x: cx, base, w: pw });
    cx += pw;
  });
  return { svg: s, h: cy + leadOf(SIG) - y, stops, words, base: cy + baseOf(SIG) };
}
