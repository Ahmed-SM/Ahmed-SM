// Professional experience: three sheets, and beside each a small working model of one line of it.
// The models are the résumé site's own (vendor/screens.js): the property test generates its cases and shrinks the
// one that fails, the events are counted as they pass the filter, the markers are clustered again at every step of
// the zoom. Here each was run when the image was drawn, and what it did is played back as a loop.
// What the résumé states (50%, under one minute, 30%, three bottlenecks) is drawn to scale and nothing more is
// claimed: the generated cases, the five events and the 180 locations are made up.
import { Doc, r, simplify, polyline } from '../lib/svg.mjs';
import { T, para, line, measure, baseOf, leadOf } from '../lib/type.mjs';
import { sheet, Col, caption } from '../lib/paper.mjs';
import { Timeline } from '../lib/timeline.mjs';
import { SCR as C } from '../lib/tokens.mjs';
import * as U from '../lib/screen.mjs';
import { site } from '../lib/site.mjs';
import { hatchBox, rng } from '../lib/pen.mjs';
import { plate, plateMarkup } from '../lib/plates.mjs';

const S = U.S;
const spans = (doc, list, x, y, w) => para(doc, list.map(([t, fill, dim]) => ({ t, fill, dim })), S.stat, { x, y, width: w, fill: C.text, wrap: 'greedy' });

/* ================= a sheet for one role, and its screen ================= */
function role({ W, t, wide }, R) {
  const doc = new Doc(W, 10), tx = wide ? 74 : 60;
  let top = 0, over = '';
  if (R.over) {                                                 // the section's heading, on the desk above its first sheet
    const c = new Col(doc, t, { x: tx, y: wide ? 40 : 26, w: wide ? W - tx - 40 : W - tx - 8 });
    c.between(R.over[0], R.over[1], { dim: 0.6 });
    over = c.svg; top = c.y + 16;
  }
  const sw = wide ? (W * 9) / 12 : W - 4, split = wide ? sw * 0.78 : sw;
  const col = new Col(doc, t, { x: tx, y: top + (wide ? 30 : 28), w: wide ? split - tx - 34 : sw - tx - 24 });
  col.between(R.dates, R.place);
  col.gap(26); col.head(R.title, 32);
  // where a place gives its site after a dot: beside the place if it fits on the line, else on a line of its own,
  // so that no line ends on the dot
  const [org, at] = R.org.split(' · '), linesOf = (text) => para(doc, text, T.dek, { width: col.w }).lines;
  col.gap(14);
  if (at && linesOf(R.org) > linesOf(org)) { col.dek(org, { ch: 0 }); col.dek(at, { ch: 0 }); } else col.dek(R.org, { ch: 0 });
  col.gap(32); col.points(R.points);
  const sheetH = col.y + (wide ? 36 : 76) - top;
  const sx = wide ? (W * 7) / 12 : 22, sy = wide ? top + 96 : top + sheetH - 40, g = R.screen(doc, sx, sy, W - sx);
  let bottom = Math.max(top + sheetH, sy + g.h), note = '';
  if (R.note) {
    const nx = wide ? sx + (W - sx) * 0.4 + 16 : sx, n = U.note(doc, R.note, nx, sy + g.h + 12, Math.min(W - nx, 354), t.ink);
    note = n.svg; bottom = Math.max(bottom, sy + g.h + 12 + n.h);
  }
  doc.h = Math.ceil(bottom + 2);
  doc.add(over, sheet(doc, t, { x: 0, y: top, w: sw, h: sheetH, fill: t.sheet, hairs: wide ? [40, split] : [40], ticks: col.ticks }), col.svg, g.svg, note);
  return doc;
}

/* ================= a property test, in the manner of FsCheck ================= */
const SEED = 484025;      // the site's own story: a run that fails at case 11 once the check is removed, and shrinks to one booking of 13
function property(doc, x, y, w) {
  const { property: P } = site(), frames = [];
  let t = 0;
  const show = (dur, f) => { frames.push(Object.assign({}, f, { a: t, b: t + dur })); t += dur; };
  const linger = (dur, more) => { const f = frames[frames.length - 1]; show(dur, Object.assign({}, f, more)); };
  const rowsOf = (cmds, checked, upto) => {
    const stop = P.breaks(cmds, checked), last = Math.min(upto == null ? cmds.length : upto, stop < 0 ? cmds.length : stop + 1), rows = [];
    let booked = 0;
    for (let i = 0; i < last; i++) { const res = P.apply(booked, cmds[i], checked); booked = res.booked; rows.push([`${cmds[i].op} ${cmds[i].n}`, `${res.refused ? 'refused, ' : ''}${booked} of ${P.CAP}`, i === stop]); }
    return { rows, booked };
  };
  // one run: a hundred generated cases against the code as it stands. Every case is run; the first twelve are
  // shown, then every fourth, and the first two a command at a time
  function run(checked, quick) {
    const rnd = rng(SEED);
    for (let i = 1; i <= P.CASES; i++) {
      const cmds = P.gen(rnd, i), stop = P.breaks(cmds, checked), bad = stop >= 0, slow = bad || (!quick && i <= 2);
      const about = { kase: `case ${i} of ${P.CASES}`, impl: checked ? 0 : 1, term: 'run' };
      if (slow) { for (let k = 1; k <= (bad ? stop + 1 : cmds.length); k++) show(bad ? 0.55 : 0.36, Object.assign({}, about, rowsOf(cmds, checked, k))); if (!bad) linger(0.3); }
      else if (i <= 12 || i % 4 === 0) show(0.075, Object.assign({}, about, rowsOf(cmds, checked)));
      if (bad) return { cmds, i };
    }
    return null;
  }
  run(true); linger(1.7, { term: 'ok' });                       // the check in place, and every case passes
  const fail = run(false);                                       // the check removed: the same cases find the hole
  linger(1.1, { term: 'shrinking' });
  const steps = P.shrink(fail.cmds, false), least = steps.length ? steps[steps.length - 1] : fail.cmds;
  steps.forEach((c, k) => show(0.62, Object.assign({ kase: `shrink ${k + 1} of ${steps.length}`, impl: 1, term: 'shrinking' }, rowsOf(c, false))));
  show(4.6, Object.assign({ kase: `stopped at case ${fail.i}`, impl: 1, term: 'report' }, rowsOf(least, false)));
  run(true, true); linger(3.2, { term: 'ok' });                  // the check back: it rests there
  const total = t, rest = total - 1, tl = new Timeline(doc, total), words = (cmds) => cmds.map((c) => `${c.op} ${c.n}`).join(' · ');
  const each = (key, draw) => tl.turns(frames.map((f) => [key(f), f.a, f.b, () => draw(f)]), rest);

  const scr = new U.Scr(doc, { x, y, w, tab: 'Property', meta: `seed ${SEED}` });
  scr.label('The property'); scr.gap(6);
  scr.serif('Bookings stay within capacity. Released seats become available.');
  scr.gap(16);
  scr.label('Seats', (xr, base) => each((f) => f.booked, (f) => line(doc, `${f.booked} of ${P.CAP} booked`, S.stat, xr, base, { fill: f.booked > P.CAP ? C.block : C.dim, anchor: 'end' })), measure('12 of 12 booked', S.stat));
  scr.gap(8);
  // the seats: twelve, a line where capacity ends, and one beyond it
  const cw = (scr.w - 10) / 13, sy = scr.y;
  let seats = U.box(scr.x, sy, scr.w, 30, null, C.line2);
  for (let i = 1; i <= P.CAP; i++) seats += i < P.CAP ? U.rule(scr.x + i * cw, sy, scr.x + i * cw, sy + 30, C.line2) : '';
  seats += `<path d="M${r(scr.x + P.CAP * cw + 10)} ${r(sy)}v30" stroke="${C.block}" stroke-width=".5" stroke-dasharray="2 2"/>`;
  for (let i = 0; i <= P.CAP; i++) {
    const over = i === P.CAP, cx = scr.x + i * cw + (over ? 10 : 0);
    const wins = frames.filter((f) => f.booked > i).map((f) => [f.a, f.b]);
    if (!wins.length) continue;
    seats += `<g class="${tl.seen(wins, wins.some(([a, b]) => a <= rest && rest < b))}">${hatchBox(cx + 0.5, sy + 0.5, cw - 1, 29, over ? { angle: 45, gap: 3.5, seed: 77, color: C.block } : { angle: 135, gap: 4.5, seed: 60 + i * 5, color: '#BFE0CF' })}</g>`;
  }
  scr.put(seats); scr.gap(30);
  scr.gap(16);
  scr.label('Generated commands', (xr, base) => each((f) => f.kase, (f) => line(doc, f.kase, S.stat, xr, base, { fill: C.dim, anchor: 'end' })), measure('stopped at case 11', S.stat));
  scr.gap(8);
  const ry = scr.y;
  scr.put(each((f) => JSON.stringify(f.rows), (f) => U.rowsFrame(scr.x, ry, scr.w, f.rows.length).svg + f.rows.map(([a, b, bad], i) => U.rowText(doc, a, b, scr.x, ry + i * 38, scr.w, bad ? C.block : null)).join('')));
  scr.gap(117);
  scr.gap(14);
  // the capacity check in the code under test: in place, or removed
  scr.label('Capacity check in the code under test'); scr.gap(8);
  const opts = ['Check in place', 'Check removed'], cy = scr.y;
  scr.put(each((f) => f.impl, (f) => U.choice(doc, opts, f.impl, scr.x, cy).svg));
  scr.gap(30);
  scr.term();
  const ty = scr.y, tw = scr.w, kx = measure('Original  ', S.ledger), said = {
    run: () => para(doc, 'Running the cases…', S.ledger, { x: scr.x, y: ty, width: tw, fill: C.dim }).svg,
    ok: () => para(doc, [{ t: 'Ok', fill: C.allow }, `, passed ${P.CASES} tests.`], S.ledger, { x: scr.x, y: ty, width: tw, fill: C.text }).svg,
    shrinking: () => para(doc, [{ t: 'Falsifiable', fill: C.block }, `, after ${fail.i} tests. `, { t: 'Shrinking…', fill: C.dim }], S.ledger, { x: scr.x, y: ty, width: tw, fill: C.text, wrap: 'greedy' }).svg,
    report: () => {
      const a = para(doc, [{ t: 'Falsifiable', fill: C.block }, `, after ${fail.i} tests (${steps.length} shrinks)`], S.ledger, { x: scr.x, y: ty, width: tw, fill: C.text, wrap: 'greedy' });
      const b = para(doc, words(fail.cmds), S.ledger, { x: scr.x + kx, y: a.bottom, width: tw - kx, fill: C.text, wrap: 'greedy' });
      const c = para(doc, words(least), S.ledger, { x: scr.x + kx, y: b.bottom, width: tw - kx, fill: C.text, wrap: 'greedy' });
      return a.svg + line(doc, 'Original', S.ledger, scr.x, b.firstBase, { fill: C.dim }) + b.svg + line(doc, 'Shrunk', S.ledger, scr.x, c.firstBase, { fill: C.dim }) + c.svg;
    },
  };
  scr.put(each((f) => f.term, (f) => said[f.term]()));
  const lines = (text, width) => para(doc, text, S.ledger, { x: 0, y: 0, width, wrap: 'greedy', fill: C.text }).lines;
  scr.gap(Math.max(83, (lines(`Falsifiable, after ${fail.i} tests (${steps.length} shrinks)`, tw) + lines(words(fail.cmds), tw - kx) + lines(words(least), tw - kx)) * leadOf(S.ledger)));
  return scr.close();
}

/* ================= events between services ================= */
const MATCH = [true, true, false, true, false];                 // does each change match the filter? (screens.js)
function route(doc, x, y, w) {
  const ev = [];
  let t = 0.5, routed = 0, dropped = 0;
  const counts = [[0, 0, 0, 0]];                                 // [from, events, routed, filtered out]
  MATCH.forEach((ok, i) => {
    const e = { send: t, at: t + 0.78, ok };
    if (ok) routed++; else dropped++;
    counts.push([e.at, i + 1, routed, dropped]);
    t += 0.78 + 0.76 + 0.26; ev.push(e);
  });
  const tBars = t, tClock = t + 1, tTags = t + 2, total = tTags + 3 * 0.34 + 4.2, rest = total - 1, tl = new Timeline(doc, total);
  const scr = new U.Scr(doc, { x, y, w, tab: 'Events', meta: 'AWS' });
  scr.label('Between microservices'); scr.gap(12);
  const f = scr.add((fx, fy, fw) => U.flow(doc, { x: fx, y: fy, w: fw, cols: [1, 38, 1.22, 38, 0.9], edges: ['change', 'route'], nodes: [{ b: 'DynamoDB', span: 'Streams' }, { core: true }, { b: 'Service', span: 'consumes' }] }));
  const [e1, e2] = f.edge, [n1, core, n3] = f.node;
  const fits = (text) => measure(text, f.sSt) <= core.w - 8, idle = fits('Pipes · filter') ? 'Pipes · filter' : 'Pipes', long = fits('filter · no match'), says = [];
  let was = 0;
  for (const e of ev) { says.push([idle, was, e.at], [(long ? 'filter · ' : '') + (e.ok ? 'match' : 'no match'), e.at, e.at + 1.02]); was = e.at + 1.02; }
  says.push([idle, was, total]);
  scr.put(tl.turns(says.map(([text, a, b]) => [text, a, b, () => U.nodeText(doc, f, core, 'EventBridge', text)]), rest));
  const send = (times, e, colour, o) => { if (!times.length) return ''; const [fade, move] = tl.packet(times, e.dx, o); return `<g class="${fade}"><g class="${move}">${U.packet(e, colour)}</g></g>`; };
  scr.put(send(ev.map((e) => e.send), e1, C.text) + send(ev.filter((e) => e.ok).map((e) => e.at), e2, C.allow) + send(ev.filter((e) => !e.ok).map((e) => e.at), e2, C.block, { drop: true }));
  scr.put(`<g class="${tl.flare(ev.map((e) => e.send))}">${U.ring(n1, C.saffron)}</g><g class="${tl.flare(ev.filter((e) => e.ok).map((e) => e.at))}">${U.ring(core, C.allow)}</g>`
    + `<g class="${tl.flare(ev.filter((e) => !e.ok).map((e) => e.at))}">${U.ring(core, C.block)}</g><g class="${tl.flare(ev.filter((e) => e.ok).map((e) => e.at + 0.76))}">${U.ring(n3, C.allow)}</g>`);
  scr.gap(10);
  const cy = scr.y;
  scr.put(tl.turns(counts.map(([from, n, ro, dr], i) => [i, from, i + 1 < counts.length ? counts[i + 1][0] : total, () => spans(doc, [['events ', C.dim], [String(n)], [' · routed ', C.dim], [String(ro)], [' · filtered out ', C.dim], [String(dr)]], scr.x, cy, scr.w).svg]), rest));
  scr.gap(spans(doc, [['events 5 · routed 3 · filtered out 2']], scr.x, cy, scr.w).height);

  scr.gap(20); scr.label('Database reads, to one scale'); scr.gap(10);
  bars(doc, scr, tl, tBars, [['before', 1, '100%', { color: '#EADFC8', seed: 11 }, C.dim], ['single table', 0.5, '−50%', { color: '#A8DDB8', angle: 45, seed: 18 }, C.text, C.allow]]);

  scr.gap(20); scr.label('Provision and deploy, with Terraform'); scr.gap(10);
  scr.put(U.barGrown(doc, scr.x, scr.y, scr.w, 0.86, { color: '#A9D4EA', angle: 90, seed: 25 }, tl.uncover(tClock, scr.w * 0.86)));
  scr.gap(14); scr.gap(6);
  const tick = T.mono(10.56, { lh: 1 });
  scr.put(line(doc, '0 s', tick, scr.x, scr.y + 9, { fill: C.dim }) + line(doc, '30 s', tick, scr.x + scr.w / 2, scr.y + 9, { fill: C.dim, anchor: 'middle' }) + line(doc, '60 s', tick, scr.x + scr.w, scr.y + 9, { fill: C.dim, anchor: 'end' }));
  scr.gap(11); scr.gap(4);
  scr.add((px, py, pw) => { const p = spans(doc, [['from a change to running: ', C.dim], ['under one minute']], px, py, pw); return { svg: p.svg, h: p.height }; });

  scr.term();
  scr.label('Three bottlenecks resolved'); scr.gap(8);
  let tx = scr.x, ty = scr.y;
  ['Less data retrieved', 'Simpler joins', 'Shorter sync work'].forEach((text, i) => {
    const off = U.tag(doc, text, 0, 0, false), on = U.tag(doc, text, 0, 0, true);
    if (tx + off.w > scr.x + scr.w + 0.5) { tx = scr.x; ty += 28; }
    const at = tTags + i * 0.34;
    scr.put(`<g transform="translate(${r(tx)} ${r(ty)})"><g class="${tl.seen([[0, at]], false)}">${off.svg}</g><g class="${tl.seen([[at, total]], true)}">${on.svg}</g></g>`);
    tx += off.w + 6;
  });
  scr.y = ty + 22;
  return scr.close();
}
// before and after, drawn to one scale: [label, share, value, hatch, label colour, value colour]
function bars(doc, scr, tl, at, list) {
  const lw = Math.max(...list.map(([l]) => measure(l, S.stat))), vw = Math.max(...list.map((b) => measure(b[2], S.stat))), bx = scr.x + lw + 12, bw = scr.w - lw - vw - 24;
  list.forEach(([text, share, val, hatch, tone, vtone], i) => {
    const y = scr.y + i * 22;
    scr.put(line(doc, text, S.stat, scr.x, y + 7 + 4, { fill: tone }) + U.barGrown(doc, bx, y, bw, share, hatch, tl.uncover(at, bw * share)) + line(doc, val, S.stat, scr.x + scr.w, y + 7 + 4, { fill: vtone || C.dim, anchor: 'end' }));
  });
  scr.gap(list.length * 22 - 8);
}

/* ================= markers on a map: paged in, then clustered ================= */
const N = 180, PAGES = 6, PER = N / PAGES, RADIUS = 25, NEAR = 0.34, FOCUS = [0.47, 0.5];
const coast = (x) => 0.15 + 0.045 * Math.sin(x * 7 + 1) + 0.03 * Math.sin(x * 17 + 2) + 0.07 * x;
const TOWNS = [[0.47, 0.5, 0.075], [0.2, 0.42, 0.06], [0.74, 0.44, 0.055], [0.62, 0.78, 0.06], [0.3, 0.8, 0.05], [0.88, 0.74, 0.04]], ROADS = [[1, 0, 2], [0, 3, 5], [0, 4]];
function places() {                                              // the site's own 180 places, from its own seed
  const rnd = rng(2020), gauss = () => (rnd() + rnd() + rnd() + rnd() - 2) / 0.577, pts = [];
  while (pts.length < N) {
    let p;
    if (rnd() < 0.13) p = { x: 0.03 + rnd() * 0.94, y: 0.05 + rnd() * 0.9 };
    else { const tn = TOWNS[Math.floor(Math.pow(rnd(), 1.5) * TOWNS.length)]; p = { x: tn[0] + gauss() * tn[2], y: tn[1] + gauss() * tn[2] * 1.15 }; }
    if (p.x > 0.02 && p.x < 0.98 && p.y < 0.97 && p.y > coast(p.x) + 0.035) pts.push(p);
  }
  return pts;
}
// the map at one moment: the ground (graticule, coast, roads) and the markers, as the site's canvas draws them
function mapAt(doc, pts, W, H, z, loaded, fresh) {
  const s = 1 + z * 3.4, k = Math.min(1, z * 2.2), cx = 0.5 + (FOCUS[0] - 0.5) * k, cy = 0.5 + (FOCUS[1] - 0.5) * k;
  const X = (px) => W / 2 + (px - cx) * W * s, Y = (py) => H / 2 + (py - cy) * H * s;
  let grid = '';
  for (let g = -1; g <= 2.001; g += 0.125) { if (X(g) > 0 && X(g) < W) grid += `M${r(X(g), 1)} 0V${H}`; if (Y(g) > 0 && Y(g) < H) grid += `M0 ${r(Y(g), 1)}H${W}`; }
  let ground = `<path d="${grid}" stroke="${C.text}" stroke-opacity=".09" stroke-width=".5"/>`;
  for (const [off, alpha, width] of [[0, 0.7, 0.9], [-0.022, 0.34, 0.6], [-0.052, 0.22, 0.55], [-0.092, 0.13, 0.5]]) {
    const line = [];
    for (let px = -0.6; px <= 1.6; px += 0.01) { const lx = X(px); if (lx > -30 && lx < W + 30) line.push(lx, Y(coast(px) + off)); }
    if (line.length > 3) ground += `<path d="${polyline(simplify(line, 0.18), 1)}" stroke="${C.text}" stroke-opacity="${alpha}" stroke-width="${width}" stroke-linejoin="round"/>`;
  }
  ground += `<path d="${ROADS.map((road) => road.map((tn, i) => `${i ? 'L' : 'M'}${r(X(TOWNS[tn][0]), 1)} ${r(Y(TOWNS[tn][1]), 1)}`).join('')).join('')}" stroke="${C.text}" stroke-opacity=".24" stroke-width=".6" stroke-dasharray="3 4" stroke-linecap="round"/>`;
  // cluster what is in view: a place joins the first cluster whose first place is near enough on the screen
  const clusters = [];
  let inView = 0;
  for (let i = 0; i < loaded; i++) {
    const px = X(pts[i].x), py = Y(pts[i].y);
    if (px < 4 || px > W - 4 || py < 4 || py > H - 4) continue;
    inView++;
    let c = clusters.find((q) => (q.sx - px) ** 2 + (q.sy - py) ** 2 < RADIUS * RADIUS);
    if (!c) { c = { sx: px, sy: py, x: 0, y: 0, n: 0, fresh: false }; clusters.push(c); }
    c.x += px; c.y += py; c.n++;
    if (i >= fresh) c.fresh = true;
  }
  let groups = 0, singles = 0, marks = '';
  const num = { face: 'mono', wght: 500, size: 10, lh: 1 };
  for (const c of clusters) {
    const mx = c.x / c.n, my = c.y / c.n, colour = c.fresh ? C.saffron : C.text;
    if (c.n === 1) { singles++; marks += `<circle cx="${r(mx, 1)}" cy="${r(my, 1)}" r="2.2" fill="${colour}"/>`; continue; }
    groups++;
    const rad = 6.5 + 2.1 * Math.sqrt(c.n);
    marks += `<circle cx="${r(mx, 1)}" cy="${r(my, 1)}" r="${r(rad, 1)}" fill="${C.bg}" stroke="${colour}" stroke-width=".8"/>`
      + (c.n >= 20 ? `<circle cx="${r(mx, 1)}" cy="${r(my, 1)}" r="${r(rad + 3, 1)}" stroke="${colour}" stroke-opacity=".4" stroke-width=".8"/>` : '')
      + line(doc, String(c.n), num, mx, my + 0.5 + 3.65, { fill: colour, anchor: 'middle' });
  }
  const some = loaded < N ? `${loaded} of ${N} loaded` : `${inView} of ${N} in view`;
  return { ground, marks, stat: `${some} · ${groups} cluster${groups === 1 ? '' : 's'} · ${singles} single` };
}
function map(doc, x, y, w) {
  const pts = places(), H = 200, frames = [];
  let t = 0.35;
  const show = (dur, f) => { frames.push(Object.assign({ a: t, b: t + dur }, f)); t += dur; };
  for (let p = 1; p <= PAGES; p++) { show(0.4, { z: 0, loaded: p * PER, fresh: (p - 1) * PER, page: p }); show(0.2, { z: 0, loaded: p * PER, fresh: Infinity, page: p }); }
  const tBars = t;
  frames[frames.length - 1].b += 1.6; t += 1.6;                  // the last page stands while the bars are drawn
  const STEPS = 9, zs = Array.from({ length: STEPS }, (_, i) => { const u = (i + 1) / STEPS; return NEAR * u * u * (3 - 2 * u); }), tIn = t;
  zs.forEach((z, i) => show(i === STEPS - 1 ? 1.9 / STEPS + 1.2 : 1.9 / STEPS, { z, loaded: N, fresh: Infinity, page: PAGES }));   // in, and a look around
  const tOut = t;
  zs.slice(0, -1).reverse().forEach((z) => show(1.5 / STEPS, { z, loaded: N, fresh: Infinity, page: PAGES }));
  const tBack = t;
  show(4.4, { z: 0, loaded: N, fresh: Infinity, page: PAGES });
  const total = t, rest = total - 1, tl = new Timeline(doc, total);
  frames[0].a = 0;
  const scr = new U.Scr(doc, { x, y, w, tab: 'Markers', meta: `page ${PAGES} of ${PAGES}`, metaText: false });
  const mw = scr.w, my = scr.y, made = new Map();
  const at = (f) => { const key = `${f.z}|${f.loaded}|${f.fresh}`; if (!made.has(key)) made.set(key, mapAt(doc, pts, mw, H, f.z, f.loaded, f.fresh)); return made.get(key); };
  // the ground at rest is drawn once and stands under every frame that is not zoomed; a zoomed frame brings its own
  const flat = frames.filter((f) => f.z === 0).map((f) => [f.a, f.b]);
  let inner = `<g class="${tl.seen(flat, true)}">${at(frames[frames.length - 1]).ground}</g>`;
  inner += tl.turns(frames.map((f) => [`${f.z}|${f.loaded}|${f.fresh}`, f.a, f.b, () => (f.z ? at(f).ground : '') + at(f).marks]), rest);
  scr.put(`<svg x="${r(scr.x)}" y="${r(my)}" width="${r(mw)}" height="${H}" viewBox="0 0 ${r(mw)} ${H}" overflow="hidden">${inner}</svg>` + U.box(scr.x, my, mw, H, null, C.line));
  scr.gap(H);
  scr.gap(12);
  const widest = measure('180 of 180 in view · 22 clusters · 16 single', S.stat);
  if (16 + measure('ZOOM', S.label) + 12 + widest <= mw) {
    scr.label('Zoom', (xr, base) => tl.turns(frames.map((f) => [at(f).stat, f.a, f.b, () => line(doc, at(f).stat, S.stat, xr, base, { fill: C.dim, anchor: 'end' })]), rest), widest);
  } else {                                                       // a phone: the count on two lines of its own
    scr.label('Zoom'); scr.gap(3);
    const y0 = scr.y, lh = leadOf(S.stat), halves = (text) => { const i = text.indexOf(' · '); return [text.slice(0, i), text.slice(i + 3)]; };
    scr.put(tl.turns(frames.map((f) => [at(f).stat, f.a, f.b, () => halves(at(f).stat).map((part, i) => line(doc, part, S.stat, scr.x, y0 + i * lh + baseOf(S.stat), { fill: C.dim })).join('')]), rest));
    scr.gap(lh * 2);
  }
  scr.gap(4);
  // the zoom: a hairline, and a thumb that follows the story
  const span = (mw - 9) * NEAR, ease = 'cubic-bezier(.42,0,.58,1)';
  const thumb = tl.keys([[0, 'transform:translateX(0)', 'step-end'], [tIn, 'transform:translateX(0)', ease], [tIn + 1.9, `transform:translateX(${r(span)}px)`, 'step-end'], [tOut, `transform:translateX(${r(span)}px)`, ease], [tBack, 'transform:translateX(0)', 'step-end']]);
  scr.put(U.rule(scr.x, scr.y + 11, scr.x + mw, scr.y + 11, C.line2) + `<g transform="translate(${r(scr.x)} ${r(scr.y + 2.5)})"><g class="${thumb}"><rect x=".25" y=".25" width="8.5" height="16.5" fill="${C.bg}" stroke="${C.text}" stroke-width=".5"/></g></g>`);
  scr.gap(22);
  scr.gap(16); scr.label('Load time, to one scale'); scr.gap(10);
  bars(doc, scr, tl, tBars, [['before', 1, '100%', { color: '#EADFC8', seed: 32 }, C.dim], ['paged, clustered', 0.7, '−30%', { color: '#A8DDB8', angle: 45, seed: 39 }, C.text, C.allow]]);
  const out = scr.close(), [mx, mb] = out.metaAt;
  out.svg += tl.turns(frames.map((f) => [f.page, f.a, f.b, () => line(doc, `page ${f.page} of ${PAGES}`, S.meta, mx, mb, { fill: C.dim })]), rest);
  return out;
}

/* ================= the three roles ================= */
const ROLES = {
  dct: {
    over: ['Professional experience', '2020 to present'],
    dates: 'Jul 2025 – Present', place: 'Abu Dhabi', title: 'Senior Full Stack Developer', org: 'Department of Culture and Tourism (DCT), Abu Dhabi',
    points: [
      'Built a reusable ==document AI service== for optical character recognition (OCR) and document classification.',
      'Rebuilt the Tourist Guide licensing platform with a .NET 8 API and React. Used an ==anti-corruption layer (ACL)== to isolate the licensing domain from legacy government integrations.',
      'Used xUnit and FsCheck to verify that bookings stay within capacity and released seats become available.',
      'Moved payment vouchers, checkout and receipts from SOAP to REST with Azure Active Directory (Azure AD).',
      'Implemented the Art Customs Duty Facilitation portal with dynamic approval workflows.',
      'Unified Allure reports for quality assurance (QA) teams to compare failure categories and trends by project. Used ==Change Data Capture (CDC)== and cache validation to serve current reports from Azure Blob Storage.',
    ],
    screen: property,
    note: 'A small property test in the manner of FsCheck. The résumé’s own code generated these cases when this image was drawn. With the check removed, it shrinks the failure to the smallest case that breaks the rule.',
    alt: 'Professional experience, 2020 to present. July 2025 to present, Abu Dhabi: Senior Full Stack Developer, Department of Culture and Tourism (DCT). Built a reusable document AI service for OCR and document classification. Rebuilt the Tourist Guide licensing platform with a .NET 8 API and React, using an anti-corruption layer to isolate the licensing domain from legacy government integrations. Used xUnit and FsCheck to verify that bookings stay within capacity and released seats become available. Moved payment vouchers, checkout and receipts from SOAP to REST with Azure AD. Implemented the Art Customs Duty Facilitation portal with dynamic approval workflows. Unified Allure reports for QA teams, using Change Data Capture and cache validation to serve current reports from Azure Blob Storage. Beside it a screen runs a property test: 100 generated cases pass with the capacity check in place; with the check removed the test fails at case 11 and shrinks the failure to a single booking of 13 seats.',
  },
  ega: {
    dates: 'Oct 2021 – Jul 2025', place: 'Ras Al Khaimah', title: 'Senior Full Stack Developer', org: 'Electronic Government Authority (EGA), Ras Al Khaimah Government',
    points: [
      'Cut database reads by ==50%== with a single-table DynamoDB design on Amazon Web Services (AWS).',
      'Used DynamoDB Streams and EventBridge Pipes to filter and route events between AWS microservices.',
      'Cut provisioning and deployment to ==under one minute== using Terraform for infrastructure as code (IaC).',
      'Resolved three bottlenecks in the licensing system by limiting data retrieval, simplifying database joins and shortening synchronous operations.',
    ],
    screen: route,
    alt: 'October 2021 to July 2025, Ras Al Khaimah: Senior Full Stack Developer, Electronic Government Authority (EGA), Ras Al Khaimah Government. Cut database reads by 50% with a single-table DynamoDB design on AWS. Used DynamoDB Streams and EventBridge Pipes to filter and route events between AWS microservices. Cut provisioning and deployment to under one minute using Terraform. Resolved three bottlenecks in the licensing system by limiting data retrieval, simplifying database joins and shortening synchronous operations. Beside it a screen routes five events through a filter, three routed and two filtered out, and draws the 50% fewer reads and the under-one-minute deployment to scale.',
  },
  ded: {
    dates: 'Sep 2020 – Oct 2021', place: 'Ras Al Khaimah', title: 'Software Developer', org: 'Department of Economic Development (DED), Ras Al Khaimah Government · dir.rak.ae',
    points: [
      'Built a responsive Google Maps module that let users filter locations. Paginating API results and clustering markers cut load times by ==30%==.',
      'Helped develop, maintain and test content management systems (CMS).',
      'Provided technical guidance to junior developers working with .NET and React.',
    ],
    screen: map,
    alt: 'September 2020 to October 2021, Ras Al Khaimah: Software Developer, Department of Economic Development (DED), Ras Al Khaimah Government, dir.rak.ae. Built a responsive Google Maps module that let users filter locations; paginating API results and clustering markers cut load times by 30%. Helped develop, maintain and test content management systems. Provided technical guidance to junior developers working with .NET and React. Beside it a screen loads 180 map markers in six pages, clusters them, zooms in until the clusters come apart and out again, and draws the 30% shorter load time to scale.',
  },
};
export const dct = { alt: ROLES.dct.alt, render: (o) => role(o, ROLES.dct) };
export const ega = { alt: ROLES.ega.alt, render: (o) => role(o, ROLES.ega) };
export const ded = { alt: ROLES.ded.alt, render: (o) => role(o, ROLES.ded) };

/* ================= the second plate: north, to Ras Al Khaimah ================= */
export const jebel = {
  alt: 'Plate II: an engraving of the Hajar mountains at Ras Al Khaimah, 25.79° N, 55.94° E.',
  render({ W, t, wide }) {
    const pw = wide ? 640 : W, ph = Math.round(wide ? pw / 2 : (pw * 9) / 16), px = W - pw, doc = new Doc(W, 10);
    const cap = caption(doc, ['Plate II · Ras Al Khaimah · 25.79° N, 55.94° E'], px, pw - (wide ? 10 : 4), t.ink, { top: 4 }), py = cap.bottom + 5;
    doc.h = py + ph + 4;
    doc.add(`<g transform="translate(${r(px)} ${py})">${plateMarkup(plate('jebel', pw, ph, { dark: t.name === 'dark' }), t.ink)}</g>`, cap.svg);
    return doc;
  },
};
