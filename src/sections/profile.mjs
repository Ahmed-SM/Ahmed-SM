// Profile, written on the desk beside the first plate.
// By day the plate is the site's own: dunes under a low sun, and a line over it says what moon is coming. By night
// the sun is that moon: its phase and the way its lit edge faces are worked out for Abu Dhabi and the date
// (src/live/moon.mjs), and the live workflow draws it again each dusk.
import { Doc, r } from '../lib/svg.mjs';
import { T, para, leadOf, baseOf } from '../lib/type.mjs';
import { label, ch, caption } from '../lib/paper.mjs';
import { plate, plateMarkup, washMarkup } from '../lib/plates.mjs';
import { tonight, moonMarkup } from '../live/moon.mjs';
import { NIGHT } from '../lib/tokens.mjs';

const LEAD = 'I’m a software engineer with seven years of experience and a holistic approach to software craftsmanship. I learn by testing ideas across disciplines.';
const DEK = 'I’m building Mandate, a governance gate that checks AI agents’ actions against written rules and the user’s request. Reviewers can replay each decision.';
export const alt = 'Profile. I’m a software engineer with seven years of experience and a holistic approach to software craftsmanship. I learn by testing ideas across disciplines. I’m building Mandate, a governance gate that checks AI agents’ actions against written rules and the user’s request. Reviewers can replay each decision. Beside it, Plate I: an engraving of desert dunes at Abu Dhabi, under a low sun by day and, in the dark theme, under the moon in tonight’s phase. A line over the plate names that phase and how much of the moon is lit.';

export function render({ W, t, wide, date }) {
  const doc = new Doc(W, 10), dark = t.name === 'dark', ink = t.ink;
  const tx = wide ? 74 : 60, top = wide ? 46 : 30;
  const lead = T.display(24, { lh: 1.14, track: -0.012 });
  let body = label(doc, 'Profile', tx, top + baseOf(T.label), ink, { rule: true, opacity: 0.7 }).svg, y = top + leadOf(T.label) + 20;
  const p1 = para(doc, LEAD, lead, { x: tx, y, width: Math.min(wide ? W * 0.58 - tx : W - tx - 8, ch(lead, 25)), fill: ink, wrap: 'balance' });
  // beside the plate the typewritten lines stop short of it: the dunes begin about 70 in from the plate's left edge
  const p2 = para(doc, DEK, T.dek, { x: tx, y: p1.bottom + 24, width: Math.min(wide ? W - 474 + 56 - tx : W - tx - 8, ch(T.dek, 40)), fill: ink });
  body += p1.svg + p2.svg;

  /* the plate */
  const pw = wide ? 474 : W, ph = Math.round(wide ? (pw * 11) / 16 : (pw * 10) / 16), px = W - pw;
  const moon = tonight(date || NIGHT);
  const caps = ['Plate I · Abu Dhabi · 24.45° N, 54.38° E', `The moon tonight · ${moon.label} · ${moon.name} · ${moon.lit}% lit`];
  // the captions stand over the plate's corner. On a narrow page they may take a third line, and the plate gives way
  const cw = pw - (wide ? 8 : 4), count = caption(doc, caps, px, cw, ink).lines;
  const py = wide ? 40 : p2.bottom + Math.max(62, 28 + count * 17);
  const cap = caption(doc, caps, px, cw, ink, { bottom: py + 1, opacity: [0.6, 0.78] }).svg;
  const vc = plate('dunes', pw, ph, { dark });
  const cx = pw * 0.64, cy = ph * 0.2, R = Math.min(pw, ph) * 0.088;                    // where plates.js puts its sun
  // by day the glow is the sun's; by night it is as strong as the moon is full
  const art = washMarkup(doc, vc, t.wash[0], t.wash[1] * (dark ? 0.3 + 0.7 * moon.k : 1)) + plateMarkup(vc, ink) + moonMarkup(cx, cy, R - 1.4, moon, ink, dark);
  doc.h = Math.ceil(Math.max(p2.bottom + 30, py + ph + 6));
  doc.add(`<g transform="translate(${r(px)} ${r(py)})">${art}</g>`, cap, body);
  return doc;
}
