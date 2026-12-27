// screens.js: the three screens beside the experience sheets. Each is a small working model of one line of the
// résumé, not a recording. The property test generates its cases and shrinks the one that fails; the events are
// counted as they pass the filter; the markers are clustered again on every frame of the zoom.
// What the résumé states (50%, under one minute, 30%, three bottlenecks) is drawn to scale and nothing more is
// claimed: the generated cases, the five events and the 180 locations are made up here.
(function () {
  'use strict';
  const Desk = window.Desk;
  if (!Desk) return;
  const { sleep, esc } = Desk;

  // before-and-after bars: empty them, or let them grow to the widths written in the markup
  function setBars(root, on) {
    root.querySelectorAll('.bar > i').forEach((b) => {
      if (b.dataset.w == null) b.dataset.w = b.style.getPropertyValue('--w');
      b.style.setProperty('--w', on ? b.dataset.w : '0%');
    });
  }

  /* ================= a property test, in the manner of FsCheck ================= */
  const CAP = 12, CASES = 100;
  // the code under test: a venue that takes bookings and gives seats back
  function apply(booked, cmd, checked) {
    if (cmd.op === 'release') return { booked: booked - Math.min(cmd.n, booked) };
    if (checked && booked + cmd.n > CAP) return { booked, refused: true };
    return { booked: booked + cmd.n };
  }
  // the property. Bookings stay within capacity; and released seats become available, which is to say a booking is
  // refused only when it really does not fit. Gives the index of the command that breaks it, or -1.
  function breaks(cmds, checked) {
    let booked = 0;
    for (let i = 0; i < cmds.length; i++) {
      const r = apply(booked, cmds[i], checked);
      if (r.refused && booked + cmds[i].n <= CAP) return i;
      booked = r.booked;
      if (booked < 0 || booked > CAP) return i;
    }
    return -1;
  }
  // the generator: short lists of commands, bolder as the run goes on (FsCheck calls this the size)
  function gen(rnd, size) {
    const len = 1 + Math.floor(rnd() * 3), top = Math.min(16, 4 + size);
    return Array.from({ length: len }, () => (rnd() < 0.68 ? { op: 'book', n: 1 + Math.floor(rnd() * top) } : { op: 'release', n: 1 + Math.floor(rnd() * Math.min(6, top)) }));
  }
  // shrinking: drop a command, or make a number smaller, for as long as the case still fails
  function* smaller(cmds) {
    for (let i = 0; i < cmds.length; i++) yield cmds.filter((_, j) => j !== i);
    for (let i = 0; i < cmds.length; i++) {
      for (const n of new Set([1, Math.ceil(cmds[i].n / 2), cmds[i].n - 1])) if (n >= 1 && n < cmds[i].n) yield cmds.map((c, j) => (j === i ? { op: c.op, n } : c));
    }
  }
  function shrink(cmds, checked) {
    const steps = [];
    for (let found = true; found;) {
      found = false;
      for (const c of smaller(cmds)) if (c.length && breaks(c, checked) >= 0) { cmds = c; steps.push(c); found = true; break; }
    }
    return steps;
  }
  Desk.property = { CAP, CASES, apply, breaks, gen, shrink };

  (function property() {
    const card = document.getElementById('prop');
    if (!card) return;
    const $ = (s) => card.querySelector(s);
    const el = { count: $('[data-prop-count]'), seats: $('[data-prop-seats]'), kase: $('[data-prop-case]'), cmds: $('[data-prop-cmds]'), run: $('[data-prop-run]'), term: $('[data-prop-term]'), choice: $('.choice') };
    const impls = [...card.querySelectorAll('[data-prop-impl]')];
    const cells = [...el.seats.children].slice(0, CAP), over = el.seats.querySelector('.over');
    const STORY_SEED = 484025;   // a run that fails at case 11 once the check is removed, and shrinks to one booking of 13
    let seed = STORY_SEED, checked = true, job = 0;

    const words = (cmds) => cmds.map((c) => `${c.op} ${c.n}`).join(' · ');
    function seats(booked) {
      cells.forEach((c, i) => c.classList.toggle('on', i < booked));
      over.classList.toggle('on', booked > CAP);
      el.count.textContent = `${booked} of ${CAP} booked`;
      el.count.style.color = booked > CAP ? 'var(--block)' : '';
    }
    // the commands of a case, each with where it left the venue. upto: only the first so many
    function rows(cmds, upto, fresh) {
      const stop = breaks(cmds, checked), last = Math.min(upto == null ? cmds.length : upto, stop < 0 ? cmds.length : stop + 1);
      let booked = 0, html = '';
      for (let i = 0; i < last; i++) {
        const r = apply(booked, cmds[i], checked);
        booked = r.booked;
        html += `<li class="grid-cols-[minmax(0,1fr)_auto] px-2${fresh && i === last - 1 ? ' is-new' : ''}"><span>${cmds[i].op} ${cmds[i].n}</span><span${i === stop ? ' style="color: var(--block)"' : ' class="dim"'}>${r.refused ? 'refused, ' : ''}${booked} of ${CAP}</span></li>`;
      }
      el.cmds.innerHTML = html;
      seats(booked);
    }
    function setImpl(ok) {
      checked = ok;
      impls.forEach((b) => { const on = (b.dataset.propImpl === 'ok') === ok; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; });
    }

    async function falsified(cmds, n, live) {
      const head = `<span style="color: var(--block)">Falsifiable</span>, after ${n} test${n === 1 ? '' : 's'}`;
      el.term.innerHTML = `${head}. <span class="dim">Shrinking…</span>`;
      await sleep(1000);
      if (!live()) return;
      const steps = shrink(cmds, checked);
      for (let s = 0; s < steps.length; s++) {
        el.kase.textContent = `shrink ${s + 1} of ${steps.length}`;
        rows(steps[s]);
        await sleep(460);
        if (!live()) return;
      }
      const least = steps.length ? steps[steps.length - 1] : cmds;
      rows(least);
      el.kase.textContent = `stopped at case ${n}`;
      el.term.innerHTML = `${head} (${steps.length} shrink${steps.length === 1 ? '' : 's'})\n<span class="dim">Original  </span>${esc(words(cmds))}\n<span class="dim">Shrunk    </span>${esc(words(least))}`;
    }
    // one run: a hundred generated cases against the code as it stands. The first two are shown a command at a time
    async function test(live, quick) {
      const rnd = Desk.rng(seed);
      el.term.innerHTML = '<span class="dim">Running the cases…</span>';
      for (let i = 1; i <= CASES; i++) {
        const cmds = gen(rnd, i), stop = breaks(cmds, checked), bad = stop >= 0, slow = !Desk.still && (bad || (!quick && i <= 2));
        el.kase.textContent = `case ${i} of ${CASES}`;
        if (slow) {
          for (let k = 1; k <= (bad ? stop + 1 : cmds.length); k++) { rows(cmds, k, true); await sleep(bad ? 420 : 300); if (!live()) return; }
        } else rows(cmds);
        if (bad) return falsified(cmds, i, live);
        await sleep(slow ? 320 : Math.max(8, 130 * Math.pow(0.9, i)));
        if (!live()) return;
      }
      el.term.innerHTML = `<span style="color: var(--allow)">Ok</span>, passed ${CASES} tests.`;
    }

    // the story: the check in place, and every case passes; the check removed, and the same cases find the hole and
    // shrink it; the check back, and it rests there
    const story = Desk.story(card, async (alive) => {
      const my = ++job, live = () => alive() && my === job;
      el.term.setAttribute('aria-live', 'off');
      seed = STORY_SEED;
      setImpl(true); await test(live);
      if (!live()) return;
      await sleep(1200);
      if (!live()) return;
      setImpl(false); await test(live);
      if (!live()) return;
      await sleep(3600);
      if (!live()) return;
      setImpl(true); await test(live, true);
    }, 0.45);
    async function manual() {
      story.stop();
      const my = ++job, live = () => my === job;
      el.term.setAttribute('aria-live', 'polite');
      card.classList.remove('is-done'); card.classList.add('is-playing');
      await test(live);
      if (live()) { card.classList.remove('is-playing'); card.classList.add('is-done'); }
    }
    el.run.addEventListener('click', () => { seed = (Math.imul(seed, 31) + 17) >>> 0; manual(); });   // new cases each time
    impls.forEach((b) => b.addEventListener('click', () => { setImpl(b.dataset.propImpl === 'ok'); manual(); }));
    el.choice.addEventListener('keydown', (e) => {   // a radio group answers to the arrow keys
      if (!/^Arrow/.test(e.key)) return;
      e.preventDefault();
      const next = impls[(impls.indexOf(document.activeElement) + (/Right|Down/.test(e.key) ? 1 : impls.length - 1)) % impls.length];
      next.focus(); next.click();
    });
    setImpl(true);
  })();

  /* ================= events between services ================= */
  (function route() {
    const card = document.getElementById('route');
    if (!card) return;
    const flow = card.querySelector('[data-route-flow]'), [e1, e2] = flow.querySelectorAll('.edge'), [n1, core, n3] = flow.querySelectorAll('.node');
    const note = core.querySelector('span'), count = card.querySelector('[data-route-count]'), fill = card.querySelector('[data-route-fill]');
    const bars = card.querySelector('[data-route-bars]'), tags = [...card.querySelectorAll('[data-route-tags] li')];
    const MATCH = [true, true, false, true, false];   // does each change match the filter?
    const tell = (n, r, f) => { count.innerHTML = `<span class="dim">events </span>${n}<span class="dim"> · routed </span>${r}<span class="dim"> · filtered out </span>${f}`; };
    const rest = () => { tell(5, 3, 2); note.textContent = 'Pipes · filter'; setBars(bars, true); fill.style.width = '86%'; tags.forEach((t) => t.classList.add('on')); };

    Desk.story(card, async (alive) => {
      if (Desk.still) { rest(); return; }
      tell(0, 0, 0); setBars(bars, false); fill.style.width = '0%'; tags.forEach((t) => t.classList.remove('on'));
      e2.classList.remove('run', 'drop');
      await sleep(500);
      if (!alive()) return;
      let routed = 0, dropped = 0;
      for (let i = 0; i < MATCH.length; i++) {
        e1.style.setProperty('--pkt', 'var(--d-text)'); Desk.kick(e1, 'run'); Desk.kick(n1, 'ping');
        await sleep(780);
        if (!alive()) return;
        const ok = MATCH[i], colour = ok ? 'var(--allow)' : 'var(--block)';
        core.style.setProperty('--ping', colour); Desk.kick(core, 'ping');
        note.textContent = ok ? 'filter · match' : 'filter · no match';
        e2.classList.remove('run', 'drop'); e2.style.setProperty('--pkt', colour); Desk.kick(e2, ok ? 'run' : 'drop');
        if (ok) routed++; else dropped++;
        tell(i + 1, routed, dropped);
        await sleep(760);
        if (!alive()) return;
        if (ok) { n3.style.setProperty('--ping', colour); Desk.kick(n3, 'ping'); }
        await sleep(260);
        if (!alive()) return;
      }
      note.textContent = 'Pipes · filter';
      setBars(bars, true);
      await sleep(1000);
      if (!alive()) return;
      fill.style.width = '86%';
      await sleep(1000);
      if (!alive()) return;
      for (const t of tags) { t.classList.add('on'); await sleep(340); if (!alive()) return; }
    }, 0.4);
  })();

  /* ================= markers on a map: paged in, then clustered ================= */
  (function map() {
    const card = document.getElementById('map');
    if (!card) return;
    const cv = card.querySelector('[data-map-canvas]'), ctx = cv.getContext('2d');
    const meta = card.querySelector('[data-map-meta]'), stat = card.querySelector('[data-map-stat]'), zoom = card.querySelector('[data-map-zoom]'), bars = card.querySelector('.bars');
    const N = 180, PAGES = 6, PER = N / PAGES, RADIUS = 25, REST = 0, NEAR = 0.34, FOCUS = [0.47, 0.5];

    // a coast across the top, and the places below it: most of them in a handful of towns
    const coast = (x) => 0.15 + 0.045 * Math.sin(x * 7 + 1) + 0.03 * Math.sin(x * 17 + 2) + 0.07 * x;
    const rnd = Desk.rng(2020);
    const gauss = () => (rnd() + rnd() + rnd() + rnd() - 2) / 0.577;
    const TOWNS = [[0.47, 0.5, 0.075], [0.2, 0.42, 0.06], [0.74, 0.44, 0.055], [0.62, 0.78, 0.06], [0.3, 0.8, 0.05], [0.88, 0.74, 0.04]];
    const pts = [];
    while (pts.length < N) {
      let p;
      if (rnd() < 0.13) p = { x: 0.03 + rnd() * 0.94, y: 0.05 + rnd() * 0.9 };
      else { const t = TOWNS[Math.floor(Math.pow(rnd(), 1.5) * TOWNS.length)]; p = { x: t[0] + gauss() * t[2], y: t[1] + gauss() * t[2] * 1.15 }; }
      if (p.x > 0.02 && p.x < 0.98 && p.y < 0.97 && p.y > coast(p.x) + 0.035) pts.push(p);
    }
    const ROADS = [[1, 0, 2], [0, 3, 5], [0, 4]];

    const state = { loaded: N, z: REST, fresh: Infinity, W: 0, H: 0 };
    let ink = {};
    function palette() {
      const cs = getComputedStyle(card), v = (n) => cs.getPropertyValue(n).trim();
      ink = { text: v('--d-text') || '#F1ECE2', dim: v('--d-dim') || '#98A1AD', bg: v('--d-bg') || '#0E1319', hot: v('--saffron') || '#E9A23B' };
    }
    function size() {
      const r = cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
      if (r.width < 20) return false;
      state.W = r.width; state.H = r.height;
      cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return true;
    }
    function draw() {
      const { W, H, z } = state;
      if (!W) return;
      // zooming in grows the map about its busiest town
      const s = 1 + z * 3.4, k = Math.min(1, z * 2.2), cx = 0.5 + (FOCUS[0] - 0.5) * k, cy = 0.5 + (FOCUS[1] - 0.5) * k;
      const X = (x) => W / 2 + (x - cx) * W * s, Y = (y) => H / 2 + (y - cy) * H * s;
      ctx.clearRect(0, 0, W, H);
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';

      // the graticule
      ctx.strokeStyle = ink.text; ctx.globalAlpha = 0.09; ctx.lineWidth = 0.5; ctx.beginPath();
      for (let g = -1; g <= 2.001; g += 0.125) { ctx.moveTo(X(g), 0); ctx.lineTo(X(g), H); ctx.moveTo(0, Y(g)); ctx.lineTo(W, Y(g)); }
      ctx.stroke();
      // the coast, and the sea lined behind it as an engraver would
      [[0, 0.7, 0.9], [-0.022, 0.34, 0.6], [-0.052, 0.22, 0.55], [-0.092, 0.13, 0.5]].forEach(([off, alpha, width]) => {
        ctx.globalAlpha = alpha; ctx.lineWidth = width; ctx.beginPath();
        for (let x = -0.6; x <= 1.6; x += 0.01) { const px = X(x), py = Y(coast(x) + off); if (x === -0.6) ctx.moveTo(px, py); else ctx.lineTo(px, py); }
        ctx.stroke();
      });
      // roads between the towns
      ctx.globalAlpha = 0.24; ctx.lineWidth = 0.6; ctx.setLineDash([3, 4]); ctx.beginPath();
      ROADS.forEach((road) => road.forEach((t, i) => { const px = X(TOWNS[t][0]), py = Y(TOWNS[t][1]); if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); }));
      ctx.stroke(); ctx.setLineDash([]);

      // cluster what is in view: a place joins the first cluster whose first place is near enough on the screen
      const clusters = [];
      let inView = 0;
      for (let i = 0; i < state.loaded; i++) {
        const px = X(pts[i].x), py = Y(pts[i].y);
        if (px < 4 || px > W - 4 || py < 4 || py > H - 4) continue;
        inView++;
        let c = clusters.find((q) => (q.sx - px) * (q.sx - px) + (q.sy - py) * (q.sy - py) < RADIUS * RADIUS);
        if (!c) { c = { sx: px, sy: py, x: 0, y: 0, n: 0, fresh: false }; clusters.push(c); }
        c.x += px; c.y += py; c.n++;
        if (i >= state.fresh) c.fresh = true;
      }
      let groups = 0, singles = 0;
      ctx.font = '500 10px "JetBrains Mono", ui-monospace, Menlo, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (const c of clusters) {
        const x = c.x / c.n, y = c.y / c.n, colour = c.fresh ? ink.hot : ink.text;
        if (c.n === 1) {
          singles++;
          ctx.globalAlpha = 1; ctx.fillStyle = colour; ctx.beginPath(); ctx.arc(x, y, 2.2, 0, 6.2832); ctx.fill();
          continue;
        }
        groups++;
        const r = 6.5 + 2.1 * Math.sqrt(c.n);
        ctx.globalAlpha = 1; ctx.fillStyle = ink.bg; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill();
        ctx.strokeStyle = colour; ctx.lineWidth = 0.8; ctx.stroke();
        if (c.n >= 20) { ctx.globalAlpha = 0.4; ctx.beginPath(); ctx.arc(x, y, r + 3, 0, 6.2832); ctx.stroke(); }
        ctx.globalAlpha = 1; ctx.fillStyle = colour; ctx.fillText(String(c.n), x, y + 0.5);
      }
      ctx.globalAlpha = 1;
      const some = state.loaded < N ? `${state.loaded} of ${N} loaded` : `${inView} of ${N} in view`;
      stat.textContent = `${some} · ${groups} cluster${groups === 1 ? '' : 's'} · ${singles} single`;
    }
    const pageNote = (p) => { meta.textContent = `page ${p} of ${PAGES}`; };
    function settle() { state.loaded = N; state.fresh = Infinity; pageNote(PAGES); setBars(bars, true); }
    function glide(from, to, ms, alive) {
      return new Promise((done) => {
        const t0 = performance.now();
        (function step(now) {
          if (!alive()) return done();
          const t = Math.min(1, Math.max(0, (now - t0) / ms));
          state.z = from + (to - from) * t * t * (3 - 2 * t);
          zoom.value = String(Math.round(state.z * 100));
          draw();
          if (t < 1) requestAnimationFrame(step); else done();
        })(t0);
      });
    }

    // the story: six pages arrive, each clustered as it lands; the map zooms in and the clusters come apart; it
    // zooms back out and they gather again
    const story = Desk.story(card, async (alive) => {
      if (Desk.still) { settle(); state.z = REST; zoom.value = String(REST * 100); draw(); return; }
      setBars(bars, false);
      state.z = 0; zoom.value = '0'; state.loaded = 0; state.fresh = Infinity; draw();
      await sleep(350);
      if (!alive()) return;
      for (let p = 1; p <= PAGES; p++) {
        state.fresh = (p - 1) * PER; state.loaded = p * PER; pageNote(p); draw();
        await sleep(360);
        if (!alive()) return;
        state.fresh = Infinity; draw();
        await sleep(190);
        if (!alive()) return;
      }
      setBars(bars, true);
      await sleep(700);
      if (!alive()) return;
      await glide(0, NEAR, 1900, alive);
      if (!alive()) return;
      await sleep(1100);
      if (!alive()) return;
      await glide(NEAR, REST, 1500, alive);
    }, 0.45);

    zoom.addEventListener('input', () => { story.stop(); settle(); state.z = zoom.value / 100; draw(); });
    palette();
    zoom.value = String(Math.round(REST * 100));
    if (size()) draw();
    if (window.ResizeObserver) new ResizeObserver(() => { if (size()) draw(); }).observe(cv);
    else addEventListener('resize', () => { if (size()) draw(); });
    document.addEventListener('desk:theme', () => { palette(); draw(); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
  })();
})();
