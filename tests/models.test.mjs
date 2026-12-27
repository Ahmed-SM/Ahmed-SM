// The models behind the pictures: the résumé's own gate and property test, and the moon.
import test from 'node:test';
import assert from 'node:assert/strict';
import { site, gateStory } from '../src/lib/site.mjs';
import { moonAt, tonight, phaseName } from '../src/live/moon.mjs';

test('the gate’s story is decided by the résumé’s own function', () => {
  const story = gateStory();
  assert.deepEqual(story.map((e) => e.verdict), ['allow', 'block', 'hold', 'allow', 'modify']);
  assert.deepEqual(Array.from(story, (e) => e.call.tier), [1, 5, 5, 5, 2]);
  const { decide } = site().gate;
  for (const e of story) assert.equal(decide(e.call, e.ctx).verdict, e.verdict, `line ${e.n} replays differently`);
  const failed = Array.from(story[1].d.proofs).filter((p) => p.s === 'fail');
  assert.equal(failed.length, 2, 'the blocked payment fails on its sources and on what the agent had read');
});

test('the property test fails at case 11 and shrinks to one booking of 13', () => {
  const P = site().property, rnd = site().rng(484025);
  let fail = null;
  for (let i = 1; i <= P.CASES && !fail; i++) { const cmds = P.gen(rnd, i); if (P.breaks(cmds, false) >= 0) fail = { i, cmds }; }
  assert.equal(fail.i, 11);
  // the models run in a context of their own, so what they return is copied into this one before it is compared
  const words = (cmds) => Array.from(cmds, (c) => `${c.op} ${c.n}`);
  assert.deepEqual(words(fail.cmds), ['book 1', 'release 3', 'book 15']);
  const steps = P.shrink(fail.cmds, false);
  assert.deepEqual(words(steps[steps.length - 1]), ['book 13']);
  // and with the check in place, the same hundred cases all pass
  const again = site().rng(484025);
  for (let i = 1; i <= P.CASES; i++) assert.equal(P.breaks(P.gen(again, i), true), -1, `case ${i}`);
});

test('the moon: Meeus, example 48.a', () => {
  const m = moonAt(new Date(Date.UTC(1992, 3, 12, 0, 0, 0)));     // 12 April 1992, 0h: k = 0.6786, limb at 285.0°
  assert.ok(Math.abs(m.k - 0.6786) < 0.002, `lit fraction ${m.k}`);
  assert.ok(Math.abs(m.chi - 285.0) < 0.3, `limb ${m.chi}`);
});

test('the moon: phases that are a matter of record', () => {
  const at = (y, mo, d, h = 12) => moonAt(new Date(Date.UTC(y, mo - 1, d, h)));
  assert.ok(at(2024, 4, 8, 18).k < 0.01, 'new on 8 April 2024, the day of an eclipse of the sun');
  assert.ok(at(2026, 12, 24, 2).k > 0.99, 'full on 24 December 2026');
  assert.ok(at(2027, 1, 7, 20).k < 0.01, 'new on 7 January 2027');
  const quarter = at(2027, 1, 15, 20);
  assert.ok(Math.abs(quarter.k - 0.5) < 0.04 && quarter.waxing, 'first quarter on 15 January 2027');
  assert.equal(phaseName(quarter), 'first quarter');
});

test('tonight: the night this page was first built for', () => {
  const m = tonight('2026-12-28');
  assert.equal(m.name, 'waning gibbous');
  assert.equal(m.lit, 69);
  assert.equal(m.label, '28 Dec 2026');
  assert.ok(m.alt > 0, 'it is up in the dark');
});
