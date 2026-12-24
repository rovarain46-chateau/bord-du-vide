'use strict';
/* Commandes tactiles : taille, main, place libre */
const PAD = { P: [94, 14], K: [16, 24], T: [172, 20], G: [172, 98], D: [16, 104], J: [94, 92] };
function placePads() {
  const W = innerWidth, H = innerHeight, port = H > W, max = W * (port ? [.5, .56, .62][Opt.pad] || .56 : .4), s0 = [58, 70, 84][Opt.pad] ?? 70, k = Math.min(s0 / 70, max / 242), s = Math.round(70 * k), left = !!Opt.left, my = port ? Math.min(46, H * .05) : 0;
  const own = Opt.pads && Opt.pads[port ? 'p' : 'l']; /* une disposition par sens du téléphone */
  for (const b of $$('#pads button')) {
    const id = b.dataset.k, c = own && own[id], x = c ? c[0] * W : W - (PAD[id][0] + 35) * k, y = c ? c[1] * H : H - my - (PAD[id][1] + 35) * k, X = c || !left ? x : W - x;
    b.style.cssText = `width:${s}px;height:${s}px;left:${clamp(X, s / 2 + 4, W - s / 2 - 4) - s / 2}px;top:${clamp(y, s / 2 + 4, H - s / 2 - 4) - s / 2}px;font-size:${Math.round(clamp(16 * k, 13, 19))}px`;
  }
  const st = $('#stick'), q = Math.min(1, W / 380), bx = port ? 76 * q : 112; st.style.left = left ? 'auto' : 0; st.style.right = left ? 0 : 'auto'; $('#base').style.transform = `translate(${left ? W - bx : bx}px,${H - 104 - my}px)`;
}
const PadEdit = {
  on: false, cur: null,
  open() { this.on = true; document.body.classList.add('editing'); $('#hud').hidden = $('#padE').hidden = false; placePads(); },
  close() { this.on = false; document.body.classList.remove('editing'); $('#hud').hidden = Game.screen !== 'play'; $('#padE').hidden = true; Opt.save(); UI.drawSettings(); },
  side: () => innerHeight > innerWidth ? 'p' : 'l',
  reset() { Opt.pads = { ...Opt.pads, [this.side()]: null }; placePads(); },
  save() { const o = {}; for (const b of $$('#pads button')) { const r = b.getBoundingClientRect(); o[b.dataset.k] = [+((r.left + r.width / 2) / innerWidth).toFixed(4), +((r.top + r.height / 2) / innerHeight).toFixed(4)]; } Opt.pads = { ...Opt.pads, [this.side()]: o }; }
};
{
  const p = $('#pads');
  p.addEventListener('pointerdown', e => { if (!PadEdit.on) return; const b = e.target.closest('button'); if (!b) return; e.preventDefault(); e.stopPropagation(); const r = b.getBoundingClientRect(); PadEdit.cur = { b, id: e.pointerId, dx: e.clientX - r.left, dy: e.clientY - r.top }; try { b.setPointerCapture(e.pointerId); } catch (_) { } }, true);
  p.addEventListener('pointermove', e => { const c = PadEdit.cur; if (!c || e.pointerId !== c.id) return; const s = c.b.offsetWidth; c.b.style.left = clamp(e.clientX - c.dx, 4, innerWidth - s - 4) + 'px'; c.b.style.top = clamp(e.clientY - c.dy, 4, innerHeight - s - 4) + 'px'; }, true);
  for (const n of ['pointerup', 'pointercancel']) p.addEventListener(n, e => { if (PadEdit.cur && e.pointerId === PadEdit.cur.id) { PadEdit.cur = null; PadEdit.save(); } }, true);
  $('#padR').onclick = () => PadEdit.reset(); $('#padX').onclick = () => PadEdit.close();
}
