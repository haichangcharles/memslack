// MemGit LLM client — the ONLY file that talks to a model.
// Backends (auto-picked, override with LLM_BACKEND):
//   anthropic  — direct Messages API via fetch, structured output through forced tool use.
//                Needs ANTHROPIC_API_KEY (env or server/.env). Honors ANTHROPIC_BASE_URL.
//   claude-cli — shells out to the locally-authenticated `claude -p` (no key needed).
//   mock       — deterministic marker-driven extraction for offline dev/demo (see README).
//   none       — extraction pauses; briefs/disagreement cards fall back to templates.
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// ---------------------------------------------------------------- env (server/.env, no dep)
function loadDotEnv() {
  const p = path.join(__dirname, '..', '.env');
  if (!fs.existsSync(p)) return;
  for (const line of fs.readFileSync(p, 'utf8').split('\n')) {
    const m = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/.exec(line);
    if (!m || line.trim().startsWith('#')) continue;
    const val = m[2].replace(/^["']|["']$/g, '');
    if (process.env[m[1]] === undefined) process.env[m[1]] = val;
  }
}
loadDotEnv();

const MODEL = process.env.LLM_MODEL || 'claude-sonnet-4-5';
const BASE_URL = (process.env.ANTHROPIC_BASE_URL || 'https://api.anthropic.com').replace(/\/$/, '');

let cliChecked = false;
let cliAvailable = false;
function hasClaudeCli() {
  if (cliChecked) return cliAvailable;
  cliChecked = true;
  const dirs = (process.env.PATH || '').split(':');
  cliAvailable = dirs.some((d) => {
    try { return d && fs.existsSync(path.join(d, 'claude')); } catch { return false; }
  });
  return cliAvailable;
}

export function llmBackend() {
  const forced = process.env.LLM_BACKEND;
  if (forced) return forced; // anthropic | openai | claude-cli | mock | none
  if (process.env.ANTHROPIC_API_KEY) return 'anthropic';
  if (process.env.SILICONFLOW_API_KEY || process.env.OPENAI_API_KEY) return 'openai';
  if (hasClaudeCli()) return 'claude-cli';
  return 'none';
}

// OpenAI-compatible creds. SiliconFlow (硅基流动) is OpenAI-compatible, so it lands here.
function openaiCreds() {
  if (process.env.SILICONFLOW_API_KEY) {
    return {
      base: (process.env.SILICONFLOW_BASE_URL || 'https://api.siliconflow.cn/v1').replace(/\/$/, ''),
      key: process.env.SILICONFLOW_API_KEY,
    };
  }
  return {
    base: (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, ''),
    key: process.env.OPENAI_API_KEY,
  };
}

// Backend-aware default model (overridable per call by op.model / globally by LLM_MODEL).
function defaultModel() {
  if (process.env.LLM_MODEL) return process.env.LLM_MODEL;
  if (llmBackend() === 'openai') return process.env.SILICONFLOW_API_KEY ? 'Qwen/Qwen2.5-72B-Instruct' : 'gpt-4o-mini';
  return MODEL; // anthropic / claude-cli
}

export function llmInfo() {
  const backend = llmBackend();
  return { backend, model: backend === 'none' || backend === 'mock' ? backend : defaultModel() };
}

// ---------------------------------------------------------------- structured call
// callStructured({ kind, system, input, toolName, schema, model? }) -> { object, latencyMs, model }
// `model` overrides the default for per-op routing (cheap for the fast loop, strong for extract).
// Throws after retries; caller logs to ai_runs and decides what to skip.
export async function callStructured({ kind, system, input, toolName, schema, model }) {
  const backend = llmBackend();
  const useModel = model || defaultModel();
  const started = Date.now();
  let object;
  if (backend === 'anthropic') object = await withRetries(() => callAnthropic({ system, input, toolName, schema, model: useModel }));
  else if (backend === 'openai') object = await withRetries(() => callOpenAI({ system, input, toolName, schema, model: useModel }));
  else if (backend === 'claude-cli') object = await callClaudeCli({ system, input, schema, model: useModel });
  else if (backend === 'mock') object = mockCall({ kind, input });
  else throw new Error('llm_unavailable');
  const resolvedModel = backend === 'none' || backend === 'mock' ? backend : useModel;
  return { object, latencyMs: Date.now() - started, model: resolvedModel };
}

async function withRetries(fn) {
  let lastErr;
  for (let attempt = 0; attempt <= 2; attempt++) {
    try {
      return await fn();
    } catch (e) {
      lastErr = e;
      if (attempt < 2) await new Promise((r) => setTimeout(r, 1000 * Math.pow(3, attempt)));
    }
  }
  throw lastErr;
}

async function callAnthropic({ system, input, toolName, schema, model }) {
  const res = await fetch(`${BASE_URL}/v1/messages`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': process.env.ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: model || MODEL,
      max_tokens: 2000,
      // cache the stable prefix (system + tool schema); the volatile input is the user turn
      system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
      messages: [{ role: 'user', content: JSON.stringify(input, null, 1) }],
      tools: [{ name: toolName, description: 'Return the structured result.', input_schema: schema }],
      tool_choice: { type: 'tool', name: toolName },
    }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`anthropic ${res.status}: ${body.slice(0, 300)}`);
  }
  const data = await res.json();
  const block = (data.content || []).find((b) => b.type === 'tool_use');
  if (!block) throw new Error('anthropic: no tool_use block in response');
  return block.input;
}

// OpenAI-compatible Chat Completions with forced function-calling for structured output.
// Works with SiliconFlow (Qwen / DeepSeek / GLM — all support tool calls) and OpenAI itself.
// SiliconFlow reasoning control. MemGit ops are structured extraction/judgment, not deep
// reasoning, so thinking is OFF by default — ~2-3x faster, cheaper, and DeepSeek's docs
// recommend thinking off for function calling. Flip on with SILICONFLOW_ENABLE_THINKING=true
// (optionally cap with SILICONFLOW_THINKING_BUDGET=1024, range 128-32768).
function siliconflowThinking() {
  if (!process.env.SILICONFLOW_API_KEY) return {}; // only SiliconFlow understands these fields
  const on = String(process.env.SILICONFLOW_ENABLE_THINKING || 'false').toLowerCase() === 'true';
  const out = { enable_thinking: on };
  if (on && process.env.SILICONFLOW_THINKING_BUDGET) out.thinking_budget = Number(process.env.SILICONFLOW_THINKING_BUDGET);
  return out;
}

async function callOpenAI({ system, input, toolName, schema, model }) {
  const { base, key } = openaiCreds();
  const res = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model,
      temperature: 0,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: JSON.stringify(input, null, 1) },
      ],
      tools: [{ type: 'function', function: { name: toolName, description: 'Return the structured result.', parameters: schema } }],
      tool_choice: { type: 'function', function: { name: toolName } },
      ...siliconflowThinking(),
    }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`openai ${res.status}: ${body.slice(0, 300)}`);
  }
  const data = await res.json();
  const msg = data.choices?.[0]?.message;
  const call = msg?.tool_calls?.[0];
  if (call?.function?.arguments) {
    try { return JSON.parse(call.function.arguments); } catch { throw new Error('openai: tool arguments were not valid JSON'); }
  }
  // some models ignore tool_choice and put JSON in content — recover it
  if (msg?.content) {
    const t = String(msg.content);
    const s = t.indexOf('{');
    const e = t.lastIndexOf('}');
    if (s >= 0 && e >= 0) return JSON.parse(t.slice(s, e + 1));
  }
  throw new Error('openai: no tool_call in response');
}

function callClaudeCli({ system, input, schema, model }) {
  const prompt =
    `${system}\n\nINPUT (JSON):\n${JSON.stringify(input, null, 1)}\n\n` +
    `Respond with ONLY a single JSON object (no prose, no markdown fences) that validates against this JSON Schema:\n` +
    JSON.stringify(schema);
  return new Promise((resolve, reject) => {
    execFile(
      'claude',
      ['-p', prompt, '--output-format', 'json', '--model', model || MODEL],
      { timeout: 120_000, maxBuffer: 4 * 1024 * 1024 },
      (err, stdout) => {
        if (err) return reject(new Error(`claude-cli: ${err.message}`));
        try {
          const envelope = JSON.parse(stdout);
          if (envelope.is_error) return reject(new Error(`claude-cli: ${String(envelope.result).slice(0, 200)}`));
          let text = String(envelope.result ?? '').trim();
          text = text.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
          const start = text.indexOf('{');
          const end = text.lastIndexOf('}');
          if (start < 0 || end < 0) return reject(new Error('claude-cli: no JSON object in result'));
          resolve(JSON.parse(text.slice(start, end + 1)));
        } catch (e) {
          reject(new Error(`claude-cli parse: ${e.message}`));
        }
      }
    );
  });
}

// ---------------------------------------------------------------- mock backend
// Deterministic, marker-driven; lets the WHOLE pipeline run offline.
//  - "DECISION:/FACT:/TASK:/CONSTRAINT:/QUESTION: <statement>" in a message -> create item
//  - "UPDATE <rootId or prefix>: <new full statement>"                      -> update item
//  - "ref:<rootId or prefix>" anywhere in the batch                         -> referenced_root_ids
// Routing: project whose name+description shares the most words with the statement.
function mockCall({ kind, input }) {
  if (kind === 'extract_route') return mockExtract(input);
  if (kind === 'affected_judgment') {
    return {
      assignments: (input.members || []).map((m) => ({
        user_id: m.user_id,
        role: 'affected',
        rationale: m.responsibility
          ? `Your area (${m.responsibility}) may depend on this.`
          : 'Your work may depend on this.',
      })),
    };
  }
  // brief_generation / disagreement_brief / resolution_options / debate_context use
  // the engine's deterministic templates; signal that by throwing the sentinel.
  throw new Error('llm_unavailable');
}

function mockExtract(input) {
  const items = [];
  const referenced = new Set();
  const projects = input.projects || [];
  const allNodes = projects.flatMap((p) => (p.active_nodes || []).map((n) => ({ ...n, project_id: p.id })));
  const TYPE_RE = /^(DECISION|FACT|TASK|CONSTRAINT|QUESTION)\s*[:：]\s*(.+)$/i;
  const UPDATE_RE = /^UPDATE\s+([A-Za-z0-9_-]+)\s*[:：]\s*(.+)$/i;
  const batch = (input.messages || []).filter((m) => m.unprocessed);
  for (const m of batch) {
    for (const rm of String(m.content).matchAll(/ref:([A-Za-z0-9_-]+)/g)) {
      const hit = allNodes.find((n) => n.root_id.startsWith(rm[1]));
      if (hit) referenced.add(hit.root_id);
    }
    for (const rawLine of String(m.content).split('\n')) {
      const line = rawLine.trim();
      const up = UPDATE_RE.exec(line);
      if (up) {
        const hit = allNodes.find((n) => n.root_id.startsWith(up[1]));
        if (hit) {
          items.push({
            action: 'update', updates_root_id: hit.root_id, project_id: hit.project_id,
            parent_root_id: null, statement: up[2].trim(), type: hit.type,
            source_message_ids: [m.id], witness_user_ids: batchAuthors(batch), confidence: 0.95,
          });
        }
        continue;
      }
      const t = TYPE_RE.exec(line);
      if (t) {
        const statement = t[2].trim();
        items.push({
          action: 'create', updates_root_id: null,
          project_id: routeByOverlap(statement, projects),
          parent_root_id: null, statement, type: t[1].toLowerCase(),
          source_message_ids: [m.id], witness_user_ids: batchAuthors(batch), confidence: 0.9,
        });
      }
    }
  }
  return { items: items.slice(0, 3), referenced_root_ids: [...referenced] };
}

function batchAuthors(batch) {
  return [...new Set(batch.map((m) => m.author_id))];
}

function routeByOverlap(statement, projects) {
  const words = new Set(statement.toLowerCase().split(/\W+/).filter((w) => w.length > 3));
  let best = null;
  let bestScore = 0;
  for (const p of projects) {
    const text = `${p.name} ${p.description}`.toLowerCase();
    let score = 0;
    for (const w of words) if (text.includes(w)) score++;
    if (score > bestScore) { best = p.id; bestScore = score; }
  }
  return bestScore > 0 ? best : projects[0]?.id ?? null;
}
