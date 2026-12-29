// Minimal MCP server over stdio, with no dependencies. Works with any MCP client.
import { createInterface } from 'node:readline';
import { readFileSync } from 'node:fs';
import { collect, summary, PERIODS } from './meter.mjs';
import { text } from './text.mjs';
const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const tool = {
  name: 'get_token_usage',
  description: 'Tokens this person used on this computer in Claude Code, Claude app tasks, Codex, Gemini CLI and OpenCode, with totals per minute, hour, day, week, month and all time, broken down by tool, model and project, plus plan limits where the tool reports them.',
  inputSchema: { type: 'object', properties: { period: { type: 'string', enum: PERIODS, description: 'Period to break down. Default: all.' }, format: { type: 'string', enum: ['text', 'json'], description: 'Default: text.' } } },
  annotations: { readOnlyHint: true, openWorldHint: false },
};
export function mcp(input = process.stdin, output = process.stdout) {
  const cache = new Map(), send = m => output.write(JSON.stringify({ jsonrpc: '2.0', ...m }) + '\n');
  createInterface({ input }).on('line', async s => {
    let q; try { q = JSON.parse(s); } catch { return; }
    if (q.id === undefined) return;
    try {
      if (q.method === 'initialize') send({ id: q.id, result: { protocolVersion: q.params?.protocolVersion || '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'ai-token-meter', version } } });
      else if (q.method === 'ping') send({ id: q.id, result: {} });
      else if (q.method === 'tools/list') send({ id: q.id, result: { tools: [tool] } });
      else if (q.method === 'tools/call' && q.params?.name === tool.name) {
        const { period = 'all', format = 'text' } = q.params.arguments || {};
        if (!PERIODS.includes(period)) throw Error(`period must be one of ${PERIODS.join(', ')}`);
        const d = summary(await collect({ cache }));
        send({ id: q.id, result: { content: [{ type: 'text', text: format === 'json' ? JSON.stringify({ ...d, periods: { [period]: d.periods[period] } }) : text(d, period) }] } });
      } else send({ id: q.id, error: { code: -32601, message: 'Method not found' } });
    } catch (e) { send({ id: q.id, result: { isError: true, content: [{ type: 'text', text: e.message }] } }); }
  });
}
