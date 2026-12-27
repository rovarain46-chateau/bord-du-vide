'use strict';
const COLORS = [['Noir', '#15181c'], ['Bleu', '#1f5fd0'], ['Rose', '#e5478f'], ['Violet', '#6d3fc0'], ['Vert', '#1f8a4c'], ['Orange', '#e0741a'], ['Rouge', '#c4211f'], ['Turquoise', '#0f8f97'], ['Brun', '#74452a'], ['Blanc', '#fbfbf7']];
const hex = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)], mixC = (a, b, k) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k)).join(',')})`;
const THEME = {
  falaise: { sky: ['#a9d6d8', '#f3ead2'], halo: '#e4e6d6', top: '#54636b', body: '#36434b', dark: '#273138', ink: '#1b2227' },
  toits: { sky: ['#f0a35e', '#fbe2b0'], halo: '#f8d6a0', top: '#7b4436', body: '#573029', dark: '#3f231f', ink: '#2b1712' },
  bambous: { sky: ['#cfdf9f', '#f2f3d6'], halo: '#e5ebc4', top: '#a8763f', body: '#7d532a', dark: '#5b3b1c', ink: '#26301a' }
};
const FONT = '"Barlow Condensed","Arial Narrow","Roboto Condensed",sans-serif';
const cam = { x: 0, y: 90, z: 1, on: false };
let cv, g, VW = 0, VH = 0, DPR = 1;
function initCanvas() { cv = document.getElementById('game'); g = cv.getContext('2d', { alpha: false }); const fit = () => { DPR = Math.min(2, devicePixelRatio || 1); VW = cv.clientWidth || innerWidth; VH = cv.clientHeight || innerHeight; cv.width = Math.round(VW * DPR); cv.height = Math.round(VH * DPR); }; new ResizeObserver(fit).observe(cv); fit(); }

/* zone de l'écran laissée libre par les menus */
const view = { l: 0, r: 0, t: 0, b: 0 };
function moveCam(snap) {
  let l = 1e9, r = -1e9, b = 1e9, t = -1e9; const W = G.stage.W; for (const f of G.f) if (!f.out) { const x = clamp(f.x, -W - 300, W + 300), y = Math.max(f.base, -260); l = Math.min(l, x); r = Math.max(r, x); b = Math.min(b, y); t = Math.max(t, y); }
  if (l > r) { l = r = 0; b = t = 0; } const w = Math.max(200, VW - view.l - view.r), h = Math.max(140, VH - view.t - view.b), foc = G.focus && G.slow > 0;
  let z = clamp(Math.min(w / (r - l + 330), h / (t - b + 285)), Math.min(w / (W * 2 + 700), h / 640), Math.max(.6, h / 325)); let x = (l + r) / 2, y = (b + t) / 2 + 82; if (foc) { z *= 1.16; x = lerp(x, G.focus.x, .35); y = lerp(y, G.focus.y + 80, .3); }
  const k = snap ? 1 : foc ? .1 : .07; cam.x = lerp(cam.x, x, k); cam.y = lerp(cam.y, y, k); cam.z = lerp(cam.z, z, k);
}
const H1 = [0, .5, .18, .72, .3, .9, .42, .66, .12, .8, .35, .6, .05];
function ridge(par, base, amp, step, col, seed) {
  g.fillStyle = col; const ox = -cam.x * par * cam.z, by = VH * .62 + cam.y * par * cam.z * .6 + base * VH; g.beginPath(); g.moveTo(-10, VH + 10); let px = 0, py = 0; const st = step * VH, i0 = Math.floor((-ox - VW / 2) / st) - 1;
  for (let i = i0; i <= i0 + Math.ceil(VW / st) + 3; i++) { const x = VW / 2 + ox + i * st, y = by - H1[(((i * 5 + seed) % 13) + 13) % 13] * amp * VH; if (i === i0) g.lineTo(x, y); else g.quadraticCurveTo(px + st * .25, py - (py - y) * .1, (px + x) / 2, (py + y) / 2); px = x; py = y; } g.lineTo(VW + 10, py); g.lineTo(VW + 10, VH + 10); g.fill();
}
function backdrop(id) {
  const T = THEME[id], s = g.createLinearGradient(0, 0, 0, VH); s.addColorStop(0, T.sky[0]); s.addColorStop(.85, T.sky[1]); g.fillStyle = s; g.fillRect(0, 0, VW, VH); const X = p => VW / 2 - cam.x * p * cam.z, Y = p => VH * .62 + cam.y * p * cam.z * .6;
  if (id === 'falaise') {
    g.fillStyle = '#fbf6e4'; g.beginPath(); g.arc(X(.02) + VW * .2, VH * .27, VH * .085, 0, 7); g.fill(); ridge(.05, .1, .34, .3, '#c3d8d0', 2); ridge(.1, .2, .3, .24, '#a5c4c0', 7); ridge(.17, .36, .26, .3, '#83a8a8', 4);
    g.fillStyle = 'rgba(243,234,210,.55)'; g.fillRect(0, VH * .8, VW, VH * .2);
  } else if (id === 'toits') {
    g.fillStyle = '#fdf0cf'; g.beginPath(); g.arc(X(.02) - VW * .16, Y(.02) - VH * .12, VH * .15, 0, 7); g.fill();
    for (const [p, c, b, w, w2] of [[.06, '#eab37a', .12, .15, '#f6cf98'], [.13, '#cf8357', .27, .19, '#efb27a']]) { const st = w * VH, i0 = Math.floor((cam.x * p * cam.z - VW / 2) / st) - 1; for (let i = i0; i < i0 + VW / st + 3; i++) { const q = H1[((i * 7 % 13) + 13) % 13], x = X(p) + i * st, y = Y(p) + b * VH - (.12 + q * .34) * VH; g.fillStyle = c; g.fillRect(x, y, st * .93, VH); if (q > .55) g.fillRect(x + st * .6, y - VH * .05, st * .1, VH * .06); g.fillStyle = w2; for (let k = 0; k < 3; k++) if (H1[((i + k * 3) % 13 + 13) % 13] > .3) g.fillRect(x + st * (.16 + k * .24), y + st * (.2 + .3 * (k % 2)), st * .1, st * .15); } }
  } else for (const [p, c, st, w] of [[.05, '#c2d392', .11, .012], [.11, '#a3bd6e', .17, .02], [.19, '#7f9f4d', .31, .032]]) {
    const s2 = st * VH, i0 = Math.floor((cam.x * p * cam.z - VW / 2) / s2) - 1; g.strokeStyle = c; g.lineCap = 'butt'; for (let i = i0; i < i0 + VW / s2 + 3; i++) { const q = H1[((i * 5 % 13) + 13) % 13], x = X(p) + (i + q * .6) * s2, sw = Math.sin(G.clock * .008 + i) * VH * .008; g.lineWidth = w * VH; g.beginPath(); g.moveTo(x, VH + 5); g.quadraticCurveTo(x, VH * .5, x + sw + (q - .5) * VH * .1, -5); g.stroke(); g.fillStyle = THEME.bambous.sky[1]; for (let k = 0; k < 4; k++) g.fillRect(x - w * VH * .5 + (q - .5) * VH * .02 * (3 - k), VH * (.12 + q * .1 + k * .24), w * VH, Math.max(1, VH * .003)); }
  }
}
function slab(x, y, w, h, T, main) {
  g.fillStyle = T.body; g.beginPath(); g.moveTo(x - w, y); g.lineTo(x + w, y); if (main) { g.lineTo(x + w - 6, y - 26); g.quadraticCurveTo(x + w * .72, y - h * .5, x + w * .3, y - h); g.lineTo(x - w * .34, y - h * .94); g.quadraticCurveTo(x - w * .76, y - h * .45, x - w + 6, y - 26); } else { g.lineTo(x + w - 5, y - h); g.lineTo(x - w + 5, y - h); } g.closePath(); g.fill();
  if (main) { g.save(); g.clip(); g.fillStyle = T.dark; g.beginPath(); g.moveTo(x - w, y - 30); g.quadraticCurveTo(x - w * .1, y - h * .55, x + w * .34, y - h - 5); g.lineTo(x - w, y - h - 5); g.fill(); g.restore(); }
  g.fillStyle = T.top; g.fillRect(x - w, y - (main ? 11 : 7), 2 * w, main ? 11 : 7);
}
/* membre continu, articulation arrondie ; from > 0 : commence plus loin que l'attache */
function limb(J, n, w, from = 0) {
  g.lineWidth = w; g.beginPath(); const a = J[n[0]], b = J[n[1]], c = J[n[2]]; g.moveTo(lerp(a.x, b.x, from), lerp(a.y, b.y, from));
  if (c) { const k = .24; g.lineTo(lerp(b.x, a.x, k), lerp(b.y, a.y, k)); g.quadraticCurveTo(b.x, b.y, lerp(b.x, c.x, k), lerp(b.y, c.y, k)); g.lineTo(c.x, c.y); if (n[3]) g.lineTo(J[n[3]].x, J[n[3]].y); } else g.lineTo(b.x, b.y); g.stroke();
}
/* arène de nuit, ouverte par le public pendant un live */
function nightSky() { g.fillStyle = 'rgba(14,22,58,.62)'; g.fillRect(0, 0, VW, VH); g.fillStyle = '#fdf3d0'; for (let i = 0; i < 40; i++) { const q = Math.sin(i * 91.7) * 4375.5, r = Math.sin(i * 47.3 + 2) * 9137.3, x = (q - Math.floor(q)) * VW, y = (r - Math.floor(r)) * VH * .5, s = 1 + (i % 3) * .7 + Math.sin(G.clock * .05 + i) * .5; g.fillRect(x, y, s, s); } }
/* halo d'un combattant porté par le public */
function aura(f) { const k = Math.min(1, f.aura / 30), h = f.hipY + 14; for (let i = 0; i < 3; i++) { const u = (G.clock * .022 + i / 3) % 1; g.strokeStyle = `rgba(255,210,63,${(.75 * (1 - u) * k).toFixed(3)})`; g.lineWidth = 5 * (1 - u) + 1; g.beginPath(); g.ellipse(f.x, h, 34 + 34 * u, 62 + 30 * u, 0, 0, 7); g.stroke(); } }
function drawFighter(f, T) {
  const J = f.J, c = hex(f.color), lum = (c[0] * 2 + c[1] * 5 + c[2]) / 8, far = lum < 60 ? [122, 128, 134] : lum > 200 ? [150, 152, 150] : [c[0] * .55, c[1] * .55, c[2] * .55], hot = c[0] > 180 && c[1] < 70 && c[2] < 70 ? [255, 240, 225] : [240, 28, 28];
  const red = k => { const v = f.flash[k]; return v > 0 ? (.62 + .38 * Math.cos((30 - v) * .62)) * Math.min(1, v / 12 + .2) : 0; }, col = (z, k) => { const s = clamp((3 - z) / 26, 0, .62), b = c.map((v, i) => v + (far[i] - v) * s); return mixC(b, hot, k); };
  g.save(); g.translate(f.x + (f.jolt > .3 ? Math.sin(G.clock * 2.6) * f.jolt : 0), f.hipY); g.lineCap = g.lineJoin = 'round'; skinBack(f);
  const L = [[J.elR.z * .6 + J.haR.z * .4 + .1, ['shR', 'elR', 'haR'], 8.4, 'ra', 1], [J.elL.z * .6 + J.haL.z * .4, ['shL', 'elL', 'haL'], 8.4, 'la', 1], [J.knR.z * .6 + J.anR.z * .4 + .1, ['hpR', 'knR', 'anR', 'toR'], 9.6, 'rl'], [J.knL.z * .6 + J.anL.z * .4, ['hpL', 'knL', 'anL', 'toL'], 9.6, 'll'], [0, null]];
  L.sort((a, b) => a[0] - b[0]);
  for (const [z, n, w, k, arm] of L) {
    if (!n) {
      /* buste relié au bassin, aux hanches et aux épaules */
      const H = J.hip, C = J.chest, N = J.neck; g.strokeStyle = col(3, red('b')); g.lineWidth = 11.5; g.beginPath(); g.moveTo(H.x, H.y); g.quadraticCurveTo(C.x * 2 - (H.x + N.x) / 2, C.y * 2 - (H.y + N.y) / 2, N.x, N.y); g.stroke();
      const bx = lerp(N.x, C.x, .3), by = lerp(N.y, C.y, .3); g.lineWidth = 8.6; g.beginPath(); g.moveTo(J.shL.x, J.shL.y); g.quadraticCurveTo(bx, by, J.shR.x, J.shR.y); g.moveTo(J.hpL.x, J.hpL.y); g.lineTo(H.x, H.y); g.lineTo(J.hpR.x, J.hpR.y); g.stroke();
      g.strokeStyle = g.fillStyle = col(3, red('h')); limb(J, ['neck', 'head'], 8); g.beginPath(); g.arc(J.head.x, J.head.y, LEN.head, 0, 7); g.fill(); skinFront(f); continue;
    }
    const near = z > 0; if (near) { g.strokeStyle = T.halo; g.lineCap = 'butt'; limb(J, n.slice(0, 3), w + 2.6, arm ? .42 : .5); g.lineCap = 'round'; if (arm) { g.fillStyle = T.halo; g.beginPath(); g.arc(J[n[2]].x, J[n[2]].y, 7.4, 0, 7); g.fill(); } }
    const r = arm && f.guardFx > 0 ? 0 : red(k); g.strokeStyle = g.fillStyle = col(z, r); if (arm && f.guardFx > 0) g.strokeStyle = g.fillStyle = mixC(c, [255, 255, 255], .75 * f.guardFx / 14 * (lum > 200 ? -.6 : 1)); limb(J, n, w); if (arm) { g.beginPath(); g.arc(J[n[2]].x, J[n[2]].y, 5.9, 0, 7); g.fill(); skinHand(f, J[n[1]], J[n[2]], near); }
  }
  g.restore();
}
/* éclat au point de contact : traits courts qui s'ouvrent dans le sens du coup */
function spark(p, k) {
  const u = 1 - k, e = 1 - k * k; g.save(); g.translate(p.x, p.y); g.strokeStyle = g.fillStyle = '#fff'; g.lineCap = 'round';
  if (u < .4) { g.globalAlpha = 1 - u * 1.6; g.beginPath(); g.arc(0, 0, p.r * (.45 + u), 0, 7); g.fill(); g.globalAlpha = 1; }
  for (let i = 0; i < 7; i++) { const a = (i / 7 + p.a * .14) * Math.PI * 2, c = Math.cos(a) * p.dir, L = p.r * (1 + .9 * Math.max(0, c)) * (i % 2 ? .75 : 1.1), x = Math.cos(a), y = Math.sin(a), r0 = p.r * .5 + L * e * 1.2, r1 = p.r * .5 + L * (.35 + e * 1.35); g.lineWidth = Math.max(.1, 3.6 * k); g.beginPath(); g.moveTo(x * r0, y * r0); g.lineTo(x * r1, y * r1); g.stroke(); }
  g.restore();
}
function render(hud) {
  g.setTransform(DPR, 0, 0, DPR, 0, 0); const id = Object.keys(STAGES).find(k => STAGES[k] === G.stage), T = THEME[id]; backdrop(id); if (Live.night && Live.air) nightSky();
  const sk = Opt.shake ? 1 : 0, sx = Math.sin(G.clock * 2.1) * G.shake * .55 * sk, sy = Math.cos(G.clock * 2.7) * G.shake * .45 * sk, cx = view.l + (VW - view.l - view.r) / 2, cy = view.t + (VH - view.t - view.b) * .54;
  g.save(); g.translate(cx + sx, cy + sy); const zz = cam.z * (1 + (G.punch || 0) * sk); g.scale(zz, -zz); g.translate(-cam.x, -cam.y); const W = G.stage.W;
  slab(0, 0, W, 190, T, true); for (const p of G.stage.plats) slab(p.x, p.y, p.w, 13, T);
  g.fillStyle = 'rgba(20,20,20,.2)'; for (const f of G.f) if (!f.out) { const gy = groundY(f.x, f.base + 4); if (gy > -1e8) { const k = clamp(1 - (f.base - gy) / 260, .25, 1); g.beginPath(); g.ellipse(f.x, gy - 3, 31 * k, 3.4 * k, 0, 0, 7); g.fill(); } }
  for (const f of [...G.f].sort((a, b) => (a.state === 'throw') - (b.state === 'throw') || (a.ctrl !== 'ai') - (b.ctrl !== 'ai') || a.atk * 0)) if (!f.out) { if (f.aura > 0) aura(f); drawFighter(f, T); }
  for (const p of G.fx) { const k = 1 - p.t / p.life; if (p.c) { g.save(); g.translate(p.x, p.y); g.rotate(p.a + p.t * .16); g.globalAlpha = Math.min(1, k * 3); g.fillStyle = p.c; g.fillRect(-4, -4 * Math.cos(p.t * .22 + p.a), 8, 8 * Math.cos(p.t * .22 + p.a)); g.restore(); } else if (p.hit) spark(p, k); else if (p.ring) { g.strokeStyle = `rgba(255,255,255,${k})`; g.lineWidth = 3 * k + .5; g.beginPath(); g.arc(p.x, p.y, 10 + 30 * (1 - k), 0, 7); g.stroke(); } else { g.fillStyle = `rgba(255,255,255,${k * .5})`; g.beginPath(); g.arc(p.x, p.y, p.r * (1.6 - k * .6), 0, 7); g.fill(); } }
  g.restore();
  const SX = x => cx + (x - cam.x) * cam.z, SY = y => cy - (y - cam.y) * cam.z; g.textAlign = 'center'; g.lineJoin = 'round';
  if (hud) for (const f of G.f) if (Game.cup && !f.out && f.alive || f.ctrl !== 'ai' && !f.out && f.alive || (f.ctrl === 'ai' && G.f.length > 2 && f.team === 0 && !f.out && f.alive)) { const x = clamp(SX(f.x), 24, VW - 24), y = clamp(SY(f.hipY + 104), 96, VH - 20); g.font = `700 14px ${FONT}`; g.fillStyle = T.ink; g.fillText(f.name, x, y); g.beginPath(); g.moveTo(x - 5, y + 4); g.lineTo(x + 5, y + 4); g.lineTo(x, y + 10); g.fill(); }
  if (hud) for (const p of G.pops) if (!p.big) { const a = Math.min(1, (52 - p.t) / 14), s = 1 + .25 * Math.max(0, 1 - p.t / 6); g.globalAlpha = a; g.font = `italic 800 ${22 * s}px ${FONT}`; const x = clamp(SX(p.x), 80, VW - 80), y = Math.max(108, SY(p.y) - p.t * .25); g.strokeStyle = T.halo; g.lineWidth = 5; g.strokeText(p.txt, x, y); g.fillStyle = T.ink; g.fillText(p.txt, x, y); g.globalAlpha = 1; }
  if (hud && G.horde) for (const f of G.f) if (f.team && f.alive && !f.out) { const w = f.boss ? 66 : 38, x = SX(f.x), y = SY(f.hipY + 100), k = Math.max(f.show.h, f.show.b) / 100; g.fillStyle = 'rgba(20,24,28,.8)'; g.fillRect(x - w / 2 - 1.5, y - 1.5, w + 3, 7); g.fillStyle = ramp(k * 100); g.fillRect(x - w / 2, y, w * (1 - k), 4); if (f.boss) { g.font = `700 14px ${FONT}`; g.fillStyle = T.ink; g.fillText('Chef', x, y - 6); } }
  if (hud && Game.cfg.mode !== 'lecon') drawHud(T);
}
const ramp = p => p < 40 ? mixC([244, 244, 238], [255, 214, 74], p / 40) : p < 75 ? mixC([255, 214, 74], [250, 128, 34], (p - 40) / 35) : mixC([250, 128, 34], [226, 28, 30], (p - 75) / 25);
function drawHud(T) {
  const HY = Live.air && VH > VW ? Math.round(VH * .1) : 10; /* en direct, le haut de l'écran est pris par TikTok */
  const pl = G.f.filter(f => f.team === 0), teams = G.horde ? [pl.filter((_, i) => i < 2), pl.filter((_, i) => i > 1).reverse()] : [pl, G.f.filter(f => f.team === 1)], two = teams[0].length > 1, small = VW < 900,  gap = 8, mid = small ? 64 : 120, pw = Math.min(two ? 218 : 330, (VW - 20 - mid) / (two ? 4 : 2) - (two ? 6 : 0)), ph = 74, tiny = pw < 165;
  teams.forEach((tm, ti) => tm.forEach((f, i) => {
    const x = ti ? VW - 10 - (i + 1) * pw - i * gap : 10 + i * (pw + gap), y = HY; g.globalAlpha = f.alive && !f.out ? 1 : .5; g.fillStyle = 'rgba(20,24,28,.88)'; g.beginPath(); g.roundRect(x, y, pw, ph, 5); g.fill();
    const flip = ti === 1, X = (a, w = 0) => flip ? x + pw - a - w : x + a, s = f.show; g.fillStyle = f.color; g.fillRect(X(0, 5), y + 8, 5, ph - 16); if (f.color === '#15181c') { g.strokeStyle = '#8b9299'; g.lineWidth = 1; g.strokeRect(X(0, 5) + .5, y + 8.5, 4, ph - 17); }
    /* silhouette : tête, corps, jambes */
    const bx = X(tiny ? 19 : 28), blink = k => f.flash[k] > 0 && Math.cos((30 - f.flash[k]) * .62) > 0; g.lineCap = 'round'; g.fillStyle = blink('h') ? '#fff' : ramp(s.h); g.beginPath(); g.arc(bx, y + 17, 7, 0, 7); g.fill();
    g.strokeStyle = blink('b') ? '#fff' : ramp(s.b); g.lineWidth = 9; g.beginPath(); g.moveTo(bx, y + 31); g.lineTo(bx, y + 41); g.stroke(); g.lineWidth = 3.5; g.beginPath(); g.moveTo(bx - 9, y + 42); g.lineTo(bx - 6, y + 29); g.lineTo(bx + 6, y + 29); g.lineTo(bx + 9, y + 42); g.stroke();
    g.strokeStyle = blink('rl') || blink('ll') ? '#fff' : ramp(s.l); g.lineWidth = 5; g.beginPath(); g.moveTo(bx - 3, y + 48); g.lineTo(bx - 5, y + 64); g.moveTo(bx + 3, y + 48); g.lineTo(bx + 5, y + 64); g.stroke();
    const lx = tiny ? 33 : 48, bw = pw - lx - (tiny ? 6 : 10); g.textBaseline = 'alphabetic'; g.font = `700 ${tiny ? 13 : 15}px ${FONT}`; g.fillStyle = '#fff'; g.textAlign = flip ? 'right' : 'left'; const tx = X(lx); g.fillText(tiny ? f.name : `${f.name}, ${f.S.n.toLowerCase()}`, tx, y + 16);
    const lab = tiny ? 0 : 42, num = 34; [['h', 'Tête'], ['b', 'Corps'], ['l', 'Jambes']].forEach(([k, n], q) => { const yy = y + 22 + q * 13, w = bw - lab - num; g.font = `600 13px ${FONT}`; g.fillStyle = '#d5d9dc'; if (lab) { g.textAlign = flip ? 'right' : 'left'; g.fillText(n, X(lx), yy + 9); } g.fillStyle = '#434b52'; g.fillRect(X(lx + lab, w), yy + 2, w, 6); g.fillStyle = ramp(s[k]); const fw = w * Math.min(1, s[k] / 100); g.fillRect(X(lx + lab, fw), yy + 2, fw, 6); g.textAlign = flip ? 'left' : 'right'; g.fillStyle = '#fff'; g.fillText(Math.round(s[k]) + ' %', X(lx + bw), yy + 9); });
    const sw = bw; g.fillStyle = '#434b52'; g.fillRect(X(lx, sw), y + 64, sw, 4); g.fillStyle = f.grd < 35 ? '#e8442f' : '#6fd0c8'; g.fillRect(X(lx, sw * Math.max(0, f.grd) / 100), y + 64, sw * Math.max(0, f.grd) / 100, 4); g.globalAlpha = 1;
    if (i === 0 && !G.horde) for (let k = 0; k < Game.need; k++) { const px = X(12 + k * 16); g.beginPath(); g.arc(px, y + ph + 11, 5, 0, 7); g.fillStyle = k < Game.score[ti] ? T.ink : 'rgba(255,255,255,.55)'; g.fill(); }
  })); g.textAlign = 'center';
  if (G.horde && !(VH < 480 && UI.msgT > 0)) { const left = Net.role === 'guest' ? Survie.seen || 0 : Survie.foesLeft(); g.lineJoin = 'round'; g.strokeStyle = T.halo; g.lineWidth = 5; g.fillStyle = T.ink; const low = VW < 520 ? 24 : 0; for (const [t, y, s] of [['Vague ' + Math.max(1, Survie.wave), 88, 26], [(left > 1 ? left + ' restants' : left ? 'Le dernier' : 'Souffle un peu') + (Survie.lives > 0 ? ` · ${Survie.lives} ${Survie.lives > 1 ? 'vies' : 'vie'}` : ''), 107, 16]]) { g.font = `italic 800 ${s}px ${FONT}`; g.strokeText(t, VW / 2, y + low); g.fillText(t, VW / 2, y + low); } }
}
