// moon.mjs: the moon over Abu Dhabi tonight.
// After Meeus, Astronomical Algorithms (chapters 25, 47 and 48), with the largest terms of the lunar series: good
// to a few tenths of a degree, which is far finer than a drawing 60 pixels across can show. No network, no
// dependency: a date goes in, and what the engraver needs comes out. How much of the disc is lit, which way the lit
// edge faces as it is seen from the ground, and how the face itself is turned.
import { r } from '../lib/svg.mjs';

const rad = Math.PI / 180, sin = (d) => Math.sin(d * rad), cos = (d) => Math.cos(d * rad), norm = (d) => ((d % 360) + 360) % 360;
export const PLACE = { name: 'Abu Dhabi', lat: 24.45, lon: 54.38, dusk: [14, 10] };   // dusk there, in UTC

export function moonAt(date, place = PLACE) {
  const JD = date.getTime() / 86400000 + 2440587.5, T = (JD - 2451545) / 36525;
  const Lp = 218.3164477 + 481267.88123421 * T, D = 297.8501921 + 445267.1114034 * T, M = 357.5291092 + 35999.0502909 * T;
  const Mp = 134.9633964 + 477198.8675055 * T, F = 93.272095 + 483202.0175233 * T, E = 1 - 0.002516 * T;
  const lon = Lp + (6288774 * sin(Mp) + 1274027 * sin(2 * D - Mp) + 658314 * sin(2 * D) + 213618 * sin(2 * Mp) - 185116 * E * sin(M) - 114332 * sin(2 * F)
    + 58793 * sin(2 * D - 2 * Mp) + 57066 * E * sin(2 * D - M - Mp) + 53322 * sin(2 * D + Mp) + 45758 * E * sin(2 * D - M) - 40923 * E * sin(M - Mp)
    - 34720 * sin(D) - 30383 * E * sin(M + Mp) + 15327 * sin(2 * D - 2 * F) - 12528 * sin(Mp + 2 * F) + 10980 * sin(Mp - 2 * F)) / 1e6;
  const lat = (5128122 * sin(F) + 280602 * sin(Mp + F) + 277693 * sin(Mp - F) + 173237 * sin(2 * D - F) + 55413 * sin(2 * D - Mp + F)
    + 46271 * sin(2 * D - Mp - F) + 32573 * sin(2 * D + F) + 17198 * sin(2 * Mp + F)) / 1e6;
  const dist = 385000.56 + (-20905355 * cos(Mp) - 3699111 * cos(2 * D - Mp) - 2955968 * cos(2 * D) - 569925 * cos(2 * Mp) + 48888 * E * cos(M) - 3149 * cos(2 * F)
    + 246158 * cos(2 * D - 2 * Mp) - 152138 * E * cos(2 * D - M - Mp) - 170733 * cos(2 * D + Mp) - 204586 * E * cos(2 * D - M) - 129620 * E * cos(M - Mp)
    + 108743 * cos(D) + 104755 * E * cos(M + Mp) + 10321 * cos(2 * D - 2 * F) + 79661 * cos(Mp - 2 * F)) / 1000;
  // the sun
  const L0 = 280.46646 + 36000.76983 * T, Ms = 357.52911 + 35999.05029 * T;
  const C = (1.914602 - 0.004817 * T) * sin(Ms) + 0.019993 * sin(2 * Ms) + 0.000289 * sin(3 * Ms), sunLon = L0 + C;
  const ecc = 0.016708634 - 0.000042037 * T, R = ((1.000001018 * (1 - ecc * ecc)) / (1 + ecc * cos(Ms + C))) * 149597870.7;
  const eps = 23.4392911 - 0.0130042 * T;
  const eq = (l, b) => ({ ra: Math.atan2(sin(l) * cos(eps) - Math.tan(b * rad) * sin(eps), cos(l)) / rad, dec: Math.asin(sin(b) * cos(eps) + cos(b) * sin(eps) * sin(l)) / rad });
  const m = eq(lon, lat), s = eq(sunLon, 0);
  // how much is lit, and where the lit edge points among the stars (from north, through east)
  const cosPsi = sin(s.dec) * sin(m.dec) + cos(s.dec) * cos(m.dec) * cos(s.ra - m.ra), psi = Math.acos(Math.max(-1, Math.min(1, cosPsi)));
  const k = (1 + Math.cos(Math.atan2(R * Math.sin(psi), dist - R * cosPsi))) / 2;
  const chi = norm(Math.atan2(cos(s.dec) * sin(s.ra - m.ra), sin(s.dec) * cos(m.dec) - cos(s.dec) * sin(m.dec) * cos(s.ra - m.ra)) / rad);
  // where it stands for someone on the ground, and how far their "up" is turned from north
  const H = norm(280.46061837 + 360.98564736629 * (JD - 2451545) + place.lon) - m.ra;
  const alt = Math.asin(sin(place.lat) * sin(m.dec) + cos(place.lat) * cos(m.dec) * cos(H)) / rad;
  const q = Math.atan2(sin(H), Math.tan(place.lat * rad) * cos(m.dec) - sin(m.dec) * cos(H)) / rad;
  return { k, chi, q, alt, limb: norm(chi - q), waxing: norm(lon - sunLon) < 180, dist };
}

export function phaseName(m) {
  if (m.k < 0.02) return 'new moon';
  if (m.k > 0.98) return 'full moon';
  if (Math.abs(m.k - 0.5) < 0.05) return m.waxing ? 'first quarter' : 'last quarter';
  return `${m.waxing ? 'waxing' : 'waning'} ${m.k < 0.5 ? 'crescent' : 'gibbous'}`;
}

// the night that begins on this date (YYYY-MM-DD) in Abu Dhabi: the moon as it stands when it is highest between
// dusk and dawn; on a night it never rises in the dark, as it stands at dusk
export function tonight(day, place = PLACE) {
  const [y, mo, d] = day.split('-').map(Number), dusk = Date.UTC(y, mo - 1, d, place.dusk[0], place.dusk[1]);
  let best = null;
  for (let min = 0; min <= 12 * 60; min += 10) { const at = new Date(dusk + min * 60000), m = moonAt(at, place); if (!best || m.alt > best.alt) best = Object.assign(m, { at }); }
  if (best.alt < 0) best = Object.assign(moonAt(new Date(dusk), place), { at: new Date(dusk) });
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return Object.assign(best, { day, label: `${d} ${MONTHS[mo - 1]} ${y}`, name: phaseName(best), lit: Math.round(best.k * 100) });
}

/* ---------- the moon, engraved ----------
   On a dark ground a line is light, so the lit part is what is ruled: closely, and thinner where the seas lie. The
   rest is left to the ground, inside the ring the plate already draws. By day the ring is the sun: the moon is in
   the drawing all the same, not shown, so that the day's drawing can turn into the night's (src/lib/schemes.mjs). */
const SEAS = [[-0.25, 0.5, 0.3, 0.26], [0.28, 0.42, 0.17, 0.17], [0.42, 0.12, 0.2, 0.19], [0.72, 0.28, 0.1, 0.12], [0.62, -0.12, 0.13, 0.16], [0.45, -0.3, 0.09, 0.09],
  [-0.6, 0.15, 0.2, 0.36], [-0.5, -0.42, 0.1, 0.1], [-0.16, -0.38, 0.2, 0.17], [0.05, 0.02, 0.12, 0.1]];   // x right, y up, as the north-up face is seen
export function moonMarkup(cx, cy, R, m, ink, shown = true) {
  const th = m.limb * rad, ux = -Math.sin(th), uy = -Math.cos(th), t = 2 * m.k - 1, cq = cos(m.q), sq = sin(m.q);
  const lit = (x, y) => { const a = x * ux + y * uy, b = -x * uy + y * ux, d = R * R - b * b; return d > 0 && a * a < d && a > -t * Math.sqrt(d); };
  const sea = (x, y) => { const X = (x * cq + y * sq) / R, Y = (x * sq - y * cq) / R; return SEAS.some(([sx, sy, rx, ry]) => ((X - sx) / rx) ** 2 + ((Y - sy) / ry) ** 2 < 1); };
  const d = ['', ''];
  for (let y = -R + 0.9; y < R; y += 1.3) {
    let run = null, kind = 0;
    const end = (x) => { if (run != null && x - run > 0.45) d[kind] += `M${r(cx + run, 1)} ${r(cy + y, 1)}H${r(cx + x, 1)}`; run = null; };
    for (let x = -R; x <= R + 0.2; x += 0.2) {
      const on = lit(x, y), now = on && sea(x, y) ? 1 : 0;
      if (!on) end(x - 0.2);
      else if (run == null) { run = x; kind = now; }
      else if (now !== kind) { end(x - 0.2); run = x; kind = now; }
    }
    end(R);
  }
  return `<g stroke="${ink}" stroke-linecap="round"${shown ? '' : ' display="none"'}><path d="${d[0]}" stroke-width=".75" stroke-opacity=".92"/><path d="${d[1]}" stroke-width=".55" stroke-opacity=".42"/></g>`;
}
