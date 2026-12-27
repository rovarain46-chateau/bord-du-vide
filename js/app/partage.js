'use strict';
/* Ralenti du dernier K.O., clip vidéo vertical et image à partager */
const LINK = 'https://rovarain46-chateau.github.io/bord-du-vide/', NJ = JN.length;
const Replay = {
  buf: [], last: null, on: null, ghosts: [], snds: [], N: 420,
  clear() { this.buf = []; this.snds = []; },
  sound(k, d) { if (Game.playing) this.snds.push([k, d]); },
  /* une image du combat : squelettes, effets et sons, rien d'autre */
  rec() {
    const f = G.f.map(f => { const j = new Float32Array(NJ * 3); JN.forEach((n, i) => { const J = f.J[n]; j[i * 3] = J.x; j[i * 3 + 1] = J.y; j[i * 3 + 2] = J.z || 0; }); return { j, x: f.x, hipY: f.hipY, base: f.base, dir: f.dir, yaw: f.cur[YAW], out: f.out, alive: f.alive, jolt: f.jolt || 0, guardFx: f.guardFx, aura: f.aura || 0, flash: { ...f.flash }, state: f.state === 'throw' ? 'throw' : '', color: f.color, skin: f.skin, name: f.name, team: f.team }; });
    this.buf.push({ f, fx: G.fx.map(p => ({ ...p })), shake: G.shake, punch: G.punch || 0, clock: G.clock, s: this.snds, stage: G.stage }); this.snds = []; if (this.buf.length > this.N) this.buf.shift();
  },
  keep() { if (this.buf.length > 60) this.last = this.buf.slice(); },
  /* remet une image gardée dans le moteur le temps de la dessiner */
  paint(i, c, snap) {
    const s = this.last[clamp(i, 0, this.last.length - 1)], K = ['f', 'fx', 'stage', 'clock', 'shake', 'punch', 'focus', 'slow', 'horde'], o = K.map(k => G[k]), c0 = { x: cam.x, y: cam.y, z: cam.z };
    G.f = s.f.map((q, n) => { const h = this.ghosts[n] || (this.ghosts[n] = { J: newJoints(), cur: new Float32Array(NP) }); Object.assign(h, q); h.cur[YAW] = q.yaw; h.ctrl = 'ai'; h.atk = 0; JN.forEach((m, k) => { const J = h.J[m]; J.x = q.j[k * 3]; J.y = q.j[k * 3 + 1]; J.z = q.j[k * 3 + 2]; }); return h; });
    G.fx = s.fx; G.stage = s.stage; G.clock = s.clock; G.shake = s.shake; G.punch = s.punch; G.focus = G.horde = null; G.slow = 0; Object.assign(cam, c);
    try { moveCam(snap); c.x = cam.x; c.y = cam.y; c.z = cam.z; render(false); } finally { K.forEach((k, n) => G[k] = o[n]); Object.assign(cam, c0); }
    return s;
  },
  play(then) { if (!this.last) return then(); this.ghosts = []; this.on = { i: Math.max(0, this.last.length - 340), c: { x: 0, y: 90, z: 1 }, first: true, then }; },
  step() { const o = this.on; if (++o.i >= this.last.length) { this.on = null; o.then(); } },
  show() { const o = this.on; this.paint(o.i, o.c, o.first); o.first = false; }
};
/* dessine avec le moteur du jeu dans une autre toile */
function onCanvas(ctx, w, h, v, fn) {
  const o = [g, VW, VH, DPR], q = { ...view }; g = ctx; VW = w; VH = h; DPR = 1; Object.assign(view, { l: 0, r: 0, t: 0, b: 0 }, v);
  try { fn(); } finally { [g, VW, VH, DPR] = o; Object.assign(view, q); }
}
const Share = {
  d: null, busy: false,
  /* d : { t titre, s sous-titre, who { name, style, color, skin }, lines [] } */
  open(d) { this.d = d; this.blob = null; this.box(); $('#share').hidden = false; this.image(); },
  close() { if (this.busy) this.stop = true; $('#share').hidden = true; if (this.url) URL.revokeObjectURL(this.url); this.url = null; },
  text() { return `${this.d.t}${this.d.s ? ', ' + this.d.s : ''}. Bord du vide, à jouer gratuitement : ${LINK} #stickman #jeumobile #tiktoklive`; },
  box() { const c = !!(Replay.last && window.MediaRecorder && HTMLCanvasElement.prototype.captureStream); $('#shClip').hidden = !c; $('#shT').textContent = this.text(); $('#shN').textContent = ''; },
  put(blob, name) { this.blob = blob; this.name = name; if (this.url) URL.revokeObjectURL(this.url); this.url = URL.createObjectURL(blob); const v = blob.type.startsWith('video'); $('#shV').innerHTML = v ? `<video src="${this.url}" controls loop playsinline autoplay muted></video>` : `<img alt="Image à partager" src="${this.url}">`; $('#shGo').textContent = this.can() ? 'Partager' : 'Enregistrer'; $('#shGo').disabled = false; },
  can() { if (window.Appli) return !!Appli.partager; try { return !!(this.blob && navigator.canShare && navigator.canShare({ files: [new File([this.blob], this.name, { type: this.blob.type })] })); } catch (e) { return false; } },
  async image() {
    const d = this.d, W = 1080, H = 1920, c = document.createElement('canvas'), x = c.getContext('2d'), F = (s, w = 'italic 800') => { x.font = `${w} ${s}px ${FONT}`; }; c.width = W; c.height = H; $('#shGo').disabled = true; try { await document.fonts.load(`italic 800 60px ${FONT}`); } catch (e) { }
    const fit = (t, s, m) => { do F(s); while (x.measureText(t).width > m && (s -= 4) > 30); return s; };
    onCanvas(x, W, H, {}, () => { const c0 = { ...cam }; Object.assign(cam, { x: 0, y: 90, z: 1 }); try { backdrop(d.stage || 'falaise'); } finally { Object.assign(cam, c0); } });
    x.fillStyle = '#98190f'; x.beginPath(); x.moveTo(0, 1190); x.lineTo(W, 1060); x.lineTo(W, H); x.lineTo(0, H); x.fill(); x.fillStyle = '#c5281e'; x.beginPath(); x.moveTo(0, 1220); x.lineTo(W, 1090); x.lineTo(W, H); x.lineTo(0, H); x.fill();
    const im = new Image(), w = d.who; im.src = portrait(w.style, w.color + '~' + skinId(w.skin), STYLES[w.style].win, w.style === 'lutte' ? 20 : w.style === 'tkd' ? 52 : 16, 500, 500, .5, 0, 0, false, '#ffffff'); await im.decode(); x.drawImage(im, 40, 165, 1000, 1000);
    x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.fillStyle = '#171b1f'; F(64); x.fillText('Bord du vide', 64, 128); x.fillStyle = '#fff'; fit(d.t, 170, W - 128); x.fillText(d.t, 64, 1390); x.fillStyle = '#ffd23f'; if (d.s) { fit(d.s, 72, W - 128); x.fillText(d.s, 64, 1480); }
    x.fillStyle = '#fff'; (d.lines || []).slice(0, 3).forEach((l, i) => { let s = 46; do F(s, '600'); while (x.measureText(l).width > W - 128 && (s -= 2) > 24); x.fillText(l, 64, 1570 + i * 66); });
    F(44, '700'); x.fillStyle = '#ffffffd0'; x.fillText(d.foot || 'Gratuit, sur téléphone et ordinateur', 64, 1822); this.pic = await new Promise(r => c.toBlob(r, 'image/jpeg', .92)); if (this.d === d && !this.busy) this.put(this.pic, 'bord-du-vide.jpg');
  },
  /* le clip se joue une fois en temps réel pendant qu'il s'enregistre, avec les vrais sons du combat */
  async clip() {
    if (this.busy || !Replay.last) return; this.busy = true; this.stop = false; const L = Replay.last, W = 720, H = 1280, c = document.createElement('canvas'), x = c.getContext('2d', { alpha: false }), d = this.d, end = 45, tot = L.length + end; c.width = W; c.height = H; c.className = 'clip'; $('#shV').replaceChildren(c); $('#shGo').disabled = $('#shClip').disabled = true; $('#shN').textContent = 'Clip en cours, quelques secondes…';
    const ty = ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t)) || '', st = c.captureStream(60); let dest = null; Snd.init(); if (Snd.ctx && Snd.out) { dest = Snd.ctx.createMediaStreamDestination(); Snd.out.connect(dest); st.addTrack(dest.stream.getAudioTracks()[0]); }
    const parts = [], cm = { x: 0, y: 90, z: 1 }, g0 = Replay.ghosts; Replay.ghosts = []; let i = -1;
    const words = (t, y, s, col = '#171b1f') => { x.textAlign = 'center'; x.lineJoin = 'round'; do x.font = `italic 800 ${s}px ${FONT}`; while (x.measureText(t).width > W - 60 && (s -= 2) > 20); x.strokeStyle = '#fdf8ee'; x.lineWidth = s * .16; x.strokeText(t, W / 2, y); x.fillStyle = col; x.fillText(t, W / 2, y); };
    const draw = n => { const k = Math.min(n, L.length - 1); onCanvas(x, W, H, { t: 250, b: 360 }, () => Replay.paint(k, cm, n === 0)); x.setTransform(1, 0, 0, 1, 0, 0); const [a, b] = L[k].f; if (a && b && L[k].f.length === 2) words(`${a.name} contre ${b.name}`, 210, 50); if (n >= L.length - 80) { words(d.t, 330, 104, '#c5281e'); if (d.s) words(d.s, 400, 44); } words('Bord du vide', 1010, 46); };
    try {
      draw(0); const rec = new MediaRecorder(st, { mimeType: ty || undefined, videoBitsPerSecond: 6e6 }); rec.ondataavailable = e => e.data.size && parts.push(e.data); const fini = new Promise(r => rec.onstop = r); rec.start(500); const t0 = performance.now();
      await new Promise(r => { const f = () => { const n = Math.min(tot, Math.floor((performance.now() - t0) * .06)); while (i < n) { i++; if (i < L.length) for (const [k, v] of L[i].s) Snd.play(k, v); } draw(n); if (n >= tot || this.stop) return r(); requestAnimationFrame(f); }; f(); });
      rec.stop(); await fini; if (!this.stop) { const b = new Blob(parts, { type: (rec.mimeType || ty || 'video/webm').split(';')[0] }); this.put(b, 'bord-du-vide.' + (b.type.includes('mp4') ? 'mp4' : 'webm')); $('#shN').textContent = 'Clip prêt, au format vertical.'; }
    } catch (e) { $('#shN').textContent = 'Le clip n’a pas pu être créé sur cet appareil. L’image reste disponible.'; if (this.pic) this.put(this.pic, 'bord-du-vide.jpg'); }
    finally { if (dest) { try { Snd.out.disconnect(dest); } catch (e) { } } for (const t of st.getTracks()) t.stop(); Replay.ghosts = g0; this.busy = false; $('#shClip').disabled = false; }
  },
  async go() {
    const b = this.blob, t = this.text(); if (!b) return; if (window.Appli) { if (!Appli.partager) { $('#shN').textContent = 'Installe la dernière version de l’application pour partager.'; return; } const u = await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result.split(',')[1]); f.readAsDataURL(b); }); return Appli.partager(this.name, b.type, u, t); }
    if (this.can()) { try { await navigator.share({ files: [new File([b], this.name, { type: b.type })], text: t }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    const a = document.createElement('a'); a.href = this.url; a.download = this.name; a.click(); $('#shN').textContent = 'Fichier enregistré. Le texte est prêt à copier.';
  },
  async copy() { try { await navigator.clipboard.writeText(this.text()); $('#shN').textContent = 'Texte copié.'; } catch (e) { const r = document.createRange(); r.selectNodeContents($('#shT')); getSelection().removeAllRanges(); getSelection().addRange(r); $('#shN').textContent = 'Texte sélectionné : copie-le avec Ctrl + C.'; } },
  /* ce qu'on partage depuis l'écran de résultat */
  result() {
    const me = G.f.find(f => f.ctrl === 'p1'), w = Survie.on ? me : G.f.find(f => f.team === Game.win) || me || G.f[0], o = G.f.find(f => f.team !== w.team), st = w.stats || {}, sv = Survie.on, t = $('#overT').textContent;
    this.open({ t: sv ? 'Vague ' + Survie.wave : t === 'Tournoi gagné' ? t : w.ctrl === 'p1' ? 'Victoire' : w.name + ' gagne', s: sv ? `${Survie.kos} ennemis battus en survie` : t === 'Tournoi gagné' ? `${Coupe.s.size} combattants, une coupe` : o ? `contre ${o.name === 'Toi' ? 'un joueur' : o.name}` : '', who: w, lines: [`${w.S.n}, ${st.hits || 0} coups placés`, st.perfect ? `${st.perfect} esquive${st.perfect > 1 ? 's' : ''} parfaite${st.perfect > 1 ? 's' : ''}` : ''].filter(Boolean) });
  }
};
