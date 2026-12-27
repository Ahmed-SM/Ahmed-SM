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
export const MEDIA = { wide: '(min-width: 1134px)', mid: '(min-width: 820px) and (max-width: 1133px), (min-width: 562px) and (max-width: 767px)' };
const DARK = '(prefers-color-scheme: dark)', LIGHT = '(prefers-color-scheme: light)';

/* A picture drawn for a width can not also name a scheme in the same query. GitHub lets a reader fix a theme, and
   then a script of its own (the themed-picture element, read in December 2026) rewrites every source that names a
   scheme: the chosen theme's sources are made to match always, the other's never, and whatever else the query said
   is lost, the width with it. A source that names no scheme is left as it is written.

   So each thing is two pictures side by side, one for each scheme. A picture's first source is for the scheme it
   is not for: a file with nothing in it, shown at no size, so it takes no room in the line. Its other sources go
   by width alone, and no script touches them. The reader's browser fetches the one drawing it shows. */
export const NONE = { name: '00-none.svg', svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 846 1"/>' };
export function pictures(src, alt, none) {
  const one = (theme, other, words) => `<picture><source media="${other}" srcset="${none}" width="0" height="0">`
    + `<source media="${MEDIA.wide}" srcset="${src(`wide-${theme}`)}"><source media="${MEDIA.mid}" srcset="${src(`mid-${theme}`)}">`
    + `<img src="${src(`narrow-${theme}`)}" width="100%" alt="${esc(words)}"></picture>`;
  // the words belong to the first picture, so they are said once whichever of the two is showing
  return one('light', DARK, alt) + one('dark', LIGHT, '');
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
