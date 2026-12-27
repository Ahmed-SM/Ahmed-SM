// plates.js: the engravings between the sheets. Nothing here is an image file: each plate is drawn in the browser,
// in the page's own ink, from a seeded generator, so it is the same picture on every visit and it follows the theme.
// Plate I, Abu Dhabi: dunes under a low sun, as ruled lines over a field of heights, with the far side of each crest
// hidden. Plate II, Ras Al Khaimah: the Hajar range as ridges one behind another, the shaded faces hatched.
// Plate III, Al Ain: a falaj, the channel that shares an oasis's water by turns, drawn to one vanishing point
// between date palms, with one gate open and the others shut.
// The edges of each plate thin out into the paper.
(function () {
  'use strict';
  const Desk = (window.Desk = window.Desk || {});
  const smooth = Desk.smooth;

  /* ---------- noise: smooth, seeded, the same every time ---------- */
  function noise2D(seed) {
    const rnd = Desk.rng(seed), P = new Uint8Array(512), G = new Float32Array(256);
    for (let i = 0; i < 256; i++) { P[i] = i; G[i] = rnd() * 2 - 1; }
    for (let i = 255; i > 0; i--) { const j = (rnd() * (i + 1)) | 0, t = P[i]; P[i] = P[j]; P[j] = t; }
    for (let i = 0; i < 256; i++) P[i + 256] = P[i];
    const f = (t) => t * t * t * (t * (t * 6 - 15) + 10);
    return function (x, y) {
      const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, X = xi & 255, Y = yi & 255;
      const a = G[P[P[X] + Y]], b = G[P[P[X + 1] + Y]], c = G[P[P[X] + Y + 1]], d = G[P[P[X + 1] + Y + 1]];
      const u = f(xf), v = f(yf);
      return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;   // -1 .. 1
    };
  }
  function fbm(n, x, y, oct) { let s = 0, a = 1, f = 1, norm = 0; for (let i = 0; i < oct; i++) { s += a * n(x * f, y * f); norm += a; a *= 0.5; f *= 2.03; } return s / norm; }

  /* ---------- the edges thin out into the paper: a soft mask, cloudy first and then grainy ---------- */
  function dissolve(ctx, W, H, e, seed) {
    const s = 3, w = Math.ceil(W / s), h = Math.ceil(H / s);
    const m = document.createElement('canvas'); m.width = w; m.height = h;
    const mc = m.getContext('2d'), img = mc.createImageData(w, h), n = noise2D(seed), rnd = Desk.rng(seed + 1);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const X = x * s, Y = y * s;
        let a = 1;
        if (e.left) a *= smooth(0, e.left, X);
        if (e.right) a *= smooth(0, e.right, W - X);
        if (e.top) a *= smooth(0, e.top, Y);
        if (e.bottom) a *= smooth(0, e.bottom, H - Y);
        const cloud = fbm(n, X * 0.007, Y * 0.007, 3);
        let v = smooth(0.1, 0.72, a + cloud * 0.42 * (1 - a));
        if (a < 0.86 && rnd() > 0.18 + a * 1.15) v *= 0.22;   // the grain of the paper shows through first
        img.data[(y * w + x) * 4 + 3] = Math.round(255 * v);
      }
    }
    mc.putImageData(img, 0, 0);
    ctx.save();
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'destination-in'; ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(m, 0, 0, w, h, 0, 0, W, H);
    ctx.restore();
  }

  /* ---------- Plate I: dunes ---------- */
  function dunes(ctx, W, H, t, toEdge) {
    const n = noise2D(31), n2 = noise2D(77), rnd = Desk.rng(5);
    const ease = (x) => x * x * (3 - 2 * x);
    const horizon = H * 0.41, sunX = W * 0.64, sunY = H * 0.2, sunR = Math.min(W, H) * 0.088;

    // a low sun warms the paper around it (at night it is the moon, and cooler)
    const g = ctx.createRadialGradient(sunX, sunY, sunR * 0.4, sunX, sunY, H * 0.7);
    g.addColorStop(0, t.wash); g.addColorStop(1, t.washEnd);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = t.ink; ctx.lineCap = 'round'; ctx.lineJoin = 'round';

    // the sky: ruled lines, closer toward the horizon, parting around the sun
    for (let y = H * 0.035; y < horizon - 3;) {
      const k = (y - H * 0.035) / (horizon - H * 0.035);
      ctx.globalAlpha = 0.13 + 0.27 * k; ctx.lineWidth = 0.55;
      ctx.beginPath();
      const seg = (a, b) => { if (b - a > 2) { ctx.moveTo(a, y + (rnd() - 0.5) * 0.5); ctx.lineTo(b, y + (rnd() - 0.5) * 0.5); } };
      for (let x = rnd() * 30; x < W;) {
        const x2 = Math.min(W, x + 24 + rnd() * 110);
        const dy = y - sunY, clear = sunR + 4, half = Math.abs(dy) < clear ? Math.sqrt(clear * clear - dy * dy) : 0;
        if (half && x2 > sunX - half && x < sunX + half) { seg(x, sunX - half); seg(sunX + half, x2); } else seg(x, x2);
        x = x2 + 4 + rnd() * 16;
      }
      ctx.stroke();
      y += (9.5 - 6 * k) * (0.85 + rnd() * 0.3);
    }
    // the sun: a ring, and nothing inside it
    ctx.globalAlpha = 0.85; ctx.lineWidth = 0.85;
    ctx.beginPath(); ctx.arc(sunX, sunY, sunR, 0, 6.2832); ctx.stroke();

    // the field of heights: long crests across the view. Each dune rises slowly on its windward side to a sharp
    // crest, then drops down a straight slip face, which is turned toward us and away from the light.
    function height(u, v) {
      const warp = fbm(n, u * 1.25, v * 1.9, 3) * 0.62;
      let p = v * 4.3 + u * 0.85 + warp * 1.75, q = p - Math.floor(p);
      let prof = q < 0.74 ? Math.sin((q / 0.74) * 1.5708) : Math.pow(1 - (q - 0.74) / 0.26, 1.25);
      let h = prof * (0.4 + 0.6 * (0.5 + 0.5 * n2(u * 0.8 + 3, v * 1.2 + 9)));
      p = v * 9.4 - u * 1.9 + warp * 2.5 + 0.37; q = p - Math.floor(p);
      prof = q < 0.7 ? Math.sin((q / 0.7) * 1.5708) : Math.pow(1 - (q - 0.7) / 0.3, 1.25);
      return h + prof * 0.16 * (0.5 + 0.5 * n(u * 2.2 + 5, v * 2.6));
    }
    const far = H * 1.05 - horizon;
    const yOf = (v, h) => horizon + far * Math.pow(v, 1.5) - h * (H * 0.03 + H * 0.31 * Math.pow(v, 1.15));
    const uOf = (x, v) => 0.5 + (x / W - 0.5) * (1 + (1 - v) * 1.5);

    const cols = Math.ceil(W) + 3, ymin = new Float32Array(cols).fill(1e9), rowY = new Float32Array(cols);
    const B = 6, lines = Array.from({ length: B }, () => new Path2D()), hat = Array.from({ length: B }, () => new Path2D());
    const bucket = (a) => Math.max(0, Math.min(B - 1, Math.floor(a * B)));
    for (let base = H * 1.05, row = 0; base > horizon + 0.8; row++) {
      const v = Math.pow((base - horizon) / far, 1 / 1.5), fade = 0.16 + 0.84 * Math.pow(v, 1.2);
      let px = 0, py = 0, pvis = false;
      for (let x = 0; x <= W; x += 2) {
        const u = uOf(x, v), h = height(u, v), hn = height(u, v + 0.01);
        const y = yOf(v, h) + n(x * 0.045, row * 0.31) * 0.45;
        const vis = y < ymin[x] - 0.2, shade = smooth(0.004, 0.03, h - hn);   // falling toward us: a slip face, in shade
        if (vis && pvis) {
          if (shade > 0.5) {                                                   // the face itself: ruled close and dark
            const p = lines[bucket((0.5 + 0.4 * shade) * fade)]; p.moveTo(px, py); p.lineTo(x, y);
          } else if (n2(x * 0.06, row * 0.8) < 0.12) {                         // lit sand: a thin line that keeps breaking off
            const p = lines[bucket(0.24 * fade)]; p.moveTo(px, py); p.lineTo(x, y);
          }
          if (shade > 0.5 && rnd() < 0.62) {                                   // and hatched again, down the fall line
            const drop = Math.min(ymin[x] - y, 4 + 20 * v);
            if (drop > 1.6) { const jx = (rnd() - 0.5) * 1.6, p = hat[bucket((0.34 + 0.5 * rnd()) * fade)]; p.moveTo(x + jx, y + 0.5); p.lineTo(x + jx - 0.5 - rnd() * 0.8, y + drop * (0.78 + rnd() * 0.22)); }
          }
        }
        rowY[x] = y; px = x; py = y; pvis = vis;
      }
      for (let x = 0; x <= W; x += 2) { if (rowY[x] < ymin[x]) { ymin[x] = rowY[x]; ymin[x + 1] = rowY[x]; } }   // this row now hides what lies behind it
      base -= 1.1 + 2.3 * v;
    }
    for (let i = 0; i < B; i++) {
      ctx.globalAlpha = (i + 0.7) / B;
      ctx.lineWidth = 0.55 + 0.4 * (i / B); ctx.stroke(lines[i]);
      ctx.lineWidth = 0.55; ctx.stroke(hat[i]);
    }
    dissolve(ctx, W, H, { left: W * 0.4, top: H * 0.07, right: toEdge ? 0 : W * 0.07, bottom: H * 0.1 }, 61);
  }

  /* ---------- Plate II: the Hajar range ---------- */
  function jebel(ctx, W, H, t, toEdge) {
    const n = noise2D(19), n2 = noise2D(53), rnd = Desk.rng(23);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = t.ink;
    const line = (x1, y1, x2, y2) => { ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); };

    // a thin sky, ruled, and three birds on it
    ctx.lineWidth = 0.55;
    for (let y = H * 0.05; y < H * 0.5;) {
      const k = (y - H * 0.05) / (H * 0.45);
      ctx.globalAlpha = 0.14 + 0.24 * k; ctx.beginPath();
      for (let x = rnd() * 40; x < W;) { const x2 = Math.min(W, x + 30 + rnd() * 120); line(x, y + (rnd() - 0.5) * 0.5, x2, y + (rnd() - 0.5) * 0.5); x = x2 + 8 + rnd() * 30; }
      ctx.stroke();
      y += (12 - 6 * k) * (0.85 + rnd() * 0.3);
    }
    ctx.globalAlpha = 0.75; ctx.lineWidth = 0.8; ctx.beginPath();
    [[0.38, 0.17, 1], [0.415, 0.2, 0.75], [0.36, 0.215, 0.6]].forEach(([bx, by, s]) => {
      const x = W * bx, y = H * by, w = 5.5 * s;
      ctx.moveTo(x - w, y - w * 0.25); ctx.quadraticCurveTo(x - w * 0.45, y - w * 0.62, x, y); ctx.quadraticCurveTo(x + w * 0.5, y - w * 0.7, x + w * 1.05, y - w * 0.35);
    });
    ctx.stroke();

    const L = 6, step = 1.5, N = Math.ceil(W / step) + 2;
    let ys = new Float32Array(N);
    // a thorn tree, to give the range its size: a leaning trunk, three boughs, a flat scribbled crown and its shadow
    const tree = (x, y, s) => {
      ctx.globalAlpha = 0.95; ctx.lineWidth = 0.95 * s; ctx.beginPath();
      ctx.moveTo(x, y); ctx.quadraticCurveTo(x - 1.5 * s, y - 6 * s, x - 2.5 * s, y - 10 * s);
      ctx.moveTo(x - 2.2 * s, y - 8.5 * s); ctx.lineTo(x - 8 * s, y - 15.5 * s);
      ctx.moveTo(x - 2.4 * s, y - 9.5 * s); ctx.lineTo(x + 4.5 * s, y - 16 * s);
      ctx.moveTo(x - 4.6 * s, y - 11.6 * s); ctx.lineTo(x - 1.5 * s, y - 16.5 * s);
      ctx.stroke();
      ctx.lineWidth = 0.7 * s; ctx.globalAlpha = 0.82; ctx.beginPath();
      for (let j = 0; j < 70; j++) {
        const a = rnd() * 6.2832, r = Math.sqrt(rnd()), cx = x - 1.6 * s + Math.cos(a) * r * 14.5 * s, cy = y - 17.6 * s + Math.sin(a) * r * 3.3 * s, w = (1.4 + rnd() * 3) * s;
        line(cx - w, cy, cx + w, cy + (rnd() - 0.5) * s);
      }
      ctx.stroke();
      ctx.globalAlpha = 0.5; ctx.lineWidth = 0.6; ctx.beginPath();
      for (let j = 0; j < 9; j++) line(x + 2 + j * 1.6 * s, y + 1 + j * 0.25 * s, x + 2 + j * 1.6 * s + (5 + rnd() * 5) * s, y + 1.4 + j * 0.25 * s);
      ctx.stroke();
    };
    for (let k = 0; k < L; k++) {
      const d = k / (L - 1);                               // 0, the far massif .. 1, the nearest spur
      const base = H * (0.54 + 0.47 * d), amp = H * (0.43 - 0.23 * d), f = 1.7 + d * 1.5, off = k * 37.7;
      const ink = 0.5 + 0.5 * d;                            // nearer is darker: the air between does the rest
      ys = new Float32Array(N);
      for (let i = 0; i < N; i++) {
        const u = (i * step) / W;
        let r = 0, a = 1, ff = f, norm = 0;                // ridged noise: creases turned into crests
        for (let o = 0; o < 5; o++) { const v = 1 - Math.abs(n(u * ff + off, o * 9.1 + off)); r += a * v * v; norm += a; a *= 0.5; ff *= 2.05; }
        r /= norm;
        // the massif stands right of centre and falls away to the left, toward the plain
        const env = k === 0 ? 0.3 + 0.7 * smooth(0.08, 0.62, u) * (1 - 0.3 * smooth(0.8, 1, u)) : 0.5 + 0.5 * (0.5 + 0.5 * n2(u * 1.4 + off, 1.7));
        ys[i] = base - amp * r * env;
      }

      // this range hides what stands behind it
      ctx.save(); ctx.globalCompositeOperation = 'destination-out'; ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.moveTo(-2, ys[0]);
      for (let i = 0; i < N; i++) ctx.lineTo(i * step, ys[i]);
      ctx.lineTo(W + 2, H + 4); ctx.lineTo(-2, H + 4); ctx.closePath(); ctx.fill(); ctx.restore();

      // the faces turned from the light are hatched, down the fall of the rock
      const near = new Path2D(), soft = new Path2D();
      for (let x = rnd() * 3; x < W; x += (2.5 - 0.7 * d) * (0.75 + rnd() * 0.5)) {
        const i = Math.min(N - 3, Math.max(2, (x / step) | 0));
        const slope = (ys[i + 2] - ys[i - 2]) / (step * 4);            // above zero: falling to the right
        const shadow = smooth(-0.2, 0.6, slope);
        if (shadow < 0.3 && rnd() < 0.8) continue;                     // the lit side stays mostly paper
        const under = base - ys[i], len = Math.min(under, amp * 0.5) * (0.14 + 0.86 * shadow) * (0.5 + rnd() * 0.6);
        const lean = 0.4 + (rnd() - 0.5) * 0.14, y0 = ys[i] + 1.2 + rnd() * 2.2;
        near.moveTo(x, y0); near.lineTo(x + lean * len * 0.55, y0 + len * 0.55);
        soft.moveTo(x + lean * len * 0.55, y0 + len * 0.55); soft.lineTo(x + lean * len, y0 + len);
      }
      // spurs come down from the peaks toward us; each throws a little shade to its right
      const spur = new Path2D(), spurShade = new Path2D();
      for (let i = 6; i < N - 6; i += 4) {
        if (ys[i] > ys[i - 4] || ys[i] > ys[i + 4] || base - ys[i] < amp * 0.22 || rnd() > 0.8) continue;
        let x = i * step, y = ys[i];
        const len = (base - y) * (0.45 + rnd() * 0.42), lean = -0.2 - rnd() * 0.55, steps = Math.max(3, Math.round(len / 5));
        spur.moveTo(x, y);
        for (let s = 0; s < steps; s++) {
          x += lean * 5 + n(x * 0.06, y * 0.06 + off) * 2.6; y += 5;
          spur.lineTo(x, y);
          if (rnd() < 0.82) { const w = 3 + rnd() * (7 + 15 * (1 - s / steps)); spurShade.moveTo(x + 1, y - 1); spurShade.lineTo(x + w, y + 3 + rnd() * 6); }
        }
      }
      ctx.lineWidth = 0.6 + 0.3 * d;
      ctx.globalAlpha = ink * 0.9; ctx.stroke(near);
      ctx.globalAlpha = ink * 0.5; ctx.stroke(soft);
      ctx.globalAlpha = ink * 0.62; ctx.stroke(spurShade);
      ctx.lineWidth = 0.75 + 0.4 * d; ctx.globalAlpha = ink * 0.95; ctx.stroke(spur);

      // the skyline itself, heavier where it falls into shade
      for (let pass = 0; pass < 2; pass++) {
        ctx.beginPath();
        for (let i = 1; i < N; i++) {
          const dark = ys[i] - ys[i - 1] > 0.12;
          if (dark === (pass === 1) && n2(i * 0.11, k * 3.3) > -0.72) line((i - 1) * step, ys[i - 1], i * step, ys[i]);
        }
        ctx.lineWidth = (pass ? 1.15 : 0.75) + 0.5 * d; ctx.globalAlpha = Math.min(1, ink * (pass ? 1.3 : 0.95)); ctx.stroke();
      }
      if (k === L - 2) {                                  // two trees on this ridge, to the right, where no sheet is laid over the plate
        const ts = Math.max(1, H / 330), at = (x) => ys[Math.min(N - 1, Math.round(x / step))] + 1.5;
        tree(W * 0.7, at(W * 0.7), ts * 1.2); tree(W * 0.79, at(W * 0.79), ts * 0.8);
      }
    }

    // the gravel plain at the foot
    const foot = (x) => ys[Math.min(N - 1, Math.max(0, Math.round(x / step)))];
    ctx.globalAlpha = 0.5; ctx.lineWidth = 0.6; ctx.beginPath();
    for (let j = 0; j < 90; j++) {
      const x = rnd() * W, y = foot(x) + 6 + rnd() * rnd() * H * 0.1, w = 4 + rnd() * 16;
      line(x, y, x + w, y + (rnd() - 0.5) * 0.8);
    }
    ctx.stroke();

    dissolve(ctx, W, H, { left: W * 0.34, top: H * 0.06, right: toEdge ? 0 : W * 0.07, bottom: H * 0.1 }, 67);
  }

  /* ---------- Plate III: a falaj ---------- */
  function falaj(ctx, W, H, t, toEdge) {
    const n = noise2D(43), n2 = noise2D(89), rnd = Desk.rng(11);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = t.ink;
    const line = (x1, y1, x2, y2) => { ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); };
    // whatever is drawn next stands in front of what is already there
    const hide = (path) => { ctx.save(); ctx.globalCompositeOperation = 'destination-out'; ctx.globalAlpha = 1; ctx.fillStyle = '#000'; ctx.fill(path); ctx.restore(); };
    // One vanishing point. z is 1 at our feet and 0 at the horizon; s is a distance to the side of the channel's
    // middle, in pixels as it would measure at our feet.
    const hy = H * 0.43, vx = W * 0.6, x0 = W * 0.82, wc = W * 0.06, kb = W * 0.018, out = wc + kb;
    const yOf = (z) => hy + (H * 1.04 - hy) * z, xOf = (s, z) => vx + (x0 - vx + s) * z;
    const tallOf = (z, k) => H * 0.8 * z * k;
    // Three gardens. Each is a palm in a basin, fed by a side channel with a gate where it leaves the falaj.
    // One gate is open and its basin is full: it is that garden's turn. The others wait, dry.
    const gardens = [{ side: -1, z: 0.64, s: -0.37, k: 1, lean: 0.07, open: true }, { side: 1, z: 0.415, s: 0.41, k: 1.04, lean: -0.05, open: false }, { side: -1, z: 0.268, s: -0.78, k: 1, lean: 0.04, open: false }]
      .map((g) => {
        const px = xOf(g.s * W, g.z), py = yOf(g.z), hgt = tallOf(g.z, g.k), rx = hgt * 0.3, ry = Math.max(2.6, rx * 0.27), half = Math.max(2.2, ry * 0.36);
        return Object.assign(g, { px, py, hgt, rx, ry, half, z1: g.z - half / (H * 1.04 - hy), z2: g.z + half / (H * 1.04 - hy) });
      });

    // the sky, ruled
    ctx.lineWidth = 0.55;
    for (let y = H * 0.05; y < hy - 2;) {
      const k = (y - H * 0.05) / (hy - H * 0.05);
      ctx.globalAlpha = 0.13 + 0.25 * k; ctx.beginPath();
      for (let x = rnd() * 40; x < W;) { const x2 = Math.min(W, x + 28 + rnd() * 120); line(x, y + (rnd() - 0.5) * 0.5, x2, y + (rnd() - 0.5) * 0.5); x = x2 + 6 + rnd() * 26; }
      ctx.stroke();
      y += (11 - 6.5 * k) * (0.85 + rnd() * 0.3);
    }

    // Jebel Hafeet, far off: a long back that rises out of the plain and tails away
    const step = 2, N = Math.ceil(W / step) + 2, ys = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const u = (i * step) / W;
      let r = 0, a = 1, f = 2.4, norm = 0;
      for (let o = 0; o < 4; o++) { const v = 1 - Math.abs(n(u * f + 7.3, o * 5.7 + 1.1)); r += a * v * v; norm += a; a *= 0.5; f *= 2.1; }
      const env = smooth(0.2, 0.46, u) * (1 - 0.6 * smooth(0.66, 1, u));
      ys[i] = hy - H * (0.03 + 0.2 * (r / norm)) * env;
    }
    const mass = new Path2D(); mass.moveTo(-2, hy + 1);
    for (let i = 0; i < N; i++) mass.lineTo(i * step, ys[i]);
    mass.lineTo(W + 2, hy + 1); mass.closePath(); hide(mass);
    ctx.globalAlpha = 0.46; ctx.lineWidth = 0.55; ctx.beginPath();
    for (let x = rnd() * 3; x < W; x += 2.2 * (0.75 + rnd() * 0.5)) {
      const i = Math.min(N - 3, Math.max(2, (x / step) | 0)), slope = (ys[i + 2] - ys[i - 2]) / (step * 4), shadow = smooth(-0.15, 0.5, slope);
      if (shadow < 0.3 && rnd() < 0.84) continue;
      const len = (hy - ys[i]) * (0.25 + 0.7 * shadow) * (0.5 + rnd() * 0.5);
      if (len > 1.5) line(x, ys[i] + 1, x + len * 0.4, ys[i] + 1 + len);
    }
    ctx.stroke();
    ctx.globalAlpha = 0.72; ctx.lineWidth = 0.85; ctx.beginPath();
    for (let i = 1; i < N; i++) if (hy - ys[i] > 0.8 && n2(i * 0.11, 3.3) > -0.74) line((i - 1) * step, ys[i - 1], i * step, ys[i]);
    ctx.stroke();

    // the floor of the oasis: short dry strokes, row on row, closing up toward the horizon as evenly spaced ground does
    ctx.lineWidth = 0.55;
    for (let i = 0, last = 1e9; i < 400; i++) {
      const z = 1 / (1 + i * 0.07), y = yOf(z);
      if (last - y < 1.8 || z < 0.03) break;
      last = y;
      ctx.globalAlpha = 0.24 + 0.16 * (1 - z); ctx.beginPath();
      for (let x = rnd() * 50 * z; x < W;) {
        const l = (3 + rnd() * 15) * (0.35 + z);
        line(x, y + (rnd() - 0.5) * 1.2, x + l, y + (rnd() - 0.5) * 1.2);
        x += l + (7 + rnd() * 46) * (0.3 + z);
      }
      ctx.stroke();
    }

    // the falaj, its side channels and the basins are cut out of the ground
    const zf = 0.035, zn = 1.06;
    const bed = new Path2D();
    bed.moveTo(xOf(-out, zf), yOf(zf)); bed.lineTo(xOf(out, zf), yOf(zf)); bed.lineTo(xOf(out, zn), yOf(zn)); bed.lineTo(xOf(-out, zn), yOf(zn)); bed.closePath();
    gardens.forEach((g) => {
      bed.moveTo(xOf(g.side * wc, g.z1), g.py - g.half - 2); bed.lineTo(g.px, g.py - g.half - 2); bed.lineTo(g.px, g.py + g.half + 2); bed.lineTo(xOf(g.side * wc, g.z2), g.py + g.half + 2); bed.closePath();
      bed.moveTo(g.px + g.rx + 2, g.py); bed.ellipse(g.px, g.py, g.rx + 2, g.ry + 1.5, 0, 0, 6.2832);
    });
    hide(bed);

    // water: short strokes lying flat, closer together with distance. The left kerb throws its shade on it
    const inMouth = (side, z) => gardens.some((g) => g.side === side && z > g.z1 - 0.004 && z < g.z2 + 0.004);
    ctx.lineWidth = 0.6;
    for (let i = 0, last = 1e9; i < 900; i++) {
      const z = zn / (1 + i * 0.03), y = yOf(z);
      if (z < zf) break;
      if (last - y < 1.2) continue;
      last = y;
      const w = wc * z;
      ctx.globalAlpha = 0.4 + 0.3 * (1 - z); ctx.beginPath();
      line(xOf(-wc, z) + 0.5, y, xOf(-wc, z) + w * (0.34 + rnd() * 0.26), y);                       // the shade of the kerb
      for (let k = 0; k < 3; k++) if (rnd() < 0.55) { const c = xOf((rnd() * 1.2 - 0.3) * wc, z), l = (3 + rnd() * 12) * z + 1; line(Math.max(xOf(-wc, z) + 1, c - l), y, Math.min(xOf(wc, z) - 1, c + l), y); }
      ctx.stroke();
    }

    // the kerbs: two lines to a side, broken where a side channel leaves, and jointed stone by stone
    ctx.globalAlpha = 0.92; ctx.lineWidth = 1; ctx.beginPath();
    [-1, 1].forEach((side) => [wc, out].forEach((s) => {
      let from = zf;
      gardens.filter((g) => g.side === side).sort((a, b) => a.z1 - b.z1).forEach((g) => { line(xOf(side * s, from), yOf(from), xOf(side * s, g.z1), yOf(g.z1)); from = g.z2; });
      line(xOf(side * s, from), yOf(from), xOf(side * s, zn), yOf(zn));
    }));
    ctx.stroke();
    ctx.globalAlpha = 0.62; ctx.lineWidth = 0.6; ctx.beginPath();
    for (let i = 0, last = 1e9; i < 300; i++) {
      const z = zn / (1 + i * 0.075), y = yOf(z);
      if (z < 0.07 || last - y < 2.6) break;
      last = y;
      [-1, 1].forEach((side) => { if (!inMouth(side, z)) line(xOf(side * wc, z), y, xOf(side * out, z), y); });
    }
    ctx.stroke();

    gardens.forEach((g) => {
      const y1 = g.py - g.half, y2 = g.py + g.half, xa = xOf(g.side * out, g.z1), xb = xOf(g.side * out, g.z2);
      const reach = g.rx * Math.sqrt(Math.max(0, 1 - (g.half / g.ry) * (g.half / g.ry))), end = g.px - g.side * reach;     // where the side channel meets the basin
      // the side channel: a bank on each side
      ctx.globalAlpha = 0.88; ctx.lineWidth = 0.9; ctx.beginPath();
      line(xa, y1, end, y1); line(xb, y2, end, y2);
      ctx.stroke();
      ctx.globalAlpha = 0.5; ctx.lineWidth = 0.55; ctx.beginPath();
      line(xa, y1 - 2, end, y1 - 2); line(xb, y2 + 2, end, y2 + 2);
      ctx.stroke();
      // the basin: a round bank, drawn as the ellipse the eye makes of it
      ctx.globalAlpha = 0.88; ctx.lineWidth = 0.9; ctx.beginPath();
      const open = Math.asin(Math.min(1, g.half / g.ry));                                   // the bank is broken where the channel comes in
      if (g.side < 0) ctx.ellipse(g.px, g.py, g.rx, g.ry, 0, open, 6.2832 - open); else ctx.ellipse(g.px, g.py, g.rx, g.ry, 0, Math.PI + open, Math.PI * 3 - open);
      ctx.stroke();
      ctx.globalAlpha = 0.5; ctx.lineWidth = 0.55; ctx.beginPath(); ctx.ellipse(g.px, g.py, g.rx + 2, g.ry + 1.5, 0, 0, 6.2832); ctx.stroke();
      // water where the gate is open; cracked mud where it is shut
      ctx.lineWidth = 0.6; ctx.beginPath();
      const span = Math.abs(end - xa);
      if (g.open) {
        ctx.globalAlpha = 0.56;
        for (let y = y1 + 1.4; y < y2 - 0.6; y += 1.9 + rnd() * 0.9) for (let x = rnd() * 8; x < span;) { const l = 4 + rnd() * 16; line(xa + g.side * x, y, xa + g.side * Math.min(span, x + l), y); x += l + 3 + rnd() * 12; }
        for (let y = g.py - g.ry + 1.6; y < g.py + g.ry - 1; y += 1.9 + rnd() * 0.9) {
          const half = (g.rx - 1.5) * Math.sqrt(Math.max(0, 1 - Math.pow((y - g.py) / g.ry, 2)));
          for (let x = -half + rnd() * 6; x < half;) { const l = 4 + rnd() * 18; line(g.px + x, y, g.px + Math.min(half, x + l), y); x += l + 3 + rnd() * 10; }
        }
      } else {
        ctx.globalAlpha = 0.5;
        for (let j = 0; j < Math.max(4, g.rx / 2.2); j++) { const a = rnd() * 6.2832, r = Math.sqrt(rnd()) * 0.86, px = g.px + Math.cos(a) * r * g.rx, py = g.py + Math.sin(a) * r * g.ry; line(px, py, px + 2 + rnd() * 3, py + (rnd() - 0.5) * 1.6); }
      }
      ctx.stroke();

      // the gate: two posts and a lintel across the mouth, and a slab that slides between them
      const gx = (z) => xOf(g.side * (wc + kb * 0.5), z), tall = (z) => H * 0.1 * z;
      const p1 = [gx(g.z1), yOf(g.z1)], p2 = [gx(g.z2), yOf(g.z2)], h1 = tall(g.z1), h2 = tall(g.z2), up = g.open ? 0.9 : 0;
      const slab = new Path2D();
      slab.moveTo(p1[0], p1[1] - up * h1); slab.lineTo(p2[0], p2[1] - up * h2); slab.lineTo(p2[0], p2[1] - (up + 1) * h2); slab.lineTo(p1[0], p1[1] - (up + 1) * h1); slab.closePath();
      hide(slab);
      ctx.globalAlpha = 0.95; ctx.lineWidth = 1; ctx.stroke(slab);
      ctx.save(); ctx.clip(slab);
      ctx.globalAlpha = 0.8; ctx.lineWidth = 0.6; ctx.beginPath();
      for (let x = Math.min(p1[0], p2[0]) - 2; x < Math.max(p1[0], p2[0]) + 2; x += 1.7) line(x, p1[1] - 3 * h2, x + 0.6, p2[1] + 2);
      ctx.stroke(); ctx.restore();
      ctx.globalAlpha = 0.95; ctx.lineWidth = 1.5; ctx.beginPath();
      line(p1[0], p1[1], p1[0], p1[1] - 2.1 * h1); line(p2[0], p2[1], p2[0], p2[1] - 2.1 * h2);
      line(p1[0], p1[1] - 2.1 * h1, p2[0], p2[1] - 2.1 * h2);
      ctx.stroke();
    });

    // a date palm: a ringed trunk, and fronds that leave the crown, arch and hang, feathered down both sides
    function palm(x, y, hgt, lean, fine) {
      const tx = x + lean * hgt, ty = y - hgt, cx = x + lean * hgt * 0.2, cy = y - hgt * 0.55;
      const at = (u) => { const a = (1 - u) * (1 - u), b2 = 2 * (1 - u) * u, c = u * u; return [a * x + b2 * cx + c * tx, a * y + b2 * cy + c * ty]; };
      const wide = (u) => hgt * (0.05 - 0.02 * u);
      // its shadow lies on the ground to the right
      ctx.globalAlpha = 0.42; ctx.lineWidth = 0.6; ctx.beginPath();
      const sr = hgt * 0.3, sh = Math.max(1.5, hgt * 0.032);
      for (let dy = -sh; dy <= sh; dy += 1.5) { const k = Math.sqrt(Math.max(0, 1 - (dy / sh) * (dy / sh))), c = x + hgt * 0.34; line(c - sr * k * (0.7 + rnd() * 0.3), y + 1 + dy, c + sr * k * (0.7 + rnd() * 0.3), y + 1 + dy); }
      ctx.stroke();
      const body = new Path2D();
      for (let u = 0; u <= 1.001; u += 0.1) { const p = at(u); body[u ? 'lineTo' : 'moveTo'](p[0] - wide(u) / 2, p[1]); }
      for (let u = 1; u >= -0.001; u -= 0.1) { const p = at(u); body.lineTo(p[0] + wide(u) / 2, p[1]); }
      body.closePath(); hide(body);
      ctx.globalAlpha = 0.92; ctx.lineWidth = fine ? 0.9 : 0.7; ctx.stroke(body);
      // the scars of old fronds, and shade down the right of the trunk
      ctx.globalAlpha = 0.7; ctx.lineWidth = 0.55; ctx.beginPath();
      const rings = Math.max(5, Math.round(hgt / (fine ? 5 : 4)));
      for (let j = 1; j < rings; j++) {
        const u = j / rings, p = at(u), w = wide(u) / 2, tilt = (j % 2 ? 1 : -1) * w * 0.5;
        line(p[0] - w, p[1] + tilt, p[0] + w, p[1] - tilt);
        if (fine) line(p[0] + w * 0.15, p[1] - w * 0.2, p[0] + w * 0.95, p[1] + w * 0.5);
      }
      ctx.stroke();
      // behind the heart of the crown the sky is left blank
      const reach = hgt * 0.4;
      ctx.save(); ctx.globalCompositeOperation = 'destination-out'; ctx.globalAlpha = 1;
      const g = ctx.createRadialGradient(tx, ty, 0, tx, ty, reach * 0.5);
      g.addColorStop(0, 'rgba(0,0,0,.9)'); g.addColorStop(0.4, 'rgba(0,0,0,.72)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(tx, ty, reach * 0.5, 0, 6.2832); ctx.fill(); ctx.restore();
      const count = fine ? 15 : 8, ribs = new Path2D(), leaves = new Path2D();
      for (let j = 0; j < count; j++) {
        const a = -Math.PI * (j + 0.5 + (rnd() - 0.5) * 0.5) / count * 1.24 + 0.38, len = reach * (0.82 + rnd() * 0.36);
        const dx = Math.cos(a), dy = Math.sin(a), droop = len * (0.3 + 0.62 * Math.abs(dx)), sway = (dx >= 0 ? 1 : -1) * len * 0.16 * (1 - Math.abs(dx));
        const pt = (u) => [tx + dx * len * u + sway * u * u, ty + dy * len * u + droop * u * u];
        const leaflets = Math.max(5, Math.min(30, Math.round(len / (fine ? 2.5 : 3.2))));
        let prev = pt(0);
        ribs.moveTo(prev[0], prev[1]);
        for (let i = 1; i <= leaflets; i++) {
          const u = i / leaflets, p = pt(u), ang = Math.atan2(p[1] - prev[1], p[0] - prev[0]);
          ribs.lineTo(p[0], p[1]);
          if (u > 0.1) {
            const ll = len * 0.2 * (1 - 0.72 * u) * (0.7 + rnd() * 0.4);
            [-1, 1].forEach((sd) => { const la = ang + sd * (0.82 + rnd() * 0.2); leaves.moveTo(p[0], p[1]); leaves.lineTo(p[0] + Math.cos(la) * ll, p[1] + Math.sin(la) * ll + ll * 0.3); });
          }
          prev = p;
        }
      }
      ctx.globalAlpha = 0.9; ctx.lineWidth = fine ? 0.85 : 0.65; ctx.stroke(ribs);
      ctx.globalAlpha = fine ? 0.72 : 0.6; ctx.lineWidth = 0.55; ctx.stroke(leaves);
      if (fine) {   // dates, hanging under the crown
        ctx.globalAlpha = 0.85; ctx.lineWidth = 0.6; ctx.beginPath();
        for (let j = 0; j < 3; j++) { const bx = tx + (j - 1) * hgt * 0.05, by = ty + hgt * (0.1 + rnd() * 0.03); ctx.moveTo(tx, ty + 1); ctx.quadraticCurveTo(bx, ty + hgt * 0.02, bx, by); for (let q = 0; q < 5; q++) line(bx, by, bx + (rnd() - 0.5) * hgt * 0.035, by + hgt * (0.02 + rnd() * 0.025)); }
        ctx.stroke();
      }
    }
    // the groves, far to near, so the near palms stand in front: a far line of them, the gardens, and two by the path
    const palms = [];
    for (let j = 0; j < 24; j++) { const z = 0.075 + rnd() * 0.1, px = W * (0.25 + rnd() * 0.77); if (Math.abs(px - xOf(0, z)) > out * z + 5) palms.push([px, z, 0.7 + rnd() * 0.5, (rnd() - 0.5) * 0.16, false]); }
    gardens.forEach((g) => palms.push([g.px, g.z, g.k, g.lean, true]));
    [[-0.34, 0.33, 0.95, -0.06], [0.95, 0.31, 0.92, 0.06], [0.33, 0.74, 0.9, -0.05]].forEach(([s, z, k, lean]) => palms.push([xOf(s * W, z), z, k, lean, true]));
    palms.sort((a, b) => a[1] - b[1]).forEach(([px, z, k, lean, fine]) => palm(px, yOf(z), tallOf(z, k), lean, fine));

    dissolve(ctx, W, H, { left: W * 0.36, top: H * 0.06, right: toEdge ? 0 : W * 0.07, bottom: H * 0.1 }, 71);
  }

  /* ---------- drawing them: when a plate nears the screen, and again if its size or the theme changes ---------- */
  const PLATES = { dunes, jebel, falaj };
  function draw(canvas) {
    const r = canvas.getBoundingClientRect(), W = Math.round(r.width), H = Math.round(r.height);
    if (W < 60 || H < 60 || !PLATES[canvas.dataset.plate]) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1), dark = !!Desk.theme && Desk.theme() === 'dark';
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    const t = {
      ink: getComputedStyle(document.documentElement).getPropertyValue('--ink').trim() || '#182233',
      wash: dark ? 'rgba(236, 230, 218, .09)' : 'rgba(233, 162, 59, .26)',
      washEnd: dark ? 'rgba(236, 230, 218, 0)' : 'rgba(233, 162, 59, 0)',
    };
    PLATES[canvas.dataset.plate](ctx, W, H, t, r.right >= document.documentElement.clientWidth - 2);
    canvas._w = W; canvas._h = H; canvas._drawn = true;
  }
  const plates = [...document.querySelectorAll('canvas[data-plate]')];
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { io.unobserve(e.target); draw(e.target); } }), { rootMargin: '700px 0px' });
    plates.forEach((c) => io.observe(c));
  } else plates.forEach(draw);
  let timer = 0;
  addEventListener('resize', () => {
    clearTimeout(timer);
    timer = setTimeout(() => plates.forEach((c) => { const r = c.getBoundingClientRect(); if (c._drawn && (Math.abs(r.width - c._w) > 6 || Math.abs(r.height - c._h) > 6)) draw(c); }), 180);
  });
  document.addEventListener('desk:theme', () => plates.forEach((c) => { if (c._drawn) draw(c); }));
  Desk.drawPlates = () => plates.forEach(draw);
})();
