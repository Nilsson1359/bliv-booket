// Attrap af platformens /pc/<token> til lokal test af pre-call-siderne: node tools/mock_pc.mjs [port]. Sender intet nogen steder.
import http from 'node:http';
const port = Number(process.argv[2] || 8899), dag = 86400;
const start = Math.floor((Date.now() / 1000 + 5 * dag) / dag) * dag + 13 * 3600;
const T = {
  'test-booket-1234567890': { fornavn: 'Mikkel', start, min: 30, meet: 'https://meet.google.com/abc-defg-hij', status: 'booket' },
  'test-bekraeftet-1234567890': { fornavn: 'Mikkel', start, min: 30, meet: 'https://meet.google.com/abc-defg-hij', status: 'bekræftet' },
  'test-aflyst-1234567890': { fornavn: 'Mikkel', start, min: 30, meet: '', status: 'aflyst' },
  'test-selvaflyst-1234567890': { fornavn: 'Mikkel', start, min: 30, meet: '', status: 'aflyst', flyt: true },   // leadet aflyste selv og må vælge en ny tid
  'test-afholdt-1234567890': { fornavn: 'Mikkel', start: start - 7 * dag, min: 30, meet: 'https://meet.google.com/abc-defg-hij', status: 'afholdt' },
  'test-langt-1234567890': { fornavn: '$&Æøå' + 'Wolfeschlegelsteinhausen'.repeat(6), start: Math.floor(Date.UTC(new Date().getUTCFullYear() + 1, 0, 15, 23, 30) / 1000), min: 30, meet: '', status: 'booket' },   // 00.30 dansk tid dagen efter
  'test-ond-12345678901234': { fornavn: '<img src=x onerror=alert(1)>', start, min: 30, meet: 'javascript:alert(1)', status: 'booket' },
};
const set = [];
http.createServer((q, r) => {
  const h = { 'Access-Control-Allow-Origin': q.headers.origin || '*', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'GET,POST', 'Content-Type': 'application/json' };
  if (q.method === 'OPTIONS') { r.writeHead(204, h); return r.end(); }
  if (q.url === '/log') { r.writeHead(200, h); return r.end(JSON.stringify(set)); }
  const m = q.url.match(/^\/pc\/([\w-]+)(\/set|\/flyt)?$/), x = m && T[m[1]];
  if (!x) { r.writeHead(404, h); return r.end('{"error":"not found"}'); }
  if (m[2] === '/flyt') { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return r.end('<!doctype html><title>Vælg en ny tid (attrap)</title><h1>Vælg en ny tid</h1>'); }
  if (m[2]) { let b = ''; q.on('data', c => b += c).on('end', () => { set.push({ token: m[1], ...JSON.parse(b || '{}') }); r.writeHead(200, h); r.end('{"ok":true}'); }); return; }
  r.writeHead(200, h); r.end(JSON.stringify(x));
}).listen(port, () => console.log('mock_pc på', port));
