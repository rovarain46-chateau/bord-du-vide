'use strict';
/* Petit serveur du jeu, sans rien à installer d'autre que Node.
   Il donne les fichiers du jeu aux appareils du même Wi-Fi et relaie la partie à plusieurs. Rien ne sort du réseau local. */
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
const ROOT = __dirname, PORT = +process.env.PORT || 8471, LOCAL = process.argv.includes('--local'), OPEN = process.argv.includes('--ouvrir');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };
const PUBLIC = /^\/(index\.html|style\.css|sw\.js|manifest\.webmanifest|js\/(moteur|app)\/[a-z]+\.js|icones\/[a-z0-9-]+\.png)$/;
const addrs = () => Object.values(os.networkInterfaces()).flat().filter(a => a && a.family === 'IPv4' && !a.internal && /^(192\.168|10|172\.(1[6-9]|2\d|3[01]))\./.test(a.address)).map(a => a.address).sort((a, b) => b.startsWith('192.168') - a.startsWith('192.168'));
const server = http.createServer((q, r) => {
  let p; try { p = decodeURIComponent(q.url.split('?')[0]); } catch (e) { r.writeHead(400); return r.end(); } if (p === '/') p = '/index.html';
  if (q.method !== 'GET' && q.method !== 'HEAD') { r.writeHead(405); return r.end(); }
  if (p === '/salon.json') { r.writeHead(200, { 'Content-Type': MIME['.json'], 'Cache-Control': 'no-store' }); return r.end(JSON.stringify({ urls: addrs().map(a => `http://${a}:${PORT}`) })); }
  if (!PUBLIC.test(p)) { r.writeHead(404); return r.end(); }
  fs.readFile(path.join(ROOT, p), (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': MIME[path.extname(p)], 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' }); r.end(d); });
});
/* ───── salon : le premier arrivé est l'hôte ───── */
const peers = []; let next = 1; const MAX = 4, frame = (d, op) => { const n = d.length, h = n < 126 ? Buffer.from([128 | op, n]) : Buffer.from([128 | op, 126, n >> 8, n & 255]); return Buffer.concat([h, d]); };
const text = (p, o) => { if (!p.s.destroyed) p.s.write(frame(Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)), 1)); };
const tell = () => { const l = peers.map(p => ({ id: p.id, style: p.style, color: p.color, skin: p.skin })); for (const p of peers) text(p, { t: 'salon', id: p.id, host: peers[0].id, peers: l }); };
const drop = p => { const i = peers.indexOf(p); if (i >= 0) { peers.splice(i, 1); tell(); } p.s.destroy(); };
function message(p, op, d) {
  p.seen = Date.now(); if (op === 8) return drop(p); if (op === 9) return void p.s.write(frame(d, 10)); const host = peers[0] === p;
  if (op === 2) { if (host) for (const q of peers) if (q !== p && !q.s.destroyed && q.s.writableLength < 40000) q.s.write(frame(d, 2)); return; }
  if (op !== 1) return; let m; try { m = JSON.parse(d); } catch (e) { return; } if (!m || typeof m !== 'object') return;
  if (m.t === 'me') { if (/^(boxe|tkd|lutte|capo)$/.test(m.style)) p.style = m.style; p.skin = Number.isInteger(m.skin) && m.skin >= 0 && m.skin < 32 ? m.skin : 0; let c = Number.isInteger(m.color) && m.color >= 0 && m.color < 10 ? m.color : 0; while (peers.some(q => q !== p && q.color === c)) c = (c + 1) % 10; p.color = c; return tell(); }
  if (host) { const s = JSON.stringify(m); for (const q of peers) if (q !== p) text(q, s); } else if (m.t === 'i') text(peers[0], { t: 'i', from: p.id, x: +m.x || 0, y: +m.y || 0, G: !!m.G, e: String(m.e || '').slice(0, 6) });
}
server.on('upgrade', (q, s) => {
  const o = q.headers.origin, key = q.headers['sec-websocket-key']; s.on('error', () => { }); if (q.url !== '/salon' || !key || !o || o !== 'http://' + q.headers.host || peers.length >= MAX) return s.end('HTTP/1.1 403 Forbidden\r\n\r\n');
  s.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64') + '\r\n\r\n'); s.setNoDelay(true);
  let c = 0; while (peers.some(x => x.color === c)) c++; const p = { id: next++, s, style: 'boxe', color: c, skin: 0, seen: Date.now() }; peers.push(p); tell(); let buf = Buffer.alloc(0);
  s.on('data', d => { buf = Buffer.concat([buf, d]); for (; ;) { if (buf.length < 2) return; const op = buf[0] & 15, mask = buf[1] & 128; let n = buf[1] & 127, i = 2; if (n === 126) { if (buf.length < 4) return; n = buf.readUInt16BE(2); i = 4; } if (n === 127 || !mask || n > 65000) return drop(p); if (buf.length < i + 4 + n) return; const k = buf.subarray(i, i + 4), b = Buffer.from(buf.subarray(i + 4, i + 4 + n)); for (let j = 0; j < n; j++) b[j] ^= k[j & 3]; buf = buf.subarray(i + 4 + n); message(p, op, b); if (s.destroyed) return; } });
  s.on('close', () => drop(p));
});
setInterval(() => { for (const p of [...peers]) if (Date.now() - p.seen > 40000) drop(p); else p.s.write(frame(Buffer.alloc(0), 9)); }, 10000);
const show = () => { if (OPEN) require('child_process').exec(process.platform === 'win32' ? `start "" http://localhost:${PORT}` : `${process.platform === 'darwin' ? 'open' : 'xdg-open'} http://localhost:${PORT}`); };
server.on('error', e => { if (e.code === 'EADDRINUSE') { console.log('Le jeu tourne déjà. Je l’ouvre dans le navigateur.'); show(); setTimeout(() => process.exit(0), 1500); } else { console.log('Impossible de démarrer :', e.message); process.exit(1); } });
server.listen(PORT, LOCAL ? '127.0.0.1' : '0.0.0.0', () => { console.log(`\n  Bord du vide\n\n  Sur cet ordinateur : http://localhost:${PORT}`); if (!LOCAL) for (const a of addrs()) console.log(`  Sur le même Wi-Fi  : http://${a}:${PORT}`); console.log('\n  Laisse cette fenêtre ouverte pendant la partie.\n'); show(); });
