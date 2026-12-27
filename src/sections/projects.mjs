// Selected AI projects: four sheets, laid two by two and out of step, as on the site.
// Each ends in its signature line: how its parts hand work to one another. Here a point of ink runs the line, and
// each part takes the marker for a moment as the work reaches it.
import { Doc, r, hair } from '../lib/svg.mjs';
import { sheet, Col, sig, SIG, rgba } from '../lib/paper.mjs';
import { Timeline } from '../lib/timeline.mjs';

const PROJECTS = [
  {
    fill: 'sheet', label: 'Agent runtimes and formal verification research', title: 'Semantic Determinism',
    why: 'preserve user intent even when a model proposes different plans for the same request.',
    points: [
      'Built a provider-neutral runtime for structured plans proposed by AI models. A deterministic compiler generates a manifest of permitted actions, which the runtime checks before each tool call.',
      'Studied trace refinement to check whether compilation could allow a sequence of calls the plan forbids.',
      'Tested confidence thresholds and abstention on frozen development and holdout sets.',
    ],
    sig: ['plan', 'compiler', 'manifest', 'runtime check', 'tool call'],
  },
  {
    fill: 'sheet2', label: 'Evidence verification', title: 'Document AI',
    why: 'show reviewers the evidence behind each answer and flag questions the document cannot answer.',
    points: [
      'Integrated TypeSafe’s System One model Jev and Laya, an open-weight alternative, into a pipeline that routes Arabic, handwritten and scanned documents to OCR and vision models.',
      'Verified answers and citations against PDF text or image crops. Used a large language model (LLM) as a judge for near matches and missing facts.',
    ],
    sig: ['document', 'OCR and vision', 'answer, citation', 'evidence check', 'LLM judge'],
  },
  {
    fill: 'sheet2', label: 'just, just-gate and Ralph Loop', title: 'Agent Workflows',
    why: 'let teams resume interrupted agent runs without repeating costly work or bypassing approvals.',
    points: [
      'Built a workflow engine that seals plans, logs receipts and resumes without repeating paid calls whose outcome is unknown.',
      'Added contract checks in just-gate; in Ralph Loop, plan approval gates and deduplicated sync to Jira, Linear and GitHub Issues.',
    ],
    sig: ['sealed plan', 'receipts', 'interruption', 'resume'],
  },
  {
    fill: 'sheet', label: 'Policy and approval controls', title: 'Recursive Language Models (RLM)',
    why: 'help agents reason across more records than fit in one prompt while respecting approval rules.',
    points: [
      'Compiled a recursive language model’s semantic intermediate representation (IR) into policy-checked actions.',
      'Used plan-lens to preserve facts in rewrites and approval-gate to reject invalid state transitions.',
    ],
    sig: ['semantic IR', 'plan-lens', 'approval-gate', 'checked actions'],
  },
];
const said = (p) => `${p.title}: ${p.label}. Motivation: ${p.why} ${p.points.join(' ')} How it runs: ${p.sig.join(', then ')}.`;

/* one project's sheet at (x, y), w wide and at least minH tall; the light sets off along its line at `start` */
function card(doc, t, p, x, y, w, minH, tl, start) {
  const ink = t.ink, col = new Col(doc, t, { x: x + (w > 380 ? 62 : 60), y: y + 28, w: w - (w > 380 ? 62 + 28 : 60 + 24) });
  col.label(p.label);
  col.gap(20); col.head(p.title, 30.4);
  col.gap(14); col.dek([{ t: 'Motivation:', dim: 0.65 }, ` ${p.why}`]);
  col.gap(20); col.points(p.points, { tick: false });
  const probe = sig(new Doc(10, 10), p.sig, col.x, 0, col.w, ink), foot = 16 + probe.h + 24;
  const h = Math.max(minH, col.y - y + 10 + foot), sy = y + h - 24 - probe.h, s = sig(doc, p.sig, col.x, sy, col.w, ink);
  // the light: each part takes the marker as the work reaches it, and a point of ink runs each arrow between
  let light = '';
  const step = 0.62, marker = rgba(t.marker);
  s.words.forEach((wd, i) => {
    const mh = SIG.size * 1.02, my = wd.base - SIG.size * 0.74, a = wd.x - 3, b = wd.x + wd.w + 3, lean = mh * 0.19;
    light += `<path class="${tl.flare([start + i * step], { hold: 0.3, dur: 1.5 })}" d="M${r(a + lean)} ${r(my)}L${r(b + lean * 0.6)} ${r(my)}L${r(b - lean * 0.4)} ${r(my + mh)}L${r(a)} ${r(my + mh)}Z" fill="${marker}"/>`;
  });
  s.stops.forEach((st, i) => {
    const [fade, move] = tl.packet([start + i * step + 0.16], 16, { dur: 0.44 });
    light += `<g transform="translate(${r(st.x + 1)} ${r(st.y)})"><g class="${fade}"><g class="${move}"><circle r="2" fill="${ink}"/></g></g></g>`;
  });
  return {
    h,
    svg: sheet(doc, t, { x, y, w, h, fill: t[p.fill], ticks: [...col.ticks, s.base] }) + col.svg
      + hair(col.x, sy - 16 + 0.25, col.x + col.w, sy - 16 + 0.25, ink, { opacity: 0.35 }) + light + s.svg,
  };
}

/* two of the four: side by side and out of step where there is room, one under the other on a phone */
function pair(first, withHead) {
  const [a, b] = [PROJECTS[first], PROJECTS[first + 1]];
  return {
    alt: `${withHead ? 'Selected AI projects (Mandate is above). ' : ''}${said(a)} ${said(b)}`,
    render({ W, t, wide }) {
      const doc = new Doc(W, 10), tl = new Timeline(doc, 10.4);
      let top = 0, head = '';
      if (withHead) {
        const c = new Col(doc, t, { x: wide ? 62 : 60, y: wide ? 40 : 26, w: wide ? W - 62 - 28 : W - 60 - 8 });
        c.between('Selected AI projects', 'Mandate is above', { dim: 0.6 });
        head = c.svg; top = c.y + 16;
      }
      const gap = 20, cw = wide ? (W - gap) / 2 : W - 4, minH = wide ? (first ? 380 : 440) : 0;
      const A = card(doc, t, a, 0, top, cw, minH, tl, 0.6);
      const B = wide ? card(doc, t, b, cw + gap, top + 56, cw, minH, tl, 5.6) : card(doc, t, b, 0, top + A.h + gap, cw, minH, tl, 5.6);
      doc.h = Math.ceil(wide ? Math.max(top + A.h, top + 56 + B.h) : top + A.h + gap + B.h) + 2;
      doc.add(head, A.svg, B.svg);
      return doc;
    },
  };
}
export const first = pair(0, true), second = pair(2, false);
