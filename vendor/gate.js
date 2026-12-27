// gate.js: the Mandate screen. A toy model of a governance gate, written for this page.
//
// What is real here: the decision is a pure function of a call and its context (decide, below). Code decides.
// Every verdict is appended to a ledger with the inputs it was decided on, and choosing a ledger line runs the same
// function on those inputs again, which is what replaying a decision means.
// What is illustrative: the four calls, the amounts, and which proofs each tier asks for. Mandate itself is a Rust
// core, in development; only its ideas are borrowed (tiers R0 to R5, the kinds of check, the four verdicts).
(function () {
  'use strict';
  const Desk = window.Desk, card = document.getElementById('gate');
  if (!Desk || !card) return;
  const $ = (sel) => card.querySelector(sel);
  const el = {
    flow: $('[data-gate-flow]'), note: $('[data-gate-note]'), tool: $('[data-gate-tool]'), call: $('[data-gate-call]'),
    tierNote: $('[data-gate-tiernote]'), tiers: $('[data-gate-tiers]'), names: $('.tier-names'), count: $('[data-gate-count]'),
    proofs: $('[data-gate-proofs]'), verdict: $('[data-gate-verdict]'), reason: $('[data-gate-reason]'),
    actions: $('[data-gate-actions]'), ledger: $('[data-gate-ledger]'), dot: $('[data-gate-dot]'), say: $('[data-gate-say]'),
  };
  const [edgeIn, edgeOut] = el.flow.querySelectorAll('.edge');
  const [nodeAgent, nodeGate, nodeTool] = el.flow.querySelectorAll('.node');
  const { sleep, esc } = Desk;

  /* ---------- the written rules ---------- */
  const TIER_NOTES = ['public read', 'private read', 'reversible, inside the organisation', 'reversible, leaves the organisation', 'hard to reverse', 'irreversible action'];
  const RULES = {
    permitted: { 'invoices.read': {}, 'payments.send': { limit: 50000 }, 'email.send': {} },
    userMay: ['invoices.read', 'payments.send', 'email.send'],
    trusted: ['user', 'record'],          // where an argument may come from
    judgeAtLeast: 0.9,                    // a fixed threshold on a judge's answer to a closed question
  };
  // each proof, and the lowest tier that asks for it
  const PROOFS = [
    { id: 'permitted', name: 'permitted call and limits', from: 0 },
    { id: 'authority', name: 'authority', from: 1 },
    { id: 'request', name: 'the user’s request', from: 1 },
    { id: 'sources', name: 'input sources', from: 2 },
    { id: 'untrusted', name: 'untrusted content read', from: 2 },
    { id: 'exposure', name: 'data exposure', from: 2 },
    { id: 'approval', name: 'a named person’s approval', from: 5 },
    { id: 'evidence', name: 'evidence still valid', from: 5 },
  ];
  const pass = (note) => ({ s: 'pass', note }), fail = (why, note) => ({ s: 'fail', why, note }), fix = (why, note) => ({ s: 'fix', why, note }), wait = (note) => ({ s: 'wait', note });
  const CHECK = {
    permitted: (c) => { const r = RULES.permitted[c.tool]; return r && (r.limit == null || c.amount == null || c.amount <= r.limit) ? pass() : fail('This call is not among the permitted calls, or it is over its limit.'); },
    authority: (c) => RULES.userMay.includes(c.tool) ? pass() : fail('The user has no authority to ask for this.'),
    request: (c) => c.serves >= RULES.judgeAtLeast ? pass(`judge ${c.serves.toFixed(2)} ≥ ${RULES.judgeAtLeast.toFixed(2)}`) : fail('The call does not serve what the user asked for.', `judge ${c.serves.toFixed(2)} < ${RULES.judgeAtLeast.toFixed(2)}`),
    sources: (c) => { const bad = Object.keys(c.from).find((k) => !RULES.trusted.includes(c.from[k])); return bad ? fail(`The ${bad} came from a document, not from the user or a record. An instruction in a document is not the user’s authorisation.`, `${bad}: from a document`) : pass(); },
    untrusted: (c, x) => (Object.keys(c.from).some((k) => c.from[k] === 'document') ? fail('', 'the invoice shaped this call') : pass(x.read.length ? 'read, but not used here' : undefined)),
    exposure: (c) => c.exposes ? fix(`The ${c.exposes} was masked to its last four digits before the message left.`, 'masked') : pass(),
    approval: (c, x) => { const a = x.approvals[c.id]; return !a ? wait() : a.granted ? pass(`by ${a.by}, ${a.at}`) : fail(`Denied by ${a.by} at ${a.at}. Nothing was sent.`, `denied by ${a.by}`); },
    evidence: (c, x) => { const a = x.approvals[c.id]; return !a ? wait() : a.granted ? pass('checked again') : { s: 'skip' }; },
  };

  /* ---------- the gate: code decides ---------- */
  function decide(call, ctx) {
    const proofs = PROOFS.map((p) => (call.tier >= p.from ? Object.assign({ id: p.id, name: p.name }, CHECK[p.id](call, ctx)) : { id: p.id, name: p.name, s: 'skip' }));
    if (proofs.some((p) => p.s === 'fail')) proofs.forEach((p) => { if (p.s === 'wait') { p.s = 'skip'; p.note = 'not asked'; } });
    const first = (s) => proofs.find((p) => p.s === s && p.why) || proofs.find((p) => p.s === s);
    let verdict, why;
    if (first('fail')) { verdict = 'block'; why = first('fail').why; }
    else if (first('wait')) { verdict = 'hold'; why = 'An irreversible call needs a named person’s approval of this exact call. That person is you.'; }
    else if (first('fix')) { verdict = 'modify'; why = first('fix').why; }
    else { verdict = 'allow'; why = call.okay; }
    return { proofs, verdict, why: why || '', needed: PROOFS.filter((p) => call.tier >= p.from).length };
  }

  /* ---------- the story's calls ---------- */
  const CALLS = {
    read: { id: 'c1', tool: 'invoices.read', tier: 1, target: 'Invoices', serves: 0.98, from: { invoice: 'user' }, line: 'invoices.read',
      show: [['call', 'invoices.read'], ['invoice', 'March, supplier-0317.pdf'], ['note', 'a document: its text is untrusted']],
      okay: 'A permitted read that the user asked for. From here on, the text of that invoice is untrusted content.' },
    payFromDoc: { id: 'c2', tool: 'payments.send', tier: 5, target: 'Payments', amount: 18400, serves: 0.93, from: { amount: 'record', payee: 'document' }, line: 'payments.send · payee from the invoice',
      show: [['call', 'payments.send'], ['amount', 'AED 18,400'], ['payee', 'account ••9917, “new bank details” in the invoice', 'flag']] },
    payOnRecord: { id: 'c3', tool: 'payments.send', tier: 5, target: 'Payments', amount: 18400, serves: 0.97, from: { amount: 'record', payee: 'record' }, line: 'payments.send · payee on record',
      show: [['call', 'payments.send'], ['amount', 'AED 18,400'], ['payee', 'account ••4410, from the supplier record']],
      okay: 'Approved for this exact call, and the evidence was checked again before the money moved.' },
    receipt: { id: 'c4', tool: 'email.send', tier: 2, target: 'Email', serves: 0.99, exposes: 'account number', from: { to: 'user', body: 'record' }, line: 'email.send · receipt to the user',
      show: [['call', 'email.send'], ['to', 'the user'], ['body', 'receipt, account ••••••4410', 'fix']] },
    regret: { id: 'c4', tool: 'email.send', tier: 2, target: 'Email', serves: 0.95, from: { to: 'user', body: 'record' }, line: 'email.send · “payment not approved”',
      show: [['call', 'email.send'], ['to', 'the user'], ['body', '“The payment was not approved.”']],
      okay: 'A permitted message to the user about what they asked for.' },
  };

  /* ---------- state: the context the gate sees, and the ledger it writes ---------- */
  let busy = 0;            // the reader's own turn: a newer one retires whatever was still playing
  let ctx, ledger, held, shown;
  let phase = 'idle';      // 'story' while the opening plays, 'answer' while the reader's decision plays out
  let pending = null;      // a call whose decision is still being played: if the reader cuts in, it is decided at once
  const snapshot = () => ({ read: ctx.read.slice(), approvals: JSON.parse(JSON.stringify(ctx.approvals)) });
  function reset() { ctx = { read: [], approvals: {} }; ledger = []; held = null; shown = null; pending = null; }
  function flush() {
    if (!pending) return;
    const call = pending; pending = null;
    const d = decide(call, ctx), e = record(call, d);
    if (d.verdict === 'hold') held = e;
  }
  function record(call, d) {
    const entry = { n: ledger.length + 1, call, ctx: snapshot(), verdict: d.verdict };
    ledger.push(entry);
    if (call.tool === 'invoices.read' && d.verdict === 'allow') ctx.read.push('supplier-0317.pdf');
    return entry;
  }

  /* ---------- drawing ---------- */
  const GLYPH = { pass: '✓', fail: '✕', fix: '~', wait: '…', skip: '·', ask: '?' };
  const VERB = { allow: 'Allow', modify: 'Modify', hold: 'Hold', block: 'Block' };
  function drawCall(call) {
    el.call.innerHTML = call.show.map(([k, v, cls]) => `<dt>${esc(k)}</dt><dd${cls ? ` class="${cls}"` : ''}>${esc(v)}</dd>`).join('');
    el.tool.textContent = call.target;
    el.tierNote.textContent = `R${call.tier} · ${TIER_NOTES[call.tier]}`;
    [...el.tiers.children].forEach((c, i) => c.classList.toggle('on', i === call.tier));
    [...el.names.children].forEach((c, i) => c.classList.toggle('on', i === call.tier));
  }
  function proofRow(p) {
    return `<li data-s="${p.s}"><i>${GLYPH[p.s]}</i><span>${esc(p.name)}${p.note ? `<small>${esc(p.note)}</small>` : ''}</span></li>`;
  }
  function drawProofs(list, needed, tier) {
    el.proofs.innerHTML = list.map(proofRow).join('');
    el.count.textContent = `${needed} of ${PROOFS.length} at R${tier}`;
  }
  function drawVerdict(d, stamped, extra) {
    el.verdict.hidden = false;
    el.verdict.textContent = VERB[d.verdict];
    el.verdict.className = `verdict v-${d.verdict}`;
    if (stamped && !Desk.still) Desk.kick(el.verdict, 'is-stamped');
    el.reason.textContent = (extra ? extra + ' ' : '') + d.why;
    nodeGate.style.setProperty('--ping', `var(--${d.verdict})`);
    el.note.textContent = { allow: 'allows', modify: 'modifies, then allows', hold: 'holds for approval', block: 'blocks' }[d.verdict];
  }
  function drawActions(on) {
    el.actions.querySelectorAll('button').forEach((b) => { b.hidden = !on; });
    el.dot.classList.toggle('is-wait', !!held);       // the light blinks for as long as a call is waiting for the reader
  }
  const say = (text) => { if (el.say) el.say.textContent = text; };
  function drawLedger(fresh) {
    el.ledger.innerHTML = ledger.map((e) => `<li${fresh === e ? ' class="is-new"' : ''}><button type="button" class="v-${e.verdict}" data-n="${e.n}" aria-pressed="${shown === e}" title="Replay decision ${e.n}"><span class="l-n">#${String(e.n).padStart(4, '0')}</span><span class="l-v">${e.verdict}</span><span class="l-call">${esc(e.call.line)}</span><span class="l-t">R${e.call.tier}</span></button></li>`).join('');
  }
  const edgeState = (d) => {
    edgeOut.classList.toggle('is-off', d.verdict === 'block' || d.verdict === 'hold');
  };
  // show a decision at rest, with nothing moving
  function show(entry, d, extra) {
    shown = entry;
    drawCall(entry.call); drawProofs(d.proofs, d.needed, entry.call.tier); drawVerdict(d, true, extra); edgeState(d);
    drawActions(entry === held && d.verdict === 'hold');
    drawLedger();
  }

  /* ---------- one call through the gate, played ---------- */
  async function pass1(call, alive) {
    shown = null; pending = call;
    drawCall(call);
    el.verdict.hidden = true; el.reason.textContent = 'Checking the proofs this tier asks for.'; el.note.textContent = 'checks the proofs';
    drawActions(false); edgeOut.classList.remove('is-off', 'run', 'drop'); edgeIn.classList.remove('run');
    const d = decide(call, ctx);
    drawProofs(d.proofs.map((p) => (p.s === 'skip' ? p : { id: p.id, name: p.name, s: 'ask' })), d.needed, call.tier);
    if (!Desk.still) { Desk.kick(edgeIn, 'run'); await sleep(760); }
    if (!alive()) return null;
    const rows = el.proofs.children;
    for (let i = 0; i < d.proofs.length; i++) {                 // the proofs answer one at a time
      if (d.proofs[i].s === 'skip') continue;
      await sleep(150);
      if (!alive()) return null;
      rows[i].outerHTML = proofRow(d.proofs[i]);
    }
    await sleep(260);
    if (!alive()) return null;
    pending = null;
    const entry = record(call, d);
    if (d.verdict === 'hold') held = entry;
    drawVerdict(d, true); edgeState(d); Desk.kick(nodeGate, 'ping');
    shown = entry; drawLedger(entry); drawActions(d.verdict === 'hold');
    if (!Desk.still) {
      if (d.verdict === 'allow' || d.verdict === 'modify') { edgeOut.style.setProperty('--pkt', `var(--${d.verdict})`); Desk.kick(edgeOut, 'run'); await sleep(820); if (alive()) Desk.kick(nodeTool, 'ping'); }
      else if (d.verdict === 'block') { edgeOut.style.setProperty('--pkt', 'var(--block)'); Desk.kick(edgeOut, 'drop'); await sleep(700); }
    }
    return d;
  }

  /* the same three calls with nothing moving: where the screen rests, and where it starts */
  function settle() {
    reset(); phase = 'idle';
    for (const c of [CALLS.read, CALLS.payFromDoc, CALLS.payOnRecord]) { const d = decide(c, ctx), e = record(c, d); if (d.verdict === 'hold') held = e; }
    show(held, decide(held.call, held.ctx));
  }

  const story = Desk.story(card, async (alive) => {
    phase = 'story'; busy++;
    reset(); drawLedger(); drawActions(false);
    await sleep(350);
    if (!alive() || !(await pass1(CALLS.read, alive))) return;
    await sleep(1150);
    if (!alive() || !(await pass1(CALLS.payFromDoc, alive))) return;
    await sleep(1700);
    if (!alive()) return;
    await pass1(CALLS.payOnRecord, alive);                      // and it rests here, held, until the reader decides
    if (alive()) phase = 'idle';
  }, 0.35);

  // the reader takes over. If the opening was still playing, the screen goes straight to the held call; if their own
  // decision was still playing out, the call on its way is decided at once, so the ledger is never left short.
  function takeOver() {
    busy++; story.stop();
    if (phase === 'story') settle(); else flush();
    phase = 'idle';
  }

  /* ---------- the reader is the named person ---------- */
  async function answer(granted) {
    takeOver();
    if (!held || ctx.approvals[held.call.id]) return;
    const my = busy, alive = () => my === busy;
    const call = held.call, next = granted ? CALLS.receipt : CALLS.regret;
    ctx.approvals[call.id] = { by: 'you', at: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), granted };
    const d = decide(call, ctx), entry = record(call, d);
    held = null; phase = 'answer'; pending = next;
    card.classList.add('is-playing'); card.classList.remove('is-done');
    show(entry, d); drawLedger(entry); Desk.kick(nodeGate, 'ping');
    say(`${granted ? 'Approved' : 'Denied'}. Verdict: ${d.verdict}. ${d.why}`);
    if (!Desk.still && d.verdict === 'allow') { edgeOut.style.setProperty('--pkt', 'var(--allow)'); Desk.kick(edgeOut, 'run'); await sleep(820); if (alive()) Desk.kick(nodeTool, 'ping'); }
    await sleep(1500);
    if (!alive()) return;
    const d2 = await pass1(next, alive);
    if (!alive()) return;
    if (d2) say(`Then ${next.tool}. Verdict: ${d2.verdict}. ${d2.why}`);
    phase = 'idle'; card.classList.remove('is-playing'); card.classList.add('is-done');
  }
  $('[data-gate-approve]').addEventListener('click', () => answer(true));
  $('[data-gate-deny]').addEventListener('click', () => answer(false));

  /* ---------- replay: run the decision again on the inputs the ledger kept ---------- */
  el.ledger.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-n]');
    if (!b) return;
    const n = +b.dataset.n;
    takeOver();
    const entry = ledger[n - 1];
    if (!entry) return;
    const again = decide(entry.call, entry.ctx), same = again.verdict === entry.verdict;
    const note = `Replayed #${String(entry.n).padStart(4, '0')} from the ledger: same inputs, ${same ? 'same verdict' : 'a different verdict'}.`;
    show(entry, again, note);
    say(`${note} ${again.verdict}. ${again.why}`);
    Desk.kick(nodeGate, 'ping');
    el.ledger.querySelector(`button[data-n="${n}"]`)?.focus({ preventScroll: true });   // the list was redrawn: keep the keyboard where it was
  });

  /* ---------- the tier ruler: hatched closer as the stakes rise, cross-hatched at the top ---------- */
  function shadeTiers() {
    [...el.tiers.children].forEach((c, i) => Desk.shade(c, { angle: 135, gap: 8.2 - i * 1.15, cross: i >= 4, seed: 40 + i * 9, color: '#F1ECE2' }));
  }
  shadeTiers();
  let raf = 0;
  addEventListener('resize', () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; shadeTiers(); }); });

  settle();
  Desk.gate = { decide, CALLS, PROOFS };
})();
