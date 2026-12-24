'use strict';
/* Partie Wi-Fi : un seul appareil calcule le combat (l'hôte), les autres envoient leurs touches et reçoivent l'image du squelette. */
const NETJ = Object.keys(newJoints()), FH = 17, SN = FH + NETJ.length * 3, HD = 8; /* taille d'un combattant, d'un en-tête */
const Net = {
  ws: null, role: null, id: 0, host: 0, peers: [], urls: [], opt: { how: 'duel', stage: 'falaise', rounds: 2, level: 1 }, inp: {}, q: [], ev: null, seq: 0, last: '', live: false,
  /* ───── salon ───── */
  async open() {
    this.draw(); if (this.ws) return; let ok = null; try { const r = await fetch('salon.json', { cache: 'no-store' }); if (r.ok) ok = await r.json(); } catch (e) { } if (!ok || !Array.isArray(ok.urls)) { this.off = true; return this.draw(); }
    this.off = false; this.urls = ok.urls; const s = Game.cfg.slots[0], w = this.ws = new WebSocket(`ws://${location.host}/salon`); w.binaryType = 'arraybuffer';
    w.onopen = () => this.send({ t: 'me', style: s.style, color: s.color }); w.onmessage = e => { if (typeof e.data === 'string') { let m; try { m = JSON.parse(e.data); } catch (_) { return; } this.on(m); } else this.snap(new Int16Array(e.data)); };
    w.onclose = () => { this.ws = null; const was = this.live; this.role = null; this.live = false; this.peers = []; if (was) { Game.playing = false; Game.paused = false; $('#pause').hidden = true; } if (Game.screen === 'wifi' || was) { UI.show('wifi'); } };
  },
  leave() { const w = this.ws; this.live = false; this.role = null; this.ws = null; this.peers = []; if (w) { w.onclose = null; w.close(); } },
  send(o) { if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(o)); },
  on(m) {
    const num = (v, a, b) => Math.min(b, Math.max(a, +v || 0));
    if (m.t === 'salon') { const was = this.role, gone = this.live && this.role === 'host' ? this.peers.filter(p => !m.peers.some(q => q.id === p.id)) : []; this.id = m.id; this.host = m.host; this.peers = m.peers.filter(p => STYLES[p.style] && COLORS[p.color]); this.role = m.id === m.host ? 'host' : 'guest';
      for (const p of gone) for (const f of G.f) if (f.ctrl === 'net' + p.id) { f.ctrl = 'ai'; f.ai = null; UI.say(f.name + ' est parti', 90); }
      if (was === 'guest' && this.role === 'host' && this.live) { this.live = false; Game.playing = false; Game.paused = false; $('#pause').hidden = true; UI.show('wifi'); this.note = 'L’hôte est parti. C’est toi qui lances maintenant.'; } if (Game.screen === 'wifi') this.draw(); else if (Game.screen === 'over') this.over(); return; }
    if (this.role === 'host') { if (m.t === 'i') { const p = this.inp[m.from] || (this.inp[m.from] = { x: 0, y: 0, G: false, e: '' }); p.x = num(m.x, -1, 1); p.y = num(m.y, -1, 1); p.G = !!m.G; if (typeof m.e === 'string') p.e = (p.e + m.e).slice(-6); } return; }
    if (m.t === 'opt' && m.o) { this.opt = m.o; if (Game.screen === 'wifi') this.draw(); }
    if (m.t === 'start') this.begin(m); if (!this.live) return;
    if (m.t === 'e') { for (const p of (m.fx || []).slice(0, 40)) G.fx.push(p); for (const p of (m.pops || []).slice(0, 8)) G.pops.push({ ...p, txt: String(p.txt) }); for (const [k, d] of (m.snd || []).slice(0, 12)) Snd.play(k, d); if (m.say) UI.say(String(m.say[0]), num(m.say[1], 1, 600)); if (m.stop) buzz(14); }
    if (m.t === 'pause') { $('#msg').classList.toggle('go', !!m.p); if (m.p) $('#msg').textContent = 'Pause'; }
    if (m.t === 'over') { Game.score = m.score.map(v => num(v, 0, 9)); G.f.forEach((f, i) => { f.stats = {}; for (const k of ['hits', 'perfect', 'parry', 'thr', 'ender', 'duo']) f.stats[k] = num(m.stats[i] && m.stats[i][k], 0, 999); }); const me = G.f.find(f => f.ctrl === 'p1'); this.live = false; Game.playing = false; UI.result(me ? (me.team === m.win ? 'Victoire' : 'Défaite') : 'Fin du combat', !!me && me.team === m.win); this.over(); }
  },
  /* places : chacun pour soi, équipes, ou ensemble contre l'IA */
  slots() {
    const P = this.peers.slice(0, this.opt.how === 'duel' ? 2 : this.opt.how === 'coop' ? 2 : 4), n = this.opt.how === 'duel' ? 2 : 4, out = Array(n).fill(null), used = new Set(P.map(p => p.color)), ks = Object.keys(STYLES);
    P.forEach((p, i) => { out[this.opt.how === 'coop' ? i * 2 : i] = { ctrl: p.id === this.id ? 'p1' : 'net' + p.id, style: p.style, color: p.color, name: 'Joueur ' + (i + 1) }; }); let a = 0;
    return out.map((s, i) => { if (s) return s; let c = [8, 7, 4, 3, 1].find(c => !used.has(c)); used.add(c); return { ctrl: 'ai', style: ks[(i * 3 + 1) % 4], color: c, name: 'IA ' + ++a, level: this.opt.level }; });
  },
  go() { if (this.role !== 'host' || this.peers.length < 2) return; const c = Game.cfg, o = this.opt; this.keep = this.keep || { mode: c.mode, size: c.size, stage: c.stage, rounds: c.rounds, level: c.level }; Object.assign(c, { mode: 'wifi', size: o.how === 'duel' ? 1 : 2, stage: o.stage, rounds: o.rounds, level: o.level }); this.inp = {}; Game.start(); },
  back() { if (this.keep) { Object.assign(Game.cfg, this.keep); this.keep = null; } },
  onStart() { this.live = Game.cfg.mode === 'wifi' && this.role === 'host'; this.ev = null; if (this.live) this.send({ t: 'start', stage: Game.cfg.stage, need: Game.need, f: G.f.map(f => ({ s: f.style, c: COLORS.findIndex(c => c[1] === f.color), n: f.name, o: f.ctrl === 'p1' ? this.id : f.ctrl.startsWith('net') ? +f.ctrl.slice(3) : 0 })) }); },
  begin(m) {
    if (!STAGES[m.stage] || !Array.isArray(m.f) || m.f.some(f => !STYLES[f.s] || !COLORS[f.c])) return; Snd.init(); G.stage = STAGES[m.stage]; G.f = m.f.slice(0, 4).map((f, i) => new Fighter({ slot: i, team: i % 2, ctrl: f.o === this.id ? 'p1' : 'x', style: f.s, color: COLORS[f.c][1], name: String(f.n).replace(/[<>&"]/g, '').slice(0, 14) })); Game.place();
    const c = Game.cfg; this.keep = this.keep || { mode: c.mode, size: c.size, stage: c.stage, rounds: c.rounds, level: c.level }; c.mode = 'wifi'; this.q = []; this.live = true; this.last = ''; Game.need = m.need; Game.score = [0, 0]; Game.playing = true; Game.paused = false; Game.vsT = 84; Input.duo = false; Input.clear(); UI.show('play'); UI.versus();
  },
  /* ───── hôte : envoi de chaque image ───── */
  apply(f) { const p = this.inp[+f.ctrl.slice(3)], c = f.cmd; if (!p) { c.x = c.y = 0; c.G = false; return; } c.x = p.x; c.y = p.y; c.G = p.G; for (const e of p.e) if (e in f.buf) f.buf[e] = 9; p.e = ''; },
  bag() { return this.ev || (this.ev = {}); },
  say(t, n) { if (this.live && this.role === 'host') this.bag().say = [t, n]; },
  sound(k, d) { if (this.live && this.role === 'host') (this.bag().snd = this.bag().snd || []).push([k, d ? +d.toFixed(1) : undefined]); },
  pause(p) { if (this.live && this.role === 'host') this.send({ t: 'pause', p }); },
  push() {
    if (!this.live || this.role !== 'host') return; const n = G.f.length, a = new Int16Array(HD + n * SN); a[0] = 1; a[1] = ++this.seq & 32767; a[2] = Game.score[0]; a[3] = Game.score[1]; a[4] = G.shake * 100; a[5] = (G.punch || 0) * 1e4; a[6] = G.slow > 0 && G.focus ? G.f.indexOf(G.focus) + 1 : 0; a[7] = n;
    G.f.forEach((f, i) => { let o = HD + i * SN; const w = v => a[o++] = Math.max(-32000, Math.min(32000, Math.round(v))); w(clamp(f.x, -3000, 3000) * 10); w(clamp(f.base, -3000, 3000) * 10); w(clamp(f.hipY, -3000, 3000) * 10); w((f.alive ? 1 : 0) | (f.out ? 2 : 0) | (f.state === 'throw' ? 4 : 0)); w(f.show.h * 10); w(f.show.b * 10); w(f.show.l * 10); w(f.grd * 10); w(f.guardFx * 10); w(f.jolt * 10 || 0); for (const k of ['h', 'b', 'ra', 'la', 'rl', 'll']) w(f.flash[k] * 10); w(f.dir); for (const k of NETJ) { const j = f.J[k]; w(j.x * 50); w(j.y * 50); w((j.z || 0) * 50); } });
    if (this.ws && this.ws.readyState === 1 && this.ws.bufferedAmount < 60000) this.ws.send(a.buffer); const r = v => typeof v === 'number' ? +v.toFixed(2) : v, fresh = l => l.filter(p => !p.sent && (p.sent = 1)).map(p => { const o = {}; for (const k in p) if (k !== 'sent') o[k] = r(p[k]); return o; }), fx = fresh(G.fx), pops = fresh(G.pops); if (fx.length) this.bag().fx = fx; if (pops.length) this.bag().pops = pops; if (this.ev) { this.send({ t: 'e', ...this.ev }); this.ev = null; }
  },
  onOver() { if (!this.live || this.role !== 'host') return; this.send({ t: 'over', score: Game.score, win: Game.win, stats: G.f.map(f => f.stats) }); this.live = false; this.over(); },
  /* ───── invité : touches envoyées, images reçues ───── */
  snap(a) { if (this.live && this.role === 'guest' && a[0] === 1 && a.length === HD + a[7] * SN && a[7] === G.f.length) { this.q.push(a); if (this.q.length > 8) this.q.splice(0, this.q.length - 3); } },
  play() {
    if (Game.vsT > 0 && --Game.vsT === 0) UI.versus(false); UI.tick(); const me = G.f.find(f => f.ctrl === 'p1'); G.clock++; stepFx(G.slow > 0 ? .3 : G.tempo);
    if (me) { const f = this.ghost || (this.ghost = { cmd: { x: 0, y: 0, G: false }, buf: { P: 0, K: 0, T: 0, D: 0, J: 0, G: 0 } }); Input.apply(0, f); let e = ''; for (const k in f.buf) if (f.buf[k]) { e += k; f.buf[k] = 0; } const s = [f.cmd.x.toFixed(1), f.cmd.y.toFixed(1), +f.cmd.G].join(); if (s !== this.last || e) { this.last = s; this.send({ t: 'i', x: +f.cmd.x.toFixed(1), y: +f.cmd.y.toFixed(1), G: f.cmd.G, e }); } }
    if (this.q.length > 4) this.q.splice(0, this.q.length - 2); const a = this.q.shift(); if (!a) return; Game.score = [a[2], a[3]]; G.shake = a[4] / 100; G.punch = a[5] / 1e4; G.focus = a[6] ? G.f[a[6] - 1] : null; G.slow = a[6] ? 1 : 0;
    G.f.forEach((f, i) => { let o = HD + i * SN; const r = () => a[o++]; f.x = r() / 10; f.y = r() / 10; f.low = false; f.hipY = r() / 10; const b = r(); f.alive = !!(b & 1); f.out = !!(b & 2); f.state = b & 4 ? 'throw' : 'stand'; f.show.h = r() / 10; f.show.b = r() / 10; f.show.l = r() / 10; f.grd = r() / 10; f.guardFx = r() / 10; f.jolt = r() / 10; for (const k of ['h', 'b', 'ra', 'la', 'rl', 'll']) f.flash[k] = r() / 10; f.dir = r(); for (const k of NETJ) { const j = f.J[k]; j.x = r() / 50; j.y = r() / 50; j.z = r() / 50; } });
  },
  /* ───── écrans ───── */
  over() { const h = this.role === 'host'; $('#again').hidden = !h; $('#again').textContent = 'Revanche'; $('#again').dataset.next = ''; $('#change').textContent = h ? 'Salon' : 'Salon'; $('#overN').textContent = `${Game.score[0]} – ${Game.score[1]}` + (h ? '' : ''); },
  draw() {
    const p = $('#wifiP'), L = $('#wifiL'), me = this.peers.find(q => q.id === this.id), h = this.role === 'host'; if (this.off) { p.textContent = 'Ouvre le jeu depuis ton ordinateur pour jouer à plusieurs.'; L.innerHTML = `<div class="stack"><div class="seats">${Object.keys(STYLES).map((k, i) => `<div class="seat"><img alt="" src="${portrait(k, COLORS[[0, 1, 5, 4][i]][1], ...SIGN[k], 130, 110, .6)}"><b>Joueur ${i + 1}</b></div>`).join('')}</div></div><ol class="steps"><li>Sur l’ordinateur, ouvre le dossier du jeu et lance « Jouer ».</li><li>Dans le jeu qui s’ouvre, choisis « Partie Wi-Fi ».</li><li>Sur chaque téléphone connecté au même Wi-Fi, scanne le code affiché.</li></ol>`; return; }
    if (!me) { p.textContent = 'Connexion au salon…'; L.innerHTML = ''; return; } const n = this.peers.length, i = this.peers.indexOf(me); p.textContent = this.note || (n < 2 ? 'En attente d’un deuxième joueur.' : h ? 'Tout le monde est là ? Lance le combat.' : 'L’hôte va lancer le combat.'); this.note = '';
    const o = this.opt, sg = (a, l) => `<div class="seg sm">${segs(a, l, o[a])}</div>`, row = (t, x) => `<div class="row"><span>${t}</span>${x}</div>`, url = this.urls[0] || location.origin, taken = new Set(this.peers.filter(q => q !== me).map(q => q.color));
    L.innerHTML = `<div class="stack"><div class="seats">${[0, 1, 2, 3].map(k => { const q = this.peers[k]; return q ? `<div class="seat ${q === me ? 'me' : ''}"><img alt="" src="${portrait(q.style, COLORS[q.color][1], ...SIGN[q.style], 130, 110, .6)}"><b>Joueur ${k + 1}</b>${q === me ? 'toi' : q.id === this.host ? 'hôte' : STYLES[q.style].n}</div>` : `<div class="seat free">Libre</div>`; }).join('')}</div>
      ${UI.styleCards(0, me.style, COLORS[me.color][1])}<div class="cols" role="group" aria-label="Couleur">${COLORS.map((k, q) => press1('color', q, me.color === q, '', `aria-label="${k[0]}" ${taken.has(q) ? 'disabled style="opacity:.25;' : 'style="'}background:${k[1]}"`)).join('')}</div>
      ${h ? row('Jeu', sg('how', [['duel', 'Un contre un'], ['equipes', 'Équipes'], ['coop', 'Ensemble contre l’IA']])) + row('Arène', sg('stage', Object.entries(STAGES).map(([k, s]) => [k, s.n]))) + row('Manches', sg('rounds', [[1, '1'], [2, '2'], [3, '3']])) + (o.how !== 'duel' ? row('Niveau de l’IA', sg('level', LEVELS.slice(0, 3).map((l, i) => [i, l.n]))) : '') + `<button class="main" data-a="go" ${n < 2 ? 'disabled' : ''}>Combattre</button>` : ''}</div>
      <div class="join">${qrSvg(url)}<b>${url.replace(/[<>&"]/g, '')}</b><span>Même Wi-Fi, puis scanne ce code ou tape cette adresse.</span></div>`;
  },
  click(b) { const { a, v } = b.dataset, me = this.peers.find(q => q.id === this.id); Snd.init(); Snd.play('tick'); if (a === 'go') return this.go(); if (a === 'style' || a === 'color') { if (!me) return; me[a] = a === 'color' ? +v : v; const s = Game.cfg.slots[0]; s.style = me.style; s.color = me.color; this.send({ t: 'me', style: me.style, color: me.color }); } else if (this.role === 'host') { this.opt[a] = a === 'rounds' || a === 'level' ? +v : v; this.send({ t: 'opt', o: this.opt }); } this.draw(); const n = $(`#wifiL [data-a="${a}"][data-v="${v}"]`); if (n) n.focus({ preventScroll: true }); }
};
