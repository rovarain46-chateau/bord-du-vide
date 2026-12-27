'use strict';
/* Moteur de combat : pas fixe 60 Hz, temps local ralentissable (dt = 1 en vitesse normale) */
const STAGES = {
  falaise: { n: 'La falaise', d: 'Grande et plate', W: 610, plats: [] },
  toits: { n: 'Les toits', d: 'Deux balcons', W: 550, plats: [{ x: -300, y: 128, w: 108 }, { x: 300, y: 128, w: 108 }] },
  bambous: { n: 'Les bambous', d: 'Étroite, vite éjecté', W: 380, plats: [] }
};
const G = { f: [], stage: STAGES.falaise, ts: 1, slow: 0, slowTo: 1, stop: 0, shake: 0, clock: 0, fx: [], pops: [], sound: () => {}, focus: null, best: 0 };
G.tempo = .85; /* vitesse générale du jeu */
const GRAV = .56, HIP = 65;
const AIMED = new Set(['jab', 'cross', 'hook', 'backfist', 'backfistlead', 'elbow', 'superman', 'lariat', 'bodyhook', 'bodystraight', 'airpunch', 'teep', 'bigboot', 'lowkick', 'roundhouse', 'highkick', 'sidekick', 'spinback', 'spinhook', 'armada', 'meialua', 'airkick', 'flyside', 'tornado']);
/* limites articulaires pendant les chocs */
const LIM = { [LEAN]: [-62, 72], [ARCH]: [-28, 38], [NOD]: [-46, 44], [TWIST]: [-85, 85], [RA]: [-75, 185], [LA]: [-75, 185], [RL]: [-55, 125], [LL]: [-55, 125], [HX]: [-26, 26] };
const NOLOCK = new Set(['down', 'getup', 'getupF', 'ko', 'climb', 'hang', 'launch', 'koair', 'grabbed', 'roll', 'kip']);
const BRF = [[RA, 112], [RA + 1, 12], [RA + 2, 128], [RA + 3, 8], [LA, 92], [LA + 1, 12], [LA + 2, 116], [LA + 3, 8], [NOD, -26], [ARCH, -6], [RL, 4], [RL + 2, -34], [LL, 22], [LL + 2, -30]], BRB = [[RA, -46], [RA + 1, 26], [RA + 2, -22], [RA + 3, 16], [LA, -20], [LA + 1, 26], [LA + 2, 8], [LA + 3, 16], [NOD, 30], [ARCH, 14], [RL, 34], [RL + 2, -14], [LL, 58], [LL + 2, -26]];
const HANDS = new Set(['meialua', 'macaco', 'batido']); /* appuis sur les mains voulus */
const TUCKF = [[RL, 116], [RL + 2, -32], [LL, 126], [LL + 2, -22], [LEAN, 34], [ARCH, 28], [NOD, 26], [RA, 46], [RA + 1, 8], [RA + 2, 74], [LA, 54], [LA + 1, 8], [LA + 2, 84], [FT, 30]], TUCKB = [[RL, 104], [RL + 2, -42], [LL, 116], [LL + 2, -30], [LEAN, 14], [ARCH, 20], [NOD, 4], [RA, 50], [RA + 1, 8], [RA + 2, 74], [LA, 58], [LA + 1, 8], [LA + 2, 84], [FT, 30]];
/* saut : ramassé, poussée, réception */
const CROUCH = [[LEAN, 36], [ARCH, 14], [NOD, -14], [RA, -24], [RA + 1, 16], [RA + 2, 30], [RA + 3, 8], [LA, -8], [LA + 1, 16], [LA + 2, 48], [LA + 3, 8]], PUSH = [[LEAN, 2], [ARCH, -8], [NOD, -8], [FT, 58], [RA, 66], [RA + 1, 12], [RA + 2, 112], [LA, 62], [LA + 1, 12], [LA + 2, 112]], ABSORB = [[ARCH, 16], [NOD, -10], [RA, 14], [RA + 1, 26], [RA + 2, 66], [RA + 3, 14], [LA, 30], [LA + 1, 26], [LA + 2, 74], [LA + 3, 14]];
/* images restantes avant de toucher le sol */
const airTime = f => { const g = floorAt(f.x, f.y + 20); return g > -1e8 ? (f.vy + Math.sqrt(Math.max(0, f.vy * f.vy + 2 * GRAV * Math.max(0, f.y - g)))) / GRAV : 99; };
const LIMBS = [['hpR', 'knR', 'anR'], ['hpL', 'knL', 'anL'], ['shR', 'elR', 'haR'], ['shL', 'elL', 'haL']];
const _lead = new Float32Array(NP), _lag = new Float32Array(NP);
const rnd = (a, b) => a + Math.random() * (b - a);

class Fighter {
  constructor(o) {
    Object.assign(this, { slot: 0, team: 0, ctrl: 'ai', level: 1, color: '#111', name: '' }, o);
    this.S = STYLES[this.style];
    for (const k of ['A', 'cur', 'vel', 'off', 'ov']) this[k] = new Float32Array(NP);
    this.J = newJoints(); this.P = newPose(); this.cmd = { x: 0, y: 0, G: false }; this.buf = { P: 0, K: 0, T: 0, D: 0, J: 0, G: 0 };
    this.prevS = {}; this.spawn(0, 1);
  }
  spawn(x, dir) {
    this.x = x; this.y = 0; this.vx = this.vy = this.pvx = this.pvy = 0; this.dir = dir; this.ground = true; this.plat = null;
    this.dmg = { h: 0, b: 0, l: 0 }; this.show = { h: 0, b: 0, l: 0 }; this.grd = 100; this.grdT = 0; this.dodgeN = 0; this.dodgeT = 0; this.seq = ''; this.duo = null;
    this.flash = { h: 0, b: 0, ra: 0, la: 0, rl: 0, ll: 0 }; this.guardFx = 0;
    this.rag = this.hold = null; this.low = this.flop = this.soft = false; this.wasG = undefined; this.alive = true; this.out = false; this.jumps = 1; this.adodge = 1; this.regrab = 3; this.phase = 0; this.clock = rnd(0, 60);
    this.counter = 0; this.boost = 0; this.inv = 0; this.stale = []; this.combo = 0; this.comboT = 0; this.crouch = 0; this.spinA = 0; this.spinV = 0;
    this.parryCd = 0; this.guardT = 99; this.atk = 0; this.hitList = []; this.move = null; this.ai = null; this.runT = 0; this.stats = this.stats || { perfect: 0, parry: 0, hits: 0 };
    for (const k in this.buf) this.buf[k] = 0;
    this.state = 'stand'; this.t = 0; this.om = 16; this.ze = 1; this.limp = .1; this.hipOff = 0; this.hipY = HIP; this.fresh = true; this.lk = { R: { e: 0, st: 0 }, L: { e: 0, st: 0 }, hR: { e: 0, u: 0 }, hL: { e: 0, u: 0 } }; this.sq = this.sqv = 0; this.acc = 0;
    this.pose(0); this.cur.set(this.A); this.off.fill(0); this.ov.fill(0); this.vel.fill(0); this.fresh = false; this.place(0);
  }
  get weak() { const d = this.dmg; return clamp((.45 * Math.max(d.h, d.b) + .35 * (d.h + d.b + d.l) / 3 + .1 * d.l) / 90, 0, 1); }
  get power() { return this.S.pow * (1 - .42 * this.weak); }
  get legs() { return 1 - .5 * clamp(this.dmg.l / 100, 0, 1); }
  get rate() { return this.S.spd * (1 - .14 * this.weak); }
  get enemy() {
    let b = null, bd = 1e9;
    for (const o of G.f) if (o.team !== this.team && o.alive && !o.out) { const d = Math.abs(o.x - this.x) + Math.abs(o.y - this.y) * .6 - (o === this.tgt ? 60 : 0) + (G.f.length > 2 && this.ctrl === 'ai' && G.f.some(m => m !== this && m.team === this.team && m.alive && !m.out && m.tgt === o) ? 130 : 0); if (d < bd) { bd = d; b = o; } }
    return this.tgt = b;
  }
  /* changement d'état : l'écart de pose devient un ressort qui s'amortit, donc aucun saut visible */
  go(state, om = 18, ze = 1, limp = .12) {
    if (this.rag && state !== 'down' && state !== 'ko') ragPose(this);
    const low = state === 'launch' || state === 'koair'; if (low !== this.low) { this.y += low ? DROP : -DROP; this.low = low; }
    this.state = state; this.t = 0; this.om = om; this.ze = ze; this.limp = limp; this.blend = true; return this;
  }
  /* hauteur équivalente des pieds, en vol comme debout */
  get base() { return this.low ? this.y - clamp(this.y, 0, DROP) : this.y; }

  /* ───── pose ───── */
  loco(P, dt) {
    const S = this.S, st = S.pose, v = this.vx * this.dir, sp = Math.abs(v), w = smooth(clamp(sp / 1.3, 0, 1)), r = v > 0 ? smooth(clamp((sp - 3.2) / 1.5, 0, 1)) : 0;
    const wk = this.weak, c = smooth(this.crouch), gd = this.state === 'guard', ck = this.clock;
    if (S.ginga && !gd && (this.gk > .004 || w < 1 && c < .5)) {
      const k = (Math.sin(ck * .07) + 1) / 2 * (1 - w) * (1 - c) * (c < .5 ? 1 : 0); this.gk = lerp(this.gk || 0, k, this.fresh ? 1 : this.t < 24 ? .07 : .2);
      const a = st, b = S.ginga, q = smooth(this.gk); for (let i = 0; i < NP; i++) P.v[i] = lerp(a.v[i], b.v[i], q); P.h = lerp(a.h, b.h, q) - Math.sin(q * Math.PI) * 4;
      const lift = Math.sin(q * Math.PI) * 6; P.rf = [lerp(a.rf[0], b.rf[0], q), lift]; P.lf = [lerp(a.lf[0], b.lf[0], q), 0];
    } else copyPose(gd ? (c > .5 ? S.crouchG : S.guard) : st, P);
    if (!gd && c > 0) { for (let i = 0; i < NP; i++) P.v[i] = lerp(P.v[i], S.crouch.v[i], c); P.h = lerp(P.h, S.crouch.h, c); }
    /* pas : la foulée est calée sur la vitesse réelle, le pied posé ne glisse pas */
    const duty = lerp(.58, .36, r), A = lerp(lerp(13, 19, clamp(sp / 2.6, 0, 1)), 35, r), B = lerp(8, 31, r); this.phase += v * dt / (2 * A / duty); let low = 99;
    const foot = (o, base) => {
      const u = ((this.phase + o) % 1 + 1) % 1; let X, Y = 0;
      if (u < duty) X = A * (1 - 2 * u / duty); else { const k = (u - duty) / (1 - duty); X = -A + 2 * A * smooth(k); Y = B * Math.sin(Math.PI * Math.pow(k, lerp(.9, .7, r))); }
      const y = base[1] + Y * w; low = Math.min(low, y); return [lerp(base[0], base[0] * (1 - r) - 3 * r, w) + X * w, y];
    };
    const cy = this.phase * Math.PI * 2; if (w > .02) { P.rf = foot(0, P.rf); P.lf = foot(.5, P.lf); P.v[LIFT] += low * r; }
    /* appuis, respiration et bras qui suivent avec un léger retard */
    const b1 = ck * S.bob[1], slow = ck * .041, amp = S.bob[0] * (1 - w * .6) * (1 + wk), idle = 1 - r, q = Math.sin(b1);
    P.h += (q - .35) * amp * (S.ginga ? .35 : 1) * (1 - c * .7) - wk * 4 + Math.cos(cy * 2 - .6) * 1.7 * w * idle; P.h = lerp(P.h, 64.5 + Math.sin(cy * 2 - .9) * 2.6, r);
    if (P.rf && !gd && w < .5 && c < .3) P.rf[1] += Math.max(0, q) * S.bob[0] * .7;
    P.v[HX] += (Math.sin(slow) * 2.4 + Math.sin(slow * 2.3 + 1) * .9) * idle * (1 - w) + clamp(v, -3, 3) * .9 * idle;
    P.v[LEAN] += r * 14 + wk * 8 + clamp(this.acc || 0, -11, 11) + (Math.sin(slow - .7) * 1.4 + Math.cos(b1 - .5) * .8) * idle + Math.sin(cy * 2) * 1.2 * w * idle + (v < 0 ? v * 1.4 : 0);
    const lk = clamp((this.dmg.l - 30) / 60, 0, 1) * (1 - c); if (lk > 0) { const st2 = Math.max(0, Math.cos(cy + .4)); P.h -= lk * (w * 9 * st2 + 2.5); P.v[LEAN] += lk * (w * 9 * st2 + 3); P.v[HX] += lk * 4 * (1 - w); P.v[YAW] += lk * w * 8 * st2; P.v[RA] -= lk * 16; P.v[RA + 2] -= lk * 40; if (P.rf && P.rf[1] > 0) P.rf[1] *= 1 - .55 * lk; }
    P.v[ARCH] += wk * 6 + Math.sin(b1 - .8) * 1.2 * idle; P.v[NOD] += wk * 8 - Math.sin(b1 - 1.5) * 1.8 * idle - Math.sin(slow - 1.2) * 1.2;
    P.v[TWIST] += (Math.sin(slow + .8) * 3.4 + Math.sin(b1 - .4) * 1.6) * idle + Math.sin(cy) * 6 * w * idle; P.v[YAW] -= Math.sin(cy + .5) * 5 * w * idle;
    const g1 = gd ? .35 : 1; P.v[RA] += (Math.sin(b1 - .9) * 3 + Math.sin(slow * 1.7) * 2.5 + Math.sin(cy + .9) * 5 * w) * idle * g1 - wk * 14 * g1; P.v[RA + 2] += (Math.sin(b1 - 1.6) * 4 + Math.sin(slow * 1.7 - .7) * 3) * idle * g1 - wk * 26 * g1;
    P.v[LA] += (Math.sin(b1 - 1.3) * 3 + Math.sin(slow * 1.3 + 2) * 4 - Math.sin(cy + .9) * 5 * w) * idle * g1 - wk * 14 * g1; P.v[LA + 2] += (Math.sin(b1 - 2.1) * 4 + Math.sin(slow * 1.3 + 1.2) * 6) * idle * g1 - wk * 26 * g1;
    if (r > 0) { const s = Math.sin(cy + .55), s2 = Math.sin(cy + .15); P.v[RA] = lerp(P.v[RA], 8 - 50 * s, r); P.v[RA + 2] = lerp(P.v[RA + 2], 88 - 48 * s2, r); P.v[LA] = lerp(P.v[LA], 8 + 50 * s, r); P.v[LA + 2] = lerp(P.v[LA + 2], 88 + 48 * s2, r); P.v[TWIST] = lerp(P.v[TWIST], -20 * s, r); P.v[YAW] += Math.sin(cy + .4) * 9 * r; }
  }
  pose(dt) {
    const A = this.A, R = this.S.react, s = this.state;
    if (s === 'attack') { this.chain3(this.S.keys[this.move.id], A); if (AIMED.has(this.move.id)) this.aim(A); }
    else if (s === 'throw') this.chain3(this.S.keys['T' + this.thr.id], A);
    else if (s === 'hurt') evalKeys(R[this.anim], this.t * 22 / this.dur, A);
    else if (s === 'dodge') evalKeys(R[this.anim], this.t, A);
    else if (s === 'launch' || s === 'grabbed' || s === 'koair') { const b = this.by;
      if (s === 'grabbed' && b && b.vic === this) { /* corps tenu : sa place et sa pose sont réglées avec celles de l'attaquant */
        evalKeys(this.S.keys['V' + b.thr.id], b.t, A); const q = 1 - smooth(clamp(b.t / 8, 0, 1)); this.x = b.x + A[HX] * b.dir + this.gx * q; this.y = b.y + _s[NP] - HIP; this.spinA = A[PITCH]; A[HX] = 0;
      } else { evalKeys(R[s === 'grabbed' ? 'grabbed' : 'tumble'], this.t, A); A[PITCH] = this.spinA; if (s === 'launch') this.brace(A); }
    }
    else if (s === 'air') {
      /* montée : corps étiré, bras lancés ; sommet : genoux ramassés ; les jambes se déplient juste à temps pour le sol */
      const P = this.P, w = clamp(this.vx * this.dir / 4, -1, 1), F = Math.max(0, w), B = Math.max(0, -w), up = smooth(clamp(this.vy / 8.5, 0, 1)), dn = (1 - up) * Math.max(smooth(clamp(-this.vy / 10, 0, 1)) * .45, this.vy < 0 ? smooth(clamp((15 - airTime(this)) / 12, 0, 1)) : 0), top = 1 - up - dn; copyPose(this.S.pose, P); P.rf = P.lf = null;
      const mix = (i, u, t, d, q = 1) => { P.v[i] = lerp(P.v[i], u * up + t * top + d * dn, q); };
      mix(RL, -8 - 16 * F + 22 * B, 42 - 12 * F + 14 * B, 2 + 6 * F - 12 * B); mix(RL + 2, -34 - 24 * F + 16 * B, -56 - 8 * F + 14 * B, -20 + 2 * F - 6 * B); mix(LL, 24 + 40 * F + 6 * B, 74, 24 + 10 * F - 6 * B); mix(LL + 2, -20 - 2 * F + 6 * B, -34, 0 + 6 * F - 8 * B);
      P.v[RL + 1] = P.v[LL + 1] = 6; P.v[FT] = 48 * up + 26 * top - 8 * dn;
      mix(RA, 124, 58, 44, .85); mix(RA + 1, 14, 22, 36); mix(RA + 2, 156, 128, 96, .85); mix(RA + 3, 6, 10, 18); mix(LA, 108, 72, 72, .85); mix(LA + 1, 14, 20, 32); mix(LA + 2, 148, 124, 106, .85); mix(LA + 3, 6, 8, 16);
      mix(LEAN, 3 + 13 * w, 15 + 8 * w, 10 + 4 * w); mix(ARCH, -9, 13, 7); mix(NOD, -9, 3, 10);
      if (this.jumps === 0 && !this.flip && this.t < 12) { const q = Math.sin(Math.PI * this.t / 12) * .8; for (const [i, v] of [[RL, 84], [RL + 2, -52], [LL, 100], [LL + 2, -34], [LEAN, 24], [ARCH, 16]]) P.v[i] = lerp(P.v[i], v, q); } /* second saut sur place : les genoux se ramassent puis repoussent */
      if (this.flip > 0) { /* salto : groupé au milieu, ouvert avant le sol, dans le sens du saut */
        const u = 1 - this.flip, q = Math.pow(Math.sin(Math.PI * clamp(u * 1.04, 0, 1)), .7), bk = this.flipW * this.dir < 0; P.v[PITCH] = 360 * lerp(u, smooth(u), .55) * this.flipW * this.dir;
        for (const [i, v] of bk ? TUCKB : TUCKF) P.v[i] = lerp(P.v[i], v, q);
      }
      solvePose(P, A);
    } else if (s === 'roll') { /* roulade : le corps se met en boule et tourne dans le sens du déplacement */
      const u = clamp(this.t / 20, 0, 1), P = this.P, q = Math.sin(Math.PI * clamp(u * 1.02, 0, 1)), end = this.rollW > 0 ? (this.rollA > 20 ? 360 : 0) : (this.rollA < -20 ? -360 : 0); copyPose(this.S.crouch, P); solvePose(P, A);
      for (const [i, v] of TUCKF) A[i] = lerp(A[i], v, Math.pow(q, .6)); A[PITCH] = lerp(this.rollA, end, smooth(u)); if (this.t > 20) { evalKeys(R.unroll, this.t - 20, _lead); _lead[PITCH] = end; for (let i = 0; i < NP; i++) A[i] = lerp(A[i], _lead[i], clamp((this.t - 20) / 5, 0, 1)); }
    } else if (s === 'hang' || s === 'climb') { /* le buste suit le balancement, les jambes traînent derrière */
      evalKeys(R[s], this.t, A); const o = (this.x - this.side * (G.stage.W - 3)) * this.side, th = Math.atan2(o, Math.max(20, 3 - this.y - HIP)) / D2R, q = s === 'hang' ? smooth(clamp(this.t / 9, 0, 1)) : 1 - smooth(clamp(this.t / 9, 0, 1));
      if (this.sw === null) { this.sw = th; this.swv = 0; } this.swv = lerp(this.swv, clamp((th - this.sw) / Math.max(dt, .2), -4, 4), 1 - Math.pow(.78, dt)); this.sw = th;
      A[PITCH] = clamp((th - 10.5) * .95, -18, 62) * q; const k = Math.exp(-this.t / 34) * q; A[RL] += this.swv * 7 * q + Math.sin(this.t * .19) * 9 * k; A[RL + 2] += this.swv * 11 * q; A[LL] += this.swv * 9 * q - Math.sin(this.t * .19 + .5) * 9 * k; A[LL + 2] += this.swv * 13 * q;
      if (s === 'hang' && this.hold.main === 'haL') for (let i = 0; i < 4; i++) { const v = A[RA + i]; A[RA + i] = A[LA + i]; A[LA + i] = v; }
    } else if (R[s]) evalKeys(R[s], loopT(s, this.t), A);
    else {
      this.loco(this.P, dt); let d = 0;
      const P = this.P, to = (l, q) => { for (const [i, v] of l) P.v[i] = lerp(P.v[i], v, q); };
      if (s === 'squat') { /* élan : on se ramasse, bras en arrière, puis les jambes se tendent jusqu'à la pointe des pieds et les bras montent */
        const c = smooth(clamp(this.t / 2.6, 0, 1)), e = Math.pow(clamp((this.t - 2.4) / 3.2, 0, 1), 1.3), w = this.cmd.x * this.dir;
        to(CROUCH, c); P.h = lerp(P.h, 41, c); to(PUSH, e); P.h = lerp(P.h, 70, e); P.v[LEAN] += 13 * w * e; P.v[HX] += w * (10 * e - 4 * c); for (const k of ['rf', 'lf']) if (P[k]) { P[k][0] *= 1 - .3 * c; P[k][1] *= 1 - c; }
      }
      if (s === 'land') { /* réception : les genoux encaissent selon la vitesse de chute, les bras retombent */
        const m = clamp(this.imp / 11, .35, 1.15), q = m * (this.t < 3.5 ? smooth(this.t / 3.5) : 1 - .45 * smooth(clamp((this.t - 3.5) / Math.max(1, this.dur - 3.5), 0, 1)));
        d = 11 * q; to(ABSORB, .8 * Math.min(1, q)); P.v[LEAN] += 14 * q + clamp(this.vx * this.dir, -4, 4) * 1.5 * q;
      }
      P.h -= d;
      solvePose(this.P, A);
    }
  }
  /* juste avant le sol : sur le ventre les mains partent devant, sur le dos le menton rentre et les bras s'ouvrent pour claquer */
  brace(A) {
    const fl = floorAt(this.x, this.hipY); if (fl < -1e8 || this.vy > 2) return; const h = Math.max(0, this.hipY - fl - 14), tt = (this.vy + Math.sqrt(this.vy * this.vy + 2 * GRAV * h)) / GRAV, w = smooth(clamp(1 - tt / 15, 0, 1)) * .9; if (w <= 0) return;
    const B = Math.sin((this.spinA + this.spinV * tt) * D2R) > 0 ? BRF : BRB; for (const [i, v] of B) A[i] = lerp(A[i], v, w);
  }
  /* chaîne du mouvement : le buste entraîne l'épaule, qui entraîne la main */
  chain3(keys, A) {
    evalKeys(keys, this.t, A); evalKeys(keys, this.t + 1.8, _lead); evalKeys(keys, Math.max(0, this.t - 1.3), _lag);
    A[TWIST] = _lead[TWIST]; A[LEAN] = _lead[LEAN]; A[ARCH] = _lead[ARCH]; A[NOD] = _lag[NOD]; for (const i of [RA + 2, RA + 3, LA + 2, LA + 3]) A[i] = _lag[i];
  }
  /* visée : le membre qui frappe se règle sur la hauteur réelle de la zone ciblée */
  aim(A) {
    const m = this.move, e = this.tgt; if (!e || !e.J) return;
    /* une esquive trompe le coup : il continue vers l'endroit où la cible se trouvait */
    if (e.state !== 'dodge') this.aimAt = m.z === 'h' ? [e.jx('head'), e.jy('head') - 2] : [e.x, m.z === 'b' ? e.jy('neck') * .45 + e.jy('hip') * .55 : (e.jy('knR') + e.jy('knL')) / 2]; else if (!this.aimAt) this.aimAt = [e.x, e.y + (m.z === 'h' ? 126 : m.z === 'b' ? 84 : 32)]; const t = this.t, w = smooth(clamp((t - m.a[0] + 5) / 5, 0, 1)) * (1 - smooth(clamp((t - m.a[1]) / 9, 0, 1))); if (w <= 0) return;
    const b = m.b[0] === 'R' ? 'R' : 'L', leg = m.b[1] === 'F', i = leg ? (b === 'R' ? RL : LL) : b === 'R' ? RA : LA, sj = (leg ? 'hp' : 'sh') + b, k = m.b[1] === 'E' ? i : i + 2;
    const [tx, ty] = this.aimAt, dx = Math.max(38, Math.abs(tx - this.jx(sj)) - 8);
    if ((tx - this.x) * this.dir < 0 || dx > 190) return; const want = Math.atan2(ty - this.jy(sj), dx) / D2R, el = Math.asin(clamp(-Math.cos(A[k] * D2R) * Math.cos(A[k + 1] * D2R), -1, 1)) / D2R, d = clamp(want - el, -30, 30) * w;
    for (const q of [i, i + 2]) if (Math.abs(A[q + 1]) > 55) A[q + 1] += d; else A[q] += d * (A[q] < 0 ? -1 : 1);
  }
  animate(dt) {
    if (this.rag) { this.hold = null; return ragStep(this, dt); }
    this.pose(dt); const A = this.A, { cur, off, ov, vel } = this, sec = dt / 60;
    if (this.turned) { /* demi-tour : la posture à l'écran ne change pas, puis le corps pivote */
      this.turned = false; cur[YAW] += 180; off[YAW] += 180; for (const i of [LEAN, ARCH, NOD, PITCH, HX]) { cur[i] = -cur[i]; vel[i] = -vel[i]; ov[i] = -ov[i]; off[i] = cur[i] - A[i]; } this.acc = 0; }
    if (this.blend) {
      this.blend = false;
      for (const i of [YAW, PITCH]) cur[i] -= 360 * Math.round((cur[i] - A[i]) / 360);
      for (let i = 0; i < NP; i++) { off[i] = cur[i] - A[i]; ov[i] = clamp(vel[i], -900, 900) * (this.state === 'hang' || this.state === 'climb' ? .95 : .45); }
      if (this.kick) { for (const [i, v] of this.kick) ov[i] += v; this.kick = null; }
    }
    if (sec <= 0) return;
    /* inertie : les membres traînent derrière les accélérations du corps */
    const dvx = clamp((this.vx - this.pvx) * this.dir, -14, 14), dvy = clamp(this.vy - this.pvy, -14, 14), lp = this.limp;
    this.pvx = this.vx; this.pvy = this.vy; this.acc = lerp(this.acc || 0, clamp(dvx * 16, -26, 26), 1 - Math.pow(.86, dt));
    if (Math.abs(dvx) + Math.abs(dvy) > .15) {
      for (const [i, L] of [[RA, 46], [RA + 2, 30], [LA, 46], [LA + 2, 30], [RL, 90], [RL + 2, 50], [LL, 90], [LL + 2, 50]]) {
        const th = cur[i] * D2R; ov[i] -= (dvx * Math.cos(th) + dvy * Math.sin(th)) / L * 3400 * lp;
      }
      ov[LEAN] -= dvx * 14 * lp; ov[NOD] -= dvx * 26 * lp;
    }
    const k = this.om * this.om, c = 2 * this.ze * this.om;
    for (let i = 0; i < NP; i++) {
      ov[i] = clamp(ov[i] + (-k * off[i] - c * ov[i]) * sec, -2600, 2600); off[i] += ov[i] * sec;
      let n = A[i] + off[i]; if (lp > .3 && LIM[i]) { const [lo, hi] = LIM[i]; if (n < lo || n > hi) { n = clamp(n, lo, hi); off[i] = n - A[i]; ov[i] *= -.25; } } vel[i] = lerp(vel[i], (n - cur[i]) / sec, .6); cur[i] = n;
    }
    this.place(dt);
  }
  place(dt) {
    const grd = this.ground && !['launch', 'grabbed', 'hang'].includes(this.state), auto = solveFK(this.cur, this.J, this.dir, grd || this.state === 'grabbed', this.soft = this.state.startsWith('getup') || this.state === 'throw' || this.state === 'stand' || (this.state === 'attack' && !HANDS.has(this.move.id)));
    this.auto = auto; let t = grd ? this.y + auto + this.cur[LIFT] : this.y + (this.low ? LOW : HIP);
    if (this.wasG !== grd) { this.hipOff = this.hipY - t; this.wasG = grd; }
    /* attaque qui finit couchée : le corps tombe avec son poids et claque, il ne flotte pas */
    if (this.flop && grd) { this.flopV += GRAV * 1.3 * dt; this.hipOff -= this.flopV * dt; if (this.hipOff <= 0) { this.hipOff = 0; this.flop = false; dust(this.x, this.y, 7); G.sound('fall', this, 9); G.shake = Math.max(G.shake, 1.6); } } else
    this.hipOff *= Math.pow(.76, dt); let h = t + this.hipOff;
    const gy = this.state === 'climb' || this.state === 'hang' ? -1e9 : groundY(this.x, Math.max(this.y, 0) + 30); if ((this.y > -2 || this.state === 'grabbed') && !this.low && gy > -1e8 && h < gy + auto) h = gy + auto;
    this.hipY = h; this.feet(dt, grd, gy + 0); if (this.hold) this.grip(dt);
    if (this.low) this.fall(dt);
  }
  fall() {
    const fl = ragTouch(this), J = this.J; if (fl > -1e8 && !(this.alive && (this.buf.G > 0 || this.buf.D > 0))) { this.press(); return ragStart(this, fl); }
    if (fl > -1e8) {
      if (this.alive && (this.buf.G > 0 || this.buf.D > 0)) { /* chute maîtrisée */
        this.buf.G = this.buf.D = 0; const x = this.cmd.x; this.go('getup', 14, 1, .2); this.t = 12; this.inv = 22; this.y = fl; this.ground = true; this.vy = 0; this.vx = x * 5; this.plat = G.stage.plats.find(p => p.y === fl && fl > 0) || null; this.jumps = this.adodge = 1; this.regrab = 3; dust(this.x, fl, 5); G.sound('land', this); return;
      }
    }
    this.press();
  }
  /* pieds et mains ne traversent pas le sol */
  press() {
    const J = this.J;
    for (const [a, b, c] of LIMBS) { const g = floorAt(this.jx(c), this.jy(c) + 30); if (g > -1e8 && this.hipY > g && this.jy(c) < g + 4) bend2(J[a], J[b], J[c], J[c].x, g + 4 - this.hipY, this.dir); }
    for (const t of ['toR', 'toL']) { const g = floorAt(this.jx(t), this.jy(t) + 30); if (g > -1e8 && this.hipY > g) J[t].y = Math.max(J[t].y, g + 3 - this.hipY); }
  }
  /* pied posé = pied ancré au sol ; s'il est trop loin de sa place, il fait un vrai pas. sq = amorti des genoux */
  feet(dt, grd, gy) {
    const J = this.J, L = this.lk, st = this.state, rise = st === 'getup' || st === 'getupF', lockable = grd && (rise ? this.t > 9 : !NOLOCK.has(st)) && !(st === 'attack' && this.move.id === 'slide');
    this.sqv += (-this.sq * .055 - this.sqv * .24) * dt; this.sq = clamp(this.sq + this.sqv * dt, -24, 2.5); if (!lockable) this.sq *= Math.pow(.8, dt);
    const sq = lockable ? this.sq - (this.ev || 0) : 0; if (sq) this.hipY += sq;
    for (const s of ['R', 'L']) {
      const k = L[s], hp = J['hp' + s], kn = J['kn' + s], an = J['an' + s], to = J['to' + s], wx = this.x + an.x, down = lockable && this.hipY - sq + an.y - gy < 8; let lift = 0;
      if (down) {
        if (!k.on) { const p = this.hold && this.hold['an' + s]; k.on = true; k.x = p && p.w > .6 ? p.x : wx + k.e; k.st = 0; }
        const far = Math.abs(wx - k.x); if (k.st <= 0 && far > (st === 'stand' || st === 'guard' ? 7 : 12) && !(L[s === 'R' ? 'L' : 'R'].st > .35)) { k.st = 1; k.fr = k.x; k.d = far; }
        if (far > 46) { k.st = Math.max(k.st, .5); if (k.st === .5) { k.fr = k.x; k.d = far; } }
        if (k.st > 0) { k.st = Math.max(0, k.st - dt / 9); const u = smooth(1 - k.st); k.x = lerp(k.fr, wx, u); lift = Math.sin(u * Math.PI) * Math.min(9, 2 + k.d * .22); }
        k.e = k.x - wx;
      } else { k.on = false; k.st = 0; k.e *= Math.pow(.72, dt); }
      const dx = k.e, dy = (down ? -sq : 0) + lift; if (Math.abs(dx) + Math.abs(dy) < .15) continue;
const ax = an.x, ay = an.y; bend2(hp, kn, an, ax + dx, ay + dy, this.dir); to.x += an.x - ax; to.y += an.y - ay; if (down) { k.x = this.x + an.x; }
    }
    if (lockable && gy > -1e8) { let d = 0; for (const s of ['R', 'L']) d = Math.max(d, gy + 4.6 - this.hipY - J['kn' + s].y); if (d > .2 && d < 40) { this.hipY += d; for (const s of ['R', 'L']) { const an = J['an' + s], to = J['to' + s], ox = an.x, oy = an.y; bend2(J['hp' + s], J['kn' + s], an, ox, oy - d, this.dir); to.x += an.x - ox; to.y += an.y - oy; } } }
    if (gy > -1e8) for (const s of ['toR', 'toL']) if (this.y > -2) J[s].y = Math.max(J[s].y, gy + 3 - this.hipY);
    /* la main appuie au sol pour se relever, puis le quitte sans à-coup */
    for (const s of ['R', 'L']) {
      const k = L['h' + s], ha = J['ha' + s], wx = this.x + ha.x, wy = this.hipY + ha.y;
      if (grd && this.soft && wy < gy + 7) { if (!k.on) { k.on = true; k.x = wx + k.e; } k.x = lerp(k.x, wx, 1 - Math.pow(.9, dt)); k.e = k.x - wx; k.u = lerp(k.u, gy + 5.4 - wy, 1 - Math.pow(.45, dt)); if (wy + k.u < gy + 5) k.u = gy + 5 - wy; }
      else { k.on = false; k.e *= Math.pow(.78, dt); k.u *= Math.pow(.78, dt); }
      if (Math.abs(k.e) + Math.abs(k.u) > .2) bend2(J['sh' + s], J['el' + s], ha, ha.x + k.e, ha.y + k.u, -this.dir, 1);
    }
  }
  /* prise : la main ou le pied rejoint son point d'appui, y reste, puis le quitte ; w va de 0 (libre) à 1 (tenu) */
  grip(dt) {
    const H = this.hold, J = this.J, live = this.state === 'hang' || this.state === 'climb'; let left = live;
    for (const n of ['haR', 'haL', 'anR', 'anL']) {
      const k = H[n], arm = n[0] === 'h'; k.w = clamp(k.w + (live && k.on ? dt / (k.d || 7) : -dt / (live || this.ground ? 7 : 4)), 0, 1); if (k.w <= 0) continue; left = true;
      const u = smooth(k.w), S = n[2], a = J[(arm ? 'sh' : 'hp') + S], b = J[(arm ? 'el' : 'kn') + S], c = J[n], L = arm ? LEN.arm : LEN.leg, sd = arm ? -this.dir : this.dir;
      const l1 = lerp(Math.hypot(b.x - a.x, b.y - a.y), L, u), l2 = lerp(Math.hypot(c.x - b.x, c.y - b.y), L, u), tx = lerp(c.x, k.x - this.x, u) - a.x, ty = lerp(c.y, k.y - this.hipY, u) - a.y, D0 = Math.hypot(tx, ty) || 1, D = clamp(D0, Math.abs(l1 - l2) + .5, (l1 + l2) * .996);
      /* tout près de l'épaule, le coude sort du plan de profil au lieu de se retourner d'un coup */
      const nx = tx / D0, ny = ty / D0, m = clamp((l1 * l1 + D * D - l2 * l2) / (2 * D), -l1, l1), h = Math.sqrt(Math.max(0, l1 * l1 - m * m)) * sd * smooth(clamp((D - 4) / 38, 0, 1)), v = Math.min(1, u * 1.6), ox = c.x, oy = c.y;
      b.x = lerp(b.x, a.x + nx * m - ny * h, v); b.y = lerp(b.y, a.y + ny * m + nx * h, v); c.x = a.x + tx * D / D0; c.y = a.y + ty * D / D0;
      if (!arm) { const t = J['to' + S]; t.x = lerp(t.x + c.x - ox, c.x + this.dir * LEN.foot, u); t.y = lerp(t.y + c.y - oy, c.y - 1, u); }
    }
    if (!left) this.hold = null;
  }
  jx(n) { return this.x + this.J[n].x; }
  jy(n) { return this.hipY + this.J[n].y; }
}

/* ───── terrain ───── */
function groundY(x, y) { let g = -1e9; if (Math.abs(x) <= G.stage.W && y >= -12) g = 0; for (const p of G.stage.plats) if (Math.abs(x - p.x) <= p.w && y >= p.y - 2 && p.y > g) g = p.y; return g; }
function slowmo(scale, frames, who) { G.slowTo = scale; G.slow = frames; G.focus = who; }
function pop(txt, x, y, big) { G.pops.push({ txt, x, y, t: 0, big }); }
function dust(x, y, n, dir = 0) { for (let i = 0; i < n; i++) G.fx.push({ x: x + rnd(-8, 8), y: y + 2, vx: dir * rnd(.4, 1.8) + rnd(-.8, .8), vy: rnd(.1, .7), r: rnd(2, 5), t: 0, life: rnd(16, 28) }); }

/* ───── commandes ───── */
function dirKey(f) { const c = f.cmd, rx = c.x * f.dir; if (Math.abs(c.y) > .5 && Math.abs(c.y) >= Math.abs(c.x) * .8) return c.y > 0 ? 'U' : 'D'; return rx > .4 ? 'F' : rx < -.4 ? 'B' : ''; }
function take(f, b) { if (f.buf[b] > 0) { f.buf[b] = 0; return true; } return false; }
function pickMove(f, btn, chain) {
  const m = f.S.m, d = dirKey(f);
  if (!f.ground) return m['A' + btn + (d === 'U' ? '' : d)] ? m['A' + btn + (d === 'U' ? '' : d)][0] : btn === 'T' ? m.APD[0] : m['A' + btn][0];
  if (d === 'F' && f.runT > 0 && m['R' + btn]) return m['R' + btn][0];
  const co = chain && f.S.combos[f.seq + btn]; if (co) { f.next = null; f.combo2 = co; return co.id; }
  let e = m[btn + d] || m[btn]; if (typeof e === 'string') return '@' + e;
  if (d === '' && e.length > 1) { const i = chain && f.chain && f.chain.b === btn ? f.chain.i + 1 : 0; if (chain && f.chain && f.chain.b === btn && i >= e.length) return null; f.next = { b: btn, i: i % e.length }; return e[i % e.length]; }
  f.next = null; return e[0];
}
function startAttack(f, id) {
  f.throwId = f.ender = null; if (id[0] === '@') { f.throwId = id.slice(1); id = 'grab'; }
  const m = MOVES[id]; f.move = m; f.go('attack', 30, 1, .1); f.atk++; f.hitList = []; f.contact = 0; f.pend = 0; f.aimAt = f.stick = f.pg = null; f.enemy; f.whiffed = false; f.hopped = false; f.chain = f.next; f.next = null;
  f.wooshed = false; f.usedCounter = f.counter > 0;
  if (f.ground) { const e = f.enemy; if (e && Math.abs(e.x - f.x) > 8 && f.cmd.x * f.dir >= -.4) face(f, Math.sign(e.x - f.x)); }
}
function face(f, d) { if (d && d !== f.dir) { f.dir = d; f.turned = true; } }
function tryAct(f, chain) {
  const min = chain ? f.move.st : 0;
  for (const b of ['T', 'K', 'P']) if (f.buf[b] > 0) {
    f.combo2 = null; const id = pickMove(f, b, chain); if (!id) continue;
    const st = id[0] === '@' ? 10 : MOVES[id].st, same = f.next && f.chain && f.next.b === f.chain.b && f.next.i === f.chain.i + 1;
    if (chain && !(same || f.combo2 || st > min)) continue; if (chain && f.links >= 3) continue;
    f.buf[b] = 0; f.links = chain ? f.links + 1 : 0; f.seq = (chain ? f.seq : '') + b; const co = f.combo2; startAttack(f, id); f.ender = co; if (co) f.stats.ender = (f.stats.ender || 0) + 1; if (co) pop(co.n, f.x, f.y + 172); return true;
  }
  return false;
}
function startDodge(f) {
  const d = f.ground ? dirKey(f) : 'A'; f.dodgeN = f.dodgeT > 0 ? f.dodgeN + 1 : 0; f.dodgeT = 52; f.anim = { '': 'slip', U: 'slip', B: 'back', D: 'duck', F: 'weave', A: 'airdodge' }[d];
  /* contre un coup au corps ou qui tombe, se pencher ne suffit pas : on retire le bassin en arrière */
  if (f.anim === 'slip' || f.anim === 'duck') for (const o of G.f) if (o.team !== f.team && o.state === 'attack' && !o.move.grab && (o.move.z === 'b' || o.move.oh || o.move.b === 'HD') && Math.abs(o.x - f.x) < 190 && o.t <= o.move.a[1]) f.anim = 'sway';
  f.go('dodge', 42, 1, .1); f.dodgeInv = { slip: 'hb', sway: 'hb', back: 'hb', duck: 'hb', weave: 'hbl', airdodge: 'hbl' }[f.anim]; f.perfect = false; f.dodged = false;
  if (f.anim === 'airdodge') { f.adodge = 0; f.vy = Math.max(f.vy, 1.5) + f.cmd.y * 2.5; f.vx = f.vx * .4 + f.cmd.x * 5; }
  G.sound('dodge', f);
}
/* esquiver sans arrêt protège de moins en moins longtemps */
const dodgeWin = f => Math.max(5, 13 + f.S.dodge - 4 * f.dodgeN);

/* ───── mise à jour d'un combattant ───── */
function stepFighter(f, gdt) {
  if (f.out) return;
  const dt = gdt * (f.boost > 0 ? 1.75 : 1), c = f.cmd; f.clock += dt * (1 + f.weak * .5); f.t += dt * (f.state === 'attack' || f.state === 'throw' ? f.rate : 1);
  for (const k in f.buf) if (f.buf[k] > 0) f.buf[k] -= dt;
  for (const k in f.flash) if (f.flash[k] > 0) f.flash[k] -= dt; if (f.guardFx > 0) f.guardFx -= dt;
  if (f.ground && f.vx * f.dir > 4.2) f.runT = 16; else if (f.runT > 0) f.runT -= dt; /* l'élan compte encore un instant après la course */
  if (f.counter > 0) f.counter -= dt; if (f.inv > 0) f.inv -= dt; if (f.parryCd > 0) f.parryCd -= dt; if (f.comboT > 0 && (f.comboT -= dt) <= 0) f.combo = 0; if (f.flip > 0) { const left = airTime(f) - 3; f.flip = Math.max(0, f.flip - dt * Math.max(1 / 42, f.flip / Math.max(2, left))); }
  if (f.dodgeT > 0 && f.state !== 'dodge') f.dodgeT -= dt; if (f.grdT > 0) f.grdT -= dt; else f.grd = Math.min(100, f.grd + .55 * dt);
  f.guardT += dt; const s = f.state;
  if (f.alive) (ST[s] || ST.stand)(f, dt, c);
  else if (f.ground) f.vx *= Math.pow(.9, dt);
  else if (s === 'koair') { f.vx *= Math.pow(.99, dt); f.spinA += f.spinV * dt; if (f.lay && Math.abs(f.spinA) > 60) f.spinV *= Math.pow(.86, dt); }
  physics(f, dt); f.animate(dt);
}
const free = f => { f.links = 0; f.chain = null; f.go(f.ground ? 'stand' : 'air', 15, 1, .12); };
const ST = {
  stand(f, dt, c) {
    if (!f.ground) return f.go('air', 14, .9, .16);
    const e = f.enemy, dist = e ? Math.abs(e.x - f.x) : 0;
    if (e && Math.abs(e.x - f.x) > 14) face(f, Math.sign(e.x - f.x));
    if (tryAct(f)) return; if (take(f, 'D')) return startDodge(f);
    if (take(f, 'J')) return f.go('squat', 34);
    if (c.G) { f.go('guard', 34); if (f.buf.G > 0 && f.parryCd <= 0) { f.guardT = 0; f.parryCd = 24; } f.buf.G = 0; return; }
    f.crouch = clamp(f.crouch + (c.y < -.5 && Math.abs(c.x) < .5 ? .16 : -.16) * dt, 0, 1);
    if (c.y < -.7 && f.plat && f.buf.G <= 0 && (f.dropT = (f.dropT || 0) + dt) > 12) { f.dropT = 0; f.ground = false; f.y -= 6; f.plat = null; f.pass = 12; return f.go('air'); } else if (c.y >= -.7) f.dropT = 0;
    const rx = c.x * f.dir, sp = (rx > 0 ? (dist > 215 ? 5.2 : 2.7) : 2.5) * f.S.spd * f.legs * (1 - .15 * f.weak);
    walk(f, Math.abs(c.x) > .25 && f.crouch < .5 ? Math.sign(c.x) * sp * Math.min(1, Math.abs(c.x) * 1.15) : 0, dt);
  },
  guard(f, dt, c) {
    if (!f.ground) return f.go('air'); const e = f.enemy; if (e && Math.abs(e.x - f.x) > 14) face(f, Math.sign(e.x - f.x));
    if (f.lock > 0) { f.lock -= dt; f.vx *= Math.pow(.86, dt); return; }
    if (f.counter > 0 && tryAct(f)) return; if (take(f, 'D')) return startDodge(f); if (take(f, 'J')) return f.go('squat', 34);
    if (f.buf.T > 0 && tryAct(f)) return;
    f.crouch = c.y < -.4 ? 1 : 0; walk(f, Math.abs(c.x) > .3 ? Math.sign(c.x) * 1.5 * f.legs : 0, dt);
    if (!c.G && f.t > 6) free(f);
  },
  squat(f, dt, c) {
    f.vx *= Math.pow(.97, dt); if (c.y > .4 && (f.buf.P > 0 || f.buf.K > 0 || f.buf.T > 0) && tryAct(f)) return;
    if (f.t >= 6.2) { f.ground = false; f.plat = null; f.vy = 11.4 * (.62 + .38 * f.legs * 2 - .38) ; f.vx = clamp(f.vx + c.x * 1.6, -5.2, 5.2); f.jumps = 1; f.adodge = 1; dust(f.x, f.y, 3); G.sound('jump', f); f.go('air', 17, 1, .06); }
  },
  air(f, dt, c) {
    if (f.ground) { f.dur = 8; f.crouch = 0; dust(f.x, f.y, 4); G.sound('land', f); return f.go('land', 26, 1, .2); }
    f.vx = clamp(f.vx + c.x * .3 * dt, -Math.max(4.4, Math.abs(f.vx)), Math.max(4.4, Math.abs(f.vx)));
    const e = f.enemy; if (e && Math.abs(e.x - f.x) > 30 && f.t < 4) face(f, Math.sign(e.x - f.x));
    if (tryAct(f)) return; if (f.adodge && take(f, 'D')) return startDodge(f);
    if (f.jumps > 0 && take(f, 'J')) { f.jumps--; f.vy = 10.2 * (.8 + .2 * f.legs); f.vx = c.x ? c.x * 4.2 : f.vx; f.flipW = Math.abs(f.vx) > 1.2 ? Math.sign(f.vx) : 0; f.flip = f.flipW ? 1 : 0; G.sound('jump', f); f.go('air', 26, 1, .1); }
    if (c.y < -.6 && f.vy < 1 && f.vy > -9) f.vy -= .5 * dt; ledge(f, c);
  },
  land(f, dt) { f.vx *= Math.pow(.8, dt); if (f.t > 3 && (tryAct(f) || (f.buf.D > 0 && take(f, 'D') && (startDodge(f), true)))) return; if (f.t >= f.dur) free(f); },
  attack(f, dt, c) {
    const m = f.move, e = f.enemy;
    if (!f.wooshed && f.t >= m.a[0] - 3) { f.wooshed = true; if (!m.grab) G.sound('woosh', f, m.d); }
    if (m.av && !f.hopped && f.t >= m.av[0]) { f.hopped = true; f.vx = m.av[1] * f.dir; f.vy = m.av[2] < 0 ? m.av[2] : Math.max(f.vy, m.av[2]); }
    if (m.hop && !f.hopped && f.t >= m.hop[0]) { f.hopped = true; f.ground = false; f.plat = null; f.vx = m.hop[1] * f.dir; f.vy = m.hop[2]; f.hopAir = true; dust(f.x, f.y, 4, -f.dir); }
    if (f.ground) {
      if (m.lv && f.t >= m.lv[0] && f.t <= m.lv[1]) { const gap = e ? (e.x - f.x) * f.dir : 999, stop = m.grab ? 52 : m.b[1] === 'F' ? (m.z === 'l' ? 80 : 90) : m.b === 'RH' || m.b === 'LH' ? 68 : 54; const v = gap > 0 && (gap < stop || (!m.grab && G.clock - (f.bump || -9) < 3)) ? 0 : m.lv[2]; f.vx = lerp(f.vx, v * f.dir * f.legs, .4); if (m.id === 'slide' && Math.random() < .3) dust(f.x, f.y, 1, -f.dir); }
      else f.vx *= Math.pow(.8, dt);
      edge(f);
    }
    if (f.t >= m.a[0] && f.t <= m.a[1] + .5) strike(f);
    else if (f.t > m.a[1] && !f.contact && !f.whiffed) { f.whiffed = true; }
    if (f.contact && f.t > m.a[0] + 4) { if (tryAct(f, true)) return; if (f.contact > 1 && f.t > m.a[1] && f.buf.D > 0 && f.ground) { f.buf.D = 0; return startDodge(f); } }
    if (m.air && f.ground) { f.dur = m.land || (f.t < m.a[1] ? 13 : 9); f.vx *= .5; dust(f.x, f.y, 5); G.sound('land', f); return f.go('land', 24, 1, .25); }
    if (m.air) ledge(f, c);
    if (f.hopAir && f.ground) { f.hopAir = false; f.t = Math.max(f.t, m.a[1] + 1); f.vx *= .55; if (Math.abs(Math.sin(f.cur[PITCH] * D2R)) > .8) { f.flop = true; f.flopV = 5; } else { dust(f.x, f.y, 5); G.sound('land', f); } }
    if (f.t >= m.end) { f.hopAir = false; free(f); }
  },
  dodge(f, dt) {
    const a = f.anim, end = a === 'airdodge' ? 24 : 22;
    if (a === 'airdodge') { if (f.ground) { f.dur = 9; return f.go('land', 26); } if (f.t >= end) free(f); return; }
    const e = f.enemy, v = a === 'back' ? -4.6 : a === 'sway' ? -2.6 : a === 'weave' && !(e && (e.x - f.x) * f.dir > 0 && ((e.x - f.x) * f.dir < 66 || G.clock - (f.bump || -9) < 3)) ? 6.6 : 0; if (f.t < 13) f.vx = lerp(f.vx, v * f.dir * f.legs, .35); else f.vx *= Math.pow(.78, dt); edge(f);
    if (f.perfect ? f.t > 5 : f.t > 15) { if (tryAct(f)) return; if (f.t > 15 && f.buf.D > 0) { f.buf.D = 0; return startDodge(f); } }
    if (f.t >= end - (f.S.id === 'boxe' ? 3 : 0)) free(f);
  },
  hurt(f, dt) { f.vx *= Math.pow(.88, dt); if (!f.ground) { f.dur = Math.max(4, f.dur - f.t); f.spinA = f.cur[PITCH]; f.spinV = -1; f.stun = f.dur; return f.go('launch', 12, .7, .5); } if (f.t >= f.dur) free(f); },
  stun(f, dt) { f.vx *= Math.pow(.86, dt); if (f.t >= f.dur) free(f); },
  launch(f, dt) {
    f.vx *= Math.pow(.988, dt); f.spinA += f.spinV * dt; if (f.lay && Math.abs(f.spinA) > 60) f.spinV *= Math.pow(.84, dt);
    if (f.t > f.stun && (Math.abs(f.x) > G.stage.W || f.y > DROP + 24)) { f.jumps = Math.max(f.jumps, 1); f.flip = 0; f.go('air', 9, .8, .3); }
  },
  down(f, dt) {
    f.inv = 6; const r = f.rag, wake = f.buf.G > 0 || f.buf.J > 0 || f.buf.D > 0; if (!r) return f.go('getup', 20);
    if ((r.sp < 1.1 && f.t > 23 + f.weak * 13) || (r.sp < 2.4 && f.t > 15 && wake) || f.t > 84) {
      const x = f.x, p = f.plat, l = p ? p.x - p.w : -G.stage.W, R = p ? p.x + p.w : G.stage.W; ragPose(f); f.x = clamp(x, l + 12, R - 12); f.cur[HX] = (x - f.x) * f.dir; f.vx = 0; f.inv = 38; const cx = f.cmd.x * f.dir, jump = f.buf.J > 0; f.buf.J = 0;
      if (Math.abs(cx) > .4) { f.rollA = f.cur[PITCH]; f.rollW = Math.sign(cx); f.go('roll', 24, 1, .1); G.sound('dodge', f); } else if (jump && !f.faceDown && f.weak < .6) { f.go('kip', 20, 1, .15); G.sound('jump', f); } else f.go(f.faceDown ? 'getupF' : 'getup', 15, 1, .1);
    }
  },
  getup(f, dt) { const v = f.state === 'getup' && f.t > 7 && f.t < 18 ? 1.7 * f.dir : 0; f.vx = lerp(f.vx, v, 1 - Math.pow(.8, dt)); edge(f); if (f.t >= 31) free(f); },
  roll(f, dt) { f.vx = f.t < 19 ? lerp(f.vx, 5 * f.rollW * f.dir * f.legs, .3) : f.vx * Math.pow(.8, dt); edge(f); if (f.t > 5 && f.t < 16 && Math.random() < .25) dust(f.x, f.y, 1); if (f.t >= 27) free(f); },
  kip(f, dt) { f.vx = f.t > 9 && f.t < 18 ? 1.8 * f.dir : f.vx * Math.pow(.8, dt); edge(f); if (f.t >= 17 && !f.kipped) { f.kipped = true; f.sqv = -4; dust(f.x, f.y, 5); G.sound('land', f); } if (f.t >= 27) { f.kipped = false; free(f); } },
  throw(f, dt) {
    const T = f.thr, v = f.vic; if (T.mv && v && f.t > T.mv[0] && f.t < T.mv[1]) f.vx = lerp(f.vx, T.mv[2] * f.dir, .25); else f.vx *= Math.pow(.7, dt); edge(f);
    if (v && f.t < T.rel) {
      if (v.buf.T > 0 && f.t < 9) { v.buf.T = 0; f.vic = null; for (const [a, b] of [[f, v], [v, f]]) { a.anim = 'hurtB0'; a.dur = 16; a.vx = Math.sign(a.x - b.x) * 6; a.go('hurt', 24); a.ground = true; } v.y = f.y; pop('Dégagé', (f.x + v.x) / 2, f.y + 150); G.sound('block', f, 6); return; }
    } else if (v) {
      f.vic = null; v.y = v.hipY - HIP; f.contact = 2; const K = f.S.keys['V' + T.id], e1 = K[K.length - 1], e0 = K[K.length - 2], turnV = clamp((e1.q[PITCH] - e0.q[PITCH]) / (e1.t - e0.t) * .8, -8, 8), pit = v.spinA;
      applyHit(v, f, { id: 'thr' + T.id, d: T.d, z: T.z, k: T.k, st: T.st, thr: 1 }, T.z, v.x, v.y + 50, Math.sign(T.k[0]) * f.dir); if (v.alive) v.lay = false; v.spinA = pit; v.spinV = Math.abs(turnV) < 3 ? 3 * (Math.sign(turnV) || 1) : turnV;
    }
    if (f.t >= T.end) { if (T.lie) { f.links = 0; f.chain = null; f.go('getup', 15, 1, .1); } else free(f); }
  },
  grabbed(f) { if (!f.by || f.by.vic !== f) { f.spinV = 0; f.stun = 10; f.go('launch', 12, .7, .5); } },
  /* suspendu : le corps garde son élan, le bras freine la chute, puis le corps se balance sous la bordure */
  hang(f, dt, c) {
    const s = f.side, H = f.hold, ax = s * (G.stage.W - 3), q = smooth(clamp((f.t - 2) / 6, 0, 1));
    for (let n = 0, e = dt / 3; n < 3; n++) {
      const hx = f.x - ax, hy = f.y + HIP - 3, D = Math.hypot(hx, hy) || 1, ux = hx / D, uy = hy / D, vr = f.vx * ux + f.vy * uy; let a = 0;
      if (vr > 0) a -= vr * .4 * smooth(clamp((D - 48) / 40, 0, 1)); if (D > 88) a -= (D - 88) * .14 + vr * .3;
      f.vx += (q * (ux * a - f.vx * .024 + s * Math.max(0, 25 - hx * s) * .0125)) * e; f.vy += (q * uy * a - GRAV) * e; f.x += f.vx * e; f.y += f.vy * e;
    }
    if (!H.pris && H[H.main].w >= 1) { H.pris = true; G.sound('land', f); dust(ax, 2, 4, -s); G.shake = Math.max(G.shake, 1.4); }
    if (f.t > 12) H.haR.on = H.haL.on = true;
    if (f.t > 11 && (f.buf.J > 0 || c.y > .5 || c.x * s < -.5 || f.buf.P > 0 || f.buf.K > 0)) return startClimb(f);
    if ((f.t > 12 && (c.y < -.6 || c.x * s > .6)) || f.t > 150) { f.regrab--; f.noLedge = 26; f.vx += s * .8; f.go('air', 14); }
  },
  /* remontée : traction, buste par-dessus la bordure, un pied posé, puis l'autre */
  climb(f, dt) {
    const P = f.path, H = f.hold, t = Math.min(f.t, P[P.length - 1][0]); let i = 1; while (i < P.length - 1 && P[i][0] < t) i++;
    const a = P[i - 1], b = P[i], d = b[0] - a[0], u = clamp((t - a[0]) / d, 0, 1), u2 = u * u, u3 = u2 * u, at = k => (2 * u3 - 3 * u2 + 1) * a[k] + (u3 - 2 * u2 + u) * d * a[k + 2] + (3 * u2 - 2 * u3) * b[k] + (u3 - u2) * d * b[k + 2];
    const x = at(1), y = at(2) - HIP; if (dt > 0) { f.vx = (x - f.x) / dt; f.vy = (y - f.y) / dt; } f.x = x; f.y = y;
    const m = H.main, o = m === 'haR' ? 'haL' : 'haR', w0 = G.stage.W; H[m].on = f.t < 22; H[o].on = f.t < 24; if (f.t > 7) H[H.pied].on = true; if (f.t > 20) H[H.pied === 'anR' ? 'anL' : 'anR'].on = true;
    for (const [n, t0, x0, x1] of [[o, 1, 9, 27], [m, 6, 3, 20]]) { const q = clamp((f.t - t0) / 7, 0, 1); H[n].x = f.side * (w0 - lerp(x0, x1, smooth(q))); H[n].y = 3 + 2 * smooth(q) + Math.sin(q * Math.PI) * 6; } /* les mains avancent l'une après l'autre sur la bordure */
    if (f.t >= P[P.length - 1][0]) { f.vx = f.vy = 0; f.y = 0; f.ground = true; f.plat = null; f.jumps = 1; f.adodge = 1; f.regrab = 3; free(f); }
  },
  win(f, dt) { f.vx *= Math.pow(.85, dt); }, salut(f, dt, c) { f.vx *= Math.pow(.85, dt); if (f.t >= 39 || c.G || c.x || f.buf.P > 0 || f.buf.K > 0 || f.buf.T > 0 || f.buf.D > 0 || f.buf.J > 0) free(f); }
};
ST.getupF = ST.getup; ST.win2 = ST.win3 = ST.win4 = ST.win; ST.salut2 = ST.salut3 = ST.salut4 = ST.salut;
function walk(f, v, dt) { f.vx = lerp(f.vx, v, 1 - Math.pow(v ? .84 : lerp(.76, .885, clamp((Math.abs(f.vx) - 2.6) / 2, 0, 1)), dt)); if (Math.abs(f.vx) < .05) f.vx = 0; edge(f); }
function edge(f) { const p = f.plat, l = p ? p.x - p.w : -G.stage.W, r = p ? p.x + p.w : G.stage.W, nx = f.x + f.vx; if (nx < l + 6 && f.vx < 0 && f.x >= l) f.vx = 0; if (nx > r - 6 && f.vx > 0 && f.x <= r) f.vx = 0; }
/* rattrapage : la main part vers la bordure juste avant que le corps ne passe trop bas */
function ledge(f) {
  if (f.noLedge > 0) { f.noLedge--; return; } const W = G.stage.W, s = Math.sign(f.x) || 1, d = f.x * s - W, y = f.y + f.vy * 7 - 14;
  if (f.vy < 0 && d > -2 && d + Math.max(0, f.vx * s) * 5 < 36 && y < -124 && f.y < -14 && f.y > -160 && f.regrab > 0 && f.cmd.y > -.6) {
    for (const o of G.f) if (o !== f && o.state === 'hang' && o.side === s) return;
    const k = n => Math.hypot(f.jx(n) - s * W, f.jy(n)), m = k('haR') <= k('haL') ? 'haR' : 'haL', pin = (x, y) => ({ w: 0, on: false, x: s * x, y });
    f.side = s; face(f, -s); f.inv = 30; f.regrab--; f.jumps = 1; f.adodge = 1; f.flip = 0; f.sw = null; f.hold = { main: m, haR: pin(W - (m === 'haR' ? 3 : 9), 3), haL: pin(W - (m === 'haR' ? 9 : 3), 3), anR: pin(W, 4.6), anL: pin(W, 4.6) }; f.hold[m].on = true; f.go('hang', 17, .85, .4);
  }
}
function startClimb(f) {
  const W = G.stage.W, s = f.side, H = f.hold, S = f.S.pose, fin = W - 28, K = [[0, f.x * s, f.y + HIP], [9, W + 17, -46], [16, W + 7, 3], [23, W - 12, 34], [31, fin, S.h]];
  f.path = K.map(([t, x, y], i) => { const a = K[i - 1], b = K[i + 1]; return [t, x * s, y, !a ? f.vx : b ? (b[1] - a[1]) / (b[0] - a[0]) * s : 0, !a ? f.vy : b ? (b[2] - a[2]) / (b[0] - a[0]) : 1]; });
  for (const [n, q] of [['anR', S.rf], ['anL', S.lf]]) H[n].x = s * Math.min(W - 5, fin - (q ? q[0] : 0)); H.anR.d = H.anL.d = 9; H.pied = (S.lf ? S.lf[0] : 0) > (S.rf ? S.rf[0] : 0) ? 'anL' : 'anR';
  H[H.pied].d = 12; for (const k in f.buf) f.buf[k] = 0; f.inv = 30; f.go('climb', 20, 1, .15);
}
function physics(f, dt) {
  if (f.rag) return; const s = f.state; if (s === 'hang' || s === 'climb' || s === 'grabbed') return; const W = G.stage.W;
  if (!f.ground) f.vy = Math.max(f.vy - GRAV * dt, -14);
  const oy = f.y; f.x += f.vx * dt; if (!f.ground) f.y += f.vy * dt; if (f.pass > 0) f.pass -= dt;
  if (f.ground) { const p = f.plat; if (p ? Math.abs(f.x - p.x) > p.w : Math.abs(f.x) > W) { f.ground = false; f.plat = null; f.vy = 0; f.jumps = Math.max(1, f.jumps); } }
  else if (f.vy <= 0 && !f.low) {
    if (Math.abs(f.x) <= W && oy >= -10 && f.y <= 0) land(f, 0, null);
    else if (!(f.pass > 0)) for (const p of G.stage.plats) if (Math.abs(f.x - p.x) <= p.w && oy >= p.y - 1 && f.y <= p.y && !(f.cmd.y < -.7 && s === 'air')) land(f, p.y, p);
  }
  if (!f.ground && f.y < -10 && Math.abs(f.x) < W + 12) { const e = Math.sign(f.x) || 1, g = W + 12 - Math.abs(f.x); f.x += e * (g > 40 ? g : Math.min(g, 2.4 * dt)); if (f.vx * e < 0) f.vx = 0; }
  if (f.x < -W - 340 || f.x > W + 340 || f.y < -400 - (f.low ? DROP : 0)) eject(f);
}
function land(f, y, p) { f.imp = -f.vy; f.sqv = Math.min(f.sqv, f.vy * .42); f.y = y; f.ground = true; f.plat = p; f.vy = 0; f.jumps = 1; f.adodge = 1; f.regrab = 3; }
ST.koair = () => {};
function eject(f) { if (f.out) return; f.out = true; f.alive = false; G.sound('eject', f); G.shake = 5; pop('Éjecté !', clamp(f.x, -G.stage.W - 200, G.stage.W + 200), Math.max(f.y + 60, -180), true); }

/* ───── impacts ───── */
const PARTS = { RH: [['haR', 9], ['elR', 6]], LH: [['haL', 9], ['elL', 6]], RE: [['elR', 12]], RF: [['toR', 9], ['anR', 10], ['knR', 6]], LF: [['toL', 9], ['anL', 10], ['knL', 6]], RK: [['knR', 13]], HD: [['head', 17]], BD: [['shR', 17], ['neck', 14]], GR: [['haR', 16], ['haL', 16]] };
const VOL = [['h', 'head', 'head', 14], ['b', 'neck', 'hip', 12], ['l', 'hpR', 'knR', 8], ['l', 'knR', 'anR', 8], ['l', 'hpL', 'knL', 8], ['l', 'knL', 'anL', 8]];
function segD(px, py, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, t = l ? clamp(((px - ax) * dx + (py - ay) * dy) / l, 0, 1) : 0; return Math.hypot(px - ax - dx * t, py - ay - dy * t); }
function touch(f, v, extra) {
  const m = f.move; let best = null;
  for (const b of m.b.split(',')) for (const [j, r] of PARTS[b]) {
    const x = f.jx(j), y = f.jy(j);
    for (const [z, a, c, vr] of VOL) {
      const p = r + vr + extra + (z === m.z ? 5 : 0) - segD(x, y, v.jx(a), v.jy(a), v.jx(c), v.jy(c));
      if (p > 0 && (!best || p + (z === m.z ? 30 : 0) > best.s)) best = { s: p + (z === m.z ? 30 : 0), z, x, y, a, b };
    }
  }
  return best;
}
function strike(f) {
  const m = f.move;
  for (const v of G.f) {
    if (v.team === f.team || !v.alive || v.out || f.hitList.includes(v)) continue;
    if (m.grab) { grab(f, v); continue; }
    const held = v.state === 'grabbed' && v.by && v.by !== f && v.by.vic === v && v.by.t > 8; if ((v.state === 'grabbed' && !held) || v.state === 'throw') continue;
    const dodging = v.state === 'dodge' && v.t < dodgeWin(v), h = touch(f, v, dodging ? 24 : 1); if (!h) continue;
    if (dodging && (v.dodgeInv.includes(m.z) || (v.anim === 'duck' && h.z !== 'l'))) {
      f.hitList.push(v); if (v.t <= 10 && !v.perfect) perfectDodge(v, f); continue;
    }
    if (dodging && !touch(f, v, 1)) continue;
    if (v.inv > 0) { f.hitList.push(v); continue; }
    /* laisse le geste finir sa course vers la zone visée */
    if (v.inv <= 0 && f.t < m.a[1] - 1 && true) { /* attend le vrai contact, sauf si le membre s'éloigne déjà */
      const g = strikeGap(f, v), late = f.pg !== null && g > f.pg - .15; f.pg = g; if (!f.pend) f.pend = f.t; if (f.t < f.pend + 4.5 && ((h.z !== m.z && v.ground && v.state !== 'guard') || (g > 1.5 && !late))) continue; }
    f.stick = { v, t: f.t, b: h.b }; f.hitList.push(v); const facing = Math.sign(f.x - v.x) === v.dir || Math.abs(f.x - v.x) < 12;
    if (v.state === 'guard' && facing) {
      if (v.guardT <= 8) { parry(v, f, h); continue; }
      const low = v.crouch > .5, z = m.z === 'l' ? 'l' : h.z; if (low ? !(m.oh || (z === 'h' && m.z === 'h' && m.oh)) : z !== 'l' || m.z !== 'l') { block(v, f, h); continue; }
    }
    f.contact = 2; applyHit(v, f, m, h.z, h.x, h.y, Math.abs(v.x - f.x) < 6 ? f.dir : Math.sign(v.x - f.x) === f.dir ? f.dir : f.dir, h.a);
  }
}
function perfectDodge(v, f) {
  v.perfect = true; v.stats.perfect++; v.counter = 70; v.boost = 34; v.inv = 10; slowmo(.26, 40, v); f.contact = 0;
  pop('Esquive parfaite', v.x, v.y + 172); G.sound('perfect', v);
}
function parry(v, f, h) {
  v.stats.parry++; v.counter = 60; v.lock = 0; v.grd = Math.min(100, v.grd + 30); v.parryCd = 0; v.guardFx = 14; f.contact = 0;
  f.dur = f.move && f.move.d > 11 ? 48 : 38; f.vx = -f.dir * 3; f.ground = f.ground && true; f.hopAir = false;
  if (f.ground) f.go('stun', 26, .7, .3); else { f.vx = -f.dir * 4; f.vy = 4; f.spinA = 0; f.spinV = -4; f.lay = true; f.stun = 30; f.go('launch', 14, .7, .6); }
  v.go('parry', 44); G.stop = 5; G.fx.push({ ring: 1, x: h.x, y: h.y, t: 0, life: 16, vx: 0, vy: 0, r: 10 }); pop('Parade', v.x, v.y + 172); G.sound('parry', v);
}
ST.parry = (f, dt) => { f.vx *= Math.pow(.8, dt); if (f.t > 4 && tryAct(f)) return; if (f.t >= 15) free(f); };
function block(v, f, h) {
  const m = f.move, d = m.d * f.power; f.contact = 1; v.grd -= d * 2.5; v.grdT = 45; v.lock = 7 + d * .7; v.vx = f.dir * (1.6 + d * .22); v.guardFx = 12; v.go('guard', 30, .8, .3); v.guardT = 99; v.kick = [[LEAN, -160], [ARCH, 120]]; v.sqv -= Math.min(2.4, d * .2);
  v.stats.block = (v.stats.block || 0) + 1; if (h.z === 'l') v.flash[h.a.includes('R') ? 'rl' : 'll'] = 8; else v.flash.ra = v.flash.la = 0;
  v.dmg[h.z] = Math.min(99, v.dmg[h.z] + d * .1); G.stop = 2; G.sound('block', v, d);
  if (v.grd <= 0) { v.grd = 60; v.dur = 58; v.go('stun', 20, .6, .4); pop('Garde brisée', v.x, v.y + 172); G.sound('break', v); }
}
function grab(f, v) {
  const dx = (v.x - f.x) * f.dir; if (dx < -6 || dx > 90 || Math.abs(v.y - f.y) > 24 || !v.ground || v.inv > 0) return;
  if (['launch', 'down', 'getup', 'getupF', 'roll', 'kip', 'grabbed', 'throw', 'climb', 'hang'].includes(v.state) || (v.state === 'dodge' && (v.anim === 'back' || v.anim === 'weave') && v.t < dodgeWin(v))) return;
  if (v.state === 'attack' && v.move.grab && v.t >= v.move.a[0]) return;
  f.hitList.push(v); f.thr = THROWS[f.throwId]; f.vic = v; v.by = f; f.contact = 2; f.go('throw', 24); face(v, -f.dir); v.spinA = 0; v.vx = v.vy = 0; v.gx = v.x - f.x - 52 * f.dir; v.go('grabbed', 16, .9, .25); v.buf.T = 0; v.ground = false; G.sound('grab', f);
}
function applyHit(v, f, m, z, x, y, dir, part) {
  const n = f.stale.filter(s => s === m.id).length; f.stale.push(m.id); if (f.stale.length > 5) f.stale.shift(); f.stats.hits++;
  /* 2 contre 2 : deux alliés qui touchent la même cible presque en même temps */
  const duo = v.duo && v.duo.f !== f && G.clock - v.duo.t < 30 && !m.thr; v.duo = duo ? null : { f, t: G.clock }; if (duo) { pop('Attaque à deux', v.x, v.y + 172); f.stats.duo = (f.stats.duo || 0) + 1; if (G.slow <= 0) slowmo(.45, 16, v); }
  v.combo++; v.comboT = 50; const cnt = f.counter > 0 && !m.thr, sc = Math.pow(.88, v.combo - 1) * (1 - .11 * n) * (cnt ? 1.45 : 1) * (f.ender ? 1.2 : 1) * (duo ? 1.35 : 1), d = m.d * .88 * f.power * sc * (v.frag || 1) * (f.force || 1);
  if (cnt) { f.counter = 0; f.boost = 0; pop('Contre !', f.x, f.y + 172); }
  v.dmg[z] = Math.min(100, v.dmg[z] + d * (z === 'l' ? 1.25 : 1));
  const w = v.weak, mul = (.46 + 1.42 * Math.pow(w, 1.35)) * (.55 + .45 * f.power) / v.S.wt * (cnt ? 1.12 : 1) * (duo ? 1.25 : 1) * (f.force ? .5 + .5 * Math.min(1, f.force) : 1); let kx = m.k[0], ky = m.k[1]; if (m.thr) kx = Math.abs(kx);
  kx = kx * mul * dir; let vy = ky * (.7 + .5 * mul);
  const p = z === 'h' ? 'h' : z === 'b' ? 'b' : (part || '').includes('R') || part === 'hpR' ? 'rl' : 'll'; v.flash[p] = 30;
  const st = f.stats, tick = k => st[k] = (st[k] || 0) + 1; if (m.thr) tick('thr'); else tick('z' + (m.b[1] === 'F' || m.b === 'RK' ? 'K' : m.b === 'HD' ? 'T' : 'P')); if (z === 'l') tick('leg'); if (m.air) tick('air'); if (cnt) tick('cnt'); if (f.ender) tick('c' + f.ender.n); if (f.S.m.RK.includes(m.id) || f.S.m.RP.includes(m.id)) tick('run');
  if (v.vic) v.vic = null; if (v.by && v.by.vic === v) { v.by.vic = null; v.y = Math.max(v.y, 0); } if (v.state === 'hang' || v.state === 'climb') { v.noLedge = 40; kx = dir * Math.max(5, Math.abs(kx)); }
  const mag = Math.hypot(kx, Math.max(0, vy)), front = v.dir !== dir, sg = front ? 1 : -1, imp = 60 + d * 34;
  const ko = v.dmg.h >= 100 || v.dmg.b >= 100, fly = ko || !v.ground || mag > 7.4 || ky >= 4 || m.kd || m.thr || ky < 0;
  v.pvx = v.vx; v.pvy = v.vy; v.hopAir = false; v.flip = 0; v.guardT = 99; v.lock = 0; v.chain = null;
  const kick = z === 'h' ? [[NOD, -imp * 2.5 * sg], [LEAN, -imp * 1.3 * sg], [TWIST, imp * 1.6 * sg], [RA + 2, -imp], [LA + 2, -imp]] : z === 'b' ? [[LEAN, imp * 1.1 * sg], [ARCH, imp * 1.6], [HX, -imp * .5 * sg], [RL + 2, -imp * .5], [LL + 2, -imp * .5]] : [[p === 'rl' ? RL : LL, -imp * 1.5 * sg], [p === 'rl' ? RL + 2 : LL + 2, -imp * 2.6 * sg], [LEAN, imp * .9]];
  v.vx = kx;
  if (fly) {
    if (ky < 0) vy = v.ground ? 4.4 : Math.min(-8, vy); else vy = Math.max(vy, v.ground ? 3.6 : 2.4); if (ko) { vy = Math.max(vy, 5.2); v.vx = kx = Math.sign(kx || dir) * Math.max(4.5, Math.abs(kx)); }
    v.vy = vy; v.ground = false; v.plat = null; if (!m.thr) v.spinA = ((v.cur[PITCH] + 540) % 360) - 180; v.lay = mag < 13; v.spinV = -sg * clamp(2.6 + mag * .42, 3, 11) * (z === 'l' ? 1.5 : 1); if (z === 'b' && v.lay) v.spinV *= .8;
    v.stun = 16 + mag * 1.7; v.go('launch', 13, .55, .8);
  } else { v.anim = (z === 'h' ? 'hurt' + (m.rt || 'H') : z === 'b' ? 'hurtB' : 'hurtL') + (d < 4.6 ? 0 : d < 9 ? 1 : 2); v.dur = 15 + d * 1.05 + v.dmg.h * .04; v.go('hurt', 21, .5, .4); }
  v.kick = kick; v.sqv -= Math.min(3.2, d * .2); f.sqv -= Math.min(1.2, d * .08); G.stop = ko ? 12 : Math.min(9, 2.4 + d * .48); v.jolt = Math.min(6, 1.2 + d * .36); G.punch = Math.max(G.punch || 0, Math.min(.055, d * .0042)); if (!m.thr) G.fx.push({ hit: 1, x: x + dir * 5, y, dir, t: 0, life: 9 + d * .5, vx: 0, vy: 0, r: 9 + Math.min(20, d * 1.7), a: rnd(0, 1) }); G.shake = Math.max(G.shake, Math.min(4.5, d * .22)); G.sound(z === 'l' ? 'hitl' : 'hit', v, d); dust(v.x, v.y, 1, dir);
  if (ko) { v.alive = false; v.lay = !m.thr; v.state = 'koair'; finish(v, 86); G.sound('ko', v); pop('K.O.', v.x, v.y + 176, true); }
  else if (fly && fatal(v)) { finish(v, 74); v.doom = true; G.sound('ko', v); }
}
/* ralenti du coup décisif ; en survie il reste bref pour ne pas casser le rythme */
const finish = (v, n) => { if (G.horde && v.team && !v.boss) { if (G.slow <= 0) slowmo(.5, 12, null); } else slowmo(.2, n, v); };
/* L'adversaire peut-il encore revenir ? Sinon : ralenti */
function fatal(v) {
  let { x, y, vx, vy } = v, j = 1; if (v.low) y -= DROP; const W = G.stage.W;
  for (let t = 0; t < 260; t++) {
    vy = Math.max(vy - GRAV, -14); if (t < v.stun) vx *= .988; else { const s = -Math.sign(x); vx = clamp(vx + s * .3, -Math.max(4.4, Math.abs(vx)), Math.max(4.4, Math.abs(vx))); if (j && vy < 0 && y < 30) { j = 0; vy = 10; vx = s * 4.2; } }
    const oy = y; x += vx; y += vy; const fl = t < v.stun ? -DROP : 0; if (Math.abs(x) <= W && oy >= -DROP - 10 && y <= fl) return false; const d = Math.abs(x) - W;
    if (t > v.stun && vy < 0 && d < 34 && d > -2 && y < -96 && y > -186) return false; if (d > 340 || y < -400) return true;
  }
  return false;
}
function separate() {
  const no = ['launch', 'down', 'getup', 'getupF', 'roll', 'kip', 'grabbed', 'throw', 'hang', 'climb', 'koair', 'ko'];
  for (let i = 0; i < G.f.length; i++) for (let j = i + 1; j < G.f.length; j++) {
    const a = G.f[i], b = G.f[j]; if (!a.alive || !b.alive || a.out || b.out || no.includes(a.state) || no.includes(b.state) || Math.abs(a.y - b.y) > 90) continue; if (a.team === b.team) { const d = b.x - a.x; if (['stand', 'guard', 'hurt'].includes(a.state) && ['stand', 'guard', 'hurt'].includes(b.state) && Math.abs(d) < 74) { const p = (74 - Math.abs(d)) * .07 * (d < 0 ? -1 : 1); if (a.ctrl === 'ai') shove(a, -p); if (b.ctrl === 'ai') shove(b, p); } continue; }
    const d = b.x - a.x, min = (a.state === 'attack' && a.move.grab) || (b.state === 'attack' && b.move.grab) ? 48 : 58; if (Math.abs(d) < min) { const p = (min - Math.abs(d)) * .16 * (d < 0 ? -1 : 1); shove(a, -p); shove(b, p); }
  }
}
/* une image réelle = 1/60 s */
function stepFx(dt) {
  for (const p of G.fx) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= .94; } G.fx = G.fx.filter(p => p.t < p.life);
  for (const p of G.pops) p.t++; G.pops = G.pops.filter(p => p.t < (p.big ? 80 : 52));
}
function stepWorld() {
  if (G.slow > 0) G.slow--; else { G.slowTo = 1; G.focus = null; }
  G.ts = lerp(G.ts, G.slowTo, G.slowTo < G.ts ? .5 : .09); if (G.ts > .985 && G.slowTo === 1) G.ts = 1;
  let dt = G.ts * G.tempo; if (G.stop > 0) { G.stop--; dt *= .08; } G.clock++; G.shake *= .86;
  for (const f of G.f) if (f.boost > 0) f.boost--;
  const held = []; for (const f of G.f) if (f.state === 'grabbed') held.push(f); else stepFighter(f, dt); for (const f of held) stepFighter(f, dt); separate(); contacts(dt); for (const f of G.f) if (f.jolt > 0) f.jolt *= G.stop > 0 ? .9 : .7; G.punch = (G.punch || 0) * .86;
  stepFx(dt);
  for (const f of G.f) for (const z in f.dmg) f.show[z] = lerp(f.show[z], f.dmg[z], .16);
}
