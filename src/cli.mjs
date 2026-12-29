#!/usr/bin/env node
import { collect, summary, PERIODS } from './meter.mjs';
import { text } from './text.mjs';
const args = process.argv.slice(2), has = f => args.includes(f), val = (f, d) => { const i = args.indexOf(f); return i < 0 ? d : args[i + 1]; };
const HELP = `ai-token-meter: count the tokens you used in Claude Code, Codex, Gemini CLI and OpenCode

  ai-token-meter                 totals for every period, then all time by tool, model and project
  ai-token-meter --period week   details for one period: ${PERIODS.join(', ')}
  ai-token-meter --json          everything as JSON, for scripts and AI agents
  ai-token-meter serve           live dashboard at http://127.0.0.1:4477 (--port to change)
  ai-token-meter mcp             MCP server, so an AI assistant can ask for your usage
  ai-token-meter claude-limits on   show Claude limits too. Edits Claude Code settings; "off" undoes it

Everything else only reads files on this computer. Nothing is uploaded.`;
if (has('--help') || has('-h')) { console.log(HELP); process.exit(0); }
if (args[0] === 'serve') { const { serve } = await import('./serve.mjs'); serve(+val('--port', 4477)); }
else if (args[0] === 'claude-limits') { const { setup } = await import('./setup-claude.mjs'); if (!['on', 'off'].includes(args[1])) { console.error('Use: ai-token-meter claude-limits on, or off'); process.exit(1); } try { console.log(setup(args[1] === 'on')); } catch (e) { console.error(e.message); process.exit(1); } }
else if (args[0] === 'mcp') { const { mcp } = await import('./mcp.mjs'); mcp(); }
else {
  const s = summary(await collect());
  if (has('--json')) { console.log(JSON.stringify(s, null, 2)); process.exit(0); }
  const p = val('--period', 'all'); if (!PERIODS.includes(p)) { console.error(`Unknown period "${p}". Use one of: ${PERIODS.join(', ')}`); process.exit(1); }
  console.log(text(s, p));
}
