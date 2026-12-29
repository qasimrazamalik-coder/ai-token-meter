import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { collect, modelName, summary } from '../src/meter.mjs';
import { fixture } from './fixture.mjs';
const home = fixture(), env = {}, cli = fileURLToPath(new URL('../src/cli.mjs', import.meta.url));
const start = (...a) => { const e = { ...process.env, HOME: home, USERPROFILE: home }; for (const k of ['CLAUDE_CONFIG_DIR', 'CODEX_HOME', 'XDG_DATA_HOME', 'OPENCODE_DATA_DIR']) delete e[k]; return spawn(process.execPath, [cli, ...a], { env: e }); };
const tools = p => Object.fromEntries(p.tools.map(t => [t.name, t.tokens]));

test('counts each tool, once per reply, and recovers deleted days', async () => {
  const s = summary(await collect({ home, env }));
  assert.deepEqual(tools(s.periods.all), { 'Claude Code': 3160, Codex: 350, 'OpenCode': 20, 'Gemini CLI': 115 });
  assert.deepEqual(tools(s.periods.day), { 'Claude Code': 1160, Codex: 350, 'OpenCode': 20, 'Gemini CLI': 115 });
  assert.equal(s.recoveredDays, true);
});
test('keeps cached input apart from new input', async () => {
  const m = summary(await collect({ home, env })).periods.all.models.find(x => x.name === 'gpt-5-codex');
  assert.deepEqual([m.input, m.cacheRead, m.output], [100, 200, 50]);
});
test('names projects and reads Codex limits', async () => {
  const s = summary(await collect({ home, env }));
  assert.deepEqual(s.periods.day.projects.map(p => p.name).sort(), ['api', 'bot', 'shop', 'site']);
  assert.equal(s.limits.codex.windows[0].usedPercent, 42);
});
test('model names', () => {
  assert.equal(modelName('claude-sonnet-4-5-20250929'), 'Claude Sonnet 4.5');
  assert.equal(modelName('claude-3-5-haiku-20241022'), 'Claude Haiku 3.5');
  assert.equal(modelName('gpt-5-codex'), 'gpt-5-codex');
});
test('an empty computer gives no records and no error', async () => {
  const d = await collect({ home: home + '-missing', env });
  assert.equal(d.recs.length, 0); assert.equal(summary(d).firstUse, null);
});
test('MCP server answers', async () => {
  const p = start('mcp'); let out = ''; p.stdout.on('data', d => (out += d));
  const ask = (id, method, params) => p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
  ask(1, 'initialize', { protocolVersion: '2025-06-18' }); ask(2, 'tools/list'); ask(3, 'tools/call', { name: 'get_token_usage', arguments: { period: 'day', format: 'json' } });
  while (!/"id":3/.test(out)) await new Promise(r => setTimeout(r, 30));
  p.kill();
  const last = JSON.parse(out.trim().split('\n').find(l => /"id":3/.test(l)));
  assert.equal(JSON.parse(last.result.content[0].text).periods.day.tokens, 1645);
});
test('dashboard serves data to this computer only', async () => {
  const p = start('serve', '--port', '0'); const url = await new Promise(r => p.stdout.on('data', d => { const m = /http:\S+/.exec(d); if (m) r(m[0]); }));
  const d = await (await fetch(url + '/data', { headers: { connection: 'close' } })).json(); assert.equal(d.recs.length, 6);
  const { request } = await import('node:http');
  const code = await new Promise(r => request(url + '/data', { agent: false, headers: { host: 'evil.example', connection: 'close' } }, x => x.resume().on('close', () => r(x.statusCode))).on('error', () => {}).end());
  p.kill(); assert.equal(code, 403);
});
test('Claude limits switch on and off without losing your status line', async () => {
  const { setup } = await import('../src/setup-claude.mjs'); const { mkdirSync, mkdtempSync, readFileSync, writeFileSync } = await import('node:fs'); const { join } = await import('node:path'); const { tmpdir } = await import('node:os');
  const h = mkdtempSync(join(tmpdir(), 'atm-')), f = join(h, '.claude', 'settings.json'); mkdirSync(join(h, '.claude')); const before = { model: 'opus', statusLine: { type: 'command', command: 'echo mine' } }; writeFileSync(f, JSON.stringify(before));
  setup(true, h); assert.match(JSON.parse(readFileSync(f)).statusLine.command, /claude-token-usage/); setup(true, h); setup(false, h); assert.deepEqual(JSON.parse(readFileSync(f)), before);
});
