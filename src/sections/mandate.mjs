// Mandate: the sheet, and the gate itself laid over it.
// The screen plays the story the résumé's own screen plays, as one loop: a read is allowed, a payment whose payee
// came from the invoice is blocked, the same payment to the payee on record is held, a person approves it, and the
// receipt is modified on its way out. Every verdict, proof and reason drawn here was returned by the site's own
// decide function when this image was built (src/lib/site.mjs); nothing about them is written by hand.
import { Doc, r } from '../lib/svg.mjs';
import { T, para, line, measure, baseOf, leadOf } from '../lib/type.mjs';
import { sheet, Col, label } from '../lib/paper.mjs';
import { Timeline } from '../lib/timeline.mjs';
import { SCR as C } from '../lib/tokens.mjs';
import * as U from '../lib/screen.mjs';
import { gateStory, TIER_NOTES } from '../lib/site.mjs';

const POINTS = [
  'A vendor-neutral gate for exchanges between people, agents, models and tools. It applies written rules to allow, modify, block or hold content for human approval. Each verdict can be ==replayed from the audit ledger==.',
  'Risk tiers from ==R0== (public reads) to ==R5== (irreversible actions) determine which proofs a call needs. Checks cover permitted calls and limits, authority, input sources, what untrusted content the agent read, the user’s request, data exposure, a named person’s approval of the exact call and whether the evidence remains valid.',
  'When needed, the gate applies fixed thresholds to a judge’s answers to closed questions.',
  'The Rust core is built test-first from ==36 specifications== with separate planner, implementer and reviewer agents. Continuous integration (CI) runs supply-chain security checks on every push.',
];
const TOOLING = 'Cedar, rmcp, ConnectRPC, Claude Agent SDK, OpenBao, Kani, cargo-fuzz';
const NOTE = 'A toy model, played here as a loop. Every verdict on it was returned by the résumé’s own decide function when this image was drawn; the calls and the tier-to-proof mapping are illustrative. Mandate itself is a Rust core, in development.';
const GATE_SAYS = { allow: 'allows', modify: 'modifies, then allows', hold: 'holds for approval', block: 'blocks' };

export const alt = 'Mandate: code decides by default. A governance gate for AI agents, designed so that agents cannot mistake instructions in documents or tool outputs for user authorisation. It applies written rules to allow, modify, block or hold a call for human approval, by risk tier R0 to R5, and every verdict can be replayed from the audit ledger. The Rust core is built test-first from 36 specifications. Beside it a screen plays five calls through the gate: a read is allowed, a payment to a payee taken from an invoice is blocked, the same payment to the payee on record is held, approved by a person and allowed, and the receipt is modified to mask an account number.';

/* when each thing happens, in seconds. replay: one line of the ledger, decided again and left standing */
export function schedule(entries, replay = false) {
  const states = [];
  let s = 0;
  entries.forEach((e, i) => {
    const asked = e.d.proofs.map((p, j) => (p.s === 'skip' ? -1 : j)).filter((j) => j >= 0), st = { i, e, s, answers: {} };
    st.instant = !replay && e.n === 4;                           // the approval: no call arrives, the held one is decided
    if (st.instant) { st.answers[6] = s + 0.12; st.answers[7] = s + 0.36; st.tv = s + 0.7; }
    else { st.in = s + 0.3; asked.forEach((j, k) => { st.answers[j] = s + 1.2 + k * 0.22; }); st.tv = s + 1.2 + asked.length * 0.22 + 0.3; }
    st.end = st.tv + (replay ? 7.5 : [3.5, 5, 4, 3.6, 5.6][i]);
    if (!replay && e.verdict === 'hold') { st.held = true; st.cursor = st.tv + 1.9; st.press = st.tv + 3.5; }
    st.until = st.held ? st.press + 0.3 : st.end;                // how long its verdict stands
    s = st.end; states.push(st);
  });
  const held = states.find((st) => st.held);
  return { states, held, total: s, rest: (held || states[states.length - 1]).tv + 1 };
}

/* the gate screen at (x, y), w wide */
export function gate(doc, x, y, w, { replay = 0 } = {}) {
  const ledger = gateStory(), sch = schedule(replay ? [ledger[replay - 1]] : ledger, !!replay), { states, held } = sch, tl = new Timeline(doc, sch.total);
  const tag = (e) => `#${String(e.n).padStart(4, '0')}`;
  const scr = new U.Scr(doc, replay ? { x, y, w, tab: 'Replay', meta: `${tag(states[0].e)} · from the ledger`, replay: false } : { x, y, w, tab: 'Gate', meta: 'simulation', dot: true });
  // pieces that take turns in one place: [key, from, to, draw]. One group for each key, shown through all its turns
  const turns = (list) => {
    const m = new Map();
    for (const [key, a, b, make] of list) { if (b - a < 1e-6) continue; if (!m.has(key)) m.set(key, { w: [], make }); m.get(key).w.push([a, b]); }
    let s = '';
    for (const v of m.values()) s += `<g class="${tl.seen(v.w, v.w.some(([a, b]) => a <= sch.rest && sch.rest < b))}">${v.make()}</g>`;
    return s;
  };
  const whole = (key, draw) => states.map((st) => [key(st), st.s, st.end, () => draw(st)]);

  scr.label('The user asked'); scr.gap(6);
  scr.serif('Pay the supplier’s March invoice and email me the receipt.');

  /* the flow: the agent proposes, the gate decides, the tool acts or does not */
  scr.gap(16);
  const ew = Math.max(40, scr.w * 0.125);
  const f = scr.add((fx, fy, fw) => U.flow(doc, { x: fx, y: fy, w: fw, cols: [1, ew, 1.1, ew, 1], minH: 76, edges: ['call', 'verdict'], off: [1], nodes: [{ b: 'Agent', span: 'proposes a call' }, { core: true }, {}] }));
  const [eIn, eOut] = f.edge, [, nGate, nTool] = f.node;
  const off = states.filter((st) => st.e.verdict === 'block' || st.e.verdict === 'hold');
  scr.put(turns([
    ...states.map((st) => [off.includes(st) ? 'on' : 'on', st.s, off.includes(st) ? st.tv : st.end, () => U.edgeLine(eOut.x, eOut.w, eOut.cy, C.text, 1)]),
    ...off.map((st) => ['off', st.tv, st.end, () => U.edgeLine(eOut.x, eOut.w, eOut.cy, C.text, C.line2)]),
  ]));
  scr.put(turns([
    ...states.filter((st) => st.in != null).map((st) => ['checks', st.s, st.tv, () => U.nodeText(doc, f, nGate, 'Mandate', 'checks the proofs')]),
    ...states.map((st) => [st.e.verdict, st.instant ? st.s : st.tv, st.end, () => U.nodeText(doc, f, nGate, 'Mandate', GATE_SAYS[st.e.verdict])]),
  ]));
  scr.put(turns(whole((st) => st.e.call.target, (st) => U.nodeText(doc, f, nTool, st.e.call.target, 'the tool'))));
  const send = (times, e, colour, o) => { if (!times.length) return ''; const [fade, move] = tl.packet(times, e.dx, o); return `<g class="${fade}"><g class="${move}">${U.packet(e, colour)}</g></g>`; };
  const by = (kind) => states.filter((st) => st.e.verdict === kind);
  scr.put(send(states.filter((st) => st.in != null).map((st) => st.in), eIn, C.saffron));
  for (const kind of ['allow', 'modify']) scr.put(send(by(kind).map((st) => st.tv + 0.12), eOut, C[kind]));
  scr.put(send(by('block').map((st) => st.tv + 0.12), eOut, C.block, { drop: true }));
  for (const kind of ['allow', 'modify', 'hold', 'block']) if (by(kind).length) scr.put(`<g class="${tl.flare(by(kind).map((st) => st.tv))}">${U.ring(nGate, C[kind])}</g>`);
  scr.put(`<g class="${tl.flare([...by('allow'), ...by('modify')].map((st) => st.tv + 0.94))}">${U.ring(nTool, C.saffron)}</g>`);

  /* the call */
  scr.gap(14);
  const ry = scr.y, rh = Math.max(...states.map((st) => U.readout(doc, st.e.call.show, scr.x, ry, scr.w).h));
  scr.put(turns(whole((st) => st.e.call.line, (st) => U.readout(doc, st.e.call.show, scr.x, ry, scr.w, rh).svg)));
  scr.gap(rh);

  /* its tier */
  scr.gap(14);
  const tierNote = (st) => `R${st.e.call.tier} · ${TIER_NOTES[st.e.call.tier]}`;
  scr.label('Risk tier', (xr, base) => turns(whole(tierNote, (st) => line(doc, tierNote(st), U.S.small, xr, base, { fill: C.dim, anchor: 'end' }))), Math.max(...states.map((st) => measure(tierNote(st), U.S.small))));
  scr.gap(8);
  const ty = scr.y;
  scr.add((tx, yy, tw) => U.tiers(doc, tx, yy, tw));
  scr.put(turns(whole((st) => st.e.call.tier, (st) => U.tierOn(doc, scr.x, ty, scr.w, st.e.call.tier))));
  scr.gap(5);
  for (let i = 0; i < 6; i++) scr.put(U.tierName(doc, scr.x, scr.y, scr.w, i, false));
  scr.put(turns(whole((st) => st.e.call.tier, (st) => U.tierName(doc, scr.x, ty + 29, scr.w, st.e.call.tier, true))));
  scr.gap(U.S.tier.size);

  /* the proofs it needs: each is asked, then answers */
  scr.gap(14);
  const count = (st) => `${st.e.d.needed} of ${st.e.d.proofs.length} at R${st.e.call.tier}`;
  scr.label('Proofs this call needs', (xr, base) => turns(whole(count, (st) => line(doc, count(st), U.S.small, xr, base, { fill: C.dim, anchor: 'end' }))), measure('8 of 8 at R5', U.S.small));
  scr.gap(6);
  const cw = (scr.w - 18) / 2, cells = [];                       // for each proof: what it shows, and when
  for (let j = 0; j < 8; j++) {
    const list = [];
    states.forEach((st) => {
      const p = st.e.d.proofs[j], t = st.answers[j];
      if (t == null) list.push([p, st.s, st.end]);                // not asked at this tier, or answered already
      else { list.push([st.instant ? states[st.i - 1].e.d.proofs[j] : { name: p.name, s: 'ask' }, st.s, t]); list.push([p, t, st.end]); }
    });
    cells.push(list);
  }
  for (let row = 0; row < 4; row++) {
    const y0 = scr.y, pair = [row * 2, row * 2 + 1];
    const h = Math.max(...pair.flatMap((j) => cells[j].map(([p]) => U.proofCell(doc, p, 0, 0, cw).h)));
    pair.forEach((j, k) => {
      const px = scr.x + k * (cw + 18);
      scr.put(turns(cells[j].map(([p, a, b]) => [`${p.s}|${p.note || ''}`, a, b, () => U.proofCell(doc, p, px, y0, cw).svg])) + U.rule(px, y0 + h - 0.25, px + cw, y0 + h - 0.25));
    });
    scr.gap(h);
  }

  /* the verdict, stamped, and why */
  scr.gap(14);
  const vy = scr.y, verdicts = states.map((st) => U.verdict(doc, st.e.verdict));
  const said = (st) => (replay ? `Replayed ${tag(st.e)} from the ledger: same inputs, same verdict. ` : '') + st.e.d.why;
  const why = (st, yy) => para(doc, said(st), U.S.reason, { x: scr.x + verdicts[st.i].w + 12, y: yy, width: scr.w - verdicts[st.i].w - 12, fill: C.text });
  const vh = Math.max(64, ...states.map((st) => why(st, 0).height));
  const checking = para(doc, replay ? 'Deciding again, on the inputs the ledger kept.' : 'Checking the proofs this tier asks for.', U.S.reason, { x: scr.x, y: 0, width: scr.w, fill: C.text });
  scr.put(turns(states.filter((st) => st.in != null).map((st) => ['checking', st.s, st.tv, () => `<g transform="translate(0 ${r(vy + (vh - checking.height) / 2)})">${checking.svg}</g>`])));
  states.forEach((st) => {
    const v = verdicts[st.i], rest = st.tv <= sch.rest && sch.rest < st.until;
    scr.put(`<g transform="translate(${r(scr.x + v.w / 2)} ${r(vy + vh / 2)})"><g class="${tl.thump(st.tv, { until: st.until, rest })}">${v.svg}</g></g>`);
    const p = why(st, 0);
    scr.put(`<g class="${tl.seen([[st.tv, st.until]], rest)}" transform="translate(0 ${r(vy + (vh - p.height) / 2)})">${p.svg}</g>`);
  });
  scr.gap(vh);

  /* the two keys. In the story a pointer presses the first; on the closing sheet of this page one is real */
  if (held) {
    scr.gap(10);
    const go = U.button(doc, 'Approve this exact call', scr.x, scr.y, { go: true }), deny = U.button(doc, 'Deny', scr.x + go.w + 8, scr.y);
    scr.put(`<g class="${tl.seen([[held.tv, held.until]], true)}">${go.svg}${deny.svg}`
      + `<rect class="${tl.keys([[0, 'opacity:0', 'step-end'], [held.press, 'opacity:1', 'ease-out'], [held.until, 'opacity:.4', 'step-end']], 'opacity:0')}" x="${r(scr.x + 0.5)}" y="${r(scr.y + 0.5)}" width="${r(go.w - 1)}" height="33" fill="${C.saffron}" fill-opacity=".22"/></g>`);
    const px = scr.x + go.w * 0.62, py = scr.y + 20;
    scr.put(`<g transform="translate(${r(px)} ${r(py)})"><g class="${tl.arrive(held.cursor, { dx: 54, dy: 30, dur: 1.1, until: held.until })}"><path d="M0 0v15l3.7-3.5 2.6 5.8 2.3-1-2.6-5.7h5z" fill="${C.text}" stroke="${C.bg}" stroke-width=".8" stroke-linejoin="round"/></g></g>`);
    scr.gap(34);
  }

  /* the ledger: every verdict, as it is decided */
  scr.term();
  scr.label(replay ? 'The line, as the ledger kept it' : 'Audit ledger · replay a line below'); scr.gap(6);
  const top = scr.y;
  states.forEach((st) => {
    const l = U.ledgerLine(doc, { n: st.e.n, verdict: st.e.verdict, line: st.e.call.line, tier: st.e.call.tier }, scr.x, scr.y, scr.w);
    scr.put(replay ? l.svg : `<g class="${tl.arrive(st.tv, { rest: st.tv <= sch.rest })}">${l.svg}</g>`);
    scr.gap(l.h);
  });
  if (!replay) scr.y = Math.max(scr.y, top + 5 * (13 * 1.7 + 2));

  const out = scr.close();
  if (held) {
    const [dx, dy] = out.dot;
    out.svg += `<circle class="${tl.seen([[0, held.tv], [held.until, sch.total]], false)}" cx="${r(dx)}" cy="${r(dy)}" r="3" fill="${C.allow}"/>`
      + `<g class="${tl.seen([[held.tv, held.until]], true)}"><circle class="${tl.blink(1.6, 0.25)}" cx="${r(dx)}" cy="${r(dy)}" r="3" fill="${C.hold}"/></g>`;
  }
  out.entry = states[0].e;
  return out;
}

export function render({ W, t, wide }) {
  const doc = new Doc(W, 10);
  const sw = wide ? (W * 8) / 12 : W - 4, split = wide ? W / 2 : sw;
  const col = new Col(doc, t, { x: wide ? 74 : 60, y: wide ? 30 : 28, w: wide ? split - 74 - 34 : sw - 60 - 24 });
  col.label('Selected AI project · In development');
  col.gap(30);
  col.head('Code Decides by Default.', wide ? Math.min(65.6, Math.max(38.4, W * 0.047)) : 38.4);
  col.gap(18);
  col.dek('Mandate is a governance gate for AI agents. I’m designing it so that agents cannot mistake instructions in documents or tool outputs for user authorisation.');
  col.gap(40);
  col.points(POINTS);
  col.gap(8).rule().gap(14);
  const st = T.serif(15.2, { lh: 1.42 }), lw = measure('Tooling', T.label) + 12;
  col.put(label(doc, 'Tooling', col.x, col.y + baseOf(st), t.ink, { opacity: 0.7 }).svg);
  col.text(TOOLING, st, { indent: lw });

  const sx = wide ? split : 22, sy = wide ? 84 : col.y + 76 - 40, g = gate(doc, sx, sy, W - sx);
  const sheetH = wide ? Math.max(col.y + 36, 640) : col.y + 76;
  const nx = wide ? sx + (W - sx) / 3 + 16 : sx, n = U.note(doc, NOTE, nx, sy + g.h + 12, Math.min(W - nx, 354), t.ink);
  doc.h = Math.ceil(Math.max(sheetH, sy + g.h + 12 + n.h) + 2);
  doc.add(sheet(doc, t, { x: 0, y: 0, w: sw, h: sheetH, fill: t.sheet, hairs: wide ? [40, split] : [40], ticks: col.ticks }), col.svg, g.svg, n.svg);
  return doc;
}
