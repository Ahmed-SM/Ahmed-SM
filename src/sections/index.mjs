// The page, in order. Each block owns its images and its piece of the README.
import { THEMES, REPO } from '../lib/tokens.mjs';
import { part, two, linked, anchor } from '../readme.mjs';
import * as opening from './opening.mjs';
import * as rail from './rail.mjs';
import * as profile from './profile.mjs';
import * as mandate from './mandate.mjs';
import { block as slips } from './slips.mjs';
import * as xp from './experience.mjs';
import * as projects from './projects.mjs';
import * as expertise from './expertise.mjs';
import * as research from './research.mjs';
import * as closing from './closing.mjs';
import * as ledger from './ledger.mjs';
import * as colophon from './colophon.mjs';

const railBlock = {
  id: '02-rail',
  files() {
    const out = {};
    for (const theme of ['light', 'dark']) {
      out[`02-mark-${theme}.svg`] = String(rail.sign(THEMES[theme]));
      rail.LINKS.forEach(([text, to], i) => { out[`02-${to}-${theme}.svg`] = String(rail.link(text, THEMES[theme], i)); });
    }
    return out;
  },
  html(url, sizes) {
    const item = (name, href, alt) => linked(href, two(url(`02-${name}-light.svg`), url(`02-${name}-dark.svg`), alt, sizes[`02-${name}-light.svg`]));
    return `<p>${item('mark', '#top', 'Ahmed Elsaadawi')}${rail.LINKS.map(([text, to]) => item(to, `#${to}`, text)).join('')}</p>`;
  },
};

export const PAGE = [
  part('01-opening', opening, { anchors: ['top'], link: '#contact' }),
  railBlock,
  part('03-profile', profile, { title: 'Profile', anchors: ['profile'], live: (v) => (v.endsWith('dark') ? 'moon' : null) }),
  part('04-mandate', mandate, { title: 'Mandate', anchors: ['mandate'] }),
  slips,
  part('06-dct', xp.dct, { title: 'Professional experience', anchors: ['experience'] }),
  part('07-plate', xp.jebel),
  part('08-ega', xp.ega),
  part('09-ded', xp.ded),
  part('10-projects-a', projects.first, { title: 'Selected AI projects', anchors: ['projects'] }),
  part('10-projects-b', projects.second),
  part('11-expertise', expertise, { title: 'Expertise', anchors: ['expertise'] }),
  part('12-research', research, { title: 'Research, education and languages', anchors: ['research', 'education'] }),
  part('13-plate', research.falaj),
  part('14-closing', closing, { title: 'Contact', anchors: ['contact'] }),
  closing.keys,
  Object.assign(part('16-ledger', { alt: ledger.alt, render: (o) => ledger.draw(o, [], closing.RULES) }, { live: () => 'ledger' }), {
    plain: () => `${ledger.alt} Its lines are kept in [ledger.jsonl on the live branch](https://github.com/${REPO}/blob/live/ledger/ledger.jsonl); the rules are [rules.json](src/live/rules.json) and the function that decides is [decide.mjs](src/live/decide.mjs).`,
  }),
  part('17-colophon', colophon, { title: 'Colophon' }),
];
