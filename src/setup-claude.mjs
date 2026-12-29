// Turns Claude Code limit tracking on or off by adding one command to its status line.
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
export function setup(on, home = homedir()) {
  const cfg = join(home, '.claude'), own = join(cfg, 'claude-token-usage'), file = join(cfg, 'settings.json'), old = join(own, 'previous.json');
  let s = {}; if (existsSync(file)) { try { s = JSON.parse(readFileSync(file, 'utf8')); } catch { throw Error('Your Claude Code settings.json could not be read, so nothing was changed.'); } }
  const ours = s.statusLine?.command?.includes('claude-token-usage');
  mkdirSync(own, { recursive: true }); if (existsSync(file)) copyFileSync(file, join(own, 'settings-backup.json'));
  if (on) {
    copyFileSync(fileURLToPath(new URL('./claude-limits.mjs', import.meta.url)), join(own, 'limits.mjs'));
    if (!ours) { if (s.statusLine) writeFileSync(old, JSON.stringify(s.statusLine)); else rmSync(old, { force: true }); }
    s.statusLine = { ...s.statusLine, type: 'command', command: `node "${join(own, 'limits.mjs').replaceAll('\\', '/')}"` };
  } else if (ours) { let p = null; try { p = JSON.parse(readFileSync(old, 'utf8')); } catch {} if (p) s.statusLine = p; else delete s.statusLine; }
  writeFileSync(file, JSON.stringify(s, null, 2) + '\n');
  return on ? 'Claude limits are on. They appear after the next reply in a Claude Code terminal session.' : 'Claude limits are off and your earlier status line is back.';
}
