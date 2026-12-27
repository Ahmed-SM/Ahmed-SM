// The colophon: what on this page is real, what is illustration, and how it was made.
import { Doc } from '../lib/svg.mjs';
import { T, para, leadOf, baseOf } from '../lib/type.mjs';
import { label, mark } from '../lib/paper.mjs';

const PARTS = [
  ['What is real', 'The gate’s verdicts are the résumé’s own decide function, run when each picture was drawn. The property test generated and shrank its own cases. The moon on the first plate is tonight’s, worked out for Abu Dhabi. The ledger is live, and its lines are decided by code you can read.'],
  ['What is illustration', 'Mandate is in development: its screen is a simulation of the idea, not the product. The five events and the 180 places are made up. 50%, under one minute and 30% are the résumé’s own figures, drawn to scale and no further.'],
  ['How it is made', 'No script runs on this page. Every picture is an SVG drawn by src/build.mjs, its type set as outlines of Fraunces, JetBrains Mono, Cutive Mono and Aref Ruqaa, each under the SIL Open Font License. The plates are the résumé’s own engravings. Layout after exe.dev.'],
];
export const alt = `Colophon. ${PARTS.map(([k, v]) => `${k}: ${v}`).join(' ')}`;

export function render({ W, t, wide }) {
  const doc = new Doc(W, 10), ink = t.ink, x0 = wide ? 74 : 22, gap = 28, cols = wide ? 3 : 1, cw = wide ? (W - x0 - 8 - gap * (cols - 1)) / cols : W - x0 - 8;
  let s = label(doc, 'Colophon', x0, 20 + baseOf(T.label), ink, { rule: true, opacity: 0.7 }).svg, y = 20 + leadOf(T.label) + 18, bottom = y;
  PARTS.forEach(([k, v], i) => {
    const x = x0 + (wide ? i * (cw + gap) : 0), top = y;
    s += label(doc, k, x, top + baseOf(T.label), ink, { opacity: 0.6 }).svg;
    const p = para(doc, v, T.note, { x, y: top + leadOf(T.label) + 8, width: cw, fill: ink });
    s += `<g opacity=".82">${p.svg}</g>`;
    bottom = Math.max(bottom, p.bottom);
    if (!wide) y = p.bottom + 22;
  });
  s += mark(x0, bottom + 22, 22, ink);
  doc.h = Math.ceil(bottom + 22 + 26);
  doc.add(s);
  return doc;
}
