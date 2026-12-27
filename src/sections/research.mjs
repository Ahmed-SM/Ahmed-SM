// Research interests on an indigo sheet, and the certificate, degree and languages laid over its edge.
// At the foot of the indigo sheet two lines of Prolog are typed: a query, and what unification answers. The
// typewriter is the one thing on paper here that moves, and where motion is reduced both lines simply stand.
import { Doc, r } from '../lib/svg.mjs';
import { T, para, line, measure, baseOf, leadOf, capOf, up } from '../lib/type.mjs';
import { sheet, Col, stamp, caption } from '../lib/paper.mjs';
import { Timeline } from '../lib/timeline.mjs';
import { rng } from '../lib/pen.mjs';
import { plate, plateMarkup } from '../lib/plates.mjs';

const INTERESTS = [
  ['Agentic AI', 'Preserving human intent as agents translate domain rules into executable plans.'],
  ['Formal verification', 'Model checking, proof-carrying plans and semantics-preserving compilation.'],
  ['Computer science (CS)', 'Metacircular interpreters, Common Lisp macros and unification in Prolog.'],
];
const QUERY = 'f(X, b) = f(a, Y).', ANSWER = 'X = a, Y = b.';
export const alt = `Research interests. ${INTERESTS.map(([k, v]) => `${k}: ${v}`).join(' ')} Unification, in two lines: the query ?- ${QUERY} is typed, and Prolog answers ${ANSWER} `
  + 'Laid over it, a sheet of certification, education and languages. Certification, 2025: AWS Certified Solutions Architect – Associate, stamped Certified 2025. Education, 2014 to 2019: B.S. in Computer Science, American University of Ras Al Khaimah. Languages: Arabic (native), English (proficient).';

const TY = T.typew(14.4, { lh: 1.55 }), HEAD = { lh: 1.1, track: -0.012 };

// the two lines, typed: a caret steps along the query a key at a time, waits, and the answer is there
function typed(doc, x, y, ink) {
  const adv = measure('0', TY), base = y + baseOf(TY), tl = new Timeline(doc, 13), rnd = rng(1972), x0 = x + adv * 3;
  let s = line(doc, '?-', TY, x, base, { fill: ink, opacity: 0.6 }), t = 1.3;
  const steps = [[0, 'transform:translateX(0)', 'step-end']];
  [...QUERY].forEach((c, i) => {
    t += c === ' ' ? 0.07 : 0.1 + rnd() * 0.13 + (c === '=' ? 0.25 : 0);
    if (c !== ' ') s += `<g class="${tl.seen([[t, 13]], true)}">${line(doc, c, TY, x0 + i * adv, base, { fill: ink })}</g>`;
    steps.push([t, `transform:translateX(${r((i + 1) * adv)}px)`, 'step-end']);
  });
  const answered = t + 0.9;
  s += `<g class="${tl.seen([[answered, 13]], true)}">${line(doc, ANSWER, TY, x, base + leadOf(TY), { fill: ink })}</g>`;
  s += `<g class="${tl.seen([[0, answered]], false)}"><g transform="translate(${r(x0)} ${r(base - capOf(TY) - 2)})"><g class="${tl.keys(steps)}"><rect class="${tl.blink(1.06, 0.2)}" width="${r(adv * 0.82)}" height="${r(capOf(TY) + 4)}" fill="${ink}" fill-opacity=".85"/></g></g></g>`;
  return { svg: s, h: leadOf(TY) * 2 };
}

// how wide the last line of a heading came out, set as it was set
function lastWidth(doc, text, p, width) {
  const words = text.split(' ');
  for (let n = 1; n <= words.length; n++) {
    const tail = words.slice(-n).join(' '), head = words.slice(0, -n).join(' ');
    if (!head || para(doc, head, T.display(24.8, HEAD), { width: Math.min(width, 17 * measure('0', T.display(24.8, HEAD))), wrap: 'balance', fill: '#000' }).lines === p.lines - 1) return measure(tail, T.display(24.8, HEAD));
  }
  return width;
}

export function render({ W, t, wide }) {
  const doc = new Doc(W, 10), cream = t.cream;
  /* the indigo sheet */
  const sw = wide ? (W * 8) / 12 : W - 4, split = wide ? sw * 0.74 : sw, tx = wide ? 74 : 60;
  const col = new Col(doc, t, { x: tx, y: wide ? 30 : 28, w: wide ? split - tx - 34 : sw - tx - 24, ink: cream });
  col.label('Research interests', { opacity: 0.75 });
  col.gap(30);
  INTERESTS.forEach(([name, text], i) => {
    if (i) col.gap(28);
    col.label(name, { rule: false, opacity: 0.7 });
    col.gap(10); col.head(text, 23.2, { lh: 1.12, track: -0.012, ch: 26, tick: i === 0 });
  });
  col.gap(40); col.rule(0.4); col.ticks.push(col.y); col.gap(16);
  col.label('Unification, in two lines', { rule: false, opacity: 0.6 });
  col.gap(10);
  const ty = typed(doc, col.x, col.y, cream);
  col.put(ty.svg); col.gap(ty.h);
  const sh = col.y + (wide ? 36 : 76);

  /* the sheet laid over it */
  const ex = wide ? (W * 6) / 12 : 22, ey = wide ? 96 : sh - 40, ew = W - ex, c2 = new Col(doc, t, { x: ex + (wide ? 62 : 60), y: ey + 28, w: ew - (wide ? 62 + 28 : 60 + 24) });
  c2.label('Certification, education and languages');
  c2.gap(24);
  c2.rule(); c2.gap(16);
  const rowTop = c2.y;
  c2.label('Certification · 2025', { rule: false });
  c2.gap(8);
  const cert = c2.head('AWS Certified Solutions Architect – Associate', 24.8, Object.assign({ ch: 17 }, HEAD));
  // the stamp: beside the last line of the name where there is room for it, and under the name where there is not
  const mark = (cx, cy) => stamp(doc, ['Certified', '2025'], cx, cy, t.stamp, t.sheet), room = c2.w - lastWidth(doc, 'AWS Certified Solutions Architect – Associate', cert, c2.w);
  if (room >= 122) c2.put(mark(c2.x + c2.w - 54, cert.lastBase + 5));
  else { c2.gap(16); c2.put(mark(c2.x + 52, c2.y + 24)); c2.gap(50); }
  c2.gap(16); c2.rule(); c2.gap(16);
  c2.label('Education · 2014 – 2019', { rule: false });
  c2.gap(8); c2.head('B.S. in Computer Science', 24.8, Object.assign({ tick: false }, HEAD));
  c2.gap(6); c2.dek('American University of Ras Al Khaimah', { st: up(T.dek, { size: 15 }), wrap: 'balance' });   // never "Khaimah" alone on a line
  c2.gap(16); c2.rule(); c2.gap(16);
  c2.label('Languages', { rule: false });
  c2.gap(8);
  // one line where the sheet can hold it, with a point between; two where it cannot
  const small = up(T.typew(14.4), { lh: 1.1 }), big = T.display(24.8, HEAD), tongue = (name, how) => [{ t: `${name} ` }, { t: `(${how})`, st: small }];
  const one = [...tongue('Arabic', 'native'), { t: ' · ' }, ...tongue('English', 'proficient')];
  let langs;
  if (para(doc, one, big, { fill: t.ink }).width <= c2.w) langs = c2.head(one, 24.8, Object.assign({ tick: false }, HEAD));
  else { c2.head(tongue('Arabic', 'native'), 24.8, Object.assign({ tick: false }, HEAD)); c2.gap(2); langs = c2.head(tongue('English', 'proficient'), 24.8, Object.assign({ tick: false }, HEAD)); }
  c2.ticks.push(langs.lastBase);
  const eh = c2.y + 28 - ey;

  doc.h = Math.ceil(Math.max(sh, ey + eh)) + 2;
  doc.add(sheet(doc, t, { x: 0, y: 0, w: sw, h: sh, fill: t.indigo, ink: cream, hairs: wide ? [40, split] : [40], ticks: col.ticks }), col.svg,
    sheet(doc, t, { x: ex, y: ey, w: ew, h: eh, fill: t.sheet, ticks: c2.ticks }), c2.svg);
  return doc;
}

/* ================= the third plate: inland, to Al Ain ================= */
export const falaj = {
  alt: 'Plate III: an engraving of a falaj at Al Ain, 24.22° N, 55.77° E. A water channel runs between date palms, with stone gates that share its water by turns. One gate is open and its garden’s basin is full; the others wait.',
  render({ W, t, wide }) {
    const pw = wide ? 640 : W, ph = Math.round(wide ? pw * 0.52 : (pw * 3) / 4), px = W - pw, doc = new Doc(W, 10);
    const cap = caption(doc, ['Plate III · Falaj, Al Ain · 24.22° N, 55.77° E'], px, pw - (wide ? 10 : 4), t.ink, { top: 4 }), py = cap.bottom + 5;
    const words = 'A falaj shares an oasis’s water by turns. One gate is open: it is that garden’s turn. The others wait.';
    const nw = wide ? px - 24 : W - 8, nh = para(doc, words, T.note, { width: nw, fill: t.ink }).height;
    const note = para(doc, words, T.note, { x: 0, y: wide ? py + ph - nh - 18 : py + ph + 8, width: nw, fill: t.ink });
    doc.h = Math.ceil(Math.max(py + ph, note.bottom) + 4);
    doc.add(`<g transform="translate(${r(px)} ${py})">${plateMarkup(plate('falaj', pw, ph, { dark: t.name === 'dark' }), t.ink)}</g>`, cap.svg, `<g opacity=".78">${note.svg}</g>`);
    return doc;
  },
};
