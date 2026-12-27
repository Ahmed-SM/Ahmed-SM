// The audit ledger, as slips you can open.
// On the site, choosing a ledger line runs the decision again on the inputs the ledger kept. A README has no
// script, but it has <details>: each line of the ledger is a slip of paper in a <summary>, and opening it shows
// that one decision being made again. The slip on the left of each replay lists the inputs exactly as the ledger
// kept them; the screen beside it is the site's own decide function run on them when the image was drawn. The build
// stops if a replay gives a different verdict (src/lib/site.mjs).
import { Doc, r, hair } from '../lib/svg.mjs';
import { T, para, line, measure, baseOf, leadOf, capOf } from '../lib/type.mjs';
import { grain, label } from '../lib/paper.mjs';
import { SCR, THEMES, WIDE } from '../lib/tokens.mjs';
import * as U from '../lib/screen.mjs';
import { gateStory, TIER_NOTES } from '../lib/site.mjs';
import { gate } from './mandate.mjs';
import { pictures, two, drawn, NONE } from '../readme.mjs';

// a verdict's ink on paper: by day the desk's own inks, by night the screen's
const INK = { light: { allow: '#114B47', modify: '#1E2A45', hold: '#8A5A06', block: '#A33A26' }, dark: { allow: SCR.allow, modify: SCR.modify, hold: SCR.hold, block: SCR.block } };
const MONO = T.mono(12, { lh: 1.7 }), HEAVY = { face: 'mono', wght: 600, size: 11.2, lh: 1, track: 0.14, upper: true };
const tag = (n) => `#${String(n).padStart(4, '0')}`;

// a slip of paper with a perforated edge
function slipPaper(doc, t, x, y, w, h) {
  let dots = '';
  for (let yy = y + 5; yy < y + h - 3; yy += 4.2) dots += `M${r(x + 10)} ${r(yy)}v1.6`;
  const d = `M${r(x)} ${r(y)}h${r(w)}v${r(h)}h${r(-w)}z`;
  return `<path d="${d}" fill="${t.sheet}"${t.edge ? ` stroke="${t.ink}" stroke-opacity="${t.edge}" stroke-width=".5"` : ''}/><path d="${d}" fill="url(#${grain(doc, t)})"/>`
    + `<path d="${dots}" stroke="${t.ink}" stroke-opacity=".5" stroke-linecap="round"/>`;
}
function stampBox(doc, text, x, base, colour) {
  const w = measure(text, HEAVY);
  return { svg: `<rect x="${r(x)}" y="${r(base - capOf(HEAVY) - 6)}" width="${r(w + 14)}" height="${r(capOf(HEAVY) + 12)}" stroke="${colour}" stroke-width=".75"/>` + line(doc, text, HEAVY, x + 7 + 0.7, base, { fill: colour }), w: w + 14 };
}

/* the slip in a <summary>: one line of the ledger */
export function slip(e, t) {
  const W = 300, H = 62, doc = new Doc(W, H), ink = t.ink, tone = INK[t.name][e.verdict];
  let s = slipPaper(doc, t, 0.5, 3, W - 1, H - 6);
  s += line(doc, tag(e.n), up500(), 22, 24, { fill: ink, opacity: 0.62 });
  s += stampBox(doc, e.verdict, 22 + measure(tag(e.n), up500()) + 12, 24, tone).svg;
  s += line(doc, `R${e.call.tier}`, up500(), W - 40, 24, { fill: ink, opacity: 0.62, anchor: 'end' });
  s += `<g transform="translate(${W - 32} 11)" stroke="${ink}" stroke-opacity=".7" stroke-linecap="round" stroke-linejoin="round"><path d="M3.6 9a5.4 5.4 0 1 0 1.7-4"/><path d="M3.2 3v3.5h3.5"/></g>`;
  s += line(doc, e.call.line, T.mono(11.6, { lh: 1 }), 22, 46, { fill: ink });
  doc.add(s);
  return doc;
}
function up500() { return { face: 'mono', wght: 500, size: 12, lh: 1 }; }

/* what the ledger kept for a line: the call, and the context it was decided in */
function kept(e) {
  const c = e.call, rows = [['call', c.tool], ['tier', `R${c.tier} · ${TIER_NOTES[c.tier]}`]];
  if (c.amount != null) rows.push(['amount', String(c.amount)]);
  rows.push(['judge', `${c.serves.toFixed(2)} that it serves the request`]);
  rows.push(['from', Object.entries(c.from).map(([k, v]) => `${k}: ${v}`).join(' · ')]);
  if (c.exposes) rows.push(['exposes', c.exposes]);
  rows.push(['had read', e.ctx.read.length ? e.ctx.read.join(', ') : 'nothing yet']);
  const a = e.ctx.approvals[c.id];
  rows.push(['approval', a ? `${a.granted ? 'granted' : 'denied'} by ${a.by}, ${a.at}` : 'none']);
  return rows;
}

/* an opened slip: the kept inputs on paper, and the decision made again on the screen */
export function replay(n) {
  const alt = (e) => `Ledger line ${tag(e.n)} replayed: ${e.call.line}, tier R${e.call.tier}. The same inputs give the same verdict: ${e.verdict}. ${e.d.why}`;
  return {
    alt: alt(gateStory()[n - 1]),
    render({ W, t, wide }) {
      const doc = new Doc(W, 10), ink = t.ink, e = gateStory()[n - 1], tone = INK[t.name][e.verdict];
      const pw = wide ? 404 : W - 4, px = 0, py = wide ? 30 : 6, tx = px + 24, tw = pw - 24 - 18;
      let y = py + 18, s = '';
      s += label(doc, `Ledger line ${tag(e.n)}`, tx, y + baseOf(T.label), ink, { rule: true, opacity: 0.7 }).svg; y += leadOf(T.label) + 12;
      const rows = kept(e), kw = Math.max(...rows.map(([k]) => measure(k, MONO)));
      for (const [k, v] of rows) {
        const p = para(doc, v, MONO, { x: tx + kw + 16, y, width: tw - kw - 16, fill: ink, wrap: 'greedy' });
        s += line(doc, k, MONO, tx, y + baseOf(MONO), { fill: ink, opacity: 0.6 }) + p.svg; y = p.bottom;
      }
      y += 10; s += hair(tx, y, tx + tw, y, ink, { opacity: 0.35 }); y += 12;
      const fn = para(doc, [{ t: 'decide(call, context)', st: MONO }, { t: ' → ', st: MONO, dim: 0.6 }], MONO, { x: tx, y, width: tw, fill: ink });
      const st = stampBox(doc, e.verdict, tx + fn.width + 4, fn.firstBase, tone);
      s += fn.svg + st.svg; y = fn.bottom + 8;
      const same = para(doc, 'Decided again on these inputs when this image was drawn: the same verdict.', { face: 'type', size: 12.8, lh: 1.5 }, { x: tx, y, width: tw, fill: ink });
      s += `<g opacity=".78">${same.svg}</g>`; y = same.bottom + 16;
      const ph = y - py + (wide ? 0 : 24), sx = wide ? W / 2 : 22, sy = wide ? 0 : py + ph - 22, g = gate(doc, sx, sy, W - sx, { replay: n });   // under the screen's edge, a margin of paper
      doc.h = Math.ceil(Math.max(py + ph, sy + g.h) + 6);
      doc.add(slipPaper(doc, t, px + 0.5, py, pw - 1, ph), s, g.svg);
      return doc;
    },
  };
}

/* the heading over the slips */
export function heading({ W, t, wide }) {
  const doc = new Doc(W, 34);
  doc.add(label(doc, 'Audit ledger · open a slip to replay it', wide ? 74 : 22, 22, t.ink, { rule: true, opacity: 0.7 }).svg);
  return doc;
}

export const block = {
  id: '05-ledger',
  files() {
    const out = drawn('05-ledger', heading), ledger = gateStory();
    for (const e of ledger) {
      for (const theme of ['light', 'dark']) out[`05-slip-${e.n}-${theme}.svg`] = String(slip(e, THEMES[theme]));
      Object.assign(out, drawn(`05-replay-${e.n}`, (v) => replay(e.n).render(v)));
    }
    return out;
  },
  title: 'The audit ledger of the story above',
  plain() { return gateStory().map((e) => `- ${tag(e.n)} ${e.verdict}: ${e.call.line}, R${e.call.tier}. ${e.d.why}`).join('\n'); },
  html(url, sizes) {
    const ledger = gateStory();
    const head = `<p>${pictures((v) => url(`05-ledger-${v}.svg`), 'Audit ledger: open a slip to replay it.', url(NONE.name))}</p>`;
    return head + '\n' + ledger.map((e) => {
      const name = `05-slip-${e.n}`, sum = two(url(`${name}-light.svg`), url(`${name}-dark.svg`), `${tag(e.n)} ${e.verdict}: ${e.call.line}, R${e.call.tier}. Open to replay it.`, sizes[`${name}-light.svg`], 'middle');
      return `<details><summary>${sum}</summary><p>${pictures((v) => url(`05-replay-${e.n}-${v}.svg`), replay(e.n).alt, url(NONE.name))}</p></details>`;
    }).join('\n');
  },
};
