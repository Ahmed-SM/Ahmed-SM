// tokens.mjs: the desk's colours, as the résumé site names them (src/styles.css, :root and its dark twin).
// One thing differs on GitHub: the ground is GitHub's own page, so nothing here paints a ground. Sheets, plates and
// screens are laid straight onto it.

const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
export const mix = (a, b, share) => '#' + hex(a).map((v, i) => Math.round(v * share + hex(b)[i] * (1 - share)).toString(16).padStart(2, '0')).join('').toUpperCase();

export const THEMES = {
  light: {
    name: 'light', page: '#FFFFFF',
    ground: '#F3EFE7', ink: '#182233', sheet: '#E7E0D2', sheet2: '#DCE3DE',
    teal: '#114B47', indigo: '#1E2A45', oxide: '#7A2D20', cream: '#F3EFE7',
    saffron: '#E9A23B', marker: ['#E9A23B', 0.36], stamp: '#A33A26',
    wash: ['#E9A23B', 0.26], grain: ['#3D3424', 1], edge: 0,
  },
  dark: {
    name: 'dark', page: '#0D1117',
    ground: '#0F141B', ink: '#ECE6DA', sheet: '#232B36', sheet2: '#1D2A2D',
    teal: '#114B47', indigo: '#26355A', oxide: '#7A2D20', cream: '#F3EFE7',
    saffron: '#E9A23B', marker: ['#E9A23B', 0.3], stamp: '#F39483',
    wash: ['#ECE6DA', 0.09], grain: ['#F3EBDB', 0.8], edge: 0.16,
  },
};

// the instrument screens: the same in both themes
export const SCR = {
  bg: '#0E1319', text: '#F1ECE2', dim: '#98A1AD',
  line: 0.14, line2: 0.32, hatch: 0.62,                       // strengths of the cream that rules a screen
  allow: '#A8DDB8', modify: '#A9D4EA', hold: '#F2B552', block: '#F39483', saffron: '#E9A23B',
  head: mix('#0E1319', '#F3EFE7', 0.91), term: mix('#0E1319', '#000000', 0.66),
};

// where the page is drawn at its true size: the README column on a profile, on a tablet or a half window, and on a phone
export const WIDE = 846, MID = 560, NARROW = 340;

// the night the moon on the first plate is drawn for, where no date is given. The live workflow draws it again each dusk
// and keeps its drawing on the `live` branch; this one is what the page was built with by hand.
export const NIGHT = '2026-12-28';
export const REPO = 'Ahmed-SM/Ahmed-SM';
export const RAW = `https://raw.githubusercontent.com/${REPO}`;
