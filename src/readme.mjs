// readme.mjs: the few pieces of HTML a README is allowed, and how this page uses them.
// GitHub keeps <picture> with any media query on its sources, <a>, <details> and the width of an image; it strips
// every style and script. So the page is images, each drawn six ways: for three widths of column, for the light
// page and the dark one. The browser picks; nothing here can.
import { THEMES, WIDE, MID, NARROW } from './lib/tokens.mjs';
import { esc } from './lib/svg.mjs';

/* Three drawings of everything, each at its true size: for the README column of a profile on a desktop (846), for a
   tablet or a half window (560), and for a phone (340). Which one a reader gets goes by the window, because the
   column does not simply grow with it. Measured on a profile in December 2026: the column is the window less 82 up
   to a window of 767; at 768 the sidebar comes beside it and it drops to 398, growing to 641 at 1011; from 1012 it
   is the window less 434, and stops at 846. So:

     wide    the column is 700 or more                    windows from 1134
     mid     the column is between about 450 and 700      windows 562 to 767, and 820 to 1133
     narrow  anything less                                phones, and windows 768 to 819 */
export const WIDTHS = [['wide', WIDE, true], ['mid', MID, false], ['narrow', NARROW, false]];
const DARK = '(prefers-color-scheme: dark)';

/* A picture drawn for a width can not also name a scheme in the same query. GitHub lets a reader fix a theme, and
   then a script of its own (the themed-picture element, read in December 2026) rewrites every source that names a
   scheme: the chosen theme's sources are made to match always, the other's never, and whatever else the query said
   is lost, the width with it. A source that names no scheme is left as it is written. And the script only ever
   switches sources off for good: one it has silenced stays silent, whatever theme is chosen later.

   So each thing is three pictures side by side, one for each width, and each of them is the plainest picture
   GitHub knows: a dark source, and the light drawing under it. Before those stands one more source, which names no
   scheme, so no script touches it: it matches when the window is NOT of this picture's width, and it is a file with
   nothing in it, shown at no size, so the picture takes no room in the line. At any width one picture of the three
   is left standing, and the reader's browser fetches the one drawing it shows.

   The widths are told apart with min-width alone wherever that can be done, so that a window a fraction of a pixel
   wide of a boundary (a zoomed page) is on one side of it or the other; where an upper bound cannot be avoided it
   stops two hundredths short of the next band.

   Whatever GitHub's script has done or not done, one picture shows. If it has not kept up with a change of theme,
   that picture is the other theme's drawing, and the drawing sets itself right (src/lib/schemes.mjs). */
export const HIDE = {
  wide: 'not all and (min-width: 1134px)',
  mid: '(min-width: 1134px), not all and (min-width: 562px), (min-width: 768px) and (max-width: 819.98px)',
  narrow: '(min-width: 820px), (min-width: 562px) and (max-width: 767.98px)',
};
export const NONE = { name: '00-none.svg', svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 846 1"/>' };
export function pictures(src, alt, none) {
  const gone = (w) => `<source media="${HIDE[w]}" srcset="${none}" width="0" height="0">`, dark = (w) => `<source media="${DARK}" srcset="${src(`${w}-dark`)}">`;
  // The wide picture is the one whose <img> is a drawing, and it has the words: a reader that knows nothing of
  // <picture> shows that one image, and a screen reader says the words once whichever of the three is showing.
  // The other two keep their light drawing in a source that always matches, over an <img> that is nothing.
  return `<picture>${gone('wide')}${dark('wide')}<img src="${src('wide-light')}" width="100%" alt="${esc(alt)}"></picture>`
    + ['mid', 'narrow'].map((w) => `<picture>${gone(w)}${dark(w)}<source srcset="${src(`${w}-light`)}"><img src="${none}" width="100%" alt=""></picture>`).join('');
}
// every drawing of one thing: { '<id>-<width>-<theme>.svg': svg }
export function drawn(id, render) {
  const out = {};
  for (const [name, W, wide] of WIDTHS) for (const theme of ['light', 'dark']) out[`${id}-${name}-${theme}.svg`] = String(render({ W, wide, t: THEMES[theme] }));
  return out;
}
// a drawing that is the same at every width: light and dark only
// align: where a small picture stands in its line ("middle" centres it on the marker of a <summary>)
export function two(light, dark, alt, size, align) {
  return `<picture><source media="${DARK}" srcset="${dark}"><img src="${light}"${size ? ` width="${size[0]}" height="${size[1]}"` : ' width="100%"'}${align ? ` align="${align}"` : ''} alt="${esc(alt)}"></picture>`;
}
export const anchor = (name) => `<a name="${name}"></a>`;
export const linked = (href, html) => `<a href="${esc(href)}">${html}</a>`;

/* ---------- a part of the page, drawn at each width in each theme ---------- */
export function part(id, mod, o = {}) {
  return {
    id, mod, alt: mod.alt, live: o.live || null, anchors: o.anchors || [], title: o.title || null,
    files(opt = {}) { return drawn(id, (v) => mod.render(Object.assign({ date: opt.date || null }, v))); },
    html(url) {
      const pic = pictures((v) => url(`${id}-${v}.svg`, o.live && o.live(v)), mod.alt, url(NONE.name));
      return (o.anchors || []).map(anchor).join('') + `<p>${o.link ? linked(o.link, pic) : pic}</p>`;
    },
  };
}
