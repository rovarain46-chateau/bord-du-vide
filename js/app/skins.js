'use strict';
/* Tenues : dessinées par-dessus le squelette, elles suivent la tête, le bassin et les mains. Purement visuel, aucun effet sur le combat. */
const SKINS = ['Sans tenue', 'Bandeau', 'Ceinture', 'Gants', 'Écharpe', 'Chapeau de paille', 'Cornes', 'Couronne', 'Regard', 'Crête'];
const ACCENT = { '#15181c': '#d8342b', '#1f5fd0': '#f2c230', '#e5478f': '#fbf3df', '#6d3fc0': '#f2c230', '#1f8a4c': '#fbf3df', '#e0741a': '#2a1c14', '#c4211f': '#f2c230', '#0f8f97': '#fbf3df', '#74452a': '#f2c230', '#fbfbf7': '#c4211f' };
const skinId = v => Number.isInteger(v) && v >= 0 && v < SKINS.length ? v : 0;
const accent = f => ACCENT[f.color] || '#f2c230';
/* rubans : petites cordes qui traînent derrière le corps. x, y dans le monde ; b = côté arrière */
function ribbon(f, k, x, y, b, n, len) {
  const all = f.rope || (f.rope = {}); let r = all[k];
  if (!r || Math.hypot(r.p[0].x - x, r.p[0].y - y) > 140) { r = all[k] = { c: G.clock, p: [] }; for (let i = 0; i < n; i++) { const q = i * len; r.p.push({ x: x + b * q * .8, y: y - q * .6, ox: x + b * q * .8, oy: y - q * .6 }); } }
  const st = clamp(G.clock - r.c, 0, 3); r.c = G.clock; const p = r.p;
  if (st > 0) for (let i = 1; i < n; i++) { const a = p[i], vx = (a.x - a.ox) * .9, vy = (a.y - a.oy) * .9; a.ox = a.x; a.oy = a.y; a.x += vx + (b * .16 + Math.sin(G.clock * .13 + i * .9 + k) * .14) * st; a.y += vy - .3 * st; }
  p[0].x = p[0].ox = x; p[0].y = p[0].oy = y;
  for (let j = 0; j < 4; j++) for (let i = 1; i < n; i++) { const a = p[i - 1], c = p[i], dx = c.x - a.x, dy = c.y - a.y, D = Math.hypot(dx, dy) || 1, q = (D - len) / D; if (i === 1) { c.x -= dx * q; c.y -= dy * q; } else { a.x += dx * q * .5; a.y += dy * q * .5; c.x -= dx * q * .5; c.y -= dy * q * .5; } }
  const gy = groundY(x, y) + 2; if (gy > -1e8) for (const a of p) if (a.y < gy) a.y = gy;
  return p;
}
function drawRibbon(f, p, w, col) {
  g.strokeStyle = col; g.lineCap = g.lineJoin = 'round'; const ox = f.x, oy = f.hipY;
  for (let i = 1; i < p.length; i++) { g.lineWidth = w * (1 - .35 * i / p.length); g.beginPath(); g.moveTo(p[i - 1].x - ox, p[i - 1].y - oy); g.lineTo(p[i].x - ox, p[i].y - oy); g.stroke(); }
}
/* repère de la tête : x vers l'avant, y vers le haut du crâne */
function headFrame(f) {
  const J = f.J, dx = J.head.x - J.neck.x, dy = J.head.y - J.neck.y, D = Math.hypot(dx, dy) || 1, ux = dx / D, uy = dy / D, c = Math.cos(f.cur[YAW] * D2R), k = f.dir * (Math.abs(c) < .3 ? .3 * (Math.sign(c) || 1) : c);
  return { ux, uy, fx: uy * k, fy: -ux * k, x: J.head.x, y: J.head.y, b: -Math.sign(k) || -1 };
}
/* derrière le corps */
function skinBack(f) {
  const s = f.skin, a = accent(f); if (!s) return;
  if (s === 1 || s === 4) {
    const h = headFrame(f), J = f.J;
    if (s === 1) { const x = f.x + h.x - h.fx * 13 + h.ux * 3, y = f.hipY + h.y - h.fy * 13 + h.uy * 3; drawRibbon(f, ribbon(f, 1, x, y, h.b, 6, 6.5), 4.6, a); drawRibbon(f, ribbon(f, 2, x, y - 1, h.b, 5, 5.5), 4, a); }
    else drawRibbon(f, ribbon(f, 3, f.x + J.neck.x + h.b * 5, f.hipY + J.neck.y + 2, h.b, 8, 8), 8, a);
  }
}
/* sur le buste et la tête */
function skinFront(f, body) {
  const s = f.skin, a = accent(f), J = f.J; if (!s || s === 3) return; g.lineCap = g.lineJoin = 'round';
  if (s === 2) { /* ceinture nouée devant */
    const dx = J.chest.x - J.hip.x, dy = J.chest.y - J.hip.y, D = Math.hypot(dx, dy) || 1, ux = dx / D, uy = dy / D, x = J.hip.x + ux * 7, y = J.hip.y + uy * 7, h = headFrame(f), kx = x - h.b * 5 * Math.abs(uy), ky = y - 5 * -h.b * ux * -1;
    drawRibbon(f, ribbon(f, 4, f.x + kx, f.hipY + ky, -h.b * .3, 4, 6), 4.4, a); drawRibbon(f, ribbon(f, 5, f.x + kx, f.hipY + ky, h.b * .3, 4, 5), 4, a);
    g.strokeStyle = a; g.lineCap = 'butt'; g.lineWidth = 6; g.beginPath(); g.moveTo(x - uy * 6.6, y + ux * 6.6); g.lineTo(x + uy * 6.6, y - ux * 6.6); g.stroke(); g.fillStyle = a; g.beginPath(); g.arc(kx, ky, 3.6, 0, 7); g.fill(); return;
  }
  if (s === 4) { const N = J.neck, H = J.head, q = .28; g.strokeStyle = a; g.lineWidth = 9; const x = lerp(N.x, H.x, q), y = lerp(N.y, H.y, q), dx = H.x - N.x, dy = H.y - N.y, D = Math.hypot(dx, dy) || 1; g.beginPath(); g.moveTo(x - dy / D * 5, y + dx / D * 5); g.lineTo(x + dy / D * 5, y - dx / D * 5); g.stroke(); return; }
  const h = headFrame(f), R = LEN.head; g.save(); g.transform(h.fx, h.fy, h.ux, h.uy, h.x, h.y);
  if (s === 1) { g.beginPath(); g.arc(0, 0, R + .4, 0, 7); g.clip(); g.fillStyle = a; g.beginPath(); g.moveTo(-16, 1); g.quadraticCurveTo(0, 4, 16, 3); g.lineTo(16, 9); g.quadraticCurveTo(0, 10, -16, 6.5); g.fill(); }
  else if (s === 5) { g.fillStyle = '#d9b25c'; g.beginPath(); g.moveTo(-25, 3); g.quadraticCurveTo(-9, 12, 0, 22); g.quadraticCurveTo(9, 12, 25, 3); g.quadraticCurveTo(0, 9, -25, 3); g.fill(); g.strokeStyle = '#a87f34'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(-25, 3); g.quadraticCurveTo(0, 9, 25, 3); g.moveTo(0, 21); g.lineTo(-11, 7); g.moveTo(0, 21); g.lineTo(11, 7); g.moveTo(0, 21); g.lineTo(0, 7); g.stroke(); }
  else if (s === 6) { g.fillStyle = a; for (const [x, k] of [[-6, -1], [7, 1]]) { g.beginPath(); g.moveTo(x - k * 4.5, 9.5); g.quadraticCurveTo(x + k * 5, 15, x + k * 5, 25); g.quadraticCurveTo(x + k * 11, 16, x + k * 4.5, 9.5); g.fill(); } }
  else if (s === 7) { g.fillStyle = '#f2c230'; g.beginPath(); g.moveTo(-11.5, 8); g.lineTo(-13.5, 21); g.lineTo(-6, 15.5); g.lineTo(0, 24); g.lineTo(6, 15.5); g.lineTo(13.5, 21); g.lineTo(11.5, 8); g.quadraticCurveTo(0, 12, -11.5, 8); g.fill(); g.fillStyle = '#c4211f'; g.beginPath(); g.arc(0, 13.6, 2.1, 0, 7); g.fill(); }
  else if (s === 8) { g.fillStyle = a; g.beginPath(); g.moveTo(1, 4); g.lineTo(13, 6.5); g.quadraticCurveTo(13.5, 2, 9, .5); g.quadraticCurveTo(4, .5, 1, 4); g.fill(); }
  else if (s === 9) { g.fillStyle = a; g.beginPath(); g.moveTo(11, 8); g.quadraticCurveTo(13, 17, 7, 24); g.quadraticCurveTo(4, 20, 1, 26); g.quadraticCurveTo(-3, 20, -7, 24); g.quadraticCurveTo(-9, 17, -15, 17); g.quadraticCurveTo(-14, 11, -18, 6); g.quadraticCurveTo(-13, 4, -13.5, -2); g.quadraticCurveTo(-8, 14, 11, 8); g.fill(); }
  g.restore();
}
/* gant posé sur la main au moment où le bras est dessiné, pour rester à la bonne profondeur */
function skinHand(f, el, ha, near) {
  if (f.skin !== 3) return; const dx = ha.x - el.x, dy = ha.y - el.y, D = Math.hypot(dx, dy) || 1, ux = dx / D, uy = dy / D, c = hex(accent(f)); g.fillStyle = g.strokeStyle = near ? accent(f) : mixC(c, [70, 74, 78], .3);
  g.beginPath(); g.arc(ha.x + ux * 1.5, ha.y + uy * 1.5, 8.6, 0, 7); g.fill(); g.lineCap = 'butt'; g.lineWidth = 10.5; g.beginPath(); g.moveTo(ha.x - ux * 10, ha.y - uy * 10); g.lineTo(ha.x - ux * 4, ha.y - uy * 4); g.stroke(); g.lineCap = 'round';
}
