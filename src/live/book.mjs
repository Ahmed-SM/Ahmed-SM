// book.mjs: the ledger as a file, and what a sweep does to it. Nothing here touches the network or the clock, so
// every step can be tested with a handful of made-up issues.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { decide, entry, tag } from './decide.mjs';
import { PLACE } from './moon.mjs';

export const RULES = JSON.parse(readFileSync(new URL('./rules.json', import.meta.url), 'utf8'));
const FILE = 'ledger/ledger.jsonl';

/* the ledger: one line of JSON for each decision, oldest first */
export function read(dir) {
  const file = `${dir}/${FILE}`;
  if (!existsSync(file)) return [];
  return readFileSync(file, 'utf8').split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l));
}
export function write(dir, ledger) {
  mkdirSync(`${dir}/ledger`, { recursive: true });
  writeFileSync(`${dir}/${FILE}`, ledger.map((e) => JSON.stringify(e)).join('\n') + (ledger.length ? '\n' : ''));
}

/* One sweep: every open approval, oldest first, decided against the ledger as it then stands.
   issues: [{ number, login, title, pull }] as GitHub lists them.   now: ISO time, UTC.
   Returns the ledger with its new lines, and what to say on each issue once those lines are safely kept. */
export function sweep(issues, ledger, rules, now) {
  const next = ledger.slice(), answers = [];
  const open = issues.filter((i) => !i.pull && typeof i.title === 'string' && i.title.startsWith('approve:')).sort((a, b) => a.number - b.number);
  for (const issue of open) {
    const lines = next.filter((e) => e.issue === issue.number), last = lines[lines.length - 1];
    if (last && last.verdict !== 'hold') { answers.push({ issue: issue.number, verdict: last.verdict, n: last.n, say: false, close: true }); continue; }   // decided on an earlier run that could not close it
    const event = { issue: issue.number, login: issue.login, exact: issue.title === rules.title, at: now }, d = decide(event, { rules, ledger: next });
    if (d.verdict === 'hold' && last) continue;                  // still held: it has been told so once
    const e = entry(next.length + 1, event, d, rules);
    next.push(e);
    answers.push({ issue: issue.number, verdict: d.verdict, n: e.n, why: d.why, say: true, close: d.verdict !== 'hold' });
  }
  return { ledger: next, answers };
}

/* A line struck at its person's request: every line of theirs loses its name. The lines stay, so the numbers and
   the day's count do not change, and a struck line is never decided again. */
export function strike(ledger, n) {
  const target = ledger.find((e) => e.n === n);
  if (!target || !target.login) return { ledger, struck: 0 };
  const who = target.login.toLowerCase();
  let struck = 0;
  return { ledger: ledger.map((e) => (e.login && e.login.toLowerCase() === who ? (struck++, Object.assign({}, e, { login: null, redacted: true })) : e)), struck };
}

/* Which night is it in Abu Dhabi? A night runs from one noon there to the next, so a picture drawn at breakfast
   still shows the moon of the night that is ending. */
export function nightOf(now) {
  return new Date(new Date(now).getTime() + (PLACE.lon / 15 - 12) * 3600e3).toISOString().slice(0, 10);
}

/* what the gate says on an issue. Nothing a visitor typed is repeated here */
export function answer(a, repo) {
  const files = `Decided by [\`decide.mjs\`](https://github.com/${repo}/blob/main/src/live/decide.mjs) against [\`rules.json\`](https://github.com/${repo}/blob/main/src/live/rules.json).`;
  const owner = repo.split('/')[0];
  if (a.verdict === 'allow') return `**allow** · receipt \`${tag(a.n)}\`\n\n${a.why} It is on the ledger at the foot of [the profile](https://github.com/${owner}#contact). GitHub keeps a picture for about five minutes, so allow it that long to show.\n\n${files} To have your line struck, say so in a new issue.`;
  if (a.verdict === 'modify') return `**modify** · receipt \`${tag(a.n)}\`\n\n${a.why}\n\n${files}`;
  if (a.verdict === 'hold') return `**hold** · receipt \`${tag(a.n)}\`\n\n${a.why} This issue stays open until then.\n\n${files}`;
  return `**block** · receipt \`${tag(a.n)}\`\n\n${a.why} Use the key under the closing sheet of [the profile](https://github.com/${owner}#contact) and submit the issue as it opens.\n\n${files}`;
}
