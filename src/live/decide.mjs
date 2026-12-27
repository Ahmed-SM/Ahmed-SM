// decide.mjs: the gate at the foot of the profile.
// A visitor approves the held call by opening an issue whose title is that call. This function decides what happens
// to it. It is pure: the same event, rules and ledger always give the same verdict, so every line of the ledger can
// be decided again later and checked (src/live/replay.mjs does, in CI).
//
// What it reads of an issue: who opened it, whether its title is exactly the held call, and when it is decided.
// Never the body, and never the words of a title that differs.
//
//   allow   the exact call, approved by a named person for the first time: a line is written
//   modify  the exact call from someone already on the ledger: approved, and nothing is added
//   hold    the exact call, but today's lines are used up: it waits for the next day's sweep
//   block   not a named person, an account that may not approve here, or a title that is not the held call

// a GitHub login: letters, digits and single hyphens, 39 at most. Nothing else is ever written or drawn
export const LOGIN = /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/;
export const tag = (n) => `#${String(n).padStart(4, '0')}`;
const same = (a, b) => typeof a === 'string' && typeof b === 'string' && a.toLowerCase() === b.toLowerCase();

/* event: { issue, login, exact, at }   exact: is the title the held call, letter for letter?   at: ISO time, UTC
   ctx:   { rules, ledger }             ledger: the lines already written, oldest first */
export function decide(event, ctx) {
  const { rules, ledger } = ctx, day = String(event.at).slice(0, 10);
  const named = typeof event.login === 'string' && LOGIN.test(event.login);
  const barred = named && rules.blocked.some((b) => same(b, event.login));
  const before = named ? ledger.find((e) => e.verdict === 'allow' && !e.redacted && same(e.login, event.login)) : null;
  const today = ledger.filter((e) => e.verdict === 'allow' && String(e.at).slice(0, 10) === day).length;
  const proofs = [
    { id: 'named', name: 'a named person', ok: named, note: named ? 'a GitHub account opened it' : 'not a login the ledger can write' },
    { id: 'standing', name: 'may approve here', ok: named && !barred, note: barred ? 'this account is on the blocked list' : named ? 'not on the blocked list' : 'not asked' },
    { id: 'exact', name: 'this exact call', ok: event.exact === true, note: event.exact === true ? rules.title : 'the title is not the call that was held' },
    { id: 'first', name: 'not on the ledger yet', ok: !before, note: before ? `on the ledger as ${tag(before.n)}` : 'first approval' },
    { id: 'cap', name: 'within today’s lines', ok: today < rules.cap, note: `${today} of ${rules.cap} written today` },
  ];
  let verdict, why;
  if (!named) [verdict, why] = ['block', 'The approver is not a named person the ledger can write.'];
  else if (barred) [verdict, why] = ['block', 'This account may not approve calls here.'];
  else if (event.exact !== true) [verdict, why] = ['block', 'The title was changed, so this is not the call that was held. An approval covers one exact call.'];
  else if (before) [verdict, why] = ['modify', `The approval is good, and the ledger already has this person’s line, ${tag(before.n)}. One line a person: nothing is added.`];
  else if (today >= rules.cap) [verdict, why] = ['hold', `Today’s ${rules.cap} lines are written. This approval waits for tomorrow’s first sweep.`];
  else [verdict, why] = ['allow', 'The exact call, approved by a named person for the first time. The line is written.'];
  return { verdict, why, proofs };
}

/* the line a decision leaves on the ledger. Only an allowed approval names its person; the title is kept only as
   whether it was exact */
export function entry(n, event, d, rules) {
  return { n, issue: event.issue, login: d.verdict === 'allow' || d.verdict === 'modify' || d.verdict === 'hold' ? event.login : null, exact: event.exact === true, at: event.at, verdict: d.verdict, rules: rules.version };
}

/* every line decided again, on the lines that stood before it. Returns the lines whose verdict comes out different */
export function replay(ledger, rules) {
  const wrong = [];
  ledger.forEach((e, i) => {
    if (e.redacted || e.rules !== rules.version) return;          // a struck line has no person to decide on; older rules are not these
    const d = decide({ issue: e.issue, login: e.login == null ? '' : e.login, exact: e.exact, at: e.at }, { rules, ledger: ledger.slice(0, i) });
    if (d.verdict !== e.verdict) wrong.push({ n: e.n, kept: e.verdict, now: d.verdict });
  });
  return wrong;
}
