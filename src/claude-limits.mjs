// Claude Code status line command. Saves the plan limits Claude Code passes in,
// then shows the status line you had before, or a short limits line if you had none.
import { readFileSync, writeFileSync, renameSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = dirname(fileURLToPath(import.meta.url));
let raw = '', d = {};
try { raw = readFileSync(0, 'utf8'); d = JSON.parse(raw); } catch {}
const r = d.rate_limits;
if (r && (r.five_hour || r.seven_day)) {
  try {
    const tmp = join(dir, `limits.${process.pid}.tmp`);
    writeFileSync(tmp, JSON.stringify({ at: Date.now(), five_hour: r.five_hour ?? null, seven_day: r.seven_day ?? null }));
    renameSync(tmp, join(dir, 'limits.json'));
  } catch {}
}
let prev;
try { prev = JSON.parse(readFileSync(join(dir, 'previous.json'), 'utf8')).command; } catch {}
if (prev) {
  let shell = true;
  if (process.platform === 'win32') {
    const bash = [process.env.CLAUDE_CODE_GIT_BASH_PATH, 'C:/Program Files/Git/bin/bash.exe'].find(p => p && existsSync(p));
    shell = bash || 'powershell.exe';
  }
  const o = spawnSync(prev, { shell, input: raw, encoding: 'utf8', windowsHide: true });
  process.stdout.write(o.stdout || '');
} else {
  const p = (n, w) => (w ? `${n} ${Math.round(w.used_percentage)}%` : '');
  console.log([d.model?.display_name, p('5h', r?.five_hour), p('week', r?.seven_day)].filter(Boolean).join(' | '));
}
