// Live dashboard. Listens on this computer only and refuses requests addressed to any other host name.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { collect } from './meter.mjs';
const page = fileURLToPath(new URL('./dashboard.html', import.meta.url));
export function serve(port = 4477) {
  const cache = new Map(); let busy = null, last = null, at = 0;
  const get = () => (busy ||= (Date.now() - at < 2500 && last ? Promise.resolve(last) : collect({ cache })).then(d => { if (d !== last) { last = d; at = Date.now(); } return d; }).finally(() => (busy = null)));
  const server = createServer(async (q, r) => {
    if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(q.headers.host || '')) { r.writeHead(403).end(); return; }
    try {
      if (q.url === '/') r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(readFileSync(page));
      else if (q.url === '/data') { const d = await get(); r.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify({ limits: d.limits, notes: d.notes, recs: d.recs.map(x => [x.t, x.model, x.input, x.output, x.cacheWrite, x.cacheRead, x.tool, x.replies, x.project]) })); }
      else r.writeHead(404).end();
    } catch (e) { r.writeHead(500).end(String(e.message)); }
  });
  server.on('error', e => { console.error(e.code === 'EADDRINUSE' ? `Port ${port} is in use. Try: ai-token-meter serve --port ${port + 1}` : e.message); process.exit(1); });
  server.listen(port, '127.0.0.1', () => console.log(`Live dashboard: http://127.0.0.1:${server.address().port}\nPress Ctrl+C to stop.`));
  return server;
}
