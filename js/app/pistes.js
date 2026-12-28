'use strict';
/* Musiques du joueur : gardées dans son appareil (IndexedDB), jamais envoyées. Elles remplacent la musique composée en direct. */
const Pistes = {
  L: [], db: null, el: null, cur: null, file: [], sum: 0, n: 0, played: 0, busy: '', load: 0, was: '',
  /* même niveau pour tous : volume moyen visé avant le réglage du joueur */
  TARGET: .2,
  esc: s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`),
  titre: n => n.replace(/\.\w{2,4}$/, '').replace(/[_｜|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Sans titre',
  get on() { return !!Opt.mine && this.L.some(p => !p.off && !p.bad); },
  ask(mode, f) { return new Promise((ok, no) => { const t = this.db.transaction(['fiches', 'sons'], mode); let r; t.oncomplete = () => ok(r && r.result); t.onerror = t.onabort = () => no(t.error); r = f(t.objectStore('fiches'), t.objectStore('sons')); }); },
  async open() {
    try {
      this.db = await new Promise((ok, no) => { const r = indexedDB.open('bdv-musiques', 1); r.onupgradeneeded = () => { r.result.createObjectStore('fiches', { keyPath: 'id' }); r.result.createObjectStore('sons'); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
      this.L = (await this.ask('readonly', a => a.getAll())).sort((a, b) => a.t.localeCompare(b.t)); this.draw();
    } catch (e) { this.db = null; }
  },
  async add(files) {
    const l = [...files].filter(f => /\.(mp3|m4a|mp4|aac|ogg|opus|wav|flac|webm)$/i.test(f.name) || /^audio\//.test(f.type)); let n = 0, bad = 0, full = false; if (!l.length) { this.busy = 'Aucun son dans ce choix.'; return this.draw(); }
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { });
    for (const f of l) {
      this.busy = `Copie ${n + bad + 1} sur ${l.length}`; this.draw(); const id = f.name + '/' + f.size; if (this.L.some(p => p.id === id)) { n++; continue; }
      try { const p = { id, t: this.titre(f.name) }, b = new Blob([await f.arrayBuffer()], { type: f.type || 'audio/mpeg' }); await this.ask('readwrite', (a, s) => { a.put(p); return s.put(b, id); }); this.L.push(p); n++; } catch (e) { bad++; if (e && e.name === 'QuotaExceededError') { full = true; break; } }
    }
    this.L.sort((a, b) => a.t.localeCompare(b.t)); this.file = []; if (n) { Opt.mine = 1; Opt.save(); } this.busy = full ? 'Plus de place dans l’appareil : les autres morceaux n’ont pas été ajoutés.' : bad ? `${bad} ${bad > 1 ? 'morceaux illisibles' : 'morceau illisible'}.` : ''; this.draw();
  },
  async clear() { this.stop(); this.L = []; this.file = []; this.busy = ''; try { await this.ask('readwrite', (a, s) => { a.clear(); return s.clear(); }); } catch (e) { } this.draw(); },
  save(p) { if (this.db) this.ask('readwrite', a => a.put({ id: p.id, t: p.t, off: p.off, g: p.g })).catch(() => { }); },
  choose(dir) {
    const i = document.createElement('input'); i.type = 'file'; i.multiple = true; i.hidden = true; if (dir) i.webkitdirectory = true; else i.accept = 'audio/*'; document.body.append(i);
    i.onchange = () => { this.add(i.files); i.remove(); }; i.oncancel = () => i.remove(); i.click();
  },
  /* ───── lecture ───── */
  init() {
    const c = Snd.ctx, e = this.el = new Audio(); e.preload = 'auto'; this.g = c.createGain(); this.g.gain.value = 0; this.an = c.createAnalyser(); this.an.fftSize = 2048; this.buf = new Float32Array(2048);
    const s = c.createMediaElementSource(e); s.connect(this.an); s.connect(this.g); this.g.connect(Zik.bus); e.onended = () => this.next(); e.onerror = () => { if (this.cur && e.getAttribute('src')) { this.cur.bad = true; this.next(); this.draw(); } };
  },
  stop() { this.load++; this.cur = null; if (this.el) { this.el.pause(); this.el.removeAttribute('src'); } if (this.url) URL.revokeObjectURL(this.url); this.url = ''; },
  /* ordre au hasard : tout passe une fois avant de recommencer */
  async next(id) {
    if (!this.el) return; const old = this.cur; this.stop(); const k = this.load, ok = this.L.filter(p => !p.off && !p.bad); if (!ok.length) return;
    if (id) this.file = this.file.filter(x => x !== id); else { this.file = this.file.filter(x => ok.some(p => p.id === x)); if (!this.file.length) { this.file = ok.map(p => p.id); for (let i = this.file.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [this.file[i], this.file[j]] = [this.file[j], this.file[i]]; } if (old && this.file.length > 1 && this.file[0] === old.id) this.file.push(this.file.shift()); } id = this.file.shift(); }
    const p = this.cur = this.L.find(q => q.id === id); if (!p) return; this.sum = Math.pow(this.TARGET / (p.g || .8), 2) * 60; this.n = 60; this.played = 0; this.g.gain.cancelScheduledValues(0); this.g.gain.value = 0;
    try { const b = await this.ask('readonly', (a, s) => s.get(id)); if (k !== this.load) return; this.url = URL.createObjectURL(b); this.el.src = this.url; } catch (e) { if (k === this.load) { p.bad = true; this.cur = null; } } this.now();
  },
  /* appelée à chaque image par Zik ; vrai si la musique du joueur prend la place */
  tick(on) {
    if (!this.on) { if (this.cur) this.stop(); this.was = ''; return false; } if (!this.el) this.init(); const e = this.el, w = Game.playing ? 'jeu' + Game.no : 'menu';
    if (!on) { if (!e.paused) e.pause(); return true; }
    if (!this.cur || this.cur.off) this.next(); else if (w !== this.was && w !== 'menu' && this.played > 2400) this.next(); this.was = w;
    if (e.getAttribute('src') && e.paused && !e.ended) e.play().catch(() => { });
    if (!e.paused && e.currentTime > 0) { this.played++; if (this.played % 6 === 0) { this.an.getFloatTimeDomainData(this.buf); let s = 0; for (const x of this.buf) s += x * x; s /= 2048; if (s > 1e-4) { this.sum += s; this.n++; } const g = clamp(this.TARGET / Math.sqrt(this.sum / this.n), .25, 2.5); this.g.gain.setTargetAtTime(g, Snd.ctx.currentTime, .25); if (this.played === 1800) { this.cur.g = +g.toFixed(3); this.save(this.cur); } } }
    return true;
  },
  /* ───── réglages et pause ───── */
  old: () => !!(window.Appli && !window.Appli.fichiers),
  panel() {
    const n = this.L.length, ko = this.L.filter(p => p.bad).length, b = (a, t) => `<button data-a="${a}">${t}</button>`;
    return `<div class="row"><span>Mes musiques<small>Elles restent dans cet appareil</small></span><div class="zkB">${this.old() ? '<small>Installe la nouvelle application pour ajouter tes musiques.</small>' : !this.db ? '<small>Ce navigateur ne peut pas garder de musiques ici.</small>' : (Input.touch ? '' : b('zkD', 'Ajouter un dossier')) + b('zkF', 'Ajouter des morceaux')}</div></div>`
      + (this.busy ? `<p class="zkN" role="status">${this.esc(this.busy)}</p>` : '')
      + (n ? `<div class="row"><span>Pendant le jeu</span><div class="seg">${[[1, 'Les miennes'], [0, 'Celles du jeu']].map(([v, t]) => `<button data-a="mine" data-v="${v}" aria-pressed="${+!!Opt.mine === v}">${t}</button>`).join('')}</div></div><p class="zkN">${this.L.filter(p => !p.off && !p.bad).length} sur ${n} au programme. Touche un titre pour l’enlever ou le remettre.${ko ? ` ${ko} illisible${ko > 1 ? 's' : ''}.` : ''}</p><div class="zkL">${this.L.map((p, i) => `<button data-a="zkT" data-v="${i}" aria-pressed="${!p.off && !p.bad}"${p.bad ? ' disabled' : ''}>${this.esc(p.t)}</button>`).join('')}</div><div class="zkB">${b('zkX', this.sure ? 'Confirmer : tout enlever' : 'Tout enlever')}</div>` : '');
  },
  draw() { const e = $('#zk'); if (!e) return; const l = e.querySelector('.zkL'), y = l ? l.scrollTop : 0; e.innerHTML = this.panel(); const m = e.querySelector('.zkL'); if (m) m.scrollTop = y; },
  click(b) {
    const { a, v } = b.dataset, s = a === 'zkX' && !this.sure; if (a === 'zkD') this.choose(true); else if (a === 'zkF') this.choose(false); else if (a === 'zkX' && this.sure) { this.sure = false; return this.clear(); } else if (a === 'zkT') { const p = this.L[v]; p.off = !p.off; this.save(p); } this.sure = s; this.draw(); const f = $(`#zk [data-a="${a}"]${v ? `[data-v="${v}"]` : ''}`); if (f) f.focus({ preventScroll: true });
  },
  row() { return this.on ? `<div class="row"><span id="zkNow">${this.cur ? this.esc(this.cur.t) : 'Musique'}</span><button data-a="zkS">Morceau suivant</button></div>` : ''; },
  now() { const e = $('#zkNow'); if (e && this.cur) e.textContent = this.cur.t; }
};
