// Expertise: two sheets of index, the second laid over the edge of the first.
import { Doc } from '../lib/svg.mjs';
import { T, up } from '../lib/type.mjs';
import { sheet, Col } from '../lib/paper.mjs';

const CORE = [
  ['Verification', 'Formal Verification Research on Agent Plans, Executable Contracts, Runtime Checks for Safety Invariants, Valid State Transitions and Authorised Tool Calls'],
  ['Agent Governance & Security', 'AI Agent Gateways, Model Context Protocol (MCP) Tool-Call Interception, Policy-as-Code Authorisation, Human-in-the-Loop (HITL) Approval Workflows, Risk-Tiered Actions (R0–R5), Data Exfiltration Controls, Replayable Audit Ledgers, Prompt-Injection Defence via Provenance & Influence Tracking'],
  ['Guardrails', 'Mutation Testing, Property-Based Testing, Fuzz Testing, Static Type Checking, Linting, Schema Validation'],
  ['Artificial Intelligence (AI)', 'Decision Models, Deterministic Agent Runtimes, Tool Compilers'],
  ['Engineering Foundation', 'Domain-Driven Design (DDD), C#, .NET Core, React, TypeScript, JavaScript, Tailwind CSS, Python, Go (Golang), Rust'],
  ['Supply-Chain Security', 'cargo-deny, cargo-vet, Software Bill of Materials (SBOM), Pinned Toolchains'],
  ['Cloud Services', 'AWS Lambda, EventBridge, DynamoDB, Azure Blob Storage, Microsoft Entra ID'],
];
const MORE = [
  ['LLM Engineering', 'Context Engineering, Structured Outputs (Strict JSON Schema), Token Budgets, Provider Fallback, OpenAI, Anthropic, OpenRouter, Ollama, MLX, llama.cpp'],
  ['Agent Tools', 'Claude Code, Codex, Pi Agent, Browser Use, Agent Skills, Agentic Sandboxes'],
  ['Document AI', 'Arabic OCR, PaddleOCR, Tesseract, TrOCR, PaddleOCR-VL, Qwen, Character Error Rate (CER), Word Error Rate (WER), Intersection over Union (IoU)'],
  ['Validation', 'Unit and Integration Testing, Code Coverage, LLM Evaluation, Evidence Checks'],
  ['Testing Tools', 'xUnit, FsCheck, Coverlet, pytest, Vitest, Playwright'],
  ['Software Architecture', 'Command Query Responsibility Segregation (CQRS), Microservices'],
  ['Backend Engineering', 'REST APIs, OpenAPI, Event-Driven and Serverless Architectures'],
  ['Web Development', 'TanStack, Next.js, shadcn/ui, Node.js, Fastify'],
  ['Data Access', 'SQL Server, PostgreSQL, Entity Framework Core (EF Core), LINQ'],
  ['Infrastructure & DevOps', 'Linux, Bash, Docker, Terraform, Git Worktrees, GitHub Actions, Continuous Integration and Continuous Delivery (CI/CD)'],
];
const DD = up(T.body, { size: 16 });
const said = (rows) => rows.map(([k, v]) => `${k}: ${v}.`).join(' ');
export const alt = `Core Expertise. ${said(CORE)} Additional Technical Skills. ${said(MORE)}`;

// an index sheet: its label, its heading, then a term and what falls under it, ruled off from the next
function index(doc, t, o) {
  const col = new Col(doc, t, { x: o.x + o.pl, y: o.y + o.pt, w: o.w - o.pl - o.pr });
  col.label(o.label);
  col.gap(26); col.head(o.title, o.size);
  col.gap(32);
  o.rows.forEach(([term, under], i) => {
    col.rule(0.35); col.gap(12);
    col.label(term, { rule: false, opacity: 1 });
    col.gap(6);
    col.text(under, DD, { tick: i === o.rows.length - 1 ? 'base' : null });
    if (i < o.rows.length - 1) col.gap(12);
  });
  const h = col.y + 32 - o.y;
  return { h, svg: sheet(doc, t, { x: o.x, y: o.y, w: o.w, h, fill: o.fill, ticks: col.ticks }) + col.svg };
}

export function render({ W, t, wide }) {
  const doc = new Doc(W, 10);
  const a = index(doc, t, wide
    ? { x: 0, y: 0, w: 466, pl: 74, pr: 68, pt: 30, fill: t.sheet, label: 'Index, first sheet', title: 'Core Expertise', size: 32, rows: CORE }
    : { x: 0, y: 0, w: W - 4, pl: 60, pr: 24, pt: 28, fill: t.sheet, label: 'Index, first sheet', title: 'Core Expertise', size: 32, rows: CORE });
  const b = index(doc, t, wide
    ? { x: 432, y: 96, w: W - 432, pl: 62, pr: 28, pt: 30, fill: t.sheet2, label: 'Index, second sheet', title: 'Additional Technical Skills', size: 28.8, rows: MORE }
    : { x: 22, y: a.h - 28, w: W - 22, pl: 60, pr: 24, pt: 28, fill: t.sheet2, label: 'Index, second sheet', title: 'Additional Technical Skills', size: 28.8, rows: MORE });
  doc.h = Math.ceil(Math.max(a.h, (wide ? 96 : a.h - 28) + b.h)) + 2;
  doc.add(a.svg, b.svg);
  return doc;
}
