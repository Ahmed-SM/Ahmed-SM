// The ledger under the closing sheet: the last few approvals, as the gate decided them.
// This picture is the one part of the page that other people write on. It is drawn from src/live/ledger.jsonl by
// the ledger workflow each time an approval is decided, and kept on the `live` branch, where the README looks for
// it. What it shows of a visitor is a GitHub login the workflow has checked letter by letter, set as outlines like
// every other word here: nothing a visitor types reaches this file as text.
import { Doc, r } from '../lib/svg.mjs';
import { line, measure, baseOf, leadOf, para } from '../lib/type.mjs';
import { label } from '../lib/paper.mjs';
import { SCR as C } from '../lib/tokens.mjs';
import * as U from '../lib/screen.mjs';
import { LOGIN, tag } from '../live/decide.mjs';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const day = (at) => { const d = new Date(at); return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };
const NOTE = 'This ledger is live. A workflow decides each approval against written rules, writes the line and draws this picture again. GitHub keeps a picture for about five minutes.';

// a login cut to the width it has, with an ellipsis where it is cut
function fitted(text, st, width) {
  if (measure(text, st) <= width) return text;
  let s = text;
  while (s.length > 1 && measure(`${s}…`, st) > width) s = s.slice(0, -1);
  return `${s}…`;
}

// what the ledger says of itself, for the picture's alternative text
export function said(entries, rules) {
  const shown = entries.filter((e) => e.verdict === 'allow' && !e.redacted && LOGIN.test(e.login || '')).slice(-rules.shown).reverse();
  if (!shown.length) return 'The approvals ledger, live: no approvals yet. The first will be #0001.';
  return `The approvals ledger, live, newest first: ${shown.map((e) => `${tag(e.n)} allow, ${e.login}, ${day(e.at)}`).join('; ')}.`;
}
export const alt = 'The approvals ledger, live: the last five approvals the gate allowed, each with its number, the approver’s GitHub login and the date. It is drawn again each time an approval is decided.';

export function draw({ W, t, wide }, entries, rules) {
  const doc = new Doc(W, 10), x = wide ? 74 : 0, w = wide ? 450 : W, y = 34, st = U.S.ledger;
  const allowed = entries.filter((e) => e.verdict === 'allow' && !e.redacted && LOGIN.test(e.login || '')), shown = allowed.slice(-rules.shown).reverse();
  const count = (v) => entries.filter((e) => e.verdict === v).length;
  const scr = new U.Scr(doc, { x, y, w, tab: 'Ledger', meta: allowed.length ? `${allowed.length} approval${allowed.length === 1 ? '' : 's'}` : 'no approvals yet', dot: true, replay: false });
  scr.label('Approved, newest first', (xr, base) => line(doc, `rules v${rules.version}`, U.S.small, xr, base, { fill: C.dim, anchor: 'end' }), measure(`rules v${rules.version}`, U.S.small));
  scr.gap(8);
  const top = scr.y, two = scr.w < 360, rowH = (two ? 2 : 1) * leadOf(st) + (two ? 4 : 2);
  shown.forEach((e, i) => {
    const yy = top + i * rowH, base = yy + 1 + baseOf(st), date = day(e.at), dw = measure(date, st), nx = scr.x + 51.6, lx = two ? nx : nx + 59.8 + 10;
    const room = two ? scr.w - 51.6 : scr.x + scr.w - dw - 12 - lx;
    scr.put(line(doc, tag(e.n), st, scr.x, base, { fill: C.dim }) + line(doc, 'allow', st, nx, base, { fill: C.allow })
      + line(doc, fitted(e.login, st, room), st, lx, base + (two ? leadOf(st) : 0), { fill: C.text }) + line(doc, date, st, scr.x + scr.w, base, { fill: C.dim, anchor: 'end' }));
  });
  if (!shown.length) scr.put(para(doc, `No approvals yet. The first will be ${tag(entries.length + 1)}.`, st, { x: scr.x, y: top + 1, width: scr.w, fill: C.dim, wrap: 'greedy' }).svg);
  scr.y = top + Math.max(shown.length, two ? 1 : 2) * rowH;
  scr.term();
  // the tally: on one line if it fits, else on two, broken between two counts and never on a dot
  const counts = [['decided', entries.length, C.text], ...['allow', 'modify', 'hold', 'block'].map((v) => [v, count(v), C[v]])];
  const row = (list, yy) => para(doc, list.flatMap(([name, n, ink], i) => [{ t: `${i ? ' · ' : ''}${name} `, fill: C.dim }, { t: String(n), fill: ink }]), U.S.stat, { x: scr.x, y: yy, width: scr.w, fill: C.text, wrap: 'greedy' });
  let tally = row(counts, scr.y);
  if (tally.lines > 1) { const a = row(counts.slice(0, 3), scr.y), b = row(counts.slice(3), a.bottom); tally = { svg: a.svg + b.svg, height: b.bottom - scr.y }; }
  scr.put(tally.svg); scr.gap(tally.height);
  const out = scr.close(), [dx, dy] = out.dot;
  out.svg += `<circle cx="${r(dx)}" cy="${r(dy)}" r="3" fill="${C.allow}"/>`;
  const head = label(doc, 'The ledger · live', wide ? 74 : 22, 20, t.ink, { rule: true, opacity: 0.7 }).svg;
  const nx = wide ? x + w + 24 : 22, n = U.note(doc, NOTE, nx, wide ? y + 46 : y + out.h + 12, wide ? W - nx : W - 30, t.ink);
  doc.h = Math.ceil(Math.max(y + out.h, wide ? y + 46 + n.h : y + out.h + 12 + n.h) + 4);
  doc.add(head, out.svg, n.svg);
  return doc;
}
