// screen.mjs: the instrument screens. Square, like the sheets; a header band with a tab, half-pixel rules, the mono
// for what the machine says, the typewriter for what you press, the serif for names. Colour has jobs: green allows,
// blue modifies, saffron holds (and marks what is live), red blocks. (src/styles.css of the résumé, ".scr" onward;
// every measure here is that stylesheet's.)
import { r, hair } from './svg.mjs';
import { SCR as C } from './tokens.mjs';
import { T, line, para, measure, baseOf, capOf, leadOf } from './type.mjs';
import { hatchBox } from './pen.mjs';

export const S = {
  mono: T.mono(13), small: T.mono(11.2, { lh: 1.5 }), stat: T.mono(11.52, { lh: 1.5 }),
  label: { face: 'mono', wght: 500, size: 10.56, lh: 1.2, track: 0.1, upper: true },
  tab: { face: 'mono', wght: 500, size: 11.2, lh: 1, track: 0.1, upper: true },
  meta: T.mono(11.2, { lh: 1 }),
  serif: T.serif(16.32, { lh: 1.3 }),
  read: T.mono(12, { lh: 1.7 }),
  proof: T.mono(11.84, { lh: 1.35 }), proofNote: T.mono(10.24, { lh: 1.35 }),
  reason: T.mono(12.16, { lh: 1.4 }),
  verdict: { face: 'mono', wght: 600, size: 11.2, lh: 1, track: 0.14, upper: true },
  btn: T.typew(13), choice: T.typew(12.48, { stroke: 0 }),
  tag: { face: 'mono', wght: 500, size: 9.92, lh: 1, track: 0.1, upper: true },
  tier: T.mono(10.56, { lh: 1 }), edge: T.mono(9.92, { lh: 1 }),
  ledger: T.mono(13, { lh: 1.7 }),
};
export const TONE = { allow: C.allow, modify: C.modify, hold: C.hold, block: C.block };

// a rule in the screen's own cream, at one of its two strengths
export const rule = (x1, y1, x2, y2, strength = C.line, more) => hair(x1, y1, x2, y2, C.text, Object.assign({ 'stroke-opacity': strength }, more));
export const box = (x, y, w, h, fill, strength, colour) => `<rect x="${r(x + 0.25)}" y="${r(y + 0.25)}" width="${r(w - 0.5)}" height="${r(h - 0.5)}"${fill ? ` fill="${fill}"` : ''}${strength ? ` stroke="${colour || C.text}"${colour ? '' : ` stroke-opacity="${strength}"`} stroke-width=".5"` : ''}/>`;
const mid = (st, cy) => cy + capOf(st) / 2;                    // the baseline that centres a line's capitals on cy

/* ---------- the frame: a header band with a tab, the body's crop marks ---------- */
const REPLAY = '<path d="M3.6 9a5.4 5.4 0 1 0 1.7-4"/><path d="M3.2 3v3.5h3.5"/>';
export function frame(doc, { x, y, w, h, tab, meta, dot = false, replay = true, metaText = true }) {
  let s = `<rect x="${r(x)}" y="${r(y)}" width="${r(w)}" height="${r(h)}" fill="${C.bg}"/><rect x="${r(x)}" y="${r(y)}" width="${r(w)}" height="42" fill="${C.head}"/>`;
  const tw = measure(tab, S.tab) + 36;
  s += `<rect x="${r(x)}" y="${r(y)}" width="${r(tw)}" height="42" fill="${C.bg}"/><path d="M${r(x)} ${r(y + 41.5)}h${r(tw)}" stroke="${C.saffron}"/>`
    + line(doc, tab, S.tab, x + 18, mid(S.tab, y + 21), { fill: C.text }) + rule(x + tw, y, x + tw, y + 42);
  const mw = measure(meta, S.meta) + 32 + (dot ? 14 : 0), mx = x + w - mw;
  s += rule(mx, y, mx, y + 42) + (metaText === false ? '' : line(doc, meta, S.meta, mx + 16 + (dot ? 14 : 0), mid(S.meta, y + 21), { fill: C.dim }));
  if (replay) s += rule(mx - 42, y, mx - 42, y + 42) + `<g transform="translate(${r(mx - 30)} ${r(y + 12)})" stroke="${C.dim}" stroke-linecap="round" stroke-linejoin="round">${REPLAY}</g>`;
  s += rule(x, y + 42.25, x + w, y + 42.25);
  // crop marks at two corners of the body
  s += `<path d="M${r(x + 7.25)} ${r(y + 56)}v-6.75h6.75M${r(x + w - 7.25)} ${r(y + h - 14)}v6.75h-6.75" stroke="${C.text}" stroke-opacity="${C.line2}" stroke-width=".5"/>`;
  s += box(x, y, w, h, null, C.line2);
  return { svg: s, dot: [mx + 19, y + 21], metaAt: [mx + 16 + (dot ? 14 : 0), mid(S.meta, y + 21)] };
}

/* ---------- a screen being laid out: a cursor down its body ----------
   Pieces are functions of (x, y, w) that give { svg, h }. A slot holds several pieces in the one place, for a
   story's states: it is as tall as the tallest of them. */
export class Scr {
  constructor(doc, o) {
    this.doc = doc; this.X = o.x; this.Y = o.y; this.W = o.w; this.o = o;
    this.x = o.x + 20; this.w = o.w - 40; this.y = o.y + 42 + 20; this.svg = ''; this.under = ''; this.inTerm = false;
  }
  gap(n) { this.y += n; return this; }
  put(s) { this.svg += s; return this; }
  add(piece) { const p = piece(this.x, this.y, this.w); this.svg += p.svg || ''; this.y += p.h; return p; }
  // several pieces in one place. wrap(svg, i) dresses each: with the class that shows it at its moment
  slot(pieces, wrap) {
    const made = pieces.map((piece) => piece(this.x, this.y, this.w)), h = Math.max(...made.map((p) => p.h));
    made.forEach((p, i) => { this.svg += wrap ? wrap(p.svg, i, p) : p.svg; });
    this.y += h;
    return { made, h };
  }
  // a small heading with a rule before it. note: dim words at the line's other end, drawn by note(xRight, baseline);
  // noteW is how wide they can be: where the line cannot hold both, they go on a line of their own
  label(text, note, noteW = 0) {
    const tw = measure(text, S.label), two = note && 16 + tw + 12 + noteW > this.w, st = note && !two ? S.small : S.label;
    const p = para(this.doc, text, S.label, { x: this.x + 16, y: this.y + (leadOf(st) - leadOf(S.label)) / 2, width: this.w - 16, fill: C.dim, wrap: 'greedy' });
    this.svg += hair(this.x, p.firstBase - S.label.size * 0.32, this.x + 9, p.firstBase - S.label.size * 0.32, C.dim) + p.svg;
    this.y += Math.max(leadOf(st), p.height);
    if (two) { this.y += 3; this.svg += note(this.x + this.w, this.y + baseOf(S.small)); this.y += leadOf(S.small); }
    else if (note) this.svg += note(this.x + this.w, p.firstBase);
    return p.firstBase;
  }
  serif(text) { const p = para(this.doc, text, S.serif, { x: this.x, y: this.y, width: this.w, fill: C.text }); this.svg += p.svg; this.y = p.bottom; return p; }
  // the darker band a screen ends on
  term() { this.y += 18; this.termTop = this.y; this.y += 14; this.inTerm = true; return this; }
  close() {
    const bottom = this.y + (this.inTerm ? 16 : 18), h = bottom - this.Y;
    const f = frame(this.doc, Object.assign({}, this.o, { h }));
    const band = this.inTerm ? `<rect x="${r(this.X)}" y="${r(this.termTop)}" width="${r(this.W)}" height="${r(bottom - this.termTop)}" fill="${C.term}"/>` + rule(this.X, this.termTop + 0.25, this.X + this.W, this.termTop + 0.25) : '';
    // the frame's ground first, then the band, then everything set on them
    const ground = f.svg.slice(0, f.svg.indexOf('<rect', 1));
    return { svg: ground + band + f.svg.slice(ground.length) + this.svg, h, dot: f.dot, metaAt: f.metaAt };
  }
}

/* ---------- a boxed readout: keys dim, values bright ---------- */
export function readout(doc, rows, x, y, w, minH = 0) {
  const st = S.read, kw = Math.max(...rows.map(([k]) => measure(k, st))), vx = x + 14 + kw + 16, vw = x + w - 14 - vx;
  let yy = y + 11, s = '';
  for (const [k, v, cls] of rows) {
    const p = para(doc, v, st, { x: vx, y: yy, width: vw, fill: cls === 'flag' ? C.block : cls === 'fix' ? C.modify : C.text, wrap: 'greedy' });
    s += line(doc, k, st, x + 14, yy + baseOf(st), { fill: C.dim }) + p.svg;
    yy = p.bottom;
  }
  const h = Math.max(minH, yy + 11 - y);
  return { svg: box(x, y, w, h, C.term, C.line) + s, h };
}

/* ---------- a flow: nodes, and arrows a packet can travel along ----------
   cols: a width in pixels for each edge, a share of what is left for each node. Gives back where everything is, so
   a story can send packets along the edges and light the nodes. */
export function flow(doc, { x, y, w, cols, nodes, edges, minH = 66, off = [] }) {
  const fixed = cols.reduce((a, c, i) => a + (i % 2 ? c : 0), 0), shares = cols.reduce((a, c, i) => a + (i % 2 ? 0 : c), 0);
  const bSt = T.serif(Math.min(16, Math.max(12.48, w * 0.041)), { wght: 400, lh: 1.1 }), sSt = T.mono(Math.min(10.56, Math.max(8.96, w * 0.027)), { lh: 1.3 });
  const out = { node: [], edge: [], bSt, sSt, h: minH };
  let cx = x, s = '';
  cols.forEach((c, i) => {
    const cw = i % 2 ? c : ((w - fixed) * c) / shares;
    if (i % 2) {
      const e = edges[(i - 1) / 2], cy = y + minH / 2, dim = off.includes((i - 1) / 2);
      if (!dim) s += edgeLine(cx, cw, cy, C.text, 1);
      s += line(doc, e, S.edge, cx + cw / 2, cy - 17 - 2 + S.edge.size * 0.82, { fill: C.dim, anchor: 'middle' });
      out.edge.push({ x: cx, w: cw, cy, px: cx + 8.5, dx: cw - 18 });
    } else {
      const n = nodes[i / 2];
      s += box(cx, y, cw, minH, n.core ? 'rgba(241,236,226,.06)' : null, C.line2);
      const geo = { x: cx, y, w: cw, h: minH };
      out.node.push(geo);
      if (n.b || n.span) s += nodeText(doc, out, geo, n.b, n.span);
    }
    cx += cw;
  });
  out.svg = s;
  return out;
}
export const edgeLine = (x, w, cy, colour, strength) => `<path d="M${r(x + 6)} ${r(cy)}H${r(x + w - 7)}M${r(x + w - 9)} ${r(cy - 4.24)}l4.24 4.24-4.24 4.24" stroke="${colour}"${strength < 1 ? ` stroke-opacity="${strength}"` : ''} stroke-width=".5"/>`;
// a node's name and what it is doing, centred in its box
export function nodeText(doc, f, n, b, span) {
  const sp = span ? para(doc, span, f.sSt, { x: n.x + 4, y: 0, width: n.w - 8, fill: C.dim, align: 'middle', wrap: 'balance' }) : null;
  const bh = b ? leadOf(f.bSt) : 0, total = bh + (sp ? 4 + sp.height : 0), top = n.y + (n.h - total) / 2;
  return (b ? line(doc, b, f.bSt, n.x + n.w / 2, top + baseOf(f.bSt), { fill: C.text, anchor: 'middle' }) : '')
    + (sp ? `<g transform="translate(0 ${r(top + bh + 4)})">${sp.svg}</g>` : '');
}
// the ring a node shows when something reaches it
export const ring = (n, colour) => `<rect x="${r(n.x + 0.25)}" y="${r(n.y + 0.25)}" width="${r(n.w - 0.5)}" height="${r(n.h - 0.5)}" stroke="${colour}" stroke-width=".75"/>`;
export const packet = (e, colour) => `<circle cx="${r(e.px)}" cy="${r(e.cy)}" r="2.5" fill="${colour}"/>`;

/* ---------- the tier ruler: six cells, hatched closer as the stakes rise, cross-hatched at the top ---------- */
const tierHatch = (x, y, cw, i) => hatchBox(x + i * cw, y, cw, 24, { angle: 135, gap: 8.2 - i * 1.15, cross: i >= 4, seed: 40 + i * 9, color: C.text });
export function tiers(doc, x, y, w) {
  const cw = w / 6;
  let s = '<g opacity=".5">';
  for (let i = 0; i < 6; i++) s += tierHatch(x, y, cw, i);
  s += '</g>';
  for (let i = 1; i < 6; i++) s += rule(x + i * cw, y, x + i * cw, y + 24, C.line2 * 0.5);
  return { svg: s + box(x, y, w, 24, null, C.line2), h: 24 };
}
// one cell lit: its hatching at full strength, a saffron line inside its edge
export function tierOn(doc, x, y, w, i) {
  const cw = w / 6;
  return `<rect x="${r(x + i * cw + 0.5)}" y="${r(y + 0.5)}" width="${r(cw - 1)}" height="23" fill="${C.bg}"/>` + tierHatch(x, y, cw, i)
    + `<rect x="${r(x + i * cw + 0.5)}" y="${r(y + 0.5)}" width="${r(cw - 0.5)}" height="23" stroke="${C.saffron}"/>`;
}
export function tierName(doc, x, y, w, i, on) {
  return line(doc, `R${i}`, S.tier, x + (i + 0.5) * (w / 6), y + S.tier.size * 0.86, { fill: on ? C.saffron : C.dim, anchor: 'middle' });
}

/* ---------- the proofs a call needs ---------- */
const GLYPH = { pass: '✓', fail: '✕', fix: '~', wait: '…', skip: '·', ask: '?' };
export function proofCell(doc, p, x, y, w) {
  const tone = { pass: C.text, fail: C.block, fix: C.modify, wait: C.hold, skip: C.dim, ask: C.dim }[p.s];
  const mark = { pass: C.allow, fail: C.block, fix: C.modify, wait: C.hold, skip: C.dim, ask: C.dim }[p.s];
  const name = para(doc, p.name, S.proof, { x: x + 20, y: y + 4, width: w - 20, fill: tone, wrap: 'greedy' });
  let s = line(doc, GLYPH[p.s], S.proof, x + 7, name.firstBase, { fill: mark, anchor: 'middle' }) + name.svg, bottom = name.bottom;
  if (p.note) { const n = para(doc, p.note, S.proofNote, { x: x + 20, y: bottom, width: w - 20, fill: C.dim, wrap: 'greedy' }); s += n.svg; bottom = n.bottom; }
  return { svg: p.s === 'skip' ? `<g opacity=".62">${s}</g>` : s, h: Math.max(39, bottom + 4 - y) };
}

/* ---------- a verdict, drawn about its own centre so that it can be stamped ---------- */
export function verdict(doc, kind) {
  const text = { allow: 'Allow', modify: 'Modify', hold: 'Hold', block: 'Block' }[kind] || kind, tw = measure(text, S.verdict), w = tw + 20;
  return { svg: `<rect x="${r(-w / 2 + 0.25)}" y="-12.75" width="${r(w - 0.5)}" height="25.5" stroke="${TONE[kind] || C.text}" stroke-width=".5"/>` + line(doc, text, S.verdict, -tw / 2 + S.verdict.size * 0.07, capOf(S.verdict) / 2, { fill: TONE[kind] || C.text }), w, h: 26 };
}

/* ---------- what you press ---------- */
export function button(doc, text, x, y, o = {}) {
  const w = measure(text, S.btn) + 28, colour = o.go ? C.saffron : C.text;
  return { svg: `<rect x="${r(x + 0.25)}" y="${r(y + 0.25)}" width="${r(w - 0.5)}" height="33.5" stroke="${colour}"${o.go ? '' : ` stroke-opacity="${C.line2}"`} stroke-width=".5"/>` + line(doc, text, S.btn, x + 14, mid(S.btn, y + 17), { fill: o.dim ? C.dim : colour }), w, h: 34 };
}
// a two-way choice: `on` is the one that is set
export function choice(doc, options, on, x, y, anchorEnd) {
  const ws = options.map((t) => measure(t, S.choice) + 28), total = ws.reduce((a, b) => a + b, 0), x0 = anchorEnd ? x - total : x;
  let s = '', cx = x0;
  options.forEach((t, i) => {
    if (i === on) s += `<rect x="${r(cx)}" y="${r(y)}" width="${r(ws[i])}" height="30" fill="${C.text}"/>`;
    else if (i) s += rule(cx, y, cx, y + 30, C.line2);
    s += line(doc, t, S.choice, cx + 14, mid(S.choice, y + 15), { fill: i === on ? C.bg : C.dim });
    cx += ws[i];
  });
  return { svg: s + box(x0, y, total, 30, null, C.line2), w: total, h: 30 };
}

/* ---------- the ledger: every verdict, one to a line ---------- */
export function ledgerLine(doc, e, x, y, w) {
  const st = S.ledger, tier = `R${e.tier}`, tw = measure(tier, st), cx = x + 41.6 + 10 + 59.8 + 10, cw = x + w - tw - 10 - cx;
  const call = para(doc, e.line, st, { x: cx, y: y + 1, width: cw, fill: C.text, wrap: 'greedy' });
  return {
    svg: line(doc, `#${String(e.n).padStart(4, '0')}`, st, x, y + 1 + baseOf(st), { fill: C.dim }) + line(doc, e.verdict, st, x + 51.6, y + 1 + baseOf(st), { fill: TONE[e.verdict] })
      + call.svg + line(doc, tier, st, x + w, y + 1 + baseOf(st), { fill: C.dim, anchor: 'end' }),
    h: call.height + 2,
  };
}

/* ---------- a list whose rules end in small ticks ---------- */
const tick = (x, y) => rule(x + 0.25, y - 2.5, x + 0.25, y + 2.5, C.line2);
export function rowsFrame(x, y, w, n, rowH = 38) {
  let s = '';
  for (let i = 0; i <= n; i++) s += rule(x, y + i * rowH + 0.25, x + w, y + i * rowH + 0.25) + tick(x, y + i * rowH) + tick(x + w - 0.5, y + i * rowH);
  return { svg: s, h: n * rowH + 0.5 };
}
export function rowText(doc, left, right, x, y, w, tone, rowH = 38) {
  return line(doc, left, S.mono, x + 8, mid(S.mono, y + rowH / 2), { fill: C.text }) + line(doc, right, S.mono, x + w - 8, mid(S.mono, y + rowH / 2), { fill: tone || C.dim, anchor: 'end' });
}

/* ---------- before and after, drawn to one scale ---------- */
// one bar's track with its hatching drawn at full length. The story uncovers it; at rest it stands at `share`.
export function bar(doc, x, y, w, share, o = {}) {
  const fill = w * share;
  return {
    svg: box(x, y, w, 14, null, C.line2),
    hatch: hatchBox(x + 0.5, y + 0.5, fill - 0.5, 13, { angle: o.angle == null ? 135 : o.angle, color: o.color || C.text, seed: o.seed || 11, fullW: w }) + rule(x + fill, y, x + fill, y + 14, C.line2),
    fill, h: 14,
  };
}
// the same bar, with the cover a story slides off it: cls is the class that moves the cover (timeline.uncover)
export function barGrown(doc, x, y, w, share, o, cls) {
  const b = bar(doc, x, y, w, share, o);
  const hatch = hatchBox(0.5, 0.5, b.fill - 0.5, 13, { angle: o.angle == null ? 135 : o.angle, color: o.color || C.text, seed: o.seed || 11, fullW: w });
  return b.svg + `<svg x="${r(x)}" y="${r(y)}" width="${r(w)}" height="14" viewBox="0 0 ${r(w)} 14" overflow="hidden">${hatch}`
    + `<g class="${cls}"><rect x="0" y=".5" width="${r(b.fill + 1)}" height="13" fill="${C.bg}"/>${rule(0.25, 0, 0.25, 14, C.line2)}</g></svg>`;
}
export function tag(doc, text, x, y, on) {
  const w = measure(text, S.tag) + 18;
  return { svg: `<rect x="${r(x + 0.25)}" y="${r(y + 0.25)}" width="${r(w - 0.5)}" height="21.5" stroke="${on ? C.allow : C.text}"${on ? '' : ` stroke-opacity="${C.line2}"`} stroke-width=".5"/>` + line(doc, text, S.tag, x + 9, mid(S.tag, y + 11), { fill: on ? C.allow : C.text }), w, h: 22 };
}

/* ---------- the note under a screen, typed on the desk ---------- */
export function note(doc, text, x, y, w, ink) {
  const p = para(doc, text, { face: 'type', size: 12.8, lh: 1.5 }, { x, y, width: w, fill: ink });
  return { svg: `<g opacity=".78">${p.svg}</g>`, h: p.height };
}
