'use strict';
/* IA : elle observe avec un temps de réaction humain, gère sa distance et le bord du vide */
const REACH = {};
(function () {
  const A = new Float32Array(NP), J = newJoints();
  for (const sid in STYLES) for (const id in MOVES) {
    const m = MOVES[id], k = STYLES[sid].keys[id]; let r = 0;
    for (let t = m.a[0]; t <= Math.min(m.a[1], m.a[0] + 14); t += 2) { evalKeys(k, t, A); solveFK(A, J, 1, true); for (const b of m.b.split(',')) for (const [j, q] of PARTS[b]) r = Math.max(r, J[j].x + q); }
    if (m.lv) r += Math.max(0, Math.min(m.a[0] + 3, m.lv[1]) - m.lv[0]) * m.lv[2] * .72; if (m.hop) r += (m.a[0] + 4 - m.hop[0]) * m.hop[1]; if (m.av) r += 9 * Math.abs(m.av[1]);
    REACH[sid + id] = r;
  }
})();
const LEVELS = [
  { n: 'Facile', react: 21, def: .42, exact: .2, agg: .5, punish: .35, chain: .3, jit: 8 },
  { n: 'Normal', react: 13, def: .72, exact: .4, agg: .72, punish: .65, chain: .6, jit: 5 },
  { n: 'Difficile', react: 9, def: .9, exact: .6, agg: .95, punish: .92, chain: .88, jit: 3 },
  { n: 'Mannequin', dummy: 1 }
];
const DIRS = { '': [0, 0], F: [1, 0], B: [-1, 0], D: [0, -1], U: [0, 1] };
const edgeOf = f => G.stage.W - Math.abs(f.x);
function press(f, b, d = '') { f.cmd.x = DIRS[d][0] * f.dir; f.cmd.y = DIRS[d][1]; f.buf[b] = 7; f.ai.hold = 2; }
function aiAttack(f, e, dist, L, punish) {
  const list = [], W = G.stage.W, dir = f.dir, eEdge = W - e.x * dir, m = f.S.m;
  const add = (b, d, id) => {
    let r, M, dmg; if (id[0] === '@') { r = 93; M = THROWS[id.slice(1)]; dmg = M.d + (e.state === 'guard' ? 14 : 0); if (!e.ground) return; } else { M = MOVES[id]; r = REACH[f.S.id + id] + 12; dmg = M.d; }
    if (dist > r) return; const start = id[0] === '@' ? 9 : M.a[0]; if (punish && start > punish) return;
    let s = 5 + dmg * (punish ? 1.3 : .55) - start * (punish ? .1 : .28) + rnd(0, 9); const z = M.z; if (e.dmg[z] > 45 && z !== 'l') s += e.dmg[z] * .07;
    if (eEdge < 170) s += Math.abs(M.k[0]) * (.5 + e.weak) * (id === '@suplex' || id === '@tesoura' ? -1 : 1); else if (id === '@suplex' && W + f.x * dir < 150) s += 9; if (z === 'l' && e.state === 'guard' && e.crouch < .5) s += 8;
    s -= f.stale.filter(q => q === id).length * 3; if (dist < r - 95) s -= 5; if (M.hop && W - f.x * dir < 160 && dist > 80) s -= 20; list.push([s, b, d]);
  };
  for (const b of ['P', 'K', 'T']) for (const d of ['', 'F', 'B', 'D', 'U']) { const v = m[b + d]; if (v) add(b, d, typeof v === 'string' ? '@' + v : v[0]); }
  if (!list.length) return false; list.sort((a, b) => b[0] - a[0]); const p = list[Math.floor(Math.random() * Math.min(list.length, punish ? 2 : 4))]; press(f, p[1], p[2]); return true;
}
function think(f) {
  const L = f.tac || LEVELS[f.level], c = f.cmd, a = f.ai || (f.ai = { want: 130, wt: 0, cool: 40, hold: 0, seen: -1, def: null, g: 0, hangT: 0, str: 0 }); if (L.dummy || !f.alive) { c.x = c.y = 0; c.G = false; return; }
  if (a.tok > 0) a.tok--; if (a.hold > 0) { a.hold--; return; } c.x = c.y = 0; c.G = a.g > 0; if (a.g > 0) a.g--; const W = G.stage.W, e = f.enemy, s = Math.sign(f.x) || 1;
  if (f.state === 'hang') { if (++a.hangT > rnd(12, 60)) { a.hangT = 0; c.y = 1; } return; } a.hangT = 0;
  /* retour vers l'arène */
  if (!f.ground && (Math.abs(f.x) > W - 6 || f.y < 0)) { c.x = -s; if (f.state === 'air' && f.vy < -1 && f.jumps > 0 && f.y < 25) f.buf.J = 4; return; }
  if (!e) { c.x = 0; return; }
  if (f.state === 'launch' && f.y < 62 && f.vy < 0) { if (Math.random() < L.exact * .12) f.buf.G = 8; return; }
  const dx = e.x - f.x, dist = Math.abs(dx), to = Math.sign(dx) || 1, close = dist < 175 && Math.abs(e.y - f.y) < 90;
  /* défense : une décision par attaque adverse, après le temps de réaction */
  if (e.state === 'attack' && close && Math.sign(-dx) === e.dir) {
    if (a.seen !== e.atk) {
      a.seen = e.atk; a.def = null; const m = e.move, r = Math.random();
      if (r < L.def && dist < REACH[e.S.id + m.id] + 60) {
        const q = Math.random(), low = m.z === 'l', lead = m.a[0], jit = rnd(-L.jit, L.jit) * .6;
        if (m.grab) a.def = { t: q < .5 ? 'back' : 'hit', at: lead - 4 };
        else if (q < L.exact * .45) a.def = { t: 'parry', at: lead - 2 + jit }; else if (q < L.exact + .12) a.def = { t: low ? 'jump' : dist < 70 && Math.random() < .3 ? 'weave' : Math.random() < .5 ? 'back' : m.z === 'h' ? 'duck' : 'slip', at: lead - (low ? 9 : 4) + jit };
        else a.def = { t: low ? 'glow' : 'guard', at: lead - 8 };
        a.def.at = Math.max(a.def.at, L.react / e.rate * .9); a.def.dead = m.a[1];
      }
    }
    if (a.def && e.t >= a.def.at) {
      const t = a.def.t, late = e.t > a.def.dead; a.def = null;
      if (!late && (f.state === 'stand' || f.state === 'guard')) {
        if (t === 'parry') { f.buf.G = 7; f.parryCd = 0; c.G = true; a.g = 14; } else if (t === 'guard' || t === 'glow') { c.G = true; a.g = 22; if (t === 'glow') { a.low = 22; } }
        else if (t === 'jump') { c.x = -to; f.buf.J = 6; a.hold = 4; } else if (t === 'hit') press(f, 'P'); else press(f, 'D', { back: 'B', duck: 'D', slip: '', weave: 'F' }[t]); return;
      }
    }
  }
  if (a.low > 0) { a.low--; c.y = -1; } if (a.g > 0) { c.G = true; return; }
  if (f.state === 'grabbed') { if (Math.random() < L.exact * .1) f.buf.T = 4; return; }
  /* enchaînements quand le coup a touché */
  if (f.state === 'attack' && f.contact === 2) { if (f.t > f.move.a[1] - 1 && a.str !== f.atk) { a.str = f.atk; if (Math.random() < L.chain) { const r = Math.random(); let k; if (r < .4 && f.chain && f.S.m[f.chain.b].length > f.chain.i + 1) press(f, f.chain.b); else if (r < .85 && (k = Object.keys(f.S.combos).filter(q => q.length === f.seq.length + 1 && q.startsWith(f.seq))).length) press(f, k[0][f.seq.length]); else aiAttack(f, e, dist, L, 20); } } return; }
  if (f.state === 'down') { if (Math.random() < .03 * L.exact + .004) { const r = Math.random(); if (r < .4) c.x = r < .2 || edgeOf(f) < 150 ? -s : s; f.buf.J = r > .7 ? 6 : 0; if (r < .4) f.buf.D = 6; a.hold = 3; } return; }
  if (f.state === 'air') {
    c.x = Math.abs(f.x + f.vx * 14) > W - 30 ? -s : to * (dist > 50 ? 1 : 0); if (dist < 125 && f.y > 25 && Math.abs(e.y - f.y) < 120 && Math.random() < .06 * L.agg) press(f, Math.random() < .7 ? 'K' : 'P', Math.random() < .5 && e.y < f.y - 30 ? 'D' : 'F'); return;
  }
  if (f.state !== 'stand') return;
  if (a.cool > 0) a.cool -= L.agg * G.tempo; if (--a.wt <= 0) { a.wt = rnd(24, 68); const r = Math.random(); a.want = r < .5 * L.agg ? rnd(70, 105) : r < .85 ? rnd(110, 150) : rnd(160, 210); }
  /* à plusieurs contre un : chacun son tour, les autres tournent autour à distance */
  const turn = G.f.length < 3 || G.f.filter(o => o !== f && o.team === f.team && o.ctrl === 'ai' && o.alive && !o.out && o.ai && o.ai.tok > 0 && o.tgt === e).length < (G.horde ? G.horde.tok : 1); if (!turn) a.want = Math.max(a.want, 165 + f.slot % 3 * 22);
  /* fuir le bord */
  const edge = W - Math.abs(f.x); if (edge < 75 && -to !== -s && dist < 130 && Math.random() < .03 * L.agg) { if (Math.random() < .3) press(f, 'D', 'F'); else { c.x = -s; f.buf.J = 6; a.hold = 6; } return; }
  if (Math.abs(e.y - f.y) > 70 && e.ground && dist < 160 && Math.random() < .04) { c.x = to; f.buf.J = 6; a.hold = 5; return; } if (f.plat && e.y < f.y - 60) { c.y = -1; return; }
  /* punition des ouvertures */
  const open = e.state === 'stun' || e.state === 'land' || (e.state === 'attack' && e.t > e.move.a[1]), left = e.state === 'stun' ? e.dur - e.t : e.state === 'land' ? 6 : open ? e.move.end - e.t : 0;
  if (open && (turn || !G.horde) && dist < 190 && a.pun !== e.atk + e.state && left > 6) { if (dist > 125) { c.x = to; } else { a.pun = e.atk + e.state; if (Math.random() < L.punish && aiAttack(f, e, dist, L, left + 4)) { a.cool = rnd(14, 40); return; } } }
  const helpless = ['down', 'getup', 'getupF', 'roll', 'kip', 'launch'].includes(e.state) || e.inv > 8, off = Math.abs(e.x) > W || e.state === 'hang';
  if (off) { const tx = Math.sign(e.x) * (W - 105); c.x = Math.abs(tx - f.x) > 14 ? Math.sign(tx - f.x) : 0; return; }
  if (!helpless && a.cool <= 0 && Math.abs(e.y - f.y) < 40) {
    if (turn && dist < 185 && aiAttack(f, e, dist, L)) { a.tok = 64; a.cool = rnd(26, 92); return; }
  }
  const want = helpless ? 115 : a.want; if (dist > want + 14) c.x = to * (dist > 220 ? 1 : .9); else if (dist < want - 22 && edge > 40) c.x = -to * .9;
  if (c.x * s > 0 && edge < 34) c.x = 0; if (dist < 120 && e.state === 'attack' && e.t < e.move.a[0] && Math.random() < .02 * L.def) { a.g = 16; }
}
