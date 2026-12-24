/* node tests/accroche.js <dossier> [détail] : rattrapage du bord. Mesure le plus gros saut d'une articulation entre deux images, et l'écart entre la main et la bordure */
const fs = require('fs'), vm = require('vm'), dir = process.argv[2] || require('path').join(__dirname, '..');
vm.runInThisContext(['pose', 'moves', 'fighter', 'body', 'touch', 'ai'].map(f => fs.readFileSync(dir + '/js/moteur/' + f + '.js', 'utf8')).join(String.fromCharCode(10)) + `
;const N = ['head','neck','hip','haR','haL','elR','elL','knR','knL','anR','anL'], out = {}, worst = []; let cas = 0, pris = 0, montes = 0, main = 0, mainN = 0, pied = 0, tomb = 0;
const run = (st, stage, s, face0, x0, y0, vx, vy, kind, wait) => {
  G.stage = STAGES[stage]; G.f = [new Fighter({ slot: 0, team: 0, ctrl: 'x', style: st, level: 1 }), new Fighter({ slot: 1, team: 1, ctrl: 'x', style: 'boxe', level: 1 })]; G.fx = []; G.pops = []; G.ts = 1; G.slow = 0; G.stop = 0; const [f, o] = G.f; f.spawn(s * (G.stage.W - 60), face0 * s); o.spawn(0, s);
  for (let i = 0; i < 20; i++) stepWorld(); f.ground = false; f.x = s * (G.stage.W + x0); f.y = y0; f.vx = vx * s; f.vy = vy; f.jumps = 0; f.adodge = 0; if (kind === 'chute') { f.spinV = 0; f.go('launch', 12, .7, .5); f.stun = 6; } else f.go('air', 16); cas++;
  let p = [], g = -1, c = -1, end = -1;
  for (let t = 0; t < 420 && !f.out; t++) {
    f.cmd.x = f.cmd.y = 0; if (f.state === 'hang') { if (g < 0) g = t; if (t - g > wait) f.cmd.y = 1; } if (f.state === 'climb' && c < 0) c = t; if (c >= 0 && f.state === 'stand' && end < 0) end = t; stepWorld();
    const n = {}; for (const k of N) n[k] = [f.jx(k), f.jy(k)]; n.s = f.state; p.push(n); if (end >= 0 && t > end + 14) break;
  }
  if (g < 0) { tomb++; return; } pris++; if (end >= 0) montes++; const fin = Math.min(p.length - 1, (end < 0 ? p.length : end + 14));
  for (let t = Math.max(2, g - 3); t < fin; t++) for (const k of N) { const a = p[t - 1][k], b = p[t][k], q = p[t + 1][k], j = Math.hypot(q[0] - 2 * b[0] + a[0], q[1] - 2 * b[1] + a[1]), ph = p[t + 1].s === p[t].s ? p[t].s : p[t].s + '>' + p[t + 1].s; const o2 = out[ph] = out[ph] || { n: 0, sum: 0, max: 0, k: '' }; o2.n++; o2.sum += j; if (j > 9 && process.argv[3]) worst.push([j, k, t + 1 - g, ph, st, 'face' + face0, kind, 'vx' + vx, 'vy' + vy, 'att' + wait]); if (j > o2.max) { o2.max = j; o2.k = k + ' ' + [st, stage, 'face' + face0, kind, 'vx' + vx, 'vy' + vy, 'y' + y0, 'att' + wait, 'im' + (t + 1 - g)].join(' '); } }
  for (let t = g + 9; t < (c < 0 ? p.length : c); t++) { const e = Math.min(...['haR', 'haL'].map(k => Math.hypot(p[t][k][0] - s * G.stage.W, p[t][k][1]))); main += e; mainN++; }
};
for (const st of Object.keys(STYLES)) for (const face0 of [1, -1]) for (const vx of [0, 1.5, 4]) for (const vy of [0, -6, -12]) for (const wait of [3, 40]) run(st, ['falaise', 'toits', 'bambous'][cas % 3], cas % 2 ? 1 : -1, face0, 1, vy ? -30 : 0, vx, vy, cas % 4 === 3 ? 'chute' : 'air', wait);
console.log('cas', cas, '| rattrapés', pris, '| remontés', montes, '| main à', (main / Math.max(1, mainN)).toFixed(1), 'px du coin'); let pire = 0;
for (const k in out) { const o = out[k]; if (/hang|climb/.test(k)) pire = Math.max(pire, o.max); console.log(' ', k.padEnd(14), 'saut moyen', (o.sum / o.n).toFixed(2), 'max', o.max.toFixed(1), o.k); }
if (process.argv[3]) { const m = {}; for (const w of worst) { const q = w[3] + ' ' + w[1] + ' im' + w[2] + ' ' + w[5]; m[q] = m[q] || [0, 0, w.slice(4).join(' ')]; m[q][0]++; m[q][1] = Math.max(m[q][1], w[0]); } console.log(Object.entries(m).sort((a, b) => b[1][1] - a[1][1]).slice(0, 40).map(e => e[0] + ' x' + e[1][0] + ' ' + e[1][1].toFixed(0) + '  ' + e[1][2]).join(String.fromCharCode(10))); }
console.log('plus gros saut pendant le rattrapage :', pire.toFixed(1), 'px');`);
