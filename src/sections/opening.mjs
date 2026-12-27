// The opening sheet: the name, what he does, where he is. Teal, punched down its binding edge.
// (index.html of the résumé, "the opening sheet". Its two controls are a PDF and an address; the README has neither
// yet, so in their place is the one thing waiting further down the page.)
import { Doc, r, hair } from '../lib/svg.mjs';
import { T, para, line, measure, baseOf, capOf, leadOf, up, fitSize } from '../lib/type.mjs';
import { sheet, label } from '../lib/paper.mjs';
import { rise, Timeline } from '../lib/timeline.mjs';

const clamp = (lo, v, hi) => Math.min(hi, Math.max(lo, v));
const HEAD = ['Ahmed Elsaadawi', 'Builds Gates for', 'AI Agents.'];
const FACTS = [
  ['Now', 'Senior Full Stack Developer, Department of Culture and Tourism'],
  ['Based', 'Abu Dhabi, United Arab Emirates'],
  ['Certified', 'AWS Solutions Architect, Associate, 2025'],
];
const DEK = 'Senior Software Engineer. Agentic AI systems and cloud architecture, with seven years of experience.';

export const alt = 'Ahmed Elsaadawi builds gates for AI agents. Senior software engineer in Abu Dhabi: agentic AI systems and cloud architecture, seven years of experience. Now: Senior Full Stack Developer, Department of Culture and Tourism. Certified: AWS Solutions Architect, Associate, 2025. One call is waiting for your approval at the foot of this page.';

export function render({ W, t, wide }) {
  const doc = new Doc(W, 10), ink = t.cream, tl = new Timeline(doc, 1.6);
  let body = '';
  const ticks = [];

  /* the headline, sized so its longest line fills the column, as the site sizes it */
  const padL = wide ? 74 : 62, colW = wide ? W * 0.62 - padL - 40 : W - padL - 28;
  const size = fitSize(HEAD, (px) => T.display(px, { lh: 0.98, track: -0.025 }), colW, 30, 104);
  const h1 = T.display(size, { lh: 0.98, track: -0.025 });
  let y = wide ? 30 : 28;
  HEAD.forEach((text, i) => {
    body += `<g class="${rise(doc, 0.05 + i * 0.09)}">${line(doc, text, h1, padL, y + baseOf(h1), { fill: ink })}</g>`;
    if (i === 0) ticks.push(y + baseOf(h1) - capOf(h1));
    y += leadOf(h1);
  });
  const headEnd = y;

  /* now, based, certified: a rule over each */
  const dd = T.serif(15.2, { lh: 1.32 }), cols = wide ? 3 : 1, gap = 28, cw = (colW - gap * (cols - 1)) / cols;
  const facts = FACTS.map(([k, v]) => ({ k, v: para(doc, v, dd, { width: cw, fill: ink }) }));
  const factH = (f) => 10 + leadOf(T.label) + 8 + f.v.height;
  const drawFact = (f, x, top) => {
    const v = para(doc, f.v ? FACTS[facts.indexOf(f)][1] : '', dd, { x, y: top + 10 + leadOf(T.label) + 8, width: cw, fill: ink });
    return hair(x, top + 0.25, x + cw, top + 0.25, ink, { opacity: 0.5 })
      + label(doc, f.k, x, top + 10 + baseOf(T.label), ink, { opacity: 0.7 }).svg + v.svg;
  };

  /* the right of the sheet: the name as it is written at home, the place, and what is waiting */
  const dekSt = T.dek, ar = { face: 'arabic', size: wide ? 43.2 : 36.8, lh: 1.1 };
  const rx = wide ? W * 0.62 + 34 : padL, rr = wide ? W - 46 : W - 28, rw = rr - rx;
  const btn = T.typew(14.72), btnText = 'One call is waiting', btnW = 16 + 14 + measure(btnText, btn) + 16, btnH = 42;
  const foot = (top) => {                                   // dek, then the key, then where to find it
    const d = para(doc, DEK, dekSt, { x: rx, y: top, width: Math.min(rw, 32 * 9.3), fill: ink });
    const by = d.bottom + 22;
    let s = d.svg;
    s += `<rect x="${r(rx)}" y="${r(by)}" width="${r(btnW)}" height="${btnH}" fill="#141A24"/>`;
    s += `<circle class="${tl.blink(1.6, 0.25)}" cx="${r(rx + 19)}" cy="${r(by + btnH / 2)}" r="3" fill="${t.saffron}"/>`;
    s += line(doc, btnText, btn, rx + 30, by + btnH / 2 + capOf(btn) / 2, { fill: '#F3EFE7' });
    s += label(doc, 'At the foot of this page', rx, by + btnH + 14 + baseOf(T.label), ink, { rule: true, opacity: 0.7 }).svg;
    return { svg: s, dekBase: d.lastBase, btnFoot: by + btnH, bottom: by + btnH + 14 + leadOf(T.label) };
  };
  const footH = foot(0).bottom;

  let H;
  if (wide) {
    const dlH = Math.max(...facts.map(factH));
    H = Math.max(496, headEnd + 48 + dlH + 34, 30 + leadOf(ar) + 14 + leadOf(T.label) + 40 + footH + 34);
    const top = H - 34 - dlH;
    facts.forEach((f, i) => { body += drawFact(f, padL + i * (cw + gap), top); });
    const f = foot(H - 34 - footH);
    body += f.svg; ticks.push(f.dekBase, f.btnFoot);
    y = 30;
  } else {
    y = headEnd + 48;
    facts.forEach((f) => { body += drawFact(f, padL, y); y += factH(f) + 16; });
    y += -16 + 8 + 36;
  }
  body += line(doc, 'أحمد السعداوي', ar, rr, y + baseOf(ar), { fill: ink, anchor: 'end' });
  body += label(doc, 'Abu Dhabi · UTC+4', rr, y + leadOf(ar) + 14 + baseOf(T.label), ink, { anchor: 'end', opacity: 0.75 }).svg;
  if (!wide) {
    const f = foot(y + leadOf(ar) + 14 + leadOf(T.label) + 40);
    body += f.svg; ticks.push(f.dekBase, f.btnFoot);
    H = f.bottom + 28;
  }

  doc.h = H;
  doc.add(sheet(doc, t, { x: 0, y: 0, w: W, h: H, fill: t.teal, ink, holes: true, hairs: wide ? [40, W * 0.62] : [40], ticks }), body);
  return doc;
}
