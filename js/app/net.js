'use strict';
/* Partie Wi-Fi : un seul appareil calcule le combat (l'hôte), les autres envoient leurs touches et reçoivent l'image du squelette. */
const NETJ = Object.keys(newJoints()), FH = 17, SN = FH + NETJ.length * 3, HD = 8; /* taille d'un combattant, d'un en-tête */
/* Le code de partie est l'adresse de l'hôte sur le réseau local, écrite en 5 caractères : aucun service en ligne n'est nécessaire. */
const Code = {
  A: '0123456789ABCDEFGHJKMNPQRSTVWXYZ', K: 20482321, X: 11184810, M: 33554432,
  mul(a, b) { return Number(BigInt(a) * BigInt(b) % BigInt(this.M)); },
  of(ip) { const p = String(ip).split('.').map(Number); if (p.length !== 4 || p.some(v => !(v >= 0 && v < 256))) return ''; const [a, b, c, d] = p, l = c * 256 + d, n = a === 192 && b === 168 ? l : a === 172 && b > 15 && b < 32 ? 65536 * (b - 15) + l : a === 10 ? 16777216 + 65536 * b + l : -1; if (n < 0) return ''; let v = this.mul(n, this.K) ^ this.X, s = ''; for (let i = 0; i < 5; i++) { s = this.A[v & 31] + s; v >>= 5; } return s; },
  ip(s) { let v = 0; for (const c of s) { const i = this.A.indexOf(c); if (i < 0) return ''; v = v * 32 + i; } if (s.length !== 5) return ''; if (!this.I) { let i = 1; for (let k = 0; k < 6; k++) i = this.mul(i, (2 - this.mul(this.K, i) + this.M) % this.M); this.I = i; } const n = this.mul(v ^ this.X, this.I), l = (n >> 8 & 255) + '.' + (n & 255); return n < 65536 ? '192.168.' + l : n < 65536 * 17 ? '172.' + ((n >> 16) + 15) + '.' + l : n >= 16777216 ? '10.' + (n >> 16 & 255) + '.' + l : ''; }
};
/* Même usage qu'un WebSocket, mais transporté par l'application Android */
class Fil {
  constructor(ip) { this.readyState = 0; this.bufferedAmount = 0; this.n = Fil.n = (Fil.n || 0) + 1; Fil.cur = this; Appli.relier(ip, this.n); }
  static recu(l) { for (const [n, k, d] of l) { const w = Fil.cur; if (w && w.n === n) w.event(k, d); } }
  event(k, d) {
    if (k === 'o') { this.readyState = 1; if (this.onopen) this.onopen(); } else if (k === 't') this.onmessage({ data: d });
    else if (k === 'b') { const s = atob(d), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); this.onmessage({ data: u.buffer }); }
    else if (k === 'c') { this.readyState = 3; Fil.cur = null; if (this.onclose) this.onclose(); }
  }
  send(d) { if (typeof d === 'string') Appli.envoyer(d); else Appli.envoyerB(btoa(String.fromCharCode(...new Uint8Array(d)))); }
  close() { this.readyState = 3; if (Fil.cur === this) Fil.cur = null; Appli.fermer(); }
}
const Net = {
  ws: null, role: null, id: 0, host: 0, peers: [], urls: [], opt: { how: 'duel', stage: 'falaise', rounds: 2, level: 1 }, inp: {}, q: [], ev: null, seq: 0, last: '', live: false, typed: '',
  /* ───── salon ───── */
  async open() {
    this.draw(); if (this.ws || window.Appli) return; let ok = null; try { const r = await fetch('salon.json', { cache: 'no-store' }); if (r.ok) ok = await r.json(); } catch (e) { } if (!ok || !Array.isArray(ok.urls)) { this.off = true; return this.draw(); }
    this.off = false; this.urls = ok.urls; this.join(new WebSocket(`ws://${location.host}/salon`));
  },
  /* dans l'application : un téléphone crée la partie, les autres entrent son code */
  create() { const ip = Appli.heberger(); if (!ip) { this.note = 'Connecte-toi au Wi-Fi ou active ton partage de connexion, puis recommence.'; return this.draw(); } this.urls = [`http://${ip}:8471`]; this.join(new Fil('127.0.0.1')); this.draw(); },
  enter() { const ip = Code.ip(this.typed); if (!ip) { this.note = 'Ce code n’existe pas. Vérifie-le sur l’autre téléphone.'; this.typed = ''; return this.draw(); } this.urls = [`http://${ip}:8471`]; this.typed = ''; this.join(new Fil(ip)); this.draw(); },
  join(w) {
    const s = Game.cfg.slots[0]; let met = false; this.ws = w; w.binaryType = 'arraybuffer';
    w.onopen = () => { met = true; this.send({ t: 'me', style: s.style, color: s.color, skin: skinId(s.skin) }); }; w.onmessage = e => { if (typeof e.data === 'string') { let m; try { m = JSON.parse(e.data); } catch (_) { return; } this.on(m); } else this.snap(new Int16Array(e.data)); };
    w.onclose = () => { this.ws = null; if (window.Appli) { Appli.fermer(); this.note = met ? 'La partie est terminée : la connexion avec l’hôte est coupée.' : 'Partie introuvable. Vérifie le code, et que vous êtes tous sur le même Wi-Fi.'; } const was = this.live; this.role = null; this.live = false; this.peers = []; if (was) { Game.playing = false; Game.paused = false; $('#pause').hidden = true; } if (Game.screen === 'wifi' || was) { UI.show('wifi'); } };
  },
  leave() { this.typed = ''; const w = this.ws; this.live = false; this.role = null; this.ws = null; this.peers = []; if (w) { w.onclose = null; w.close(); } },
  send(o) { if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(o)); },
  on(m) {
    const num = (v, a, b) => Math.min(b, Math.max(a, +v || 0));
    if (m.t === 'salon') { const was = this.role, gone = this.live && this.role === 'host' ? this.peers.filter(p => !m.peers.some(q => q.id === p.id)) : []; this.id = m.id; this.host = m.host; this.peers = m.peers.filter(p => STYLES[p.style] && COLORS[p.color]); this.role = m.id === m.host ? 'host' : 'guest';
      for (const p of gone) for (const f of G.f) if (f.ctrl === 'net' + p.id) { f.ctrl = 'ai'; f.ai = null; UI.say(f.name + ' est parti', 90); }
      if (was === 'guest' && this.role === 'host' && this.live) { this.live = false; Game.playing = false; Game.paused = false; $('#pause').hidden = true; UI.show('wifi'); this.note = 'L’hôte est parti. C’est toi qui lances maintenant.'; } if (Game.screen === 'wifi') this.draw(); else if (Game.screen === 'over') this.over(); return; }
    if (this.role === 'host') { if (m.t === 'i') { const p = this.inp[m.from] || (this.inp[m.from] = { x: 0, y: 0, G: false, e: '' }); p.x = num(m.x, -1, 1); p.y = num(m.y, -1, 1); p.G = !!m.G; if (typeof m.e === 'string') p.e = (p.e + m.e).slice(-6); } return; }
    if (m.t === 'opt' && m.o) { this.opt = m.o; if (Game.screen === 'wifi') this.draw(); }
    if (m.t === 'start') this.begin(m); if (!this.live) return;
    if (m.t === 'e') { for (const p of (m.fx || []).slice(0, 40)) G.fx.push(p); for (const p of (m.pops || []).slice(0, 8)) G.pops.push({ ...p, txt: String(p.txt) }); for (const [k, d] of (m.snd || []).slice(0, 12)) Snd.play(k, d); if (Array.isArray(m.look)) for (const [i, s, c, k, n] of m.look.slice(0, 8)) { const f = G.f[i]; if (f && STYLES[s] && COLORS[c]) { f.style = s; f.S = STYLES[s]; f.color = COLORS[c][1]; f.skin = skinId(k); f.rope = null; f.boss = k === 7; f.name = String(n).replace(/[<>&"]/g, '').slice(0, 14); } } if (Array.isArray(m.horde)) { [Survie.wave, Survie.kos, Survie.seen, Survie.lives] = m.horde.map(v => num(v, 0, 9999)); } if (m.say) UI.say(String(m.say[0]), num(m.say[1], 1, 600)); if (m.stop) buzz(14); }
    if (m.t === 'pause') { $('#msg').classList.toggle('go', !!m.p); if (m.p) $('#msg').textContent = 'Pause'; }
    if (m.t === 'over') { Game.score = m.score.map(v => num(v, 0, 9)); G.f.forEach((f, i) => { f.stats = {}; for (const k of ['hits', 'perfect', 'parry', 'thr', 'ender', 'duo']) f.stats[k] = num(m.stats[i] && m.stats[i][k], 0, 999); }); const me = G.f.find(f => f.ctrl === 'p1'); this.live = false; Game.playing = false; const sv = Survie.on; Game.fin = sv ? { rec: Survie.close() } : {}; UI.result(sv ? (Game.fin.rec ? 'Nouveau record' : 'Vague ' + Survie.wave) : me ? (me.team === m.win ? 'Victoire' : 'Défaite') : 'Fin du combat', !!me && me.team === m.win); this.over(); }
  },
  /* places : chacun pour soi, équipes, ou ensemble contre l'IA */
  slots() {
    const P = this.peers.slice(0, this.opt.how === 'duel' ? 2 : this.opt.how === 'coop' ? 2 : 4); if (this.opt.how === 'survie') return Survie.slots(P.map((p, i) => ({ ctrl: p.id === this.id ? 'p1' : 'net' + p.id, style: p.style, color: p.color, skin: skinId(p.skin), name: 'Joueur ' + (i + 1) }))); const n = this.opt.how === 'duel' ? 2 : 4, out = Array(n).fill(null), used = new Set(P.map(p => p.color)), ks = Object.keys(STYLES);
    P.forEach((p, i) => { out[this.opt.how === 'coop' ? i * 2 : i] = { ctrl: p.id === this.id ? 'p1' : 'net' + p.id, style: p.style, color: p.color, skin: skinId(p.skin), name: 'Joueur ' + (i + 1) }; }); let a = 0;
    return out.map((s, i) => { if (s) return s; let c = [8, 7, 4, 3, 1].find(c => !used.has(c)); used.add(c); return { ctrl: 'ai', style: ks[(i * 3 + 1) % 4], color: c, name: 'IA ' + ++a, level: this.opt.level }; });
  },
  go() { if (this.role !== 'host' || this.peers.length < 2) return; const c = Game.cfg, o = this.opt; this.keep = this.keep || { mode: c.mode, size: c.size, stage: c.stage, rounds: c.rounds, level: c.level }; Object.assign(c, { mode: 'wifi', size: o.how === 'duel' ? 1 : 2, stage: o.stage, rounds: o.rounds, level: o.level }); this.inp = {}; Game.start(); },
  back() { if (this.keep) { Object.assign(Game.cfg, this.keep); this.keep = null; } },
  onStart() { this.live = Game.cfg.mode === 'wifi' && this.role === 'host'; this.ev = null; if (this.live) this.send({ t: 'start', how: this.opt.how, stage: Game.cfg.stage, need: Game.need, f: G.f.map(f => ({ s: f.style, c: COLORS.findIndex(c => c[1] === f.color), k: skinId(f.skin), m: f.team, n: f.name, o: f.ctrl === 'p1' ? this.id : f.ctrl.startsWith('net') ? +f.ctrl.slice(3) : 0 })) }); },
  begin(m) {
    if (!STAGES[m.stage] || !Array.isArray(m.f) || m.f.some(f => !STYLES[f.s] || !COLORS[f.c])) return; Snd.init(); G.stage = STAGES[m.stage]; G.f = m.f.slice(0, 8).map((f, i) => new Fighter({ slot: i, team: f.m === undefined ? i % 2 : +!!f.m, ctrl: f.o === this.id ? 'p1' : 'x', style: f.s, color: COLORS[f.c][1], skin: skinId(f.k), name: String(f.n).replace(/[<>&"]/g, '').slice(0, 14) })); Game.place();
    const c = Game.cfg; this.keep = this.keep || { mode: c.mode, size: c.size, stage: c.stage, rounds: c.rounds, level: c.level }; c.mode = 'wifi'; this.q = []; this.live = true; this.last = ''; this.opt.how = m.how || this.opt.how; G.horde = null; if (Survie.on) Survie.prepare(); Game.need = m.need; Game.score = [0, 0]; Game.playing = true; Game.paused = false; Game.vsT = 84; Input.duo = false; Input.clear(); UI.show('play'); if (Survie.on) Game.vsT = 0; else UI.versus();
  },
  /* ───── hôte : envoi de chaque image ───── */
  apply(f) { const p = this.inp[+f.ctrl.slice(3)], c = f.cmd; if (!p) { c.x = c.y = 0; c.G = false; return; } c.x = p.x; c.y = p.y; c.G = p.G; for (const e of p.e) if (e in f.buf) f.buf[e] = 9; p.e = ''; },
  bagLive() { return this.live && this.role === 'host' ? this.bag() : null; },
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
  over() { const h = this.role === 'host'; $('#again').hidden = !h; $('#again').textContent = Survie.on ? 'Rejouer' : 'Revanche'; $('#again').dataset.next = ''; $('#change').textContent = h ? 'Salon' : 'Salon'; },
  draw() {
    const p = $('#wifiP'), L = $('#wifiL'), me = this.peers.find(q => q.id === this.id), h = this.role === 'host'; L.className = window.Appli && !this.ws ? 'pick' : ''; if (this.off) { p.textContent = 'Pour jouer à plusieurs, il faut l’application Android ou un ordinateur sur le même Wi-Fi.'; L.innerHTML = `<div class="stack"><div class="seats">${Object.keys(STYLES).map((k, i) => `<div class="seat"><img alt="" src="${portrait(k, COLORS[[0, 1, 5, 4][i]][1], ...SIGN[k], 130, 110, .6)}"><b>Joueur ${i + 1}</b></div>`).join('')}</div></div><ol class="steps"><li>Dans l’application Android, ou avec « Jouer » sur un ordinateur, ouvre « Partie Wi-Fi ».</li><li>Dans l’application, touche « Créer une partie ».</li><li>Les autres entrent le code dans l’application, ou scannent l’image affichée.</li></ol>`; return; }
    if (window.Appli && !this.ws) {
      p.textContent = this.note || 'Tous les téléphones sur le même Wi-Fi, ou sur le partage de connexion de l’un d’eux. Pas besoin d’Internet.'; this.note = '';
      L.innerHTML = `<div class="stack"><button class="main" data-a="create">Créer une partie</button><p>Un seul téléphone crée la partie. Il reçoit un code de 5 caractères à donner aux autres.</p></div><div class="join"><div class="codeT"><span>Rejoindre avec un code</span><b class="code" aria-live="polite">${this.typed.padEnd(5, '·')}</b></div><div class="codeK">${[...Code.A].map(c => `<button data-a="key" data-v="${c}">${c}</button>`).join('')}<button data-a="key" data-v="" aria-label="Effacer">←</button></div></div>`; return;
    }
    if (!me) { p.textContent = 'Connexion au salon…'; L.innerHTML = ''; return; } const n = this.peers.length, i = this.peers.indexOf(me); p.textContent = this.note || (n < 2 ? 'En attente d’un deuxième joueur.' : h ? 'Tout le monde est là ? Lance le combat.' : 'L’hôte va lancer le combat.'); this.note = '';
    const o = this.opt, sg = (a, l) => `<div class="seg sm">${segs(a, l, o[a])}</div>`, row = (t, x) => `<div class="row"><span>${t}</span>${x}</div>`, url = this.urls[0] || location.origin, code = Code.of(url.replace(/^http:\/\/|:\d+$/g, '')), taken = new Set(this.peers.filter(q => q !== me).map(q => q.color));
    L.innerHTML = `<div class="stack"><div class="seats">${[0, 1, 2, 3].map(k => { const q = this.peers[k]; return q ? `<div class="seat ${q === me ? 'me' : ''}"><img alt="" src="${portrait(q.style, tint(q), ...SIGN[q.style], 130, 110, .6)}"><b>Joueur ${k + 1}</b>${q === me ? 'toi' : q.id === this.host ? 'hôte' : STYLES[q.style].n}</div>` : `<div class="seat free">Libre</div>`; }).join('')}</div>
      ${UI.styleCards(0, me.style, tint(me))}<div class="cols" role="group" aria-label="Couleur">${COLORS.map((k, q) => press1('color', q, me.color === q, '', `aria-label="${k[0]}" ${taken.has(q) ? 'disabled style="opacity:.25;' : 'style="'}background:${k[1]}"`)).join('')}</div>${UI.skins(0, me.skin)}
      ${h ? row('Jeu', sg('how', [['duel', 'Un contre un'], ['equipes', 'Équipes'], ['coop', 'Ensemble contre l’IA'], ['survie', 'Survie']])) + row('Arène', sg('stage', Object.entries(STAGES).map(([k, s]) => [k, s.n]))) + (o.how === 'survie' ? '' : row('Manches', sg('rounds', [[1, '1'], [2, '2'], [3, '3']]))) + (o.how === 'equipes' || o.how === 'coop' ? row('Niveau de l’IA', sg('level', LEVELS.slice(0, 3).map((l, i) => [i, l.n]))) : '') + `<button class="main" data-a="go" ${n < 2 ? 'disabled' : ''}>Combattre</button>` : ''}</div>
      <div class="join">${code ? `<span>Code de la partie</span><b class="code">${code}</b>` : ''}<span>Sans l’application, sur le même Wi-Fi, scanne ou tape cette adresse :</span>${qrSvg(url)}<b>${url.replace(/[<>&"]/g, '')}</b></div>`;
  },
  click(b) { const { a, v } = b.dataset, me = this.peers.find(q => q.id === this.id); Snd.init(); Snd.play('tick'); if (a === 'create') return this.create(); if (a === 'key') { this.typed = v ? (this.typed + v).slice(0, 5) : ''; if (this.typed.length === 5) return this.enter(); this.draw(); const k = $(`#wifiL [data-v="${v}"]`); if (k && !Input.touch) k.focus({ preventScroll: true }); return; } if (a === 'go') return this.go(); if (a === 'style' || a === 'color' || a === 'skin') { if (!me) return; me[a] = a === 'skin' ? (skinId(me.skin) + +v + SKINS.length) % SKINS.length : a === 'color' ? +v : v; const s = Game.cfg.slots[0]; s.style = me.style; s.color = me.color; s.skin = skinId(me.skin); this.send({ t: 'me', style: me.style, color: me.color, skin: Prog.wear(s.skin) }); } else if (this.role === 'host') { this.opt[a] = a === 'rounds' || a === 'level' ? +v : v; this.send({ t: 'opt', o: this.opt }); } this.draw(); const n = $(`#wifiL [data-a="${a}"][data-v="${v}"]`); if (n) n.focus({ preventScroll: true }); }
};
