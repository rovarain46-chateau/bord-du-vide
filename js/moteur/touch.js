'use strict';
/* Contacts visibles : un corps est plein. Un coup s'arrête sur la peau, une esquive passe à côté, deux combattants ne se traversent pas.
   Tout se fait après l'animation, sur les articulations déjà placées, et les membres gardent leur longueur. */
const ARM = { R: ['shR', 'elR', 'haR', null, 4.2, 5.9], L: ['shL', 'elL', 'haL', null, 4.2, 5.9] }, LEG = { R: ['hpR', 'knR', 'anR', 'toR', 4.8, 4.8], L: ['hpL', 'knL', 'anL', 'toL', 4.8, 4.8] };
const STR = { RH: ARM.R, LH: ARM.L, RF: LEG.R, LF: LEG.L }, BLUNT = { RK: [['hpR', 'knR', 5.5], ['knR', 'anR', 4.8]], RE: [['shR', 'elR', 5]] };
const GHOST = new Set(['down', 'getup', 'getupF', 'roll', 'kip', 'grabbed', 'throw', 'hang', 'climb', 'koair', 'ko']);
const segSeg = (a, b, c, d, e, f, g, h) => {
  const s1 = (c - a) * (f - b) - (d - b) * (e - a), s2 = (c - a) * (h - b) - (d - b) * (g - a), s3 = (g - e) * (b - f) - (h - f) * (a - e), s4 = (g - e) * (d - f) - (h - f) * (c - e);
  if (s1 * s2 < 0 && s3 * s4 < 0) return 0; return Math.min(segD(a, b, e, f, g, h), segD(c, d, e, f, g, h), segD(e, f, a, b, c, d), segD(g, h, a, b, c, d));
};
/* volumes pleins de v, dans le repère de f : tête, buste ; plus les avant-bras s'il bloque, plus la jambe la plus proche pour un coup bas */
function solids(v, f, arms, legs) {
  const J = v.J, ox = v.x - f.x, oy = v.hipY - f.hipY, r = [], add = (a, b, w) => r.push([J[a].x + ox, J[a].y + oy, J[b].x + ox, J[b].y + oy, w]);
  add('head', 'head', LEN.head); add('hip', 'chest', 6); add('chest', 'neck', 6); add('neck', 'head', 4);
  if (arms) for (const s of ['R', 'L']) { add('el' + s, 'ha' + s, 4.2); add('ha' + s, 'ha' + s, 5.9); }
  if (legs) { const s = (J.knR.x + J.anR.x - J.knL.x - J.anL.x) * (v.x < f.x ? -1 : 1) < 0 ? 'R' : 'L'; add('hp' + s, 'kn' + s, 4.8); add('kn' + s, 'an' + s, 4.8); }
  return r;
}
/* distance entre la surface d'un membre et ces volumes (négative = enfoncé) */
function limbGap(f, ch, S, dy = 0) {
  const J = f.J, a = J[ch[0]], b = J[ch[1]], c = J[ch[2]], t = ch[3] && J[ch[3]], mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2; let g = 1e9;
  for (const [x, y, u, v, r] of S) {
    g = Math.min(g, segSeg(mx, my, b.x, b.y, x, y - dy, u, v - dy) - r - ch[4], segSeg(b.x, b.y, c.x, c.y, x, y - dy, u, v - dy) - r - ch[4], segD(c.x, c.y, x, y - dy, u, v - dy) - r - ch[5]);
    if (t) g = Math.min(g, segSeg(c.x, c.y, t.x, t.y, x, y - dy, u, v - dy) - r - ch[4]);
  }
  return g;
}
const bluntGap = (f, L, S) => { let g = 1e9; for (const [a, b, w] of L) for (const [x, y, u, v, r] of S) g = Math.min(g, segSeg((f.J[a].x + f.J[b].x) / 2, (f.J[a].y + f.J[b].y) / 2, f.J[b].x, f.J[b].y, x, y, u, v) - r - w); return g; };
/* espace restant entre la partie qui frappe et la cible */
function strikeGap(f, v) {
  const m = f.move, S = solids(v, f, v.state === 'guard', m.z === 'l'); let g = 1e9;
  for (const b of m.b.split(',')) if (STR[b]) g = Math.min(g, limbGap(f, STR[b], S)); else if (BLUNT[b]) g = Math.min(g, bluntGap(f, BLUNT[b], S)); else g = Math.min(g, coreGap(f, v)); return g;
}
/* ramène un membre à la surface : il se replie (coup droit) ou se relève (coup qui tombe, ou qui passe au-dessus d'une esquive) */
function clipLimb(f, ch, S, up) {
  const J = f.J, a = J[ch[0]], b = J[ch[1]], c = J[ch[2]], t = ch[3] && J[ch[3]]; if (limbGap(f, ch, S) >= -.3) return 0;
  const bx = b.x, by = b.y, cx = c.x, cy = c.y, tx = t ? t.x - c.x : 0, ty = t ? t.y - c.y : 0, def = t ? f.dir : -f.dir, soft = Math.abs((cx - a.x) * (by - a.y) - (cy - a.y) * (bx - a.x)) < (t ? 640 : 300);
  const set = s => {
    b.x = bx; b.y = by; c.x = cx; c.y = cy;
    if (up) { const an = s * 1.5 * f.dir, k = Math.cos(an), q = Math.sin(an); for (const p of [b, c]) { const x = p.x - a.x, y = p.y - a.y; p.x = a.x + x * k - y * q; p.y = a.y + x * q + y * k; } if (t) { t.x = c.x + tx * k - ty * q; t.y = c.y + tx * q + ty * k; } }
    else { bend2(a, b, c, a.x + (cx - a.x) * (1 - s), a.y + (cy - a.y) * (1 - s), def, soft); if (t) { t.x = c.x + tx; t.y = c.y + ty; } }
  };
  let s = 0, best = -1e9, bs = 0; while (s < .9) { s += .07; set(s); const g = limbGap(f, ch, S); if (g > best) { best = g; bs = s; } if (g >= -.3) break; }
  if (best < -.3) { set(bs); return 1; }
  let lo = s - .07, hi = s; for (let i = 0; i < 5; i++) { const m = (lo + hi) / 2; set(m); if (limbGap(f, ch, S) >= -.3) hi = m; else lo = m; } set(hi); return hi;
}
/* au moment du choc, le poing ou le pied vient se coller sur la zone touchée */
function stickLimb(f, ch, S, w) {
  const J = f.J, c = J[ch[2]], t = ch[3] && J[ch[3]], g = limbGap(f, ch, S); if (g < .3 || g > 15) return; let bd = 1e9, px = 0, py = 0, ex = c.x, ey = c.y;
  for (const p of t ? [c, t] : [c]) for (const [x, y, u, v, r] of S) { const dx = u - x, dy = v - y, l = dx * dx + dy * dy, k = l ? clamp(((p.x - x) * dx + (p.y - y) * dy) / l, 0, 1) : 0, qx = x + dx * k, qy = y + dy * k, d = Math.hypot(p.x - qx, p.y - qy) - r; if (d < bd) { bd = d; px = qx; py = qy; ex = p.x; ey = p.y; } }
  const d = Math.hypot(px - ex, py - ey) || 1, k = g * w / d, ox = c.x, oy = c.y; bend2(J[ch[0]], J[ch[1]], c, ox + (px - ex) * k, oy + (py - ey) * k, t ? f.dir : -f.dir); if (t) { t.x += c.x - ox; t.y += c.y - oy; }
}
/* cercles pleins du tronc, pour que deux corps ne se chevauchent jamais */
const _ca = [], _cb = [];
function core(f, o) { const J = f.J, p = (i, x, y, r) => { const c = o[i] || (o[i] = {}); c.x = f.x + x; c.y = f.hipY + y; c.r = r; }; p(0, J.head.x, J.head.y, LEN.head); p(1, J.neck.x, J.neck.y, 6.5); p(2, (J.neck.x + J.chest.x) / 2, (J.neck.y + J.chest.y) / 2, 6.5); p(3, J.chest.x, J.chest.y, 6.5); p(4, (J.hip.x + J.chest.x) / 2, (J.hip.y + J.chest.y) / 2, 6.5); p(5, J.hip.x, J.hip.y, 6.5); return o; }
function coreGap(a, b) { let g = 1e9; core(a, _ca); core(b, _cb); for (const p of _ca) for (const q of _cb) g = Math.min(g, Math.hypot(p.x - q.x, p.y - q.y) - p.r - q.r); return g; }
function coreX(a, b, s) { let n = -1e9; core(a, _ca); core(b, _cb); for (const p of _ca) for (const q of _cb) { const R = p.r + q.r, dy = Math.abs(p.y - q.y); if (dy < R) n = Math.max(n, Math.sqrt(R * R - dy * dy) - (q.x - p.x) * s); } return n; }
/* déplace un corps sans faire glisser ses pieds posés */
function shove(f, p) {
  if (!p) return; const W = G.stage.W - 4; if (f.ground) { const l = f.plat ? f.plat.x - f.plat.w + 4 : -W, r = f.plat ? f.plat.x + f.plat.w - 4 : W; if (f.x >= l && f.x <= r) p = clamp(f.x + p, l, r) - f.x; }
  f.x += p; if (f.ground) for (const s of ['R', 'L']) if (f.lk[s].on) { const J = f.J, an = J['an' + s], ox = an.x, oy = an.y; bend2(J['hp' + s], J['kn' + s], an, ox - p, oy, f.dir); J['to' + s].x += an.x - ox; J['to' + s].y += an.y - oy; }
  if (p * f.vx < 0 && Math.abs(p) > 1) f.vx *= .72; return p;
}
const striking = f => f.state === 'attack' && !f.move.grab, falling = f => f.state === 'launch';
function contacts(dt) {
  const L = G.f.filter(f => !f.out && !f.rag);
  for (const f of L) if (f.state === 'throw' && f.vic) holdPair(f, f.vic);
  /* 1. corps contre corps */
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
    const a = L[i], b = L[j]; if (a.team === b.team || GHOST.has(a.state) || GHOST.has(b.state) || Math.abs(a.x - b.x) > 200) continue;
    const s = b.x === a.x ? a.dir : Math.sign(b.x - a.x), n = coreX(a, b, s) - .5; if (n > -7) a.bump = b.bump = G.clock; if (n <= 0) continue;
    const wa = falling(a) ? 1 : falling(b) ? 0 : striking(a) === striking(b) ? .5 : striking(a) ? .75 : .25, q = Math.min(n, 24), pa = shove(a, -s * q * wa) || 0, pb = shove(b, s * q * (1 - wa)) || 0, left = q - Math.abs(pa) - Math.abs(pb);
    if (left > .5) { if (Math.abs(pa) < q * wa - .3) shove(b, s * left); else shove(a, -s * left); }
  }
  /* 2. coups : l'esquiveur se dégage, puis le membre s'arrête à la surface */
  for (const v of L) v.evT = 0;
  for (const f of L) if (striking(f)) {
    const m = f.move, up = !!m.oh;
    for (const v of L) {
      if (v.team === f.team || v.state === 'grabbed' || Math.abs(v.x - f.x) > 190) continue; const dodge = v.state === 'dodge' || (v.state !== 'attack' && v.perfect && v.inv > 0), under = dodge && m.z === 'h' && !up && v.anim !== 'back' && v.anim !== 'sway';
      for (const b of m.b.split(',')) {
        const ch = STR[b]; let S = solids(v, f, v.state === 'guard' || v.state === 'parry', m.z === 'l' && !dodge);
        if (!ch) { if (BLUNT[b]) { const g = bluntGap(f, BLUNT[b], S); if (g < -.5) shove(dodge ? v : f, (dodge ? 1 : -1) * (Math.sign(v.x - f.x) || f.dir) * Math.min(dodge ? 13 : 9, -g)); } continue; }
        if (dodge) {
          const g = limbGap(f, ch, S);
          if (under) { let d = 0; while (d < 27 && limbGap(f, ch, S, d) < 1.5) d += 3; if (d < 27) v.evT = Math.max(v.evT, (v.ev || 0) + d - (d ? 0 : 1)); }
          else if (g < 1) { shove(v, (Math.sign(v.x - f.x) || f.dir) * Math.min(6, 1 - g)); S = solids(v, f, false, false); }
          if (clipLimb(f, ch, S, under || up) === 1) { const p = Math.sign(v.x - f.x) || f.dir; shove(v, p * 5); shove(f, -p * 4); } continue;
        }
        const k = f.stick; if (k && k.v === v && f.t < k.t + 6 && k.b === b) stickLimb(f, ch, S, f.t < k.t + 2.5 ? 1 : 1 - (f.t - k.t - 2.5) / 3.5);
        const s = clipLimb(f, ch, S, up); if (s > .3 && !up) { const p = -(Math.sign(v.x - f.x) || f.dir) * Math.min(7, (s - .3) * 60); shove(f, p); clipLimb(f, ch, solids(v, f, v.state === 'guard' || v.state === 'parry', m.z === 'l'), false); }
      }
    }
  }
  for (const v of L) { const e = v.ev || 0; v.ev = v.evT > e ? lerp(e, v.evT, .6) : e * Math.pow(.86, dt); if (v.ev < .05) v.ev = 0; }
  /* 3. les bras au repos ne rentrent pas dans l'adversaire */
  for (const f of L) if (!GHOST.has(f.state) && !falling(f)) for (const v of L) {
    if (v.team === f.team || v.state === 'grabbed' || v.state === 'throw' || Math.abs(v.x - f.x) > 105 || Math.abs(v.hipY - f.hipY) > 90) continue; const S = solids(v, f);
    for (const s of ['R', 'L']) if (!(striking(f) && f.move.b.includes(s + 'H'))) clipLimb(f, ARM[s], S, false);
  }
}
/* saisie : les deux corps se touchent sans se traverser et les mains tiennent vraiment l'adversaire */
function holdPair(f, v) {
  const T = f.thr; if (T.clear) for (let n = 0; n < 5; n++) { core(f, _ca); core(v, _cb); let g = -.5, nx = 0, ny = 0; for (const p of _ca) for (const q of _cb) { const dx = q.x - p.x, dy = q.y - p.y, D = Math.hypot(dx, dy) || 1, k = D - p.r - q.r; if (k < g) { g = k; nx = dx / D; ny = dy / D; } } if (g > -.6) break; v.x -= nx * g; v.hipY -= ny * g; }
  { const gy = groundY(v.x, Math.max(v.hipY - 40, 0)); if (gy > -1e8 && v.hipY < gy + v.auto) v.hipY = gy + v.auto; }
  const h = smooth(clamp(f.t / 5, 0, 1)); for (const [s, a, b, k, t0, t1] of T.grip) {
    const w = h * smooth(clamp((f.t - t0) / 4 + (t0 ? 0 : 1), 0, 1)) * smooth(clamp((t1 - f.t) / 3, 0, 1)); if (w <= 0) continue;
    const J = f.J, ha = J['ha' + s], tx = lerp(v.jx(a), v.jx(b), k) - f.x, ty = lerp(v.jy(a), v.jy(b), k) - f.hipY; bend2(J['sh' + s], J['el' + s], ha, lerp(ha.x, tx, w), lerp(ha.y, ty, w), -f.dir);
  }
}
