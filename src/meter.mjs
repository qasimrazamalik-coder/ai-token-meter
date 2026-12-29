// Finds and reads the token logs that AI coding tools leave on this computer. Read only.
import { createReadStream, existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { homedir } from 'node:os';
import { basename, join, sep } from 'node:path';

export const TOOLS = { claude: 'Claude Code', claudeapp: 'Claude app tasks', codex: 'Codex', gemini: 'Gemini CLI', opencode: 'OpenCode' };
const num = x => (Number.isFinite(+x) && +x > 0 ? +x : 0);
const json = p => { try { return JSON.parse(readFileSync(p, 'utf8')); } catch { return null; } };
const leaf = p => String(p || '').split(/[\\/]/).filter(Boolean).pop() || 'Unknown project';
const dayKey = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

export function modelName(id) {
  id = String(id || 'Unknown model');
  if (!/^claude-/.test(id)) return id;
  const a = id.slice(7).replace(/\[.*$/, '').replace(/-(\d{8}|latest)/g, '').split('-');
  return ['Claude', ...a.filter(x => !/^\d/.test(x)).map(x => x[0]?.toUpperCase() + x.slice(1)), a.filter(x => /^\d/.test(x)).join('.')].filter(Boolean).join(' ');
}

const SKIP = new Set(['node_modules', '.git', 'outputs', 'uploads', 'skills', 'plugins']);
function walk(dir, ok, depth = 7, out = []) {
  let list; try { list = readdirSync(dir, { withFileTypes: true }); } catch { return out; }
  for (const e of list) {
    const p = join(dir, e.name);
    if (e.isDirectory()) { if (depth && !SKIP.has(e.name)) walk(p, ok, depth - 1, out); }
    else if (ok(p)) out.push(p);
  }
  return out;
}

export function roots(home = homedir(), env = process.env) {
  const claude = new Set([join(home, '.claude'), join(home, '.config', 'claude'), ...(env.CLAUDE_CONFIG_DIR || '').split(',').filter(Boolean)]);
  try { for (const n of readdirSync(home)) if (/^\.claude/.test(n)) claude.add(join(home, n)); } catch {}
  const apps = [join(home, 'AppData', 'Roaming', 'Claude'), join(home, 'Library', 'Application Support', 'Claude'), join(home, '.config', 'Claude')];
  try { const k = join(home, 'AppData', 'Local', 'Packages'); for (const n of readdirSync(k)) if (/^Claude_/.test(n)) apps.push(join(k, n, 'LocalCache', 'Roaming', 'Claude')); } catch {}
  return {
    claude: [...claude], claudeapp: apps.map(a => join(a, 'local-agent-mode-sessions')),
    codex: [env.CODEX_HOME || join(home, '.codex')], gemini: [join(home, '.gemini', 'tmp')],
    opencode: [...new Set([env.OPENCODE_DATA_DIR, join(env.XDG_DATA_HOME || join(home, '.local', 'share'), 'opencode'), join(home, 'AppData', 'Local', 'opencode')].filter(Boolean))],
  };
}

async function* lines(file, word) {
  for await (const s of createInterface({ input: createReadStream(file), crlfDelay: Infinity })) {
    if (word && !word.test(s)) continue;
    try { yield JSON.parse(s); } catch {}
  }
}

// Every reader returns [id, record]. A record keeps fresh input and cached input apart.
const rec = (t, tool, model, project, input, output, cacheWrite, cacheRead, replies = 1) => ({ t, tool, model: modelName(model), project, input: num(input), output: num(output), cacheWrite: num(cacheWrite), cacheRead: num(cacheRead), replies });

const readers = {
  async claude(file, tool) {
    const out = [];
    for await (const o of lines(file, /"usage"/)) {
      const m = o?.message, u = m?.usage, t = Date.parse(o?.timestamp);
      if (o?.type !== 'assistant' || !u || !t || !m.model || m.model === '<synthetic>') continue;
      const r = rec(t, tool, m.model, tool === 'claudeapp' ? 'Claude app tasks' : leaf(o.cwd), u.input_tokens, u.output_tokens, u.cache_creation_input_tokens, u.cache_read_input_tokens);
      out.push([m.id ? `a:${m.id}:${o.requestId || ''}` : `a:${o.uuid || JSON.stringify(r)}`, r]);
    }
    return { out };
  },
  async codex(file) {
    const out = []; let model = 'Unknown Codex model', project = 'Unknown project', prev = null, limits = null;
    for await (const o of lines(file, /token_count|turn_context|session_meta/)) {
      const p = o?.payload || {}, t = Date.parse(o?.timestamp);
      if (o.type === 'session_meta' || o.type === 'turn_context') { if (p.model) model = p.model; if (p.cwd) project = leaf(p.cwd); continue; }
      if (o.type !== 'event_msg' || p.type !== 'token_count') continue;
      if (p.rate_limits && t) limits = { at: t, ...p.rate_limits };
      const sum = p.info?.total_token_usage, last = p.info?.last_token_usage;
      if (!t || (!sum && !last)) continue;
      const f = u => [num(u?.input_tokens), num(u?.cached_input_tokens), num(u?.output_tokens)], s = sum && f(sum);
      if (s && prev && s.join() === prev.join()) continue; // the same count, sent again
      const u = last ? f(last) : s.map((x, i) => Math.max(0, x - (prev?.[i] || 0)));
      prev = s || prev;
      if (u[0] + u[2]) out.push([`x:${o.timestamp}:${(s || u).join()}`, rec(t, 'codex', model, project, u[0] - Math.min(u[0], u[1]), u[2], 0, Math.min(u[0], u[1]))]);
    }
    return { out, limits };
  },
  async gemini(file) {
    const out = [], project = basename(join(file, '..', '..')).replace(/^[0-9a-f]{32,}$/, 'Unknown project');
    const add = m => {
      const k = m?.tokens, t = Date.parse(m?.timestamp); if (!k || !t) return;
      const cached = Math.min(num(k.cached), num(k.input));
      out.push([`g:${m.id || file + t}`, rec(t, 'gemini', m.model || 'Unknown Gemini model', project, num(k.input) - cached + num(k.tool), num(k.output) + num(k.thoughts), 0, cached)]);
    };
    if (file.endsWith('.json')) (json(file)?.messages || []).forEach(add);
    else for await (const o of lines(file, /"tokens"/)) { add(o); (o?.messages || o?.$set?.messages || []).forEach?.(add); }
    return { out };
  },
  async opencode(file) {
    const out = [];
    const add = (id, m) => {
      const k = m?.tokens, t = num(m?.time?.created); if (m?.role !== 'assistant' || !k || !t) return;
      const r = rec(t, 'opencode', m.modelID || m.model?.modelID, leaf(m.path?.root || m.path?.cwd), k.input, num(k.output) + num(k.reasoning), k.cache?.write, k.cache?.read);
      if (r.input + r.output + r.cacheRead + r.cacheWrite) out.push([`o:${id}`, r]);
    };
    if (file.endsWith('.json')) { const m = json(file); add(m?.id || basename(file, '.json'), m); return { out }; }
    let sqlite; try { sqlite = await import('node:sqlite'); } catch { return { out, note: 'OpenCode database found, but it needs Node.js 22.13 or later.' }; }
    const db = new sqlite.DatabaseSync(file, { readOnly: true });
    try { for (const row of db.prepare('select id, data from message').all()) { try { add(row.id, JSON.parse(row.data)); } catch {} } } finally { db.close(); }
    return { out };
  },
};

function discover(r) {
  const f = [];
  for (const d of r.claude) for (const p of walk(join(d, 'projects'), p => p.endsWith('.jsonl'))) f.push([p, 'claude', 'claude']);
  for (const d of r.claudeapp) for (const p of walk(d, p => p.endsWith('.jsonl') && p.includes(sep + 'projects' + sep), 9)) f.push([p, 'claude', 'claudeapp']);
  for (const d of r.codex) for (const s of ['sessions', 'archived_sessions']) for (const p of walk(join(d, s), p => /rollout-.*\.jsonl$/.test(p))) f.push([p, 'codex', 'codex']);
  for (const d of r.gemini) for (const p of walk(d, p => /[\\/]chats[\\/].*\.jsonl?$/.test(p))) f.push([p, 'gemini', 'gemini']);
  for (const d of r.opencode) {
    for (const p of walk(join(d, 'storage', 'message'), p => p.endsWith('.json'))) f.push([p, 'opencode', 'opencode']);
    try { for (const n of readdirSync(d)) if (/^opencode.*\.db$/.test(n)) f.push([join(d, n), 'opencode', 'opencode']); } catch {}
  }
  return f;
}

// Claude Code deletes old logs. Its daily summary still has those days, so fill in what is missing.
function deletedDays(dir, recs) {
  const st = json(join(dir, 'stats-cache.json')); if (!Array.isArray(st?.dailyModelTokens)) return [];
  const keep = num(json(join(dir, 'settings.json'))?.cleanupPeriodDays) || 30, cut = dayKey(Date.now() - keep * 864e5), today = dayKey(Date.now());
  const days = st.dailyModelTokens.flatMap(d => Object.entries(d.tokensByModel || {}).map(([m, n]) => [d.date, m, num(n)])), sum = {}, whole = {}, log = {}, out = [];
  const use = m => { const u = st.modelUsage?.[m] || {}; return [u.inputTokens, u.outputTokens, u.cacheCreationInputTokens, u.cacheReadInputTokens].map(num); };
  for (const [, m, n] of days) sum[m] = (sum[m] || 0) + n;
  for (const m in sum) { const u = use(m); whole[modelName(m)] = sum[m] > (u[0] + u[1]) * 1.5; }
  for (const r of recs) if (r.tool === 'claude') { const k = dayKey(r.t) + r.model; log[k] = (log[k] || 0) + r.input + r.output + (whole[r.model] ? r.cacheWrite + r.cacheRead : 0); }
  // The summary can count a reply more than once. Measure that on days that still have logs.
  let a = 0, b = 0;
  for (const [d, m, n] of days) { const g = log[d + modelName(m)]; if (d > cut && d < today && g) { a += n; b += g; } }
  const over = b ? Math.max(1, a / b) : 1;
  for (const [d, m, n] of days) {
    if (d > cut) continue;
    const u = use(m), g = whole[modelName(m)] ? u[0] + u[1] + u[2] + u[3] : u[0] + u[1], miss = n / over - (log[d + modelName(m)] || 0), k = g ? miss / g : 0;
    if (miss > 0) out.push({ ...rec(+new Date(d + 'T12:00'), 'claude', m, 'Deleted days', k ? u[0] * k : miss, u[1] * k, u[2] * k, u[3] * k, 0), recovered: true });
  }
  return out;
}

/** Reads everything once. Pass the same `cache` Map again to re-read only files that changed. */
export async function collect({ home, env, cache = new Map() } = {}) {
  const r = roots(home, env), notes = new Set(), map = new Map(), files = {}; let codex = null;
  for (const [file, reader, tool] of discover(r)) {
    try {
      const s = statSync(file), sig = `${s.size}:${s.mtimeMs}`; let c = cache.get(file);
      if (c?.sig !== sig || file.endsWith('.db')) { c = { sig, ...(await readers[reader](file, tool)) }; cache.set(file, c); }
      files[tool] = (files[tool] || 0) + 1;
      if (c.note) notes.add(c.note);
      if (c.limits && (!codex || c.limits.at > codex.at)) codex = c.limits;
      for (const [id, x] of c.out) { const old = map.get(id); if (!old || x.output > old.output) map.set(id, x); }
    } catch (e) { notes.add(`Could not read ${file}: ${e.message}`); }
  }
  const recs = [...map.values()];
  for (const d of r.claude) recs.push(...deletedDays(d, recs));
  recs.sort((a, b) => a.t - b.t);
  const win = (w, k = 'used_percent') => (w ? { usedPercent: num(w[k]), minutes: w.window_minutes ?? null, resetsAt: w.resets_at ? w.resets_at * 1000 : null } : null), claude = json(join(r.claude[0], 'claude-token-usage', 'limits.json')), limits = {};
  if (codex) limits.codex = { at: codex.at, windows: [win(codex.primary), win(codex.secondary)].filter(Boolean) };
  if (claude) limits.claude = { at: claude.at, windows: [claude.five_hour && { ...win(claude.five_hour, 'used_percentage'), minutes: 300 }, claude.seven_day && { ...win(claude.seven_day, 'used_percentage'), minutes: 10080 }].filter(Boolean) };
  return { recs, limits, files, notes: [...notes] };
}

export const total = r => r.input + r.output + r.cacheWrite + r.cacheRead;
export const PERIODS = ['minute', 'hour', 'day', 'week', 'month', 'all'];
export function since(p, now = new Date()) {
  const y = now.getFullYear(), m = now.getMonth(), d = now.getDate(), h = now.getHours();
  return +{ minute: new Date(y, m, d, h, now.getMinutes()), hour: new Date(y, m, d, h), day: new Date(y, m, d), week: new Date(y, m, d - (now.getDay() + 6) % 7), month: new Date(y, m, 1), all: new Date(0) }[p];
}
export function groupBy(recs, key) {
  const o = new Map();
  for (const r of recs) { const k = r[key]; let g = o.get(k); if (!g) o.set(k, g = { name: key === 'tool' ? TOOLS[k] : k, tokens: 0, input: 0, output: 0, cacheWrite: 0, cacheRead: 0, replies: 0 }); g.tokens += total(r); for (const f of ['input', 'output', 'cacheWrite', 'cacheRead', 'replies']) g[f] += r[f]; }
  return [...o.values()].map(g => Object.fromEntries(Object.entries(g).map(([k, v]) => [k, typeof v === 'number' ? Math.round(v) : v]))).sort((a, b) => b.tokens - a.tokens);
}
export function summary({ recs, limits, files, notes }, now = new Date()) {
  const periods = {};
  for (const p of PERIODS) { const l = recs.filter(r => r.t >= since(p, now)), models = groupBy(l, 'model'); periods[p] = { tokens: Math.round(l.reduce((a, r) => a + total(r), 0)), mostUsedModel: models[0]?.name ?? null, tools: groupBy(l, 'tool'), models, projects: groupBy(l, 'project') }; }
  return { checkedAt: now.toISOString(), firstUse: recs[0] ? new Date(recs[0].t).toISOString() : null, filesRead: files, recoveredDays: recs.some(r => r.recovered), limits, periods, notes };
}
