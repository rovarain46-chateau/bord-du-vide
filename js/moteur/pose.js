'use strict';
/* Squelette 3D projeté de profil. Angles absolus : 0 = vers le bas, 90 = vers l'avant, 180 = vers le haut.
   Une pose s'écrit en texte : « l10 t-20 h62 LF22 RF-22 RA38,14/158,-6 »
   y rotation du corps · p bascule (salto) · l buste penché · a dos rond · t épaules · n tête · u élévation · x bassin · h hauteur bassin · f pointe des pieds
   RA/LA bras, RL/LL jambe libre (segment/segment, avec ouverture latérale), RF/LF pied planté au sol. S = retour en garde. */
const D2R = Math.PI / 180;
const LEN = { leg: 37, torso: 48, neck: 21, head: 14, arm: 27, foot: 14, hw: 5, sw: 9.5 };
const YAW = 0, PITCH = 1, LEAN = 2, ARCH = 3, TWIST = 4, NOD = 5, LIFT = 6, RA = 7, LA = 11, RL = 15, LL = 19, HX = 23, FT = 24, NP = 25;
const SCAL = { y: YAW, p: PITCH, l: LEAN, a: ARCH, t: TWIST, n: NOD, u: LIFT, x: HX, f: FT };
const LIMB = { RA, LA, RL, LL };

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => t * t * (3 - 2 * t);

function newPose() { return { v: new Float32Array(NP), h: 62, rf: null, lf: null }; }
function copyPose(a, b) { b.v.set(a.v); b.h = a.h; b.rf = a.rf && a.rf.slice(); b.lf = a.lf && a.lf.slice(); return b; }

function parsePose(str, prev, stance) {
  const p = copyPose(prev || stance || newPose(), newPose());
  for (const tk of str.trim().split(/\s+/)) {
    if (tk === 'S') { copyPose(stance, p); continue; }
    let m = /^([yplatnuxhf])(-?[\d.]+)$/.exec(tk);
    if (m) { if (m[1] === 'h') p.h = +m[2]; else p.v[SCAL[m[1]]] = +m[2]; continue; }
    m = /^(RF|LF)(-?[\d.]+)(?:,(-?[\d.]+))?$/.exec(tk);
    if (m) { p[m[1] === 'RF' ? 'rf' : 'lf'] = [+m[2], +(m[3] || 0)]; continue; }
    m = /^(RA|LA|RL|LL)(-?[\d.]+)(?:,(-?[\d.]+))?\/(-?[\d.]+)(?:,(-?[\d.]+))?$/.exec(tk);
    if (!m) throw new Error('pose: ' + tk);
    const i = LIMB[m[1]];
    p.v[i] = +m[2]; p.v[i + 1] = +(m[3] || 0); p.v[i + 2] = +m[4]; p.v[i + 3] = +(m[5] || m[3] || 0);
    if (m[1] === 'RL') p.rf = null; if (m[1] === 'LL') p.lf = null;
  }
  return p;
}


/* Pied planté : cinématique inverse exacte, même pendant une rotation du corps */
function legIK(side, foot, hx, h, yaw, out, o) {
  const yc = Math.cos(yaw), ys = Math.sin(yaw), hw = LEN.hw;
  const dx = foot[0] - hx - ys * side * hw, dz = side * hw * (1 - yc), dy = Math.max(6, h - foot[1]);
  const lx = dx * yc - dz * ys, lz = dx * ys + dz * yc;
  const ou = Math.asin(clamp(side * lz / (2 * LEN.leg), -.95, .95));
  const L = LEN.leg * Math.cos(ou), D = Math.min(Math.hypot(lx, dy), 2 * L * .997);
  const phi = Math.atan2(lx, dy), al = Math.acos(clamp(D / (2 * L), -1, 1));
  out[o] = (phi + al) / D2R; out[o + 1] = ou / D2R; out[o + 2] = (phi - al) / D2R; out[o + 3] = ou / D2R;
}
const _ft = [0, 0], CH = NP + 1;
function solvePose(p, out) {
  for (let i = 0; i < NP; i++) out[i] = p.v[i]; const yaw = out[YAW] * D2R;
  if (p.rf) legIK(1, p.rf, out[HX], p.h, yaw, out, RL); if (p.lf) legIK(-1, p.lf, out[HX], p.h, yaw, out, LL);
}
/* Une animation = poses clés reliées par des courbes d'Hermite : la vitesse ne retombe pas à zéro entre deux poses,
   et un coup (« i ») accélère jusqu'à l'impact puis dépasse légèrement avant de se poser. */
function buildKeys(list, stance, amp) {
  let prev = stance; const r = list[0][0] === 0 ? [] : [{ t: 0, p: stance, e: 's' }];
  for (const [t, str, e] of list) { const p = str === '=' ? prev : parsePose(str, prev, stance); r.push({ t, p, e: e || 's', hold: str === '=' }); prev = p; }
  if (amp) for (const k of r) if (k.p !== stance) { const p = k.p = copyPose(k.p, newPose()); for (let i = 0; i < NP; i++) p.v[i] = stance.v[i] + (p.v[i] - stance.v[i]) * amp; p.h = Math.max(26, stance.h + (p.h - stance.h) * amp); }
  for (const k of r) { k.q = new Float32Array(CH); solvePose(k.p, k.q); k.q[NP] = k.p.h; k.in = new Float32Array(CH); k.out = new Float32Array(CH); }
  for (let n = 0; n < r.length; n++) for (let i = 0; i < CH; i++) {
    const k = r[n], a = r[n - 1], b = r[n + 1], d0 = a ? (k.q[i] - a.q[i]) / (k.t - a.t) : 0, d1 = b ? (b.q[i] - k.q[i]) / (b.t - k.t) : 0; let m = 0;
    if (a && b && d0 * d1 > 0) { const w = (k.t - a.t) / (b.t - a.t), c = d0 * (1 - w) + d1 * w; m = Math.sign(c) * Math.min(Math.abs(c), 2.6 * Math.abs(d0), 2.6 * Math.abs(d1)); }
    k.in[i] = k.out[i] = m;
    if (k.e === 'i' && a) { k.in[i] = 2.1 * d0; k.out[i] = i === NP || i === HX ? 0 : (b && b.hold ? .5 : .25) * d0 + (d0 * d1 > 0 ? m * .6 : 0); }
    if (k.e === 'o') k.in[i] = 0;
  }
  return r;
}
const _s = new Float32Array(CH);
function evalKeys(keys, t, out) {
  let i = 1; while (i < keys.length && keys[i].t < t) i++;
  if (i >= keys.length) return solvePose(keys[keys.length - 1].p, out);
  const a = keys[i - 1], b = keys[i], dt = Math.max(1e-3, b.t - a.t), u = clamp((t - a.t) / dt, 0, 1), u2 = u * u, u3 = u2 * u;
  const h0 = 2 * u3 - 3 * u2 + 1, h1 = (u3 - 2 * u2 + u) * dt, h2 = 3 * u2 - 2 * u3, h3 = (u3 - u2) * dt;
  for (let k = 0; k < CH; k++) _s[k] = h0 * a.q[k] + h1 * a.out[k] + h2 * b.q[k] + h3 * b.in[k];
  for (let k = 0; k < NP; k++) out[k] = _s[k]; const s = smooth(u), yaw = out[YAW] * D2R;
  for (const [key, side, o] of LEGS) { const fa = a.p[key], fb = b.p[key]; if (fa && fb) { _ft[0] = lerp(fa[0], fb[0], s); _ft[1] = lerp(fa[1], fb[1], s) + (Math.abs(fa[0] - fb[0]) > 6 ? Math.sin(s * Math.PI) * 7 : 0); legIK(side, _ft, out[HX], _s[NP], yaw, out, o); } }
}
const LEGS = [['rf', 1, RL], ['lf', -1, LL]];

/* Cinématique directe → articulations du monde (y vers le haut) */
const JN = ['hip', 'chest', 'neck', 'head', 'shR', 'elR', 'haR', 'shL', 'elL', 'haL', 'hpR', 'knR', 'anR', 'toR', 'hpL', 'knL', 'anL', 'toL'];
/* amène l'extrémité c vers (tx,ty) en pliant a-b-c, longueurs conservées */
function bend2(a, b, c, tx, ty, def, force) {
  const l1 = Math.hypot(b.x - a.x, b.y - a.y), l2 = Math.hypot(c.x - b.x, c.y - b.y); let dx = tx - a.x, dy = ty - a.y; const D0 = Math.hypot(dx, dy) || 1, D = clamp(D0, Math.abs(l1 - l2) + .5, (l1 + l2) * .998); dx *= D / D0; dy *= D / D0;
  const cr = (c.x - a.x) * (b.y - a.y) - (c.y - a.y) * (b.x - a.x), side = force || Math.abs(cr) < 25 ? def : Math.sign(cr), an = Math.atan2(dy, dx) + side * Math.acos(clamp((l1 * l1 + D * D - l2 * l2) / (2 * l1 * D || 1), -1, 1));
  b.x = a.x + Math.cos(an) * l1; b.y = a.y + Math.sin(an) * l1; c.x = a.x + dx; c.y = a.y + dy;
}
function newJoints() { const j = {}; for (const n of JN) j[n] = { x: 0, y: 0, z: 0 }; return j; }
function seg(from, to, p, o, side, yc, ys, L) {
  const sp = Math.sin(p * D2R), cp = Math.cos(p * D2R), so = Math.sin(o * D2R), co = Math.cos(o * D2R);
  const x = sp * co, z = side * so;
  to.x = from.x + (x * yc + z * ys) * L; to.y = from.y - cp * co * L; to.z = from.z + (-x * ys + z * yc) * L;
}
function solveFK(A, J, dir, flat, free) {
  const yw = A[YAW] * D2R, yc = Math.cos(yw), ys = Math.sin(yw), tw = (A[YAW] + A[TWIST]) * D2R, tc = Math.cos(tw), ts = Math.sin(tw);
  const l1 = (A[LEAN] - A[ARCH]) * D2R, l2 = (A[LEAN] + A[ARCH]) * D2R, l3 = (A[LEAN] + A[ARCH] + A[NOD]) * D2R, T = LEN.torso / 2;
  J.hip.x = J.hip.y = J.hip.z = 0;
  J.chest.x = Math.sin(l1) * T; J.chest.y = Math.cos(l1) * T; J.chest.z = 0;
  J.neck.x = J.chest.x + Math.sin(l2) * T; J.neck.y = J.chest.y + Math.cos(l2) * T; J.neck.z = 0;
  J.head.x = J.neck.x + Math.sin(l3) * LEN.neck; J.head.y = J.neck.y + Math.cos(l3) * LEN.neck; J.head.z = 0;
  for (const [s, S, a0, sh, el, ha] of [[1, 'R', RA, J.shR, J.elR, J.haR], [-1, 'L', LA, J.shL, J.elL, J.haL]]) {
    sh.x = J.neck.x + ts * s * LEN.sw - Math.sin(l2) * 5; sh.y = J.neck.y - 5; sh.z = tc * s * LEN.sw;
    let f = A[a0 + 2]; const ko = clamp((58 - Math.max(Math.abs(A[a0 + 1]), Math.abs(A[a0 + 3]))) / 22, 0, 1); if (ko) f = lerp(f, clamp(f, A[a0] - 9, A[a0] + 156), ko); /* le coude ne plie que dans un sens */
    seg(sh, el, A[a0], A[a0 + 1], s, tc, ts, LEN.arm); seg(el, ha, f, A[a0 + 3], s, tc, ts, LEN.arm);
  }
  for (const [s, l0, hp, kn, an, to] of [[1, RL, J.hpR, J.knR, J.anR, J.toR], [-1, LL, J.hpL, J.knL, J.anL, J.toL]]) {
    hp.x = ys * s * LEN.hw; hp.y = 0; hp.z = yc * s * LEN.hw;
    let t = A[l0], h = A[l0 + 2]; const o1 = A[l0 + 1], o2 = A[l0 + 3];
    const kk = clamp((52 - Math.max(Math.abs(o1), Math.abs(o2))) / 20, 0, 1); if (kk) h = lerp(h, clamp(h, t - 158, t + 4), kk);
    seg(hp, kn, t, o1, s, yc, ys, LEN.leg); seg(kn, an, h, o2, s, yc, ys, LEN.leg);
    seg(an, to, h + 62 - A[FT], o2 * .8, s, yc, ys, LEN.foot);
  }
  const pr = A[PITCH] * D2R, pc = Math.cos(pr), ps = Math.sin(pr); let low = 1e9;
  for (const n of JN) {
    const j = J[n], x = j.x * pc + j.y * ps, y = -j.x * ps + j.y * pc; j.x = (x + A[HX]) * dir; j.y = y;
    const r = n === 'head' ? LEN.head : n === 'hip' || n === 'chest' || n === 'neck' ? 6 : 4; if (n !== 'toR' && n !== 'toL' && !(free && (n[0] === 'e' || n === 'haR' || n === 'haL')) && y - r < low) low = y - r;
  }
  /* pied à plat quand la cheville est près du sol */
  const tip = clamp(A[FT], 0, 70) * D2R;
  if (flat && Math.abs(pc) > .5) for (const [an, to] of [[J.anR, J.toR], [J.anL, J.toL]]) {
    const k = clamp(1 - (an.y - 4 - low) / 22, 0, 1) * (pc > 0 ? 1 : 0);
    const fx = an.x + dir * LEN.foot * (Math.abs(yc) < .35 ? .35 * Math.sign(yc || 1) : yc); to.x = lerp(to.x, fx, k); to.y = lerp(to.y, an.y - 1, k);
    if (tip > 0 && k > 0) { to.x = lerp(to.x, an.x + (to.x - an.x) * Math.cos(tip), k); to.y = lerp(to.y, an.y - 1 - LEN.foot * Math.sin(tip), k); low = Math.min(low, to.y - 3); } /* sur la pointe : le talon se lève */
  }
  return -low;
}
