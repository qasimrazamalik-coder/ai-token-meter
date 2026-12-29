# ai-token-meter

**Count every token you use in Claude Code, OpenAI Codex, Gemini CLI and OpenCode, in one place.**

A live dashboard, a command-line report and an MCP server. It reads the logs those tools already keep on your computer. No account, no API key, no dependencies, and nothing is uploaded.

[Website](https://qasimrazamalik-coder.github.io/ai-token-meter/) · [Quick start](#quick-start) · [Use it with your AI](#use-it-with-your-ai) · [What is counted](#what-is-counted) · [FAQ](#faq)

![Dashboard showing tokens per day, limits, and the most used model](docs/dashboard.png)

<sub>Demo data.</sub>

## Quick start

You need [Node.js](https://nodejs.org) 18.17 or later.

```sh
npx github:qasimrazamalik-coder/ai-token-meter serve
```

Open http://127.0.0.1:4477. The page updates every few seconds while you work.

Prefer the terminal?

```sh
npx github:qasimrazamalik-coder/ai-token-meter                 # every period, plus tools, models and projects
npx github:qasimrazamalik-coder/ai-token-meter --period week   # minute, hour, day, week, month or all
npx github:qasimrazamalik-coder/ai-token-meter --json          # for scripts and AI agents
```

## What you get

- Tokens this minute, hour, day, week, month and all time, and the date of your first recorded use
- The most used model, and a breakdown by tool, model and project
- New input, output, cache writes and cache reads, kept separate
- Codex limits with reset times, and Claude limits if you [turn them on](#claude-limits)
- Claude Code days whose logs were already deleted, recovered from its own daily summary

## Use it with your AI

### Any MCP client

ai-token-meter includes an MCP server with one read-only tool, `get_token_usage`. Then you can ask your assistant "how many tokens did I use this week?"

**Claude Code**

```sh
claude mcp add token-meter -- npx -y github:qasimrazamalik-coder/ai-token-meter mcp
```

**Codex**, in `~/.codex/config.toml`

```toml
[mcp_servers.token-meter]
command = "npx"
args = ["-y", "github:qasimrazamalik-coder/ai-token-meter", "mcp"]
```

**Gemini CLI, Cursor, Claude Desktop and most others**, in their MCP settings file

```json
{
  "mcpServers": {
    "token-meter": {
      "command": "npx",
      "args": ["-y", "github:qasimrazamalik-coder/ai-token-meter", "mcp"]
    }
  }
}
```

On Windows, if a client cannot start `npx`, use `"command": "cmd"` and put `"/c", "npx"` first in `args`.

### Agent skill

Copy [`skills/ai-token-meter`](skills/ai-token-meter) into your tool's skills folder, such as `~/.claude/skills/` or `~/.codex/skills/`.

### ChatGPT, Gemini and other chat websites

A website cannot read files on your computer. Run the command with `--json` and paste the result into the chat.

### Working on this code with an AI

Agents that read [`AGENTS.md`](AGENTS.md) get the project rules from there. [`llms.txt`](llms.txt) is a short map of the project.

## What is counted

| Tool | Read from | Notes |
|---|---|---|
| Claude Code | `~/.claude/projects` | Also `CLAUDE_CONFIG_DIR` and other `~/.claude*` folders |
| Claude app tasks | Claude desktop app data folder | Tasks the app ran on this computer |
| Codex | `~/.codex/sessions` and `archived_sessions` | Also `CODEX_HOME` |
| Gemini CLI | `~/.gemini/tmp/*/chats` | Thinking tokens count as output |
| OpenCode | `~/.local/share/opencode` | Its database needs Node.js 22.13 or later |

**Not counted:** chats on claude.ai, chatgpt.com or gemini.google.com, phone apps, cloud sessions, other computers, and any tool not listed here. They leave no token log on your computer.

### How accurate is it?

- A reply that appears twice in a log is counted once.
- Cached input is included in the total and shown separately. It is usually the largest part.
- Recovered Claude Code days are close, not exact: their cached tokens are estimated.
- Totals can differ from your bill. Use your provider's usage page for billing.

These tools can change their log formats without notice. If a number looks wrong, please [open an issue](https://github.com/qasimrazamalik-coder/ai-token-meter/issues).

### Claude limits

Codex writes its limits to its logs. Claude Code only gives them to its status line, on Pro, Max and Ultra plans. This command saves them:

```sh
npx github:qasimrazamalik-coder/ai-token-meter claude-limits on
```

It edits `~/.claude/settings.json`, saves a backup first, and keeps your current status line working. `claude-limits off` undoes it.

## Privacy

Reports, the dashboard and the MCP server only read files. The dashboard listens on `127.0.0.1` and refuses other host names. There is no telemetry and no network request. An AI client you connect through MCP does see the report it asks for, including project folder names.

## FAQ

**How do I see how many tokens I used in Claude Code?**
Run `npx github:qasimrazamalik-coder/ai-token-meter`. It lists tokens for today, this week, this month and all time.

**How do I check my Codex token usage?**
Run the same command. Codex usage and limits come from `~/.codex/sessions`.

**Which AI model do I use most?**
The report names the most used model for every period, across all tools.

**Why is my total so high?**
Coding agents send the conversation again with each step. Most of that is cached input, which is why the total is split into new input, output and cache.

**Why is it lower than I expected?**
Work on other computers, in the cloud or on chat websites is not in your local logs. Some tools also delete old logs.

**Does it send my data anywhere?**
No. It has no telemetry and makes no network requests.

## Contributing

Support for another tool is the most useful contribution: add a reader in `src/meter.mjs`, a made-up log in `test/fixture.mjs`, and run `npm test`. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE). Made by [Qasim Raza Malik](https://github.com/qasimrazamalik-coder).

Not affiliated with Anthropic, OpenAI, Google or OpenCode. Their names belong to their owners.
