// type.mjs: type set as outlines.
// A README image can load no font: GitHub serves it with `default-src 'none'`. So the four faces of the résumé
// are shaped here with fontkit and written into each image as glyph outlines, one definition for each glyph and a
// <use> wherever it stands. Fraunces is a variable font and is set at the weight and the optical size the site
// would give it; the Arabic is shaped and joined as a browser would.
import * as fontkit from 'fontkit';
import { r, el } from './svg.mjs';

const FILES = {
  serif: '@fontsource-variable/fraunces/files/fraunces-latin-opsz-normal.woff2',
  type: '@fontsource/cutive-mono/files/cutive-mono-latin-400-normal.woff2',
  mono: '@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2',
  arabic: '@fontsource/aref-ruqaa/files/aref-ruqaa-arabic-400-normal.woff2',
};
const OPSZ = [9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 20, 22, 24, 28, 32, 36, 40, 44, 48, 56, 64, 72, 96, 144];
const nearest = (list, v) => list.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a));

const loaded = new Map(), faces = new Map();
function load(name) {
  if (!loaded.has(name)) loaded.set(name, fontkit.openSync(new URL(`../../node_modules/${FILES[name]}`, import.meta.url).pathname));
  return loaded.get(name);
}
// the face a style asks for: the font at one weight and one optical size, with the measures the page needs of it
function faceOf(st) {
  const name = st.face || 'serif';
  let key, make;
  if (name === 'serif') {
    const wght = st.wght || 350, opsz = nearest(OPSZ, st.opsz || st.size);
    key = `s${wght}.${opsz}`; make = (f) => f.getVariation({ wght, opsz });
  } else if (name === 'mono') {
    const wght = st.wght || 400;
    key = `m${wght}`; make = (f) => (wght === 400 ? f : f.getVariation({ wght }));
  } else { key = name[0]; make = (f) => f; }
  if (!faces.has(key)) {
    const f = load(name);
    faces.set(key, { key, font: make(f), upm: f.unitsPerEm, asc: f.ascent, desc: -f.descent, cap: f.capHeight, xh: f.xHeight, shaped: new Map(), paths: new Map() });
  }
  return faces.get(key);
}

/* ---------- the few marks no Latin subset carries, drawn for the mono's cell ---------- */
const bar = (x1, y1, x2, y2, t) => {
  const dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy), nx = (-dy / l) * t / 2, ny = (dx / l) * t / 2;
  return `M${r(x1 + nx, 0)} ${r(y1 + ny, 0)}L${r(x2 + nx, 0)} ${r(y2 + ny, 0)}L${r(x2 - nx, 0)} ${r(y2 - ny, 0)}L${r(x1 - nx, 0)} ${r(y1 - ny, 0)}Z`;
};
const star4 = (cx, cy, R, k) => `M${cx} ${cy - R}Q${cx + R * k} ${cy - R * k} ${cx + R} ${cy}Q${cx + R * k} ${cy + R * k} ${cx} ${cy + R}Q${cx - R * k} ${cy + R * k} ${cx - R} ${cy}Q${cx - R * k} ${cy - R * k} ${cx} ${cy - R}Z`;
const EXTRA = {
  '≥': { adv: 600, d: bar(110, -590, 500, -420, 66) + bar(500, -420, 110, -250, 66) + bar(110, -120, 500, -120, 66) },
  '≤': { adv: 600, d: bar(490, -590, 100, -420, 66) + bar(100, -420, 490, -250, 66) + bar(100, -120, 490, -120, 66) },
  '→': { adv: 600, d: bar(60, -330, 520, -330, 62) + bar(350, -500, 530, -330, 62) + bar(530, -330, 350, -160, 62) },
  '←': { adv: 600, d: bar(540, -330, 80, -330, 62) + bar(250, -500, 70, -330, 62) + bar(70, -330, 250, -160, 62) },
  '✓': { adv: 600, d: bar(96, -318, 252, -150, 74) + bar(238, -146, 508, -566, 74) },
  '✕': { adv: 600, d: bar(120, -560, 480, -150, 70) + bar(480, -560, 120, -150, 70) },
  '✦': { adv: 600, d: star4(300, -365, 285, 0.13) },
};
const EXTRA_RE = /([≥≤→←✓✕✦])/;

/* ---------- shaping: a string in one face, as glyphs with their advances ---------- */
function outline(F, glyph) {
  if (!F.paths.has(glyph.id)) {
    // relative path data, in whole font units: the same outline in about two thirds of the bytes
    let d = '', cx = 0, cy = 0, sx = 0, sy = 0;
    const rel = (args) => {
      let s = '';
      for (let i = 0; i < args.length; i += 2) {
        const x = Math.round(args[i]) - cx, y = Math.round(-args[i + 1]) - cy;
        s += `${s && x >= 0 ? ' ' : ''}${x}${y >= 0 ? ' ' : ''}${y}`;
      }
      cx = Math.round(args[args.length - 2]); cy = Math.round(-args[args.length - 1]);
      return s;
    };
    for (const c of glyph.path.commands) {
      if (c.command === 'moveTo') { d += (d ? 'm' : 'M') + rel(c.args); sx = cx; sy = cy; }
      else if (c.command === 'lineTo') d += 'l' + rel(c.args);
      else if (c.command === 'quadraticCurveTo') d += 'q' + rel(c.args);
      else if (c.command === 'bezierCurveTo') d += 'c' + rel(c.args);
      else if (c.command === 'closePath') { d += 'z'; cx = sx; cy = sy; }
    }
    F.paths.set(glyph.id, d);
  }
  return F.paths.get(glyph.id);
}
function shape(F, text, tracked) {
  const memo = tracked ? `\u0001${text}` : text;
  if (F.shaped.has(memo)) return F.shaped.get(memo);
  const out = { glyphs: [], adv: 0 };
  for (const part of text.split(EXTRA_RE)) {
    if (!part) continue;
    if (EXTRA[part]) {
      const e = EXTRA[part], adv = (e.adv * F.upm) / 1000;
      out.glyphs.push({ id: `x${part.codePointAt(0)}`, d: e.d, scale: F.upm / 1000, x: out.adv, y: 0 });
      out.adv += adv;
      continue;
    }
    // a browser sets no ligatures in letter-spaced text; nor does this
    const run = tracked ? F.font.layout(part, { liga: false, clig: false, dlig: false }) : F.font.layout(part);
    let x = out.adv;
    run.glyphs.forEach((gl, i) => {
      const p = run.positions[i];
      if (gl.id === 0 && part.trim()) throw new Error(`No glyph for a character of “${part}” in ${F.key}. Draw it, or say it otherwise.`);
      out.glyphs.push({ id: gl.id, d: outline(F, gl), x: x + p.xOffset, y: -p.yOffset });
      x += p.xAdvance;
    });
    out.adv = x;
  }
  F.shaped.set(memo, out);
  return out;
}

/* ---------- styles ---------- */
export const up = (st, more) => Object.assign({}, st, more);
const words = (st, text) => (st.upper ? String(text).toUpperCase() : String(text));
const px = (st, F, units) => (units * st.size) / F.upm;
const lead = (st) => st.size * (st.lh || 1.2);
// where the baseline sits in a line box whose top is at 0, as CSS lays it out (half the leading above and below)
export function baseOf(st) {
  const F = faceOf(st), content = ((F.asc + F.desc) * st.size) / F.upm;
  return (lead(st) - content) / 2 + (F.asc * st.size) / F.upm;
}
export const capOf = (st) => { const F = faceOf(st); return (F.cap * st.size) / F.upm; };
export const xOf = (st) => { const F = faceOf(st); return (F.xh * st.size) / F.upm; };
export const leadOf = lead;

export function measure(text, st) {
  const F = faceOf(st), s = shape(F, words(st, text), !!st.track);
  return px(st, F, s.adv) + (st.track ? st.track * st.size * s.glyphs.length : 0);
}

// the size at which the widest of these lines is exactly `width` wide. A face with an optical size changes its
// widths as it changes size, so the answer is closed in on rather than scaled once. make(size) gives the style
export function fitSize(lines, make, width, lo = 8, hi = 400) {
  let size = Math.min(hi, Math.max(lo, 48));
  for (let i = 0; i < 6; i++) size = Math.min(hi, Math.max(lo, (size * width) / Math.max(...lines.map((text) => measure(text, make(size))))));
  return Math.floor(size * 100) / 100;
}

// glyphs of one run, placed from x on the baseline y
function runMarkup(doc, text, st, x, y, fill, more) {
  const F = faceOf(st), s = shape(F, words(st, text), !!st.track), k = st.size / F.upm;
  const track = st.track ? (st.track * F.upm) : 0;
  let uses = '', i = -1;
  for (const gl of s.glyphs) {
    i++;
    if (!gl.d) continue;
    const id = doc.def(`g${F.key}.${gl.id}`, (id) => `<path id="${id}" d="${gl.d}"${gl.scale ? ` transform="scale(${r(gl.scale, 3)})"` : ''}/>`);
    const gx = gl.x + track * i;
    uses += `<use href="#${id}"${gx ? ` x="${r(gx, 0)}"` : ''}${gl.y ? ` y="${r(gl.y, 0)}"` : ''}/>`;
  }
  if (!uses) return '';
  const a = Object.assign({ transform: `translate(${r(x)} ${r(y)}) scale(${r(k, 5)})`, fill }, more);
  if (st.stroke) { a.stroke = fill; a['stroke-width'] = r(st.stroke / k, 0); }
  return el('g', a, uses);
}


/* ---------- each glyph on its own: for type set along a curve ----------
   Gives every glyph's definition, where it starts and how far it advances, in pixels at the style's size; k is the
   scale from the font's units to those pixels. */
export function glyphs(doc, text, st) {
  const F = faceOf(st), s = shape(F, words(st, text), !!st.track), k = st.size / F.upm, track = st.track ? st.track * F.upm : 0;
  const list = s.glyphs.map((gl, i) => {
    const next = i + 1 < s.glyphs.length ? s.glyphs[i + 1].x : s.adv;
    return {
      href: gl.d ? doc.def(`g${F.key}.${gl.id}`, (id) => `<path id="${id}" d="${gl.d}"${gl.scale ? ` transform="scale(${r(gl.scale, 3)})"` : ''}/>`) : null,
      x: (gl.x + track * i) * k, w: (next - gl.x + track) * k,
    };
  });
  return { k, list, width: (s.adv + track * s.glyphs.length) * k };
}

/* ---------- one line ---------- */
export function line(doc, text, st, x, y, o = {}) {
  const w = measure(text, st);
  const x0 = o.anchor === 'end' ? x - w : o.anchor === 'middle' ? x - w / 2 : x;
  return runMarkup(doc, text, st, x0, y, o.fill, o.opacity != null ? { opacity: o.opacity } : null);
}

/* ---------- a paragraph ----------
   Text is a string with three marks: ==a marker pulled across it==, **a heavier weight** and ~~a lighter ink~~.
   Or it is a list of spans, each with its own style. */
export function spans(text, st) {
  if (Array.isArray(text)) return text.map((s) => (typeof s === 'string' ? { t: s, st } : Object.assign({ st }, s)));
  const out = [];
  for (const part of String(text).split(/(==.+?==|\*\*.+?\*\*|~~.+?~~)/)) {
    if (!part) continue;
    if (part.startsWith('==')) out.push({ t: part.slice(2, -2), st: st.face === 'serif' ? up(st, { wght: 450 }) : st, hl: true });
    else if (part.startsWith('**')) out.push({ t: part.slice(2, -2), st: up(st, { wght: st.face === 'mono' ? 600 : 500 }) });
    else if (part.startsWith('~~')) out.push({ t: part.slice(2, -2), st, dim: 0.65 });
    else out.push({ t: part, st });
  }
  return out;
}
// atoms: the pieces a line may break between
function atoms(list) {
  const out = [];
  list.forEach((sp, si) => {
    const text = words(sp.st, sp.t);
    text.split(/( +)/).forEach((piece, i) => {
      if (!piece) return;
      if (i % 2) { if (out.length) out[out.length - 1].spaceAfter = true; else out.lead = true; return; }
      // a long compound may break after its hyphens, as a browser allows
      piece.split(/(?<=[a-zA-Z]{3}-)(?=[a-zA-Z]{3})/).forEach((bit, j, all) => {
        out.push({ t: bit, sp, si, w: measure(bit, up(sp.st, { upper: false })), spaceAfter: false, glue: j < all.length - 1 });
      });
    });
  });
  return out;
}
const spaceW = (st) => measure(' ', up(st, { upper: false }));
function fill(list, width, indent = 0) {
  const lines = [[]];
  let x = indent;
  for (let i = 0; i < list.length; i++) {
    const a = list[i], prev = list[i - 1];
    const gap = prev && prev.spaceAfter && lines[lines.length - 1].length ? spaceW(a.sp.st) : 0;
    if (lines[lines.length - 1].length && x + gap + a.w > width + 0.01) { lines.push([a]); x = a.w; }
    else { lines[lines.length - 1].push(a); x += gap + a.w; }
  }
  return lines;
}
const widthOf = (ln) => ln.reduce((x, a, i) => x + a.w + (i < ln.length - 1 && a.spaceAfter ? spaceW(ln[i + 1].sp.st) : 0), 0);

export function para(doc, text, st, o = {}) {
  const list = atoms(spans(text, st)), W = o.width || 1e6, indent = o.indent || 0;   // indent: the first line starts further in
  let lines = fill(list, W, indent);
  // balance: the narrowest measure that keeps the number of lines, so no line is left short. pretty: only when the
  // last line would be an orphan, and never by much.
  const mode = o.wrap || 'pretty';
  if (lines.length > 1 && mode !== 'greedy') {
    const last = widthOf(lines[lines.length - 1]);
    if (mode === 'balance' || last < W * 0.28) {
      let lo = mode === 'balance' ? Math.max(...list.map((a) => a.w)) : W * 0.84, hi = W;
      for (let i = 0; i < 18; i++) { const mid = (lo + hi) / 2; if (fill(list, mid, indent).length <= lines.length) hi = mid; else lo = mid; }
      lines = fill(list, hi, indent);
    }
  }
  const L = lead(st), base = baseOf(st), x0 = o.x || 0, y0 = o.y || 0, ink = o.fill;
  let out = '', marks = '', maxW = 0;
  lines.forEach((ln, li) => {
    const w = widthOf(ln); maxW = Math.max(maxW, w);
    let x = x0 + (o.align === 'end' ? W - w : o.align === 'middle' ? (W - w) / 2 : li ? 0 : indent);
    const y = y0 + li * L + base;
    // runs: neighbours in one span are set as one string, so their kerning holds across the space
    let run = null;
    const flush = () => {
      if (!run) return;
      out += runMarkup(doc, run.t, up(run.sp.st, { upper: false }), run.x, y, run.sp.fill || ink, run.sp.dim ? { opacity: run.sp.dim } : null);
      if (run.sp.hl && o.marker) {
        const F = faceOf(run.sp.st), s = run.sp.st.size / F.upm, top = y - F.asc * s, h = (F.asc + F.desc) * s, mh = h * 0.58, my = top + (h - mh) * 0.82;
        const pad = run.sp.st.size * 0.12, a = run.x - pad, b = run.x + run.w + pad, lean = mh * 0.19;
        marks += `<path d="M${r(a + lean)} ${r(my)}L${r(b + lean * 0.6)} ${r(my)}L${r(b - lean * 0.4)} ${r(my + mh)}L${r(a)} ${r(my + mh)}Z" fill="${o.marker}"/>`;
      }
      run = null;
    };
    ln.forEach((a, i) => {
      if (run && run.sp !== a.sp) flush();
      if (!run) run = { t: '', sp: a.sp, x, w: 0 };
      run.t += a.t; run.w += a.w; x += a.w;
      if (i < ln.length - 1 && a.spaceAfter) {
        const sw = spaceW(ln[i + 1].sp.st);
        if (ln[i + 1].sp === a.sp) { run.t += ' '; run.w += sw; } else flush();
        x += sw;
      }
    });
    flush();
  });
  const n = lines.length;
  return {
    svg: marks + out, height: n * L, lines: n, width: maxW,
    capTop: y0 + base - capOf(st), firstBase: y0 + base, lastBase: y0 + (n - 1) * L + base, bottom: y0 + n * L,
  };
}

// the styles of the desk, by role (src/styles.css of the résumé: @theme and the type utilities)
export const T = {
  display: (size, more) => Object.assign({ face: 'serif', wght: 300, size, lh: 1, track: 0 }, more),
  body: { face: 'serif', wght: 350, size: 17, lh: 1.42 },
  label: { face: 'mono', wght: 500, size: 11, lh: 1.35, track: 0.1, upper: true },
  dek: { face: 'type', size: 15.5, lh: 1.5, stroke: 0.22 },
  note: { face: 'type', size: 12.8, lh: 1.5 },
  mono: (size = 13, more) => Object.assign({ face: 'mono', wght: 400, size, lh: 1.5 }, more),
  typew: (size, more) => Object.assign({ face: 'type', size, lh: 1.15, stroke: 0.2 }, more),
  serif: (size, more) => Object.assign({ face: 'serif', wght: 350, size, lh: 1.3 }, more),
};
