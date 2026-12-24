'use strict';
/* Corps au sol. Au premier contact d'une chute, le squelette devient un corps physique : 14 points lourds ou légers, reliés par des os
   de longueur fixe et des articulations à butée. Chaque partie touche, rebondit, glisse et se pose pour de vrai. Puis il se relève.
   Repère local : X vers l'avant du combattant, angles 0 = bas, 90 = devant, 180 = haut. */
const LOW = 8, DROP = HIP - LOW; /* en vol, la hauteur suivie est celle d'un corps couché, pas celle des pieds */
const RN = ['hip', 'chest', 'neck', 'head', 'elR', 'haR', 'elL', 'haL', 'knR', 'anR', 'toR', 'knL', 'anL', 'toL'], NR = RN.length;
const RRAD = [6.5, 6.5, 6.5, 14, 4.6, 5.4, 4.6, 5.4, 5, 4.6, 3.6, 5, 4.6, 3.6], RMASS = [5, 5, 4, 2.4, 1, .7, 1, .7, 2, 1.2, .5, 2, 1.2, .5], RINV = RMASS.map(m => 1 / m);
const BONES = [[0, 1, 24], [1, 2, 24], [2, 3, 21], [4, 5, 27], [6, 7, 27], [0, 8, 37], [8, 9, 37], [9, 10, 14], [0, 11, 37], [11, 12, 37], [12, 13, 14]], SHO = [[4, 27], [6, 27]];
/* articulations : [a, pivot, c, mini, maxi, repos sur le dos, repos sur le ventre, force] */
const JNT = [[0, 1, 2, -46, 30, -10, 6, 1.6], [1, 2, 3, -40, 40, -14, 16, 1.2], [1, 2, 4, -245, 10, -196, -66, .7], [1, 2, 6, -245, 10, -158, -92, .7], [2, 4, 5, 0, 148, 22, 52, .7], [2, 6, 7, 0, 148, 34, 40, .7],
  [1, 0, 8, -26, 122, 14, -2, 1], [1, 0, 11, -26, 122, 40, 12, 1], [0, 8, 9, -142, 1, -16, -12, 1], [0, 11, 12, -142, 1, -58, -30, 1], [8, 9, 10, 25, 96, 60, 30, .6], [11, 12, 13, 25, 96, 60, 30, .6]];
const SUB = .5, wrap = a => a - 360 * Math.round(a / 360);
function floorAt(x, y, solid) { let g = -1e9; if (Math.abs(x) <= G.stage.W && y >= -9) g = 0; if (!solid) for (const p of G.stage.plats) if (Math.abs(x - p.x) <= p.w && y >= p.y - 9 && p.y > g) g = p.y; return g; }

function ragStart(f, floor) {
  const J = f.J, d = f.dir, r = { X: new Float32Array(NR), Y: new Float32Array(NR), PX: new Float32Array(NR), PY: new Float32Array(NR), VX: new Float32Array(NR), VY: new Float32Array(NR), OX: new Float32Array(NR), OY: new Float32Array(NR), N: new Float32Array(NR), sl: new Float32Array(NR), hit: new Float32Array(NR).fill(-1), L: null, S: null, acc: 0, t: 0, still: 0, boom: 0, off: {} };
  const om = -f.spinV * D2R, vx = f.vx * d;
  /* chute rapide : on revient à l'instant exact du contact */
  let pen = 0; for (let i = 0; i < NR; i++) if (floorAt(f.jx(RN[i]), f.jy(RN[i]) + 30) >= floor) pen = Math.max(pen, floor + RRAD[i] - f.jy(RN[i])); f.hipY += clamp(pen, 0, Math.max(0, -f.vy) * 1.1);
  for (let i = 0; i < NR; i++) {
    const j = J[RN[i]]; r.X[i] = (f.x + j.x) * d; r.Y[i] = f.hipY + j.y; r.VX[i] = vx - om * j.y; r.VY[i] = f.vy + om * j.x * d;
    r.sl[i] = Math.max(0, floor + RRAD[i] - r.Y[i]); if (floorAt(r.X[i] * d, r.Y[i]) < -1e8) r.sl[i] = 0;
  }
  r.PX.set(r.X); r.PY.set(r.Y); r.L = BONES.map(([a, b]) => Math.hypot(r.X[a] - r.X[b], r.Y[a] - r.Y[b]));
  const sx = lerp(r.X[2], r.X[1], .21), sy = lerp(r.Y[2], r.Y[1], .21); r.S = SHO.map(([e]) => Math.hypot(r.X[e] - sx, r.Y[e] - sy));
  for (const [n, bx, by] of [['shR', sx, sy], ['shL', sx, sy], ['hpR', r.X[0], r.Y[0]], ['hpL', r.X[0], r.Y[0]]]) r.off[n] = [(f.x + J[n].x) * d - bx, f.hipY + J[n].y - by];
  const st = f.alive ? 'down' : 'ko'; f.low = false; f.go(st, 15); f.blend = false; f.rag = r; f.y = floor; f.ground = true; f.plat = G.stage.plats.find(p => p.y === floor && floor > 0) || null; f.vy = 0; f.jumps = 1; f.adodge = 1; f.regrab = 3; f.flip = 0;
}
function bone(r, a, b, L) { const X = r.X, Y = r.Y, dx = X[b] - X[a], dy = Y[b] - Y[a], D = Math.hypot(dx, dy) || 1e-3, w = RINV[a] + RINV[b], k = (D - L) / D / w; X[a] += dx * k * RINV[a]; Y[a] += dy * k * RINV[a]; X[b] -= dx * k * RINV[b]; Y[b] -= dy * k * RINV[b]; }
/* l'épaule est un point du haut du buste (79 % cou, 21 % poitrine) */
function shoulder(r, e, L) { if (r.slump > .3) { const X = r.X, Y = r.Y, sx = X[2] * .79 + X[1] * .21, sy = Y[2] * .79 + Y[1] * .21, dx = X[e] - sx, dy = Y[e] - sy, D = Math.hypot(dx, dy) || 1e-3; X[e] = sx + dx / D * L; Y[e] = sy + dy / D * L; return; } const X = r.X, Y = r.Y, dx = X[e] - (X[2] * .79 + X[1] * .21), dy = Y[e] - (Y[2] * .79 + Y[1] * .21), D = Math.hypot(dx, dy) || 1e-3, k = (D - L) / D / (RINV[e] + RINV[2] * .624 + RINV[1] * .044); X[e] -= dx * k * RINV[e]; Y[e] -= dy * k * RINV[e]; X[2] += dx * k * RINV[2] * .79; Y[2] += dy * k * RINV[2] * .79; X[1] += dx * k * RINV[1] * .21; Y[1] += dy * k * RINV[1] * .21; }
function relAng(r, a, b, c, mid) { const X = r.X, Y = r.Y; return mid + wrap((Math.atan2(X[c] - X[b], Y[b] - Y[c]) - Math.atan2(X[b] - X[a], Y[a] - Y[b])) / D2R - mid); }
/* tourne c et a autour du pivot b, quantité de mouvement conservée */
function turn(r, a, b, c, deg) {
  const X = r.X, Y = r.Y, ax = X[a] - X[b], ay = Y[a] - Y[b], cx = X[c] - X[b], cy = Y[c] - Y[b], ia = RINV[a] / Math.max(40, ax * ax + ay * ay), ic = RINV[c] / Math.max(40, cx * cx + cy * cy), tc = deg * D2R * ic / (ia + ic), ta = -deg * D2R * ia / (ia + ic);
  const c1 = Math.cos(tc) - 1, s1 = Math.sin(tc), c2 = Math.cos(ta) - 1, s2 = Math.sin(ta), dcx = cx * c1 - cy * s1, dcy = cx * s1 + cy * c1, dax = ax * c2 - ay * s2, day = ax * s2 + ay * c2, M = RMASS[a] + RMASS[b] + RMASS[c], mx = (RMASS[a] * dax + RMASS[c] * dcx) / M, my = (RMASS[a] * day + RMASS[c] * dcy) / M;
  X[a] += dax - mx; Y[a] += day - my; X[c] += dcx - mx; Y[c] += dcy - my; X[b] -= mx; Y[b] -= my;
}
function ragSub(f, r) {
  const { X, Y, VX, VY, OX, OY, N } = r, d = f.dir, h = SUB, live = f.alive, prone = X[2] > X[0]; r.PX.set(X); r.PY.set(Y); r.t += h; N.fill(0);
  for (let i = 0; i < NR; i++) { VY[i] -= GRAV * h; OX[i] = X[i]; OY[i] = Y[i]; X[i] += VX[i] * h; Y[i] += VY[i] * h; }
  /* tonus : conscient, les bras amortissent puis tout se relâche ; K.O., le corps est mou */
  const tone = live ? lerp(.011, .0032, smooth(clamp((r.t - 9) / 14, 0, 1))) : .0011;
  for (const [a, b, c, lo, hi, back, belly, k] of JNT) turn(r, a, b, c, ((prone ? belly : back) - relAng(r, a, b, c, (lo + hi) / 2)) * tone * k);
  const ease = 1 - Math.pow(.94, h * 2);
  for (let i = 0; i < BONES.length; i++) r.L[i] += (BONES[i][2] - r.L[i]) * ease; for (let i = 0; i < 2; i++) r.S[i] += (SHO[i][1] - r.S[i]) * ease;
  for (let i = 0; i < NR; i++) if (r.sl[i] > .01) { const u = r.sl[i] * .16; r.sl[i] -= u; if (Y[i] - RRAD[i] < f.y) { Y[i] += u; OY[i] += u; } }
  for (let it = 0; it < 9; it++) {
    for (let i = 0; i < BONES.length; i++) bone(r, BONES[i][0], BONES[i][1], r.L[i]); for (let i = 0; i < 2; i++) shoulder(r, SHO[i][0], r.S[i]);
    for (const [a, b, c, lo, hi] of JNT) { if (r.slump > .3 && (c === 4 || c === 6)) continue; const q = relAng(r, a, b, c, (lo + hi) / 2); if (q < lo) turn(r, a, b, c, (lo - q) * .5); else if (q > hi) turn(r, a, b, c, (hi - q) * .5); }
    for (let i = 0; i < NR; i++) { let fl = floorAt(X[i] * d, OY[i] - RRAD[i] + r.sl[i], r.solid); if (fl < -1e8 && Math.abs(X[i]) < G.stage.W - 26 && Y[i] > -70) fl = 0; if (fl > -1e8) { const p = fl + RRAD[i] - r.sl[i] - Y[i]; if (p > 0) { Y[i] += p; N[i] += p; } } else if (Y[i] < -9 && Math.abs(X[i]) < G.stage.W) X[i] = Math.sign(X[i]) * (G.stage.W + .5); }
  }
  /* un corps ne reste ni assis ni à genoux : il finit par s'affaler */
  if (r.t > 16 && r.sp < 2.5) { const dy = Y[2] - Y[0]; if (Math.abs(dy) > 9) { const a = dy > 0 ? 2 : 0, b = dy > 0 ? 0 : 2, sd = Math.abs(X[a] - X[b]) > 1 ? Math.sign(X[a] - X[b]) : 1; r.slump = Math.min(1, (r.slump || 0) + .04); Y[a] -= .26 * r.slump * h; if (a === 0) for (const i of [8, 9, 11, 12]) X[i] += sd * .5 * r.slump * h; else X[a] += sd * .16 * r.slump * h; if (a === 2) { X[3] += sd * .16 * r.slump * h; Y[3] -= .2 * r.slump * h; } } else r.slump = 0; }
  let sp = 0;
  for (let i = 0; i < NR; i++) {
    const pre = VY[i]; VX[i] = clamp((X[i] - OX[i]) / h, -20, 20); VY[i] = clamp((Y[i] - OY[i]) / h, -20, 20);
    if (N[i] > 0) {
      if (r.hit[i] < 0 && pre < -1.6) { ragHit(f, r, i, -pre); r.hit[i] = 9; }
      if (pre < -1.4) VY[i] = Math.max(VY[i], -pre * (i < 3 ? .3 : i === 3 ? (live ? .22 : .34) : .16)); else VY[i] = Math.min(VY[i], .5);
      const fr = (i < 4 ? .34 : r.slump ? .08 : live ? .44 : .3) * N[i] / h; VX[i] -= Math.sign(VX[i]) * Math.min(Math.abs(VX[i]), fr);
    }
    if (r.hit[i] >= 0) r.hit[i] -= h; if (i < 4 || i === 8 || i === 11) sp = Math.max(sp, Math.hypot(VX[i], VY[i]));
  }
  /* frottement interne des articulations */
  const c = sp < 1.6 ? .09 : .025; for (const [a, b] of BONES.concat([[2, 4], [2, 6]])) { const ux = (VX[b] - VX[a]) * c, uy = (VY[b] - VY[a]) * c, w = RINV[a] + RINV[b]; VX[a] += ux * RINV[a] / w; VY[a] += uy * RINV[a] / w; VX[b] -= ux * RINV[b] / w; VY[b] -= uy * RINV[b] / w; }
  if (r.pop) { for (let i = 0; i < NR; i++) VY[i] += r.pop * (i < 3 ? 1 : i === 3 ? .7 : .85); r.pop = 0; }
  if (r.t > 150) for (let i = 0; i < NR; i++) { VX[i] *= .9; if (N[i] > 0) VY[i] *= .8; }
  r.sp = sp; r.still = sp < .55 ? r.still + h : 0;
}
/* une partie du corps claque au sol : poussière, son et secousse selon la vitesse et le poids */
function ragHit(f, r, i, v) {
  const x = r.X[i] * f.dir, heavy = i < 4; if (heavy) { if (v > r.boom + 1.2) { r.boom = v + 2; if (i < 3 && !r.popped && v > 3.2) { r.popped = 1; r.pop = Math.min(2.5, v * .24) * (f.alive ? 1 : .8); } dust(x, f.y, Math.min(9, 2 + v * .8 | 0)); G.sound('fall', f, 4 + v * 1.1); G.shake = Math.max(G.shake, Math.min(5, (v - 2.5) * .5)); if (v > 6.5) G.stop = Math.max(G.stop, 2); } }
  else if (v > 3) { dust(x, f.y, 1); if (!(r.slap > r.t)) { r.slap = r.t + 5; G.sound('slap', f, v); } }
}
function ragStep(f, dt) {
  const r = f.rag, d = f.dir, J = f.J; if (!(r.still > 40 && !f.alive)) { r.acc += dt; while (r.acc >= SUB) { r.acc -= SUB; ragSub(f, r); } }
  const u = clamp(r.acc / SUB, 0, 1), px = i => lerp(r.PX[i], r.X[i], u), py = i => lerp(r.PY[i], r.Y[i], u), hx = px(0), hy = py(0);
  f.x = hx * d; f.hipY = hy; f.vx = (r.VX[0] + r.VX[1] + r.VX[2]) / 3 * d; f.pvx = f.vx; f.pvy = 0;
  for (let i = 0; i < NR; i++) { J[RN[i]].x = (px(i) - hx) * d; J[RN[i]].y = py(i) - hy; }
  const k = Math.pow(.86, dt), sx = lerp(px(2), px(1), .21) - hx, sy = lerp(py(2), py(1), .21) - hy;
  for (const n in r.off) { const o = r.off[n], s = n[0] === 's'; o[0] *= k; o[1] *= k; J[n].x = ((s ? sx : 0) + o[0]) * d; J[n].y = (s ? sy : 0) + o[1]; }
  /* glisse du balcon ou du bord : il retombe */
  if (hy < f.y - 16) { r.solid = true; const fl = floorAt(f.x, hy, true); if (fl > -1e8) { f.y = fl; f.plat = null; } else { const vy = r.VY[0], vx = f.vx; ragPose(f); f.go(f.alive ? 'launch' : 'koair', 13, .6, .7); f.y = hy - LOW; f.ground = false; f.plat = null; f.vx = vx; f.vy = vy; f.spinA = f.cur[PITCH]; f.spinV = -Math.sign(f.spinA || 1) * 1.5; f.lay = true; f.stun = 12; } }
}
/* relit la pose physique en angles : le relevé repart exactement de la position au sol */
function ragPose(f) {
  const r = f.rag, X = r.X, Y = r.Y, c = f.cur, tilt = (a, b) => Math.atan2(X[b] - X[a], Y[b] - Y[a]) / D2R, near = (v, m) => m + wrap(v - m), t1 = tilt(0, 1), t2 = near(tilt(1, 2), t1), t3 = near(tilt(2, 3), t2), P = (t1 + t2) / 2, an = (x, y) => Math.atan2(x, -y) / D2R;
  c.fill(0); c[PITCH] = P; c[ARCH] = (t2 - t1) / 2; c[NOD] = t3 - t2; const sx = lerp(X[2], X[1], .21), sy = lerp(Y[2], Y[1], .21);
  for (const [o, e, h] of [[RA, 4, 5], [LA, 6, 7]]) { c[o] = near(an(X[e] - sx, Y[e] - sy) + P, 62); c[o + 2] = near(an(X[h] - X[e], Y[h] - Y[e]) + P, c[o] + 74); }
  for (const [o, k, n] of [[RL, 8, 9], [LL, 11, 12]]) { c[o] = near(an(X[k] - X[0], Y[k] - Y[0]) + P, 48); c[o + 2] = near(an(X[n] - X[k], Y[n] - Y[k]) + P, c[o] - 70); }
  f.vel.fill(0); f.off.fill(0); f.ov.fill(0); f.wasG = null; f.rag = null; f.faceDown = P > 0;
}
/* contact d'un corps en chute avec le sol ou un balcon */
function ragTouch(f) {
  if (f.vy > .4 || f.hipY < -16) return -1e9; let best = -1e9;
  for (let i = 0; i < NR; i++) { const x = f.jx(RN[i]), y = f.jy(RN[i]), fl = floorAt(x, y + 13); if (fl > best && y - RRAD[i] < fl && f.hipY > fl - 4) best = fl; }
  return best;
}
