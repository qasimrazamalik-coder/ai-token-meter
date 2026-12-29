---
name: ai-token-meter
description: Report how many tokens the person used in Claude Code, Codex, Gemini CLI and OpenCode, by period, model and project. Use for questions about token usage, most used model or usage limits.
---

# Token usage

Run this on the computer whose usage is wanted:

```sh
npx -y github:qasimrazamalik-coder/ai-token-meter --json
```

1. Answer the question first, from `periods.<minute|hour|day|week|month|all>`. Name the most used model.
2. Report only numbers in the output. Do not estimate.
3. If no logs are found, say so. Do not report zero usage. A cloud sandbox cannot see the person's computer.
4. Mention once that chat websites, cloud sessions and other computers are not included.

For a live view, suggest the same command with `serve` in place of `--json`.

`claude-limits on` edits Claude Code settings. Explain that and ask before running it.
