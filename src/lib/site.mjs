// site.mjs: the résumé site's own models, run as they are.
// vendor/gate.js and vendor/screens.js are the files the site ships, untouched. Each is written for a page, so it
// is given a stand-in for one: a document whose elements accept anything asked of them and do nothing. What comes
// back is what the files publish for exactly this: Desk.gate (decide, CALLS, PROOFS) and Desk.property
// (apply, breaks, gen, shrink). So a verdict drawn in the README is a verdict the site's function returned.
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { rng, smooth } from './pen.mjs';

// an element that takes any call, holds any property, and can be spread into a handful of its own kind
const absorb = () => new Proxy(function () {}, {
  get(_, k) {
    if (k === Symbol.iterator) return function* () { for (let i = 0; i < 8; i++) yield absorb(); };
    if (k === Symbol.toPrimitive) return () => '';
    if (k === 'children') return [];
    if (k === 'then') return undefined;
    return absorb();
  },
  apply: () => absorb(),
  set: () => true,
});

let models = null;
export function site() {
  if (models) return models;
  const Desk = { rng, smooth, still: true, sleep: () => Promise.resolve(), esc: (s) => String(s), story: () => ({ stop() {} }), kick() {}, shade() {} };
  const page = {
    Desk, console,
    document: { getElementById: (id) => (id === 'gate' ? absorb() : null), addEventListener() {}, querySelectorAll: () => [] },
    addEventListener() {}, requestAnimationFrame() {},
  };
  page.window = page;
  for (const file of ['gate.js', 'screens.js']) {
    vm.runInNewContext(readFileSync(new URL(`../../vendor/${file}`, import.meta.url), 'utf8'), page, { filename: `vendor/${file}` });
  }
  if (!Desk.gate || !Desk.property) throw new Error('The site’s models did not come up: vendor/gate.js or vendor/screens.js has changed shape.');
  models = { gate: Desk.gate, property: Desk.property, rng };
  return models;
}

// what the site writes beside a tier (gate.js keeps these to itself)
export const TIER_NOTES = ['public read', 'private read', 'reversible, inside the organisation', 'reversible, leaves the organisation', 'hard to reverse', 'irreversible action'];

/* The story the gate screen tells, decided by the site's own function: a read is allowed; a payment whose payee came
   from the invoice is blocked; the same payment to the payee on record is held; the named person approves it and it
   is allowed; the receipt is modified on its way out. Each entry keeps the inputs it was decided on. */
export function gateStory(at = '18:10') {
  const { decide, CALLS } = site().gate, ctx = { read: [], approvals: {} }, ledger = [];
  const snapshot = () => ({ read: ctx.read.slice(), approvals: JSON.parse(JSON.stringify(ctx.approvals)) });
  const pass = (call) => {
    const d = decide(call, ctx), entry = { n: ledger.length + 1, call, ctx: snapshot(), verdict: d.verdict, d };
    ledger.push(entry);
    if (call.tool === 'invoices.read' && d.verdict === 'allow') ctx.read.push('supplier-0317.pdf');
    return entry;
  };
  pass(CALLS.read); pass(CALLS.payFromDoc);
  const held = pass(CALLS.payOnRecord);
  ctx.approvals[held.call.id] = { by: 'you', at, granted: true };
  pass(CALLS.payOnRecord); pass(CALLS.receipt);
  // replaying a line is running the function again on the inputs the ledger kept: it must give the same verdict
  for (const e of ledger) if (decide(e.call, e.ctx).verdict !== e.verdict) throw new Error(`Replaying #${e.n} gave a different verdict.`);
  return ledger;
}
