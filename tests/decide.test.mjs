// The gate under the closing sheet: every verdict, and what a ledger may and may not keep.
import test from 'node:test';
import assert from 'node:assert/strict';
import { decide, entry, replay, LOGIN } from '../src/live/decide.mjs';
import { sweep, strike, nightOf, answer, RULES } from '../src/live/book.mjs';

const at = '2026-12-29T10:00:00.000Z', held = RULES.title;
const issue = (number, login, title = held, more = {}) => Object.assign({ number, login, title }, more);
const run = (issues, ledger = [], now = at, rules = RULES) => sweep(issues, ledger, rules, now);

test('the exact call, from a named person, for the first time: allow', () => {
  const d = decide({ issue: 1, login: 'octocat', exact: true, at }, { rules: RULES, ledger: [] });
  assert.equal(d.verdict, 'allow');
  assert.ok(d.proofs.every((p) => p.ok));
});

test('the same person again: modify, and nothing is added to what is shown', () => {
  const { ledger } = run([issue(1, 'octocat'), issue(2, 'OctoCat')]);
  assert.deepEqual(ledger.map((e) => e.verdict), ['allow', 'modify']);
});

test('a title that is not the held call: block, and its words are not kept', () => {
  const { ledger, answers } = run([issue(1, 'octocat', `${held} and my advert`), issue(2, 'mona', 'approve: payments.send'), issue(3, 'hubot', 'approve:')]);
  assert.deepEqual(ledger.map((e) => e.verdict), ['block', 'block', 'block']);
  for (const e of ledger) { assert.equal(e.login, null); assert.equal(e.exact, false); assert.ok(!('title' in e)); }
  assert.ok(!JSON.stringify([ledger, answers]).includes('advert'));
  assert.ok(answers.every((a) => a.close && !answer(a, 'Ahmed-SM/Ahmed-SM').includes('advert')));
});

test('not a person the ledger can write: block', () => {
  for (const login of ['dependabot[bot]', '', null, undefined, '-dash', 'dash-', 'two--dashes', 'a'.repeat(40), 'sp ace', '<b>', 'é', 'a/b', 'x\ny']) {
    assert.equal(decide({ issue: 1, login, exact: true, at }, { rules: RULES, ledger: [] }).verdict, 'block', String(login));
  }
  for (const login of ['a', 'A1', 'octo-cat', 'a'.repeat(39), 'x-1-y']) assert.ok(LOGIN.test(login), login);
});

test('an account on the blocked list: block', () => {
  const rules = Object.assign({}, RULES, { blocked: ['Spammer'] });
  assert.equal(decide({ issue: 1, login: 'spammer', exact: true, at }, { rules, ledger: [] }).verdict, 'block');
});

test('over the day’s lines: hold, told once, and decided on the next day’s sweep', () => {
  const rules = Object.assign({}, RULES, { cap: 2 });
  const day1 = run([issue(1, 'a'), issue(2, 'b'), issue(3, 'c')], [], at, rules);
  assert.deepEqual(day1.ledger.map((e) => e.verdict), ['allow', 'allow', 'hold']);
  assert.deepEqual(day1.answers.map((a) => a.close), [true, true, false]);
  const later = run([issue(3, 'c')], day1.ledger, '2026-12-29T18:00:00.000Z', rules);      // the same day: nothing new, and nothing said twice
  assert.equal(later.ledger.length, 3); assert.equal(later.answers.length, 0);
  const day2 = run([issue(3, 'c')], day1.ledger, '2026-12-30T14:10:00.000Z', rules);
  assert.deepEqual(day2.ledger.map((e) => e.verdict), ['allow', 'allow', 'hold', 'allow']);
  assert.deepEqual(day2.answers, [{ issue: 3, verdict: 'allow', n: 4, why: day2.answers[0].why, say: true, close: true }]);
  assert.deepEqual(replay(day2.ledger, rules), []);
});

test('a sweep leaves alone what is not an approval, and never decides an issue twice', () => {
  const first = run([issue(4, 'octocat', 'Bug: the moon is upside down'), issue(5, 'octocat'), issue(6, 'mona', held, { pull: true })]);
  assert.deepEqual(first.ledger.map((e) => [e.issue, e.verdict]), [[5, 'allow']]);
  const again = run([issue(5, 'octocat')], first.ledger, '2026-12-29T10:05:00.000Z');       // it was decided, and closing it failed
  assert.equal(again.ledger.length, 1);
  assert.deepEqual(again.answers, [{ issue: 5, verdict: 'allow', n: 1, say: false, close: true }]);
});

test('issues are decided oldest first, whatever order they come in', () => {
  const { ledger } = run([issue(9, 'late'), issue(3, 'early')]);
  assert.deepEqual(ledger.map((e) => e.login), ['early', 'late']);
});

test('every line of a ledger decides again to the verdict it kept', () => {
  const { ledger } = run([issue(1, 'a'), issue(2, 'a'), issue(3, 'b', 'approve: other'), issue(4, 'c'), issue(5, 'bot[bot]')]);
  assert.deepEqual(replay(ledger, RULES), []);
  const forged = ledger.map((e) => (e.n === 2 ? Object.assign({}, e, { verdict: 'allow' }) : e));
  assert.deepEqual(replay(forged, RULES), [{ n: 2, kept: 'allow', now: 'modify' }]);
});

test('a struck line loses its name everywhere, and the ledger still replays', () => {
  const { ledger } = run([issue(1, 'octocat'), issue(2, 'mona'), issue(3, 'octocat')]);
  const res = strike(ledger, 1);
  assert.equal(res.struck, 2);
  assert.ok(!JSON.stringify(res.ledger).toLowerCase().includes('octocat'));
  assert.equal(res.ledger.length, ledger.length);
  assert.deepEqual(replay(res.ledger, RULES), []);
  assert.equal(strike(ledger, 99).struck, 0);
  // struck, the person may approve again, and is written again
  const back = run([issue(4, 'octocat')], res.ledger, '2026-12-30T10:00:00.000Z');
  assert.equal(back.ledger.at(-1).verdict, 'allow');
});

test('an entry keeps only what a replay needs', () => {
  const ev = { issue: 7, login: 'octocat', exact: true, at }, e = entry(1, ev, decide(ev, { rules: RULES, ledger: [] }), RULES);
  assert.deepEqual(Object.keys(e).sort(), ['at', 'exact', 'issue', 'login', 'n', 'rules', 'verdict']);
});

test('the night in Abu Dhabi runs from noon to noon', () => {
  assert.equal(nightOf('2026-12-28T14:10:00Z'), '2026-12-28');   // dusk
  assert.equal(nightOf('2026-12-28T02:00:00Z'), '2026-12-27');   // six in the morning there: last night's moon
  assert.equal(nightOf('2026-12-28T09:00:00Z'), '2026-12-28');   // early afternoon there
});
