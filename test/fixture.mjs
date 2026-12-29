// A made-up home folder with one log per tool.
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
export function fixture(now = Date.now()) {
  const home = mkdtempSync(join(tmpdir(), 'atm-')), put = (p, l) => { const f = join(home, p); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, typeof l === 'string' ? l : l.map(x => JSON.stringify(x)).join('\n')); };
  const T = new Date(now).toISOString(), claude = (id, out, model = 'claude-opus-5-6') => ({ type: 'assistant', timestamp: T, cwd: 'C:\\work\\shop', requestId: 'r', message: { id, model, usage: { input_tokens: 10, output_tokens: out, cache_creation_input_tokens: 100, cache_read_input_tokens: 1000 } } });
  put('.claude/projects/p/s.jsonl', [claude('m1', 1), claude('m1', 50), claude('m2', 5, '<synthetic>')]); // 1160: a repeated line counts once
  const old = new Date(now - 60 * 864e5), day = `${old.getFullYear()}-${String(old.getMonth() + 1).padStart(2, '0')}-${String(old.getDate()).padStart(2, '0')}`;
  put('.claude/stats-cache.json', JSON.stringify({ dailyModelTokens: [{ date: day, tokensByModel: { 'claude-sonnet-5-6': 200 } }], modelUsage: { 'claude-sonnet-5-6': { inputTokens: 50, outputTokens: 150, cacheReadInputTokens: 1800, cacheCreationInputTokens: 0 } } })); // 2000 recovered
  const cx = (total, last) => ({ timestamp: T, type: 'event_msg', payload: { type: 'token_count', info: { total_token_usage: { input_tokens: total[0], cached_input_tokens: total[1], output_tokens: total[2] }, last_token_usage: { input_tokens: last[0], cached_input_tokens: last[1], output_tokens: last[2] } }, rate_limits: { primary: { used_percent: 42, window_minutes: 300, resets_at: Math.round(now / 1000) + 3600 }, secondary: null } } });
  put('.codex/sessions/2026/01/01/rollout-1.jsonl', [{ timestamp: T, type: 'session_meta', payload: { cwd: '/work/api' } }, { timestamp: T, type: 'turn_context', payload: { model: 'gpt-5-codex' } }, cx([100, 60, 20], [100, 60, 20]), cx([100, 60, 20], [100, 60, 20]), cx([300, 200, 50], [200, 140, 30])]); // 120 + 230 = 350
  put('.gemini/tmp/site/chats/session-1.json', JSON.stringify({ messages: [{ id: 'g1', type: 'gemini', timestamp: T, model: 'gemini-3-pro', tokens: { input: 100, cached: 40, output: 10, thoughts: 5, tool: 0, total: 115 } }] })); // 115
  put('.local/share/opencode/storage/message/s/msg_1.json', JSON.stringify({ id: 'msg_1', role: 'assistant', modelID: 'glm-5', path: { root: '/work/bot' }, time: { created: now }, tokens: { input: 7, output: 3, reasoning: 2, cache: { read: 8, write: 0 } } })); // 20
  return home;
}
