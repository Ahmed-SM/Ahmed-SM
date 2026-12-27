// The closing sheet: one call, held for the reader.
// On the site the held call is an email, and approving it opens a draft. Here the call is a line on a public
// ledger, and it is real: approving opens an issue whose title is the call, a workflow decides it against written
// rules (src/live/decide.mjs, rules.json), and the ledger under this sheet is drawn again with the line.
// An image cannot hold a link, so the two keys are images of their own, laid on the desk under the sheet.
import { readFileSync } from 'node:fs';
import { Doc, r, hair } from '../lib/svg.mjs';
import { T, para, line, measure, baseOf, leadOf, capOf, glyphs, up, fitSize } from '../lib/type.mjs';
import { sheet, Col, label } from '../lib/paper.mjs';
import { Timeline } from '../lib/timeline.mjs';
import { SCR as C, THEMES, REPO } from '../lib/tokens.mjs';
import * as U from '../lib/screen.mjs';
import { pen } from '../lib/pen.mjs';
import { TIER_NOTES } from '../lib/site.mjs';
import { two, linked } from '../readme.mjs';

export const RULES = JSON.parse(readFileSync(new URL('../live/rules.json', import.meta.url), 'utf8'));
export const LINKEDIN = 'https://www.linkedin.com/in/ahmed-saadawi';
const BODY = 'Leave the title as it is: the title is the call you are approving.\n\nSubmit this issue and the gate decides it against its written rules, writes your line on the ledger at the foot of the profile, answers here and closes the issue. This text is never read.';
export const APPROVE = `https://github.com/${REPO}/issues/new?title=${encodeURIComponent(RULES.title)}&body=${encodeURIComponent(BODY)}`;

const HEAD = 'One Call Is Waiting for Your Approval.';
const CALL = [
  ['call', RULES.call.tool],
  ['line', 'your GitHub login and the date'],
  ['tier', `R${RULES.call.tier} · ${TIER_NOTES[RULES.call.tier]}: a public line`],
  ['needs', 'a named person’s approval of this exact call'],
];
const REASON = 'Nothing is written until you approve it. Approving opens an issue in your own name; its title is the call.';
const ABOUT = 'Senior Software Engineer in Abu Dhabi. Agentic AI systems and cloud architecture.';
const WHERE = [['GitHub', 'github.com/ahmed-sm'], ['LinkedIn', 'linkedin.com/in/ahmed-saadawi'], ['Place', 'Abu Dhabi, UAE']];
const RING = 'AHMED ELSAADAWI ✦ AGENTIC AI SYSTEMS ✦ CLOUD ARCHITECTURE ✦';

export const alt = `Contact. ${HEAD} Held: the call ${RULES.call.tool} would write your GitHub login and the date on a public ledger on this page. Tier R${RULES.call.tier}, ${TIER_NOTES[RULES.call.tier]}. It needs a named person’s approval of this exact call. Verdict: hold. ${REASON} The two keys are under this sheet. `
  + `A seal reads: Ahmed Elsaadawi, agentic AI systems, cloud architecture. ${ABOUT} GitHub: github.com/ahmed-sm. LinkedIn: linkedin.com/in/ahmed-saadawi. Place: Abu Dhabi, UAE. © 2026 Ahmed Elsaadawi. Layout after exe.dev.`;

/* the held call, on a screen. Nothing on it plays: it waits, and its light says so */
function held(doc, x, y, w) {
  const tl = new Timeline(doc, 70), scr = new U.Scr(doc, { x, y, w, tab: 'Held', meta: 'waiting for you', dot: true, replay: false });
  scr.add((px, py, pw) => U.readout(doc, CALL, px, py, pw));
  scr.gap(14);
  const v = U.verdict(doc, 'hold'), why = (yy) => para(doc, REASON, U.S.reason, { x: scr.x + v.w + 12, y: yy, width: scr.w - v.w - 12, fill: C.text }), vh = Math.max(46, why(0).height);
  scr.put(`<g transform="translate(${r(scr.x + v.w / 2)} ${r(scr.y + vh / 2)})">${v.svg}</g>` + why(scr.y + (vh - why(0).height) / 2).svg);
  scr.gap(vh);
  scr.term();
  // the words leave room for the arrow at the line's end
  const base = scr.label(['The two keys are under this sheet', 'The two keys are below', 'Two keys below'].find((words, i, all) => 16 + measure(words, U.S.label) + 18 <= scr.w || i === all.length - 1));
  // an arrow down, at the line's end
  scr.put(`<path d="M${r(scr.x + scr.w - 5)} ${r(base - 9)}v9" stroke="${C.hold}" stroke-width=".75"/><path d="M${r(scr.x + scr.w - 5)} ${r(base + 3)}l-3.5-6h7z" fill="${C.hold}"/>`);
  const out = scr.close(), [dx, dy] = out.dot;
  out.svg += `<circle class="${tl.blink(1.6, 0.25)}" cx="${r(dx)}" cy="${r(dy)}" r="3" fill="${C.hold}"/>`;
  return out;
}

/* the seal: two rings, the mark at their heart, and his name and trade set round between them. The words turn, a
   hair at a time: once round in seventy seconds, as on the site */
function seal(doc, cx, cy, size, ink) {
  const k = size / 200, st = { face: 'mono', wght: 500, size: 12.4, lh: 1 }, g = glyphs(doc, RING, st), n = g.list.length, R = 76;
  let ring = '';
  g.list.forEach((gl, i) => {
    if (!gl.href) return;
    const a = ((i + 0.5) / n) * 360 - 90;                        // the first letter at nine o'clock, reading clockwise over the top
    ring += `<use href="#${gl.href}" transform="rotate(${r(a, 2)}) translate(${r(-(measure('0', st)) / 2)} ${-R}) scale(${r(g.k, 5)})"/>`;
  });
  const spin = doc.def('seal-spin', (id) => { doc.style(`.${id}{animation:${id} 70s steps(560) infinite}@keyframes ${id}{to{transform:rotate(360deg)}}`); return ''; });
  return `<g transform="translate(${r(cx)} ${r(cy)}) scale(${r(k, 4)})"><circle r="97" stroke="${ink}" stroke-width=".8"/><circle r="60" stroke="${ink}" stroke-width=".8"/>`
    + `<g class="${spin}" fill="${ink}">${ring}</g>`
    + `<g transform="translate(-38 -38) scale(.76)"><g stroke="${ink}" stroke-width="7"><path d="M14.64 14.64H85.36V85.36H14.64Z"/><path d="M50 0 100 50 50 100 0 50Z"/></g><circle cx="50" cy="50" r="8.5" fill="${ink}"/></g></g>`;
}

export function render({ W, t, wide }) {
  const doc = new Doc(W, 10), ink = t.cream, sw = wide ? W : W - 4, split = wide ? sw * 0.62 : sw, tx = wide ? 74 : 60;
  const col = new Col(doc, t, { x: tx, y: wide ? 30 : 28, w: wide ? split - tx - 40 : sw - tx - 26, ink });
  col.label('Contact', { opacity: 0.75 });
  col.gap(30);
  // the heading, as large as lets "One Call Is Waiting" stand on one line
  const size = fitSize(['One Call Is Waiting'], (px) => T.display(px, { lh: 0.98, track: -0.025 }), col.w * 0.985, 30, 50.8);
  col.head(HEAD, size, { lh: 0.98, track: -0.025 });
  col.gap(40);
  const scr = wide ? held(doc, col.x, col.y, Math.min(560, col.w)) : held(doc, 34, col.y, W - 34);   // on a phone it clears the punched holes
  col.gap(scr.h);

  /* the seal, who he is, where to find him */
  const side = new Col(doc, t, wide ? { x: split + 34, y: 36, w: sw - split - 34 - 46, ink } : { x: tx, y: col.y + 44, w: col.w, ink });
  const S = 132;
  side.put(seal(doc, side.x + S / 2, side.y + S / 2, S, ink)); side.gap(S);
  side.gap(28); side.text(ABOUT, T.serif(16.48, { lh: 1.4 }), { ch: 30 });
  side.gap(28);
  // as large as lets the longest of them stand on one line
  const fit = Math.min(16, Math.floor((16 * side.w / Math.max(...WHERE.map(([, v]) => measure(v, T.serif(16))))) * 10) / 10);
  WHERE.forEach(([k, v], i) => {
    if (i) side.gap(12);
    side.label(k, { rule: false, opacity: 0.65 });
    side.gap(2); side.text(v, T.serif(fit, { lh: 1.42 }));
  });

  /* the foot of the sheet */
  const fy = Math.max(col.y, side.y) + 48, base = fy + baseOf(T.label), foot = (text, x, anchor) => label(doc, text, x, base, ink, { anchor, opacity: 0.8 }).svg;
  let feet = '', bottom;
  if (wide) {
    feet = foot('© 2026 Ahmed Elsaadawi', col.x) + foot('Layout after exe.dev', col.x + col.w, 'end') + foot('No script runs here', side.x);
    bottom = fy + leadOf(T.label) + 48;
  } else {
    ['© 2026 Ahmed Elsaadawi', 'Layout after exe.dev', 'No script runs here'].forEach((text, i) => { feet += label(doc, text, col.x, base + i * (leadOf(T.label) + 10), ink, { opacity: 0.8 }).svg; });
    bottom = fy + 3 * leadOf(T.label) + 20 + 44;
  }
  doc.h = Math.ceil(bottom) + 2;
  doc.add(sheet(doc, t, { x: 0, y: 0, w: sw, h: bottom, fill: t.oxide, ink, holes: true, hairs: wide ? [40, split] : [40], ticks: [...col.ticks, base] }), col.svg, scr.svg, side.svg, feet);
  return doc;
}

/* ================= the keys, on the desk under the sheet ================= */
const KEY = T.typew(14.72), KH = 46;
// the one that approves: an instrument key, its light waiting
function approveKey(t) {
  const text = 'Approve this exact call', tw = measure(text, KEY), w = 18 + 16 + tw + 14 + 22 + 18, doc = new Doc(w + 10, KH + 8), tl = new Timeline(doc, 4);
  let s = `<rect x=".5" y="4.5" width="${r(w - 1)}" height="${KH - 1}" fill="${C.bg}" stroke="${C.saffron}"/>`;
  s += `<circle class="${tl.blink(1.6, 0.25)}" cx="21" cy="${4 + KH / 2}" r="3.2" fill="${C.hold}"/>`;
  s += line(doc, text, KEY, 34, 4 + KH / 2 + capOf(KEY) / 2, { fill: C.text });
  const ax = 34 + tw + 14, ay = 4 + KH / 2;
  s += `<path d="M${r(ax)} ${ay}h18" stroke="${C.saffron}" stroke-width=".9"/><path d="M${r(ax + 22)} ${ay}l-7-4v8z" fill="${C.saffron}"/>`;
  doc.add(s);
  return doc;
}
// the others: words on the desk with the stroke of a pen under them, as the rail's are
function penKey(text, t, arrow) {
  const st = { face: 'serif', wght: 380, size: 17.6, lh: 1.25 }, tw = measure(text, st), s = pen(text, tw), x = 16, top = 4 + (KH - leadOf(st)) / 2 - 1;
  const doc = new Doc(Math.ceil(x + tw + (arrow ? 18 : 0) + 14), KH + 8);
  let out = line(doc, text, st, x, top + baseOf(st), { fill: t.ink }) + `<path transform="translate(${r(x - s.before)} ${r(top + leadOf(st) - 2)})" d="${s.d}" fill="${t.ink}"/>`;
  if (arrow) out += `<g transform="translate(${r(x + tw + 5)} ${r(top + baseOf(st) - capOf(st) - 1)})" stroke="${t.ink}" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"><path d="M1.5 9.5l7-7"/><path d="M3 2.5h5.5V8"/></g>`;
  doc.add(out);
  return doc;
}
export const keys = {
  id: '15-keys',
  plain() { return `[Approve this exact call](${APPROVE}) · [LinkedIn](${LINKEDIN}) · [Back to the top](#top)`; },
  files() {
    const out = {};
    for (const theme of ['light', 'dark']) {
      const t = THEMES[theme];
      out[`15-key-approve-${theme}.svg`] = String(approveKey(t));
      out[`15-key-linkedin-${theme}.svg`] = String(penKey('LinkedIn', t, true));
      out[`15-key-top-${theme}.svg`] = String(penKey('Back to the top', t, false));
    }
    return out;
  },
  html(url, sizes) {
    const key = (name, href, text) => linked(href, two(url(`15-key-${name}-light.svg`), url(`15-key-${name}-dark.svg`), text, sizes[`15-key-${name}-light.svg`]));
    return `<p>${key('approve', APPROVE, 'Approve this exact call: opens a pre-filled issue')}${key('linkedin', LINKEDIN, 'LinkedIn')}${key('top', '#top', 'Back to the top')}</p>`;
  },
};
