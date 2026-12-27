'use strict';
/* Tournoi en direct sur TikTok : les viewers s'inscrivent, encouragent et pronostiquent depuis le chat.
   Le jeu lit le live par TikFinity, un logiciel installé sur l'ordinateur du créateur (ws://127.0.0.1:21213). Rien n'est envoyé ailleurs.
   Règles du mode : tout le monde peut participer gratuitement, l'effet d'un cadeau est connu d'avance, jamais tiré au sort, et plafonné à chaque combat. */
const GOALS = [['confettis à chaque K.O.', 150], ['arène de nuit', 500], ['défi contre le Gardien', 1200]], CROWD = [['Petit', 1], ['Moyen', 5], ['Grand', 25]];
const GIFTS = [[500, 'Légende', 'halo doré et force jusqu’à la fin du combat'], [100, 'Rage', 'plus de force pendant 8 secondes'], [10, 'Soin', 'le combattant récupère 8 %'], [1, 'Ferveur', 'la jauge du camp monte']];
const RUDE = /(connard|conasse|salope|encul|pute|nazi|hitler|negre|nigg|fagot|faggot|bitch|fuck|nique|batard|pedophil|viol(eur|e)\b|rape|porn)/;
const flat = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const clean = s => [...String(s || '').normalize('NFKC').replace(/[<>&"'`\\]|[\p{Cc}\p{Cf}\p{Co}\p{Cn}]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, 14).join('').trim();
const DEMO = ['Lina', 'Max_07', 'Soso', 'Tiana', 'Rado', 'Naël', 'Chloé', 'Ibra', 'Yuna', 'Kevin.r', 'Mamie Jo', 'Fitia', 'Zak', 'Noa', 'Elio', 'Sarobidy', 'Jade', 'Toky', 'Mélo', 'Aina', 'Bruno', 'Inès', 'Hery', 'Luc', 'Mira', 'Oscar', 'Pia', 'Rija', 'Sam', 'Théo', 'Vola', 'Wendy', 'Yanis', 'Zoé', 'Koto', 'Nirina'];
const Live = {
  o: Object.assign({ size: 16, quick: 1, me: 0, nom: '', big: 0, port: 21213 }, LS.get('bdv-live-options', {})), air: false, phase: 'salle', T: 0, etat: 'off', ws: null, demo: false, boss: false, night: false,
  P: [], wait: [], ban: new Set(), fans: new Map(), strk: new Map(), goal: 0, cr: [0, 0], pred: new Map(), queue: [], champ: LS.get('bdv-live-champion', null), said: '', n: 0,
  save() { LS.set('bdv-live-options', this.o); },
  get cap() { return this.o.size - (this.o.me ? 1 : 0); }, get mul() { return CROWD[this.o.big][1]; }, get lvl() { return GOALS.filter(q => this.goal >= q[1] * this.mul).length; },
  /* ───── connexion au live ───── */
  connect() {
    this.want = true; clearTimeout(this.re); if (this.ws) return; this.etat = 'attente'; let w; try { w = this.ws = new WebSocket(`ws://127.0.0.1:${this.o.port}/`); } catch (e) { this.etat = 'absent'; return this.stat(); }
    w.onopen = () => { this.etat = 'ok'; this.demo = false; this.stat(); }; w.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (_) { return; } this.raw(m); };
    w.onclose = () => { if (this.ws !== w) return; this.ws = null; this.etat = 'absent'; this.stat(); if (this.want) this.re = setTimeout(() => this.connect(), 5000); }; this.stat();
  },
  cut() { this.want = false; clearTimeout(this.re); const w = this.ws; this.ws = null; if (w) w.close(); this.etat = 'off'; this.stat(); },
  /* message brut du live → événement simple */
  raw(m) {
    const d = m && m.data; if (!d || typeof d !== 'object') return; const u = String(d.uniqueId || d.userId || '').slice(0, 40), n = clean(d.nickname) || clean(d.uniqueId), num = v => Math.max(0, Math.min(1e6, +v || 0)); if (!u) return; const k = m.event;
    if (k === 'chat') this.ev({ k, u, n, txt: String(d.comment || '').slice(0, 80) }); else if (k === 'like') this.ev({ k, u, n, c: num(d.likeCount) || 1 }); else if (k === 'follow' || k === 'share') this.ev({ k, u, n });
    else if (k === 'gift') { /* une série envoie plusieurs messages avec un compteur qui monte : on ne compte que ce qui s'ajoute */
      const g = d.giftDetails || d.gift || d.extendedGiftInfo || {}, id = u + '|' + (d.giftId ?? g.id ?? d.giftName) + '|' + (d.groupId || ''), c = Math.max(1, num(d.repeatCount)), old = this.strk.get(id) || 0, add = c >= old ? c - old : c; if (d.repeatEnd) this.strk.delete(id); else this.strk.set(id, c); if (this.strk.size > 500) this.strk.clear();
      if (add > 0) this.ev({ k, u, n, c: add, coins: add * (num(d.diamondCount ?? g.diamondCount ?? g.diamond_count) || 1), gift: clean(d.giftName || g.giftName || g.name) || 'cadeau' });
    }
  },
  fan(u, n) { let f = this.fans.get(u); if (!f) { if (this.fans.size > 5000) this.fans.clear(); this.fans.set(u, f = { n, pts: 0, good: 0, side: null, at: -999, tac: -999 }); } if (n) f.n = n; if (RUDE.test(flat(f.n).replace(/[^a-z]/g, ''))) f.n = 'Anonyme'; return f; },
  /* camp soutenu : son propre combattant, sinon le dernier choix, sinon le plus touché */
  side(u, f) { const own = this.own(u); if (own >= 0) return own; if (f.side !== null) return f.side; const w = q => q ? Math.max(q.dmg.h, q.dmg.b) : 0; return w(G.f[1]) > w(G.f[0]) ? 1 : 0; },
  own(u) { return Coupe.s && Coupe.side && !this.boss && ['play', 'antenne'].includes(Game.screen) && this.phase !== 'salle' ? Coupe.side.findIndex(i => Coupe.s.list[i] && Coupe.s.list[i].u === u) : -1; },
  get fight() { return Game.screen === 'play' && Game.playing && Game.phase === 'fight'; },
  ev(e) {
    if (!this.air || this.ban.has(e.u)) return; const f = this.fan(e.u, e.n), t = this.n;
    if (e.k === 'chat') return this.chat(e, f);
    if (e.k === 'like') { f.pts += e.c * .1; this.up(e.c * .15, e.u, f); this.goal += e.c * .1; return this.bars(); }
    if (e.k === 'follow' || e.k === 'share') { if (f[e.k]) return; f[e.k] = 1; f.pts += 8; this.goal += 8; this.up(8, e.u, f); this.toast(f.n, e.k === 'follow' ? 'suit le live, merci' : 'partage le live, merci'); return this.bars(); }
    if (e.k === 'gift') { /* le jeu répond tout de suite et nomme la personne */
      const s = this.side(e.u, f), who = Game.screen === 'play' && G.f[s] ? ' pour ' + G.f[s].name : '', tier = GIFTS.find(q => e.coins >= q[0]) || GIFTS[3]; f.pts += e.coins; f.gift = true; this.goal += e.coins; this.toast(f.n, `${e.gift}${e.c > 1 ? ' ×' + e.c : ''} : ${tier[1].toLowerCase()}${who}`, true); Snd.play('cheer');
      if (this.fight) this.power(tier[1], s, f.n); else if (tier[0] >= 100) this.queue.push([tier[1], e.u, f.n]); else this.cr[s] = Math.min(60, this.cr[s] + 12); this.bars();
    }
  },
  chat(e, f) {
    const x = flat(e.txt), t = this.n; if (/^!?(jouer|joue|je joue|join|play|moi)\b/.test(x)) return this.join(e.u, f.n, x);
    let s = /^1+$/.test(x) ? 0 : /^2+$/.test(x) ? 1 : -1; if (s < 0 && G.f.length === 2 && this.phase !== 'salle') s = G.f.findIndex(q => x === flat(q.name));
    if (s >= 0 && this.phase !== 'salle') { f.side = s; if (Game.screen === 'antenne' && this.phase === 'avant') { this.pred.set(e.u, s); this.bars(); } else if (t - f.at > 90) { f.at = t; f.pts++; this.goal++; this.up(6, e.u, f); this.bars(); } return; }
    /* consignes du viewer dont le combattant est sur le terrain */
    const tac = /^(attaque|attack|fonce)/.test(x) ? 'attaque' : /^(defense|defend|garde|recule)/.test(x) ? 'défense' : ''; if (tac && this.fight && t - f.tac > 240) { const i = this.own(e.u); if (i >= 0) { f.tac = t; this.order(G.f[i], tac); this.toast(f.n, 'demande : ' + tac); } }
  },
  order(q, tac) { if (!q || q.ctrl !== 'ai') return; const L = LEVELS[q.level]; q.tac = tac === 'attaque' ? { ...L, agg: L.agg * 1.45, def: L.def * .75, chain: Math.min(1, L.chain * 1.15) } : { ...L, agg: L.agg * .6, def: Math.min(.97, L.def * 1.15), exact: Math.min(.85, L.exact * 1.2) }; q.tacT = 600; },
  /* ───── inscriptions, gratuites ───── */
  join(u, n, x = '') {
    const st = /tkd|taek/.test(x) ? 'tkd' : /lut/.test(x) ? 'lutte' : /capo/.test(x) ? 'capo' : /box/.test(x) ? 'boxe' : null, q = [...this.P, ...this.wait].find(p => p.u === u); if (!n || n === 'Anonyme' || RUDE.test(flat(n).replace(/[^a-z]/g, ''))) return false; if (q) { if (st) q.style = st; return this.room(); }
    const p = { u, n, ...(st ? { style: st } : {}) }; if (this.phase === 'salle' && this.P.length < this.cap) { this.P.push(p); this.toast(n, 'entre dans le tournoi'); Snd.play('land'); if (this.P.length === this.cap) this.T = 600; } else if (this.wait.length < 64) { this.wait.push(p); this.toast(n, 'est inscrit pour le prochain tournoi'); } else return false; this.room(); return true;
  },
  room() { if (Game.screen === 'live') this.prep(); else if (Game.screen === 'antenne' && this.phase === 'salle') this.draw(); return true; },
  kick(u) { this.P = this.P.filter(p => p.u !== u); this.wait = this.wait.filter(p => p.u !== u); this.ban.add(u); this.room(); },
  /* ───── effets sur le combat ───── */
  up(v, u, f) { if (!this.fight) return; const s = this.side(u, f), k = this.dec > 0 ? 2 : 1; this.cr[s] += v * k / Math.sqrt(this.mul); if (this.cr[s] >= 100) { this.cr[s] = 0; this.power('Ovation', s, 'Le public'); } },
  power(k, s, n) {
    const q = G.f[s]; if (!q || !q.alive || q.out) return; const L = q.lv || (q.lv = { soin: 0, rage: 0 });
    if (k === 'Soin' && L.soin < 32) { L.soin += 8; for (const z in q.dmg) q.dmg[z] = Math.max(0, q.dmg[z] - 8); G.fx.push({ ring: 1, x: q.x, y: q.hipY + 20, t: 0, life: 26, vx: 0, vy: 0, r: 10 }); pop('Soin de ' + n, q.x, q.y + 172); }
    else if ((k === 'Rage' || k === 'Ovation' || k === 'Légende') && L.rage < 4) { L.rage++; q.force = 1.22; q.aura = Math.max(q.aura || 0, k === 'Légende' ? 99999 : k === 'Rage' ? 480 : 300); pop(k === 'Ovation' ? 'Ovation' : k + ' de ' + n, q.x, q.y + 172); Snd.play('level'); } else this.cr[s] = Math.min(90, this.cr[s] + 10);
  },
  confetti() { const W = G.stage.W; for (let i = 0; i < 90; i++) G.fx.push({ c: ['#c5281e', '#ffd23f', '#22456e', '#fdf8ee', '#1f8a4c'][i % 5], x: rnd(-W, W), y: rnd(230, 420), vx: rnd(-1.5, 1.5), vy: rnd(-3.4, -1.6), r: 4, a: rnd(0, 6), t: 0, life: rnd(110, 200) }); },
  /* ───── déroulement ───── */
  start() { /* à l'antenne : salle d'inscription */
    this.air = true; this.phase = 'salle'; this.T = 0; this.goal = 0; this.night = false; this.bossed = false; this.boss = false; this.fans.clear(); this.queue = []; this.P = this.P.slice(0, this.cap); while (this.P.length < this.cap && this.wait.length) this.P.push(this.wait.shift()); if (this.P.length === this.cap) this.T = 600; Coupe.use('live'); Snd.init(); this.hud(true); UI.show('antenne');
  },
  launch() {
    if (this.phase !== 'salle') return; const me = this.o.me ? [{ n: clean(this.o.nom) || 'Hôte', me: 1 }] : [], c = this.champ; Coupe.fresh({ size: this.o.size, quick: this.o.quick, view: 'all', people: [...me, ...this.P.map(p => ({ ...p, ...(c && c.u === p.u ? { skin: 7 } : {}) }))] }); this.P = []; Snd.play('wave'); this.said = ''; this.next();
  },
  resume() { this.air = true; this.goal = 0; this.night = this.bossed = this.boss = false; Snd.init(); this.hud(true); this.next(); },
  next() { this.phase = 'avant'; this.T = Coupe.s.n ? 780 : 960; this.pred.clear(); this.cr = [0, 0]; this.dec = this.decd = 0; for (const f of this.fans.values()) f.side = null; UI.show('antenne'); },
  go() { this.phase = 'combat'; Game.start(); this.bars(); },
  replay() { this.boss ? this.next() : this.next(); },
  pass() { Game.playing = false; if (this.boss) { this.boss = false; return this.end(); } Coupe.sim(); this.said = this.line(); Coupe.done ? this.finish() : this.next(); },
  line() { const S = Coupe.s, l = S.last; return l ? `${S.list[l[0]].n} élimine ${S.list[l[1]].n}` : ''; },
  /* fin d'un combat */
  after(w) {
    w = w < 0 ? 0 : w; let good = 0; for (const [u, s] of this.pred) if (s === w) { good++; const f = this.fans.get(u); if (f) { f.good++; f.pts += 5; } } const n = this.pred.size; this.pred.clear(); if (this.boss) { this.boss = false; this.said = w === 0 ? `${G.f[0].name} bat le Gardien` : 'Le Gardien garde le vide'; this.head = this.said; this.bossWin = w === 0; return this.show(() => this.end()); }
    Coupe.set(Coupe.side[w]); this.head = this.line(); this.said = this.head + (n ? `. ${good} bon${good > 1 ? 's' : ''} pronostic${good > 1 ? 's' : ''} sur ${n}` : ''); this.show(() => Coupe.done ? this.finish() : this.next());
  },
  /* ralenti du coup décisif avant de passer à la suite */
  show(then) { this.phase = 'ralenti'; UI.show('antenne'); Replay.play(then); },
  finish() { const c = Coupe.champ(); if (c.u && !this.demo) { this.champ = { u: c.u, n: c.n }; LS.set('bdv-live-champion', this.champ); } if (this.lvl >= 3 && !this.bossed) { this.bossed = this.boss = true; return this.next(); } this.end(); },
  end() { this.phase = 'fin'; this.T = 3600; this.P = this.wait.splice(0, this.cap); this.confetti(); Snd.play('win'); UI.show('antenne'); this.confetti(); },
  again() { const P = this.P; this.start(); this.P = P.length ? P : this.P; this.draw(); },
  bossSlots() { const c = Coupe.champ(); Coupe.side = [Coupe.s.w[Coupe.s.r][0], -1]; return [{ ctrl: c.me ? 'p1' : 'ai', style: c.style, color: c.color === 6 ? 1 : c.color, skin: c.skin, name: c.n, level: 2 }, { ctrl: 'ai', style: 'lutte', color: 6, skin: 7, name: 'Le Gardien', level: 2 }]; },
  stop() { if (!this.air) return; this.air = false; this.demo = false; this.boss = false; Replay.on = null; this.P = []; this.hud(false); this.cut(); },
  /* une fois par image. Vrai : le monde attend (ralenti en cours) */
  tick() {
    this.n++; if (this.demo) this.fake(); if (Replay.on) { Replay.step(); return true; } const s = Game.screen;
    if (s === 'antenne') {
      if (this.phase === 'fin' && this.n % 200 === 0 && this.lvl) this.confetti();
      if (this.T > 0) { if (--this.T % 60 === 0) this.clock(); if (this.T === 0) { if (this.phase === 'salle') this.launch(); else if (this.phase === 'avant') this.go(); else if (this.phase === 'fin') this.again(); return true; } }
      return false;
    }
    if (s !== 'play' || Game.vsT > 0) return false; if (this.night !== this.lvl >= 2) { this.night = this.lvl >= 2; if (this.night) UI.say('La nuit tombe', 80); }
    for (const q of G.f) { if (q.aura > 0 && --q.aura <= 0) q.force = undefined; if (q.tacT > 0 && --q.tacT <= 0) q.tac = null; }
    if (Game.phase === 'end') { if (Game.t === 1 && this.lvl >= 1) this.confetti(); return false; } if (Game.phase !== 'fight') return false;
    if (this.queue.length) for (const [k, u, n] of this.queue.splice(0)) this.power(k, this.side(u, this.fan(u, n)), n);
    this.cr = this.cr.map(v => Math.max(0, v - .015)); if (this.n % 20 === 0) this.bars();
    /* moment décisif : une vraie fenêtre de 8 secondes, une fois par combat, quand quelqu'un est près de tomber */
    if (!this.decd && G.f.some(q => q.alive && Math.max(q.dmg.h, q.dmg.b) >= 76)) { this.decd = 1; this.dec = 480; Snd.play('bell'); } if (this.dec > 0) this.dec--; if (this.n % 15 === 0) this.prompt(); return false;
  },
  /* répétition : faux viewers, toujours signalés à l'écran */
  fake() {
    const r = Math.random, nm = DEMO[Math.floor(r() * DEMO.length)], e = { u: 'demo-' + nm, n: nm }; if (this.phase === 'salle') { if (this.n % 28 === 0) this.ev({ ...e, k: 'chat', txt: 'jouer' + pickOf(['', '', ' boxe', ' capoeira', ' lutte', ' tkd']) }); return; }
    if (this.n % 14 === 0) { const q = r(); this.ev(q < .62 ? { ...e, k: 'chat', txt: r() < .5 ? '1' : '2' } : q < .84 ? { ...e, k: 'like', c: 1 + Math.floor(r() * 15) } : q < .87 ? { ...e, k: 'share' } : q < .9 ? { ...e, k: 'follow' } : q < .93 ? { ...e, k: 'chat', txt: pickOf(['attaque', 'défense', 'jouer']) } : r() < .75 ? { ...e, k: 'gift', gift: 'Rose', c: 1, coins: 1 } : r() < .8 ? { ...e, k: 'gift', gift: 'Donut', c: 1, coins: 30 } : { ...e, k: 'gift', gift: 'Confettis', c: 1, coins: 100 }); }
  },
  /* ───── affichage en direct ───── */
  hud(on) { $('#lv').hidden = !on; document.body.classList.toggle('air', on); document.body.classList.toggle('demo', on && this.demo); $('#lvF').replaceChildren(); if (on) this.bars(); },
  toast(n, t, gift) { const F = $('#lvF'), p = document.createElement('p'), b = document.createElement('b'); b.textContent = n; p.append(b, ' ' + t); if (gift) p.className = 'gift'; F.append(p); while (F.children.length > 3) F.firstChild.remove(); setTimeout(() => p.remove(), gift ? 6000 : 3500); },
  top(k = 3) { return [...this.fans.values()].filter(f => f.pts >= 1).sort((a, b) => b.pts - a.pts).slice(0, k); },
  bars() {
    if (!this.air) return; const n = this.lvl, a = n ? GOALS[n - 1][1] * this.mul : 0, q = GOALS[Math.min(n, 2)], b = q[1] * this.mul, left = Math.max(0, Math.ceil(b - this.goal)); $('#lvG i').style.width = (n > 2 ? 100 : clamp(100 * (this.goal - a) / (b - a), 0, 100)) + '%'; $('#lvGt').textContent = n > 2 ? 'Tous les paliers sont ouverts' : `Encore ${left} points : ${q[0]}`;
    const play = Game.screen === 'play'; $('#lvC').hidden = !play; if (play) [0, 1].forEach(i => { const e = $('#lvC').children[i]; e.children[1].firstChild.style.width = clamp(this.cr[i], 0, 100) + '%'; if (G.f[i]) e.children[0].textContent = `${i + 1} ${G.f[i].name}`; });
    const v = $('#anV'); if (v && this.phase === 'avant') { const l = [...this.pred.values()], c = [l.filter(s => !s).length, l.filter(s => s).length], T = l.length; [0, 1].forEach(i => { const e = v.children[i], k = T ? Math.round(100 * c[i] / T) : 50; e.style.setProperty('--w', k + '%'); e.lastChild.textContent = T ? k + ' %' : ''; }); }
  },
  prompt() {
    const p = $('#lvP'); p.classList.toggle('hot', this.dec > 0); if (!G.f[1]) return; if (this.dec > 0) { p.textContent = `Moment décisif : 1 et 2 comptent double, ${Math.ceil(this.dec / 60)} s`; return; }
    const l = [`Écris 1 pour ${G.f[0].name}, 2 pour ${G.f[1].name}`, 'Jauge pleine : ovation, ton combattant frappe plus fort', 'Écris JOUER pour entrer dans le prochain tournoi', 'Ton combattant joue ? Écris ATTAQUE ou DÉFENSE', 'Cadeau dès 10 pièces : soin. Dès 100 : rage']; p.textContent = l[Math.floor(this.n / 420) % l.length];
  },
  clock() { const e = $('#anT'); if (e) e.textContent = Math.ceil(this.T / 60); },
  /* écran public entre les combats */
  draw() {
    const B = $('#anB'), ph = this.phase, S = Coupe.s, btn = (a, t, c = '') => `<button data-l="${a}" class="${c}">${t}</button>`; B.className = ph; $('#lvP').textContent = ''; $('#lvC').hidden = true;
    if (ph === 'ralenti') { B.innerHTML = `<h1>${this.head}</h1>`; return; }
    if (ph === 'salle') { const n = this.P.length; B.innerHTML = `<h1>Écris JOUER dans le chat</h1><p>Ton pseudo devient un combattant. C’est gratuit. Ajoute BOXE, TAEKWONDO, LUTTE ou CAPOEIRA pour choisir ton style.</p><div class="cnt"><b>${n} / ${this.cap}</b><span>${this.T ? `Départ dans <b id="anT">${Math.ceil(this.T / 60)}</b> s` : n ? 'Les places libres iront à l’IA' : 'Sois le premier inscrit'}</span></div><ul class="chips">${this.P.map(p => `<li>${p.n}</li>`).join('')}</ul>${this.champ ? `<p>Tenant du titre : ${this.champ.n}. S’il revient, il garde la couronne.</p>` : ''}<div class="host">${btn('launch', 'Lancer le tournoi', 'main')}${btn('panel', 'Régie')}${btn('quit', 'Quitter')}</div>`; return; }
    if (ph === 'avant') {
      const [a, b] = G.f, T = this.top(); B.innerHTML = `<div class="hd"><h1>${this.boss ? 'Défi du public' : Coupe.title()}</h1><b id="anT">${Math.ceil(this.T / 60)}</b></div>${this.said ? `<p>${this.said}.</p>` : ''}<p class="q">Qui va gagner ? Écris 1 ou 2</p><div id="anV"><div><b>1</b><span>${a.name}</span><em></em></div><div><b>2</b><span>${b.name}</span><em></em></div></div>${T.length ? `<p class="top">Le public : ${T.map(f => `<b>${f.n}</b>`).join(', ')}</p>` : ''}${this.boss ? '' : UI.bracket()}<p class="rule">${GIFTS.slice().reverse().map(q => `${q[0]} ${q[0] > 1 ? 'pièces' : 'pièce'} : ${q[1].toLowerCase()}`).join(' · ')}. Facultatif, 18 ans et plus, effets limités par combat.</p><div class="host">${btn('go', 'Combattre', 'main')}${btn('skip', 'Passer')}${btn('panel', 'Régie')}</div>`; this.bars(); return;
    }
    const c = Coupe.champ(), T = this.top(5), best = [...this.fans.values()].filter(f => f.good).sort((x, y) => y.good - x.good)[0]; B.innerHTML = `<h1>${c.n} gagne le tournoi</h1><p>${S.size} combattants${this.said ? '. ' + this.said : ''}.</p>${T.length ? `<h2>Merci à vous</h2><ul class="chips gold">${T.map(f => `<li>${f.n}</li>`).join('')}</ul>` : ''}${best ? `<p>Meilleur pronostiqueur : <b>${best.n}</b>, ${best.good} bon${best.good > 1 ? 's' : ''}</p>` : ''}<p class="q">Écris JOUER pour le prochain tournoi. Il ouvre dans <b id="anT">${Math.ceil(this.T / 60)}</b> s${this.P.length ? `, ${this.P.length} déjà inscrit${this.P.length > 1 ? 's' : ''}` : ''}</p><div class="host">${btn('again', 'Nouveau tournoi', 'main')}${btn('share', 'Partager')}${btn('quit', 'Quitter')}</div>`;
  },
  /* ───── préparation, avant de passer à l'antenne ───── */
  stat() { const e = $('#lpS'); if (e) { e.textContent = { off: 'Non connecté', attente: 'Recherche de TikFinity…', ok: 'Connecté au live', absent: 'TikFinity introuvable. Ouvre-le sur cet ordinateur et connecte ton live. Je réessaie.' }[this.etat]; e.className = this.etat; } const b = $('#lpK'); if (b) b.textContent = this.want ? 'Couper' : 'Connecter'; },
  prep() {
    Coupe.use('live'); const o = this.o, row = (n, h) => `<div class="row"><span>${n}</span>${h}</div>`, sg = (a, l) => `<div class="seg sm">${l.map(([v, n]) => `<button data-l="o" data-k="${a}" data-v="${v}" aria-pressed="${o[a] === v}">${n}</button>`).join('')}</div>`, all = [...this.P, ...this.wait], old = Coupe.s && Coupe.s.n && !Coupe.done, tel = !!window.Appli || Input.touch;
    $('#lpL').innerHTML = `<h2>Tournoi</h2>${row('Combattants', sg('size', [[8, '8'], [16, '16'], [32, '32']]))}${row('Combats', sg('quick', [[1, 'Courts'], [0, 'Normaux']]))}${row('Toi', sg('me', [[0, 'Je présente'], [1, 'Je joue aussi']]))}${o.me ? row('Ton pseudo', `<input id="lpM" maxlength="14" value="${clean(o.nom)}" placeholder="Hôte" autocomplete="off">`) : ''}${row('Public', sg('big', CROWD.map((c, i) => [i, c[0]])))}<p class="note">Durée : environ ${Math.round((o.size - 1) * (o.quick ? .95 : 1.4))} minutes. « Public » règle les paliers à atteindre ensemble.</p>
      <h2>Chat du live</h2>${tel ? '<p class="note">La connexion au chat se fait sur ordinateur, avec TikFinity. Ici, inscris les pseudos à la main et utilise la régie.</p>' : `<div class="row"><span>TikFinity</span><div class="two"><button data-l="link" id="lpK"></button><button data-l="help">Comment faire</button></div></div><p id="lpS" role="status"></p>`}`;
    $('#lpR').innerHTML = `<h2>Inscrits <span>${this.P.length} / ${this.cap}</span></h2><form id="lpF"><input id="lpN" maxlength="80" placeholder="Pseudo, ou plusieurs séparés par une virgule" aria-label="Pseudo à inscrire" autocomplete="off"><button>Ajouter</button></form><ul class="chips">${all.map((p, i) => `<li>${p.n}<button data-l="kick" data-v="${i}" aria-label="Retirer ${p.n}">×</button></li>`).join('')}</ul><div class="stack">${old ? '<button data-l="resume">Reprendre le tournoi en cours</button>' : ''}<button data-l="air" class="main">Passer à l’antenne</button><div class="two"><button data-l="demo">Répétition avec faux viewers</button>${window.opener || tel ? '' : '<button data-l="win">Fenêtre verticale</button>'}</div></div>`; this.list = all; this.stat();
    $('#lpF').onsubmit = e => { e.preventDefault(); const v = $('#lpN').value; for (const n of v.split(/[,;\n]+/).slice(0, 40)) { const c = clean(n); if (c) { const ph = this.phase; this.phase = 'salle'; this.join('main-' + flat(c), c); this.phase = ph; } } this.prep(); $('#lpN').focus(); }; if ($('#lpM')) $('#lpM').oninput = e => { o.nom = clean(e.target.value); this.save(); };
  },
  panel(on = $('#lvR').hidden) { $('#lvR').hidden = !on; if (on) this.names(); },
  names() { $('#rgS').innerHTML = [0, 1].map(i => `<button data-l="cote" data-v="${i}" aria-pressed="${(this.cote || 0) === i}">${i + 1} ${G.f[i] ? G.f[i].name : ''}</button>`).join(''); },
  click(b) {
    const { l, k, v } = b.dataset, o = this.o; Snd.init(); Snd.play('tick');
    if (l === 'o') { o[k] = +v; this.save(); if (this.P.length > this.cap) this.wait.unshift(...this.P.splice(this.cap)); while (this.P.length < this.cap && this.wait.length) this.P.push(this.wait.shift()); this.prep(); const n = $(`#lpL [data-k="${k}"][data-v="${v}"]`); if (n) n.focus({ preventScroll: true }); }
    else if (l === 'link') this.want ? this.cut() : this.connect(); else if (l === 'help') $('#lpH').hidden = !$('#lpH').hidden; else if (l === 'kick') this.kick(this.list[+v].u); else if (l === 'air') { Game.cfg.mode = 'live'; this.start(); } else if (l === 'demo') { Game.cfg.mode = 'live'; this.start(); this.demo = true; this.hud(true); }
    else if (l === 'resume') { Game.cfg.mode = 'live'; this.resume(); } else if (l === 'win') { const h = Math.min(960, screen.availHeight - 90); open(location.pathname + '?live=1', 'bdvlive', `popup,width=${Math.round(h * 9 / 16)},height=${h}`); }
    else if (l === 'launch') this.launch(); else if (l === 'go') { this.T = 0; this.go(); } else if (l === 'skip') this.pass(); else if (l === 'again') this.again(); else if (l === 'quit') { this.stop(); UI.show('live'); } else if (l === 'panel') this.panel();
    else if (l === 'share') { const c = Coupe.champ(), T = this.top(5); Share.open({ t: c.n, s: `gagne le tournoi du live à ${Coupe.s.size}`, who: { ...c, color: COLORS[c.color][1] }, lines: T.length ? ['Avec ' + T.map(f => f.n).join(', ')] : [], foot: 'Écris JOUER au prochain live' }); }
    else if (l === 'cote') { this.cote = +v; this.names(); } else if (l === 'fx') { const n = clean($('#rgN').value) || 'Le public', u = 'main-' + flat(n), f = this.fan(u, n); f.side = this.cote || 0; if (v === 'jouer') { this.join(u, n); $('#rgN').value = ''; } else { const c = +v; this.ev({ k: 'gift', u, n, c: 1, coins: c, gift: 'Cadeau' }); } }
  },
  bind() { for (const q of ['#scr-live', '#scr-antenne', '#lv']) $(q).addEventListener('click', e => { const b = e.target.closest('[data-l]'); if (b) this.click(b); }); for (const q of ['#scr-live', '#lvR']) for (const t of ['keydown', 'keyup']) $(q).addEventListener(t, e => { if (e.target.matches('input') && e.code !== 'Escape') e.stopPropagation(); }); }
};
