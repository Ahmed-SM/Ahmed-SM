// The rail: where the page goes, each place with the stroke of a pen under it.
// On the site the stroke is drawn when a link is pointed at. A README cannot know where the pointer is, so here
// each stroke is drawn once, as the page arrives, and stays. Every link is its own small image: the stroke is the
// site's own (src/lib/pen.mjs), seeded by the word above it, so "Mandate" has the stroke here that it has there.
import { Doc, r } from '../lib/svg.mjs';
import { line, measure, baseOf, leadOf } from '../lib/type.mjs';
import { pen } from '../lib/pen.mjs';
import { mark } from '../lib/paper.mjs';
import { once } from '../lib/timeline.mjs';

export const LINKS = [['Profile', 'profile'], ['Mandate', 'mandate'], ['Experience', 'experience'], ['Projects', 'projects'], ['Expertise', 'expertise'], ['Research', 'research'], ['Education', 'education'], ['Contact', 'contact']];
const ST = { face: 'serif', wght: 380, size: 17.6, lh: 1.25 };

// one link: the word, and its stroke. i: its place in the row, so the strokes are drawn one after another.
// The row is 814 wide in all: it stays one line in a profile's column (846) and on the repository's own page (838)
export function link(text, t, i) {
  const w = measure(text, ST), s = pen(text, w), W = Math.ceil(w + 23), H = 40, x = 6, top = 6, doc = new Doc(W, H);
  const draw = once(doc, 'transform:scaleX(0)', { dur: 0.5, delay: 0.5 + i * 0.09, ease: 'cubic-bezier(.35,.6,.25,1)' });
  // the stroke is there twice: faintly, as a line ruled in pencil, and in ink, drawn over it once. Where nothing
  // moves, or a renderer stops at the first frame, the pencil line is still under the word
  doc.add(line(doc, text, ST, x, top + baseOf(ST), { fill: t.ink }),
    `<g transform="translate(${r(x - s.before)} ${r(top + leadOf(ST) - 2)})" fill="${t.ink}"><defs><path id="pen" d="${s.d}"/></defs><use href="#pen" opacity=".3"/><use href="#pen" class="${draw}"/></g>`);
  return doc;
}
// the mark that begins the row
export function sign(t) {
  const doc = new Doc(42, 40);
  doc.add(mark(4, 5, 28, t.ink));
  return doc;
}
