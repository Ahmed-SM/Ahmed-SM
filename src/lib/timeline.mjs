// timeline.mjs: a story told in seconds, written out as CSS keyframes.
// An image in a README can run no script, so a screen's story is one loop of CSS animation: every moving part
// shares the loop's length, and each gets its own keyframes worked out from the moments it matters. Only opacity and
// transform ever move, which every browser animates inside an <img>. The styles a part has without animation are
// its resting frame, the one the site's own screens rest on: where motion is reduced, that is the picture.
//
// A part that moves is always an inner group; the group around it puts it in place. So a CSS transform turns and
// scales about the place itself, and never fights a transform attribute.
import { r } from './svg.mjs';

export const PAPER = 'cubic-bezier(.2,.7,.2,1)';
export const THUMP = 'cubic-bezier(.2,1.4,.4,1)';
const STILL = '@media (prefers-reduced-motion:reduce){*{animation:none!important}}';

export class Timeline {
  constructor(doc, total) { this.doc = doc; this.total = total; doc.style(STILL); }
  pct(t) { return `${r(Math.min(100, Math.max(0, (t / this.total) * 100)), 3)}%`; }

  // there during these windows of the loop, gone otherwise. rest: is it there when nothing moves?
  seen(windows, rest = false) {
    const on = new Map();                                        // percentage -> opacity from there on
    const put = (t, v) => on.set(this.pct(t), [t, v]);
    put(0, 0);
    for (const [a, b] of windows.slice().sort((p, q) => p[0] - q[0])) {
      if (b - a < 1e-6) continue;
      put(Math.max(0, a), 1);
      if (b < this.total - 1e-6) put(b, 0);
    }
    const list = [...on.entries()].sort((p, q) => p[1][0] - q[1][0]);
    let k = '', was = null;
    for (const [p, [, v]] of list) { if (v === was) continue; k += `${p}{opacity:${v}}`; was = v; }
    k += `100%{opacity:${was}}`;
    const key = `seen|${k}|${rest}`;
    return this.doc.def(key, (id) => { this.doc.style(`.${id}{opacity:${rest ? 1 : 0};animation:${id} ${r(this.total)}s step-end infinite}@keyframes ${id}{${k}}`); return ''; });
  }
  // pieces that take turns in one place: [key, from, to, draw]. One group for each key, shown through all its turns;
  // rest: the moment of the loop that is the resting frame
  turns(list, rest) {
    const m = new Map();
    for (const [key, a, b, make] of list) { if (b - a < 1e-6) continue; if (!m.has(key)) m.set(key, { w: [], make }); m.get(key).w.push([a, b]); }
    let s = '';
    for (const v of m.values()) s += `<g class="${this.seen(v.w, v.w.some(([a, b]) => a <= rest && rest < b))}">${v.make()}</g>`;
    return s;
  }
  // something that grows from nothing to dx wide at t: what covers it slides away. The class goes on the cover
  uncover(t, dx, { dur = 0.9, ease = PAPER } = {}) {
    return this.keys([[0, 'transform:translateX(0)', 'step-end'], [t, 'transform:translateX(0)', ease], [t + dur, `transform:translateX(${r(dx)}px)`, 'step-end']], `transform:translateX(${r(dx)}px)`);
  }
  // declarations that move through the loop. frames: [second, declarations, easing toward the next frame]
  keys(frames, rest = '') {
    const f = frames.slice().sort((a, b) => a[0] - b[0]);
    if (f[0][0] > 1e-6) f.unshift([0, f[0][1], 'step-end']);
    if (f[f.length - 1][0] < this.total - 1e-6) f.push([this.total, f[f.length - 1][1]]);
    let k = '';
    for (const [t, v, ease] of f) k += `${this.pct(t)}{${v}${ease ? `;animation-timing-function:${ease}` : ''}}`;
    const key = `keys|${k}|${rest}`;
    return this.doc.def(key, (id) => { this.doc.style(`.${id}{${rest}${rest && !rest.endsWith(';') ? ';' : ''}animation:${id} ${r(this.total)}s linear infinite}@keyframes ${id}{${k}}`); return ''; });
  }
  // it arrives at t, sliding in from (dx, dy), and stays until `until`. rest: is it there when nothing moves?
  arrive(t, { dx = -9, dy = 0, dur = 0.55, until = this.total, rest = false, ease = PAPER } = {}) {
    const from = `opacity:0;transform:translate(${r(dx)}px,${r(dy)}px)`, to = 'opacity:1;transform:none';
    const f = [[0, from, 'step-end'], [t, from, ease], [Math.min(t + dur, until), to, 'step-end']];
    if (until < this.total - 1e-6) f.push([until, 'opacity:0;transform:none', 'step-end']);
    return this.keys(f, rest ? '' : 'opacity:0');
  }
  // a stamp coming down at t, staying until `until`
  thump(t, { until = this.total, rest = false, from = 'scale(1.35) rotate(-3deg)', dur = 0.32 } = {}) {
    const f = [[0, `opacity:0;transform:${from}`, 'step-end'], [t, `opacity:0;transform:${from}`, THUMP], [t + dur, 'opacity:1;transform:none', 'step-end']];
    if (until < this.total - 1e-6) f.push([until, 'opacity:0;transform:none', 'step-end']);
    return this.keys(f, rest ? '' : 'opacity:0');
  }
  // a light that flares at each of `times` and dies away: the ring a node shows when something reaches it
  flare(times, { hold = 0.36, dur = 1.2 } = {}) {
    const f = [[0, 'opacity:0', 'step-end']];
    for (const t of times) f.push([t, 'opacity:1', 'linear'], [t + hold, 'opacity:1', 'ease-out'], [t + dur, 'opacity:0', 'step-end']);
    return this.keys(f, 'opacity:0');
  }
  // a packet along a wire, from where it stands to dx further on, leaving at each of `times`. drop: it stops short
  // and falls. Returns [class for the group that fades, class for the group that travels].
  packet(times, dx, { dur = 0.8, drop = false } = {}) {
    const fade = [[0, 'opacity:0', 'step-end']], move = [[0, 'transform:none', 'step-end']];
    for (const t of times) {
      if (drop) {
        fade.push([t, 'opacity:0', PAPER], [t + dur * 0.1, 'opacity:1', 'linear'], [t + dur * 0.55, 'opacity:1', PAPER], [t + dur, 'opacity:0', 'step-end']);
        move.push([t, 'transform:none', PAPER], [t + dur * 0.55, `transform:translate(${r(dx * 0.46)}px,0)`, PAPER], [t + dur, `transform:translate(${r(dx * 0.46)}px,15px)`, 'step-end']);
      } else {
        fade.push([t, 'opacity:0', PAPER], [t + dur * 0.1, 'opacity:1', 'linear'], [t + dur * 0.9, 'opacity:1', PAPER], [t + dur, 'opacity:0', 'step-end']);
        move.push([t, 'transform:none', PAPER], [t + dur, `transform:translate(${r(dx)}px,0)`, 'step-end']);
      }
    }
    return [this.keys(fade, 'opacity:0'), this.keys(move)];
  }
  // a light that waits: two states, switched, so the picture is painted twice a beat and no more
  blink(period = 1.6, low = 0.25) {
    return this.doc.def(`blink${period}.${low}`, (id) => { this.doc.style(`.${id}{animation:${id} ${period}s step-end infinite}@keyframes ${id}{50%{opacity:${low}}}`); return ''; });
  }
}

// played once, as the image arrives: from these declarations to the part's own resting style
export function once(doc, from, { dur = 0.7, delay = 0, ease = PAPER } = {}) {
  doc.style(STILL);
  return doc.def(`once|${from}|${dur}|${delay}|${ease}`, (id) => { doc.style(`.${id}{animation:${id} ${r(dur)}s ${ease} ${r(delay)}s 1 backwards}@keyframes ${id}{from{${from}}}`); return ''; });
}
// a line settling into place as the image arrives. It only moves: a renderer that stops at the first frame, as some
// previews do, still shows the line
export const rise = (doc, delay = 0, by = 9) => once(doc, `transform:translateY(${by}px)`, { delay, dur: 0.8 });
