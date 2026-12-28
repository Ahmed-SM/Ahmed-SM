// schemes.mjs: a drawing that is right on the light page and on the dark one, whichever it was fetched for.
//
// Everything is drawn twice, once in each theme's inks, and the README lets the browser pick (src/readme.mjs). On
// GitHub that choice is made once, as the page loads: a reader who has fixed a theme has it made by a script of
// GitHub's (the themed-picture element, read in December 2026), which runs when the picture arrives and not again.
// Change the theme with the page still open and the pictures stay as they were: the dark drawings on a white page,
// where everything written straight onto the desk is cream on white and all but gone.
//
// So each drawing also carries the other theme's inks, as a few rules that apply when the page it sits on is of the
// other scheme. In Chromium and Firefox a picture's own prefers-color-scheme is the scheme of the page that shows
// it (GitHub sets color-scheme from its theme), and it follows a change at once. WebKit answers with the scheme of
// the reader's system instead, which is wrong for someone who has fixed the other theme, so there the rules are kept
// off and the picture GitHub chose stands, as it always did. The @supports below is true in Chromium and in Firefox
// and false in WebKit, and it asks for :has() as well, which both have had since after they began telling a picture
// the scheme of its page: an old browser keeps the rules off too.
//
// The two drawings of a thing must be the same shape: the same elements in the same order, differing only in the
// attributes a style can set. The build stops if they are not.
const ON = '((-webkit-app-region:none) or (-moz-appearance:none)) and (not (font:-apple-system-body)) and selector(:has(a))';
// what a style must say where the other theme's drawing has no such attribute: these inherit, and the rest start over
const WITHOUT = { fill: 'inherit', stroke: 'inherit', 'fill-opacity': 'inherit', 'stroke-opacity': 'inherit', 'stroke-width': 'inherit', 'stop-color': 'initial', 'stop-opacity': 'initial', opacity: 'initial', display: 'initial' };
const PIECE = /<[^>]+>|[^<]+/g;

function open(tag) {
  const m = /^<([\w:-]+)((?:\s[\w:-]+="[^"]*")*)\s*\/?>$/.exec(tag);
  return m ? { name: m[1], attrs: new Map([...m[2].matchAll(/\s([\w:-]+)="([^"]*)"/g)].map((a) => [a[1], a[2]])) } : null;
}
const say = (prop, v) => `${prop}:${v == null ? WITHOUT[prop] : prop === 'stroke-width' && /^[\d.]+$/.test(v) ? `${v}px` : v}`;
const classed = (tag, id) => (/\sclass="/.test(tag) ? tag.replace(/(\sclass="[^"]*)"/, `$1 ${id}"`) : tag.replace(/\s*(\/?)>$/, ` class="${id}"$1>`));
const styled = (svg, css) => (svg.includes('</style>') ? svg.replace('</style>', `${css}</style>`) : svg.replace(/^(<svg[^>]*>)/, `$1<style>${css}</style>`));

// the light and the dark drawing of one thing in, the two out again, each able to turn into the other
export function both(light, dark, what = 'a drawing') {
  if (light === dark) return [light, dark];
  const a = light.match(PIECE), b = dark.match(PIECE);
  if (a.length !== b.length) throw new Error(`${what}: its light and its dark drawing are not the same shape (${a.length} pieces against ${b.length}).`);
  const kinds = new Map();
  for (let i = 0; i < a.length; i++) {
    if (a[i] === b[i]) continue;
    const x = open(a[i]), y = open(b[i]);
    if (!x || !y || x.name !== y.name) throw new Error(`${what}: its light and its dark drawing part ways at “${a[i].slice(0, 60)}” and “${b[i].slice(0, 60)}”.`);
    const turns = [];
    for (const k of new Set([...x.attrs.keys(), ...y.attrs.keys()])) {
      if (x.attrs.get(k) === y.attrs.get(k)) continue;
      if (!(k in WITHOUT)) throw new Error(`${what}: a <${x.name}> has another ${k} in the dark, and a style cannot change that.`);
      turns.push([k, x.attrs.get(k), y.attrs.get(k)]);
    }
    turns.sort((p, q) => (p[0] < q[0] ? -1 : 1));
    const key = JSON.stringify(turns);
    // a digit in the name: the drawing's own names are letters only (svg.mjs)
    if (!kinds.has(key)) kinds.set(key, { id: `u${kinds.size}`, dark: turns.map(([k, , v]) => say(k, v)).join(';'), light: turns.map(([k, v]) => say(k, v)).join(';') });
    a[i] = classed(a[i], kinds.get(key).id); b[i] = classed(b[i], kinds.get(key).id);
  }
  const rules = (scheme) => `@supports ${ON}{@media (prefers-color-scheme:${scheme}){${[...kinds.values()].map((k) => `.${k.id}{${k[scheme]}}`).join('')}}}`;
  return [styled(a.join(''), rules('dark')), styled(b.join(''), rules('light'))];
}

// every pair in a set of files: { 'x-light.svg', 'x-dark.svg', … }
export function eitherWay(files) {
  for (const name of Object.keys(files)) {
    if (!name.endsWith('-light.svg')) continue;
    const twin = name.replace(/-light\.svg$/, '-dark.svg');
    if (!(twin in files)) throw new Error(`${name} has no dark drawing.`);
    [files[name], files[twin]] = both(files[name], files[twin], name.replace(/-light\.svg$/, ''));
  }
  return files;
}

/* What a drawing says on a page of one scheme, for a test or a tool to compare: its elements with the rules for
   that scheme carried out, and the rules themselves gone. Where the rules are off (WebKit), give no scheme. */
export function seenOn(svg, scheme) {
  const block = /@supports [^{]*\{@media \(prefers-color-scheme:(light|dark)\)\{((?:\.[\w-]+\{[^}]*\})*)\}\}/.exec(svg);
  if (!block) return svg.match(PIECE).map((t) => open(t) ? norm(open(t)) : t);
  const on = block[1] === scheme, rules = new Map([...block[2].matchAll(/\.([\w-]+)\{([^}]*)\}/g)].map((m) => [m[1], m[2].split(';').map((d) => d.split(':'))]));
  return svg.replace(block[0], '').replace('<style></style>', '').match(PIECE).map((t) => {
    const o = open(t);
    if (!o) return t;
    const cls = (o.attrs.get('class') || '').split(' ').filter(Boolean), mine = cls.filter((c) => rules.has(c)), rest = cls.filter((c) => !rules.has(c));
    if (rest.length) o.attrs.set('class', rest.join(' ')); else o.attrs.delete('class');
    if (on) for (const c of mine) for (const [k, v] of rules.get(c)) { if (v === 'inherit' || v === 'initial') o.attrs.delete(k); else o.attrs.set(k, k === 'stroke-width' ? v.replace(/px$/, '') : v); }
    return norm(o);
  });
}
const norm = (o) => `<${o.name} ${[...o.attrs].sort((p, q) => (p[0] < q[0] ? -1 : 1)).map(([k, v]) => `${k}=${v}`).join(' ')}>`;
