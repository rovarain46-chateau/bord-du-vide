'use strict';
/* Code QR version 3-L (53 octets), masque 0 : assez pour une adresse locale */
function qrSvg(text) {
  const N = 29, by = [...new TextEncoder().encode(text)]; if (by.length > 53) return ''; const bits = [], put = (v, n) => { for (let i = n - 1; i >= 0; i--) bits.push(v >> i & 1); };
  put(4, 4); put(by.length, 8); by.forEach(b => put(b, 8)); put(0, Math.min(4, 440 - bits.length)); while (bits.length % 8) bits.push(0); const D = []; for (let i = 0; i < bits.length; i += 8) D.push(parseInt(bits.slice(i, i + 8).join(''), 2)); for (let p = 0; D.length < 55; p ^= 1) D.push(p ? 17 : 236);
  /* correction d'erreurs de Reed-Solomon, 15 octets */
  const ex = [], lg = []; for (let i = 0, x = 1; i < 255; i++) { ex[i] = x; lg[x] = i; x <<= 1; if (x > 255) x ^= 285; } const mul = (a, b) => a && b ? ex[(lg[a] + lg[b]) % 255] : 0; let gen = [1]; for (let i = 0; i < 15; i++) { const n = Array(gen.length + 1).fill(0); gen.forEach((c, j) => { n[j] ^= c; n[j + 1] ^= mul(c, ex[i]); }); gen = n; }
  const r = [...D, ...Array(15).fill(0)]; for (let i = 0; i < 55; i++) { const c = r[i]; if (c) gen.forEach((q, j) => r[i + j] ^= mul(q, c)); } const all = [...D, ...r.slice(55)];
  const M = Array.from({ length: N }, () => Array(N).fill(null)), set = (x, y, v) => { if (x >= 0 && y >= 0 && x < N && y < N) M[y][x] = v ? 1 : 0; };
  for (const [cx, cy] of [[3, 3], [N - 4, 3], [3, N - 4]]) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const d = Math.max(Math.abs(x), Math.abs(y)); set(cx + x, cy + y, d !== 2 && d !== 4); }
  for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) set(22 + x, 22 + y, Math.max(Math.abs(x), Math.abs(y)) !== 1); for (let i = 8; i < N - 8; i++) { set(i, 6, i % 2 === 0); set(6, i, i % 2 === 0); }
  const F = 0b111011111000100, fb = i => F >> i & 1; for (let i = 0; i < 6; i++) set(8, i, fb(i)); set(8, 7, fb(6)); set(8, 8, fb(7)); set(7, 8, fb(8)); for (let i = 9; i < 15; i++) set(14 - i, 8, fb(i)); for (let i = 0; i < 8; i++) set(N - 1 - i, 8, fb(i)); for (let i = 8; i < 15; i++) set(8, N - 15 + i, fb(i)); set(8, N - 8, 1);
  let k = 0; for (let c = N - 1, up = true; c > 0; c -= 2, up = !up) { if (c === 6) c--; for (let i = 0; i < N; i++) { const y = up ? N - 1 - i : i; for (const x of [c, c - 1]) if (M[y][x] === null) { const b = k < 560 ? all[k >> 3] >> (7 - k % 8) & 1 : 0; k++; M[y][x] = b ^ ((x + y) % 2 === 0 ? 1 : 0); } } }
  qrSvg.last = M; let p = ''; M.forEach((l, y) => l.forEach((v, x) => { if (v) p += `M${x + 2} ${y + 2}h1v1h-1z`; })); return `<svg viewBox="0 0 ${N + 4} ${N + 4}" role="img" aria-label="Code à scanner pour rejoindre" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${N + 4}v${N + 4}H0z"/><path d="${p}"/></svg>`;
}
