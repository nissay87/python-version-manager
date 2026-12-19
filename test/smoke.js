'use strict';
// Starts the server on a spare port and checks the basics. Run with: npm test
const { spawn } = require('child_process');
const http = require('http');
const path = require('path');

const PORT = 8794;
const get = (p, headers = {}, method = 'GET') => new Promise((resolve, reject) => {
  const req = http.request({ host: '127.0.0.1', port: PORT, path: p, method, headers }, (res) => {
    let d = ''; res.on('data', (c) => (d += c)); res.on('end', () => resolve({ status: res.statusCode, body: d }));
  });
  req.on('error', reject); req.end();
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const srv = spawn(process.execPath, [path.join(__dirname, '..', 'server.js'), '--no-open', `--port=${PORT}`], { stdio: 'ignore' });
  let failed = 0;
  const check = (name, ok) => { console.log((ok ? '  ok   ' : '  FAIL ') + name); if (!ok) failed++; };
  try {
    for (let i = 0; i < 30; i++) { try { await get('/'); break; } catch { await sleep(200); } }
    const page = await get('/');
    check('serves the UI', page.status === 200 && page.body.includes('Python Version Manager'));
    const st = await get('/api/state');
    const s = JSON.parse(st.body);
    check('/api/state returns JSON', st.status === 200 && Array.isArray(s.pythons) && typeof s.platform === 'string');
    check('rejects foreign Host header (DNS rebinding)', (await get('/api/state', { Host: 'evil.example' })).status === 403);
    check('rejects POST without X-PM header (CSRF)', (await get('/api/scan', {}, 'POST')).status === 403);
    check('rejects foreign Origin', (await get('/api/state', { Origin: 'https://evil.example' })).status === 403);
  } finally { srv.kill(); }
  console.log(failed ? `\n${failed} check(s) failed` : '\nAll checks passed');
  process.exit(failed ? 1 : 0);
})();
