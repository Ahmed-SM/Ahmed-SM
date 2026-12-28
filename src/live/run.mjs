// run.mjs: what the `live` workflow runs. The pictures that change live on the `live` branch, checked out beside
// the code; <dir> below is that checkout.
//
//   node src/live/run.mjs draw <dir> [YYYY-MM-DD]     draw tonight's moon and the ledger from <dir>/ledger/ledger.jsonl
//   node src/live/run.mjs sweep <dir> <answers.json>  decide every open approval, keep the lines, then draw
//   node src/live/run.mjs answer <answers.json>       once the lines are pushed: answer each issue and close it
//   node src/live/run.mjs strike <dir> <number>       strike a person's lines, then draw
//   node src/live/run.mjs replay <dir>                decide every line again; fail if a verdict differs
//
// sweep and answer speak to GitHub with GITHUB_TOKEN, for GITHUB_REPOSITORY. Nothing from an issue ever reaches a
// shell: the workflow passes no event data, and this script asks GitHub for the open issues itself.
import { writeFileSync, readFileSync, mkdirSync } from 'node:fs';
import { RULES, read, write, sweep, strike, nightOf, answer } from './book.mjs';
import { replay } from './decide.mjs';
import { drawn } from '../readme.mjs';
import { eitherWay } from '../lib/schemes.mjs';
import * as profile from '../sections/profile.mjs';
import * as ledgerPicture from '../sections/ledger.mjs';
import { REPO } from '../lib/tokens.mjs';

const [cmd, ...args] = process.argv.slice(2), repo = process.env.GITHUB_REPOSITORY || REPO;

async function github(method, path, body) {
  const res = await fetch(`https://api.github.com${path}`, {
    method, body: body ? JSON.stringify(body) : undefined,
    headers: { authorization: `Bearer ${process.env.GITHUB_TOKEN}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', 'user-agent': 'profile-desk-ledger' },
  });
  if (!res.ok) throw new Error(`${method} ${path}: ${res.status} ${(await res.text()).slice(0, 200)}`);
  return res.status === 204 ? null : res.json();
}

function draw(dir, date) {
  const night = date || nightOf(new Date().toISOString()), ledger = read(dir);
  mkdirSync(`${dir}/moon`, { recursive: true }); mkdirSync(`${dir}/ledger`, { recursive: true });
  // the first plate changes in both themes: by night it shows the moon, and by day its caption says what moon is coming
  for (const [name, svg] of Object.entries(eitherWay(drawn('03-profile', (v) => profile.render(Object.assign({ date: night }, v)))))) writeFileSync(`${dir}/moon/${name}`, svg);
  for (const [name, svg] of Object.entries(eitherWay(drawn('16-ledger', (v) => ledgerPicture.draw(v, ledger, RULES))))) writeFileSync(`${dir}/ledger/${name}`, svg);
  console.log(`drawn: the moon of ${night}; a ledger of ${ledger.length} line${ledger.length === 1 ? '' : 's'}`);
}

if (cmd === 'draw') draw(args[0], args[1]);
else if (cmd === 'sweep') {
  const [dir, out] = args, issues = [];
  for (let page = 1; page <= 5; page++) {
    const list = await github('GET', `/repos/${repo}/issues?state=open&sort=created&direction=asc&per_page=100&page=${page}`);
    for (const i of list) issues.push({ number: i.number, login: i.user && i.user.login, title: i.title, pull: !!i.pull_request });
    if (list.length < 100) break;
  }
  const before = read(dir), res = sweep(issues, before, RULES, new Date().toISOString());
  if (res.ledger.length < before.length) throw new Error('The ledger would lose lines. Nothing was written.');
  write(dir, res.ledger);
  writeFileSync(out, JSON.stringify(res.answers));
  console.log(`swept ${issues.length} open issue${issues.length === 1 ? '' : 's'}: ${res.ledger.length - before.length} new line${res.ledger.length - before.length === 1 ? '' : 's'}`);
  draw(dir);
} else if (cmd === 'answer') {
  for (const a of JSON.parse(readFileSync(args[0], 'utf8'))) {
    if (a.say) await github('POST', `/repos/${repo}/issues/${a.issue}/comments`, { body: answer(a, repo) });
    if (a.close) await github('PATCH', `/repos/${repo}/issues/${a.issue}`, { state: 'closed', state_reason: a.verdict === 'block' ? 'not_planned' : 'completed' });
    console.log(`#${a.issue}: ${a.verdict}${a.close ? ', closed' : ', left open'}`);
  }
} else if (cmd === 'strike') {
  const [dir, n] = args;
  if (!/^[0-9]{1,6}$/.test(n || '')) throw new Error('Give the number of a ledger line, in figures.');
  const res = strike(read(dir), Number(n));
  write(dir, res.ledger);
  console.log(`struck ${res.struck} line${res.struck === 1 ? '' : 's'}`);
  draw(dir);
} else if (cmd === 'replay') {
  const ledger = read(args[0]), wrong = replay(ledger, RULES);
  for (const w of wrong) console.error(`#${String(w.n).padStart(4, '0')}: the ledger kept ${w.kept}; decided again it is ${w.now}`);
  console.log(`replayed ${ledger.length} line${ledger.length === 1 ? '' : 's'}: ${wrong.length ? `${wrong.length} differ` : 'every verdict the same'}`);
  if (wrong.length) process.exit(1);
} else {
  console.error('usage: node src/live/run.mjs draw|sweep|answer|strike|replay …');
  process.exit(2);
}
