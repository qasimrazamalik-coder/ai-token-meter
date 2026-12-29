import { PERIODS } from './meter.mjs';
export function text(s, p = 'all') {
  const f = n => n.toLocaleString('en-US'), T = { minute: 'This minute', hour: 'This hour', day: 'Today', week: 'This week', month: 'This month', all: 'All time' };
  if (!s.firstUse) return 'No token logs found on this computer. Looked for Claude Code, Codex, Gemini CLI and OpenCode.';
  const table = (head, rows) => { const w = head.map((h, i) => Math.max(h.length, ...rows.map(r => r[i].length))); const line = r => r.map((c, i) => (i ? c.padStart(w[i]) : c.padEnd(w[i]))).join('  '); return [line(head), w.map(n => '-'.repeat(n)).join('  '), ...rows.map(line)].join('\n'); };
  const top = l => table([l[0], 'Tokens', 'New input', 'Output', 'Cache write', 'Cache read'], l[1].slice(0, 12).map(g => [g.name, f(g.tokens), f(g.input), f(g.output), f(g.cacheWrite), f(g.cacheRead)]));
  const d = s.periods[p], out = [`First recorded use: ${new Date(s.firstUse).toLocaleString()}`, table(['Period', 'Tokens', 'Most used model'], PERIODS.map(k => [T[k], f(s.periods[k].tokens), s.periods[k].mostUsedModel || '-']))];
  if (d.tokens) out.push(T[p], top(['Tool', d.tools]), top(['Model', d.models]), top(['Project', d.projects]));
  for (const [k, l] of Object.entries(s.limits)) out.push(`${k === 'codex' ? 'Codex' : 'Claude'} limits, last reported ${new Date(l.at).toLocaleString()}\n` + l.windows.map(w => `  ${w.minutes >= 1440 ? Math.round(w.minutes / 1440) + '-day' : Math.round((w.minutes || 0) / 60) + '-hour'} limit: ${w.resetsAt && w.resetsAt < Date.now() ? 'has reset since' : Math.round(w.usedPercent) + '% used' + (w.resetsAt ? `, resets ${new Date(w.resetsAt).toLocaleString()}` : '')}`).join('\n'));
  if (s.recoveredDays) out.push('Days whose Claude Code logs were deleted come from its daily summary. Their cached tokens are estimated.');
  return [...out, ...s.notes].join('\n\n');
}
