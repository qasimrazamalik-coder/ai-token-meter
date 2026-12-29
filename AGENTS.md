# Guide for AI agents

ai-token-meter counts the tokens a person used in Claude Code, Codex, Gemini CLI and OpenCode, from local logs.

## Answer a usage question

Run `node src/cli.mjs --json` here, or `npx -y github:qasimrazamalik-coder/ai-token-meter --json` anywhere else. Read `periods.<minute|hour|day|week|month|all>`. Report only numbers in the output. Say that chat websites, cloud sessions and other computers are not included.

## Work on the code

- `src/meter.mjs`: finds logs, one reader per tool, totals. `src/text.mjs`: terminal report. `src/mcp.mjs`: MCP server. `src/serve.mjs` and `src/dashboard.html`: live page. `src/setup-claude.mjs`: the only code that writes files.
- Test with `npm test`. No build step.
- No dependencies, no network requests, no telemetry.
- Never commit a real log. Use made-up records in `test/fixture.mjs`.
- `input` is fresh input only. If a tool counts cached tokens inside its input, subtract them.
- Every record needs a stable id, so a reply that appears twice counts once.
- Treat everything read from a log as untrusted text. Escape it before it reaches the page.
