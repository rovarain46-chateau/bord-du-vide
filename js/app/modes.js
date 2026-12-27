'use strict';
/* Survie par vagues et tournois : règles et état, sans interface */
const FIGHTERS = ['Kaito', 'Moro', 'Zéphyr', 'Brume', 'Tigre', 'Rafale', 'Onyx', 'Sable', 'Comète', 'Racine', 'Foudre', 'Cendre', 'Marée', 'Corbeau', 'Silex', 'Vigie'];
const pickOf = a => a[Math.floor(Math.random() * a.length)], mixOf = a => a.map(v => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map(v => v[1]);
const Survie = {
  wave: 0, left: 0, kos: 0, wait: 0, rest: 0, col: 1, best: LS.get('bdv-survie', { w: 0, k: 0 }),
  get on() { return (Game.cfg.mode === 'survie' && ['arena', 'play', 'over'].includes(Game.screen)) || (Game.cfg.mode === 'wifi' && Net.opt.how === 'survie'); },
  foes(n) { return Math.min(4, 2 + n); },
  /* les ennemis occupent des places fixes, réutilisées à chaque arrivée */
  slots(P) { const used = new Set(P.map(p => p.color)); this.pal = COLORS.map((_, i) => i).filter(i => !used.has(i) && i !== 9); return [...P.map(p => ({ ...p, team: 0 })), ...Array.from({ length: this.foes(P.length) }, (_, i) => ({ ctrl: 'ai', team: 1, style: 'boxe', color: this.pal[0], skin: 0, level: 0, name: 'Ennemi ' + (i + 1) }))]; },
  prepare() { this.wave = this.left = this.kos = this.rest = this.fall = 0; this.lives = 1; for (const f of G.f) if (f.team) { f.alive = false; f.out = true; f.free = true; } G.horde = { tok: 1 }; },
  /* tout ce qui rend une vague plus dure que la précédente */
  plan(w, n) { const boss = w % 5 === 0; return { boss, n: boss ? Math.floor(w / 5) + n : 1 + Math.ceil(w * .7) + (n - 1) * 2, max: Math.min(this.foes(n), 1 + Math.floor((w + 1) / 3) + (n > 1 ? 1 : 0)), frag: Math.max(1.1, 4 - w * .17), force: Math.min(1.05, .36 + w * .045), lv: w < 4 ? [0] : w < 8 ? [0, 1] : w < 13 ? [1, 1, 2] : [1, 2, 2], tok: w < 9 && n < 3 ? 1 : 2 }; },
  next() {
    this.wave++; const n = G.f.filter(f => !f.team).length, p = this.p = this.plan(this.wave, n); this.left = p.n; this.wait = 10; this.rest = 0; this.col = this.pal[(this.wave - 1) % this.pal.length]; this.bossIn = p.boss; G.horde.tok = p.tok;
    UI.say(p.boss ? 'Le chef arrive' : 'Vague ' + this.wave, 70); G.sound('wave'); this.tell();
  },
  drop(e) {
    const W = G.stage.W, P = G.f.filter(f => !f.team && f.alive), p = this.p, boss = this.bossIn; this.bossIn = false; let x = 0; for (let k = 0; k < 12; k++) { x = rnd(-W * .8, W * .8); if (P.every(f => Math.abs(f.x - x) > 130)) break; }
    e.style = pickOf(Object.keys(STYLES)); e.S = STYLES[e.style]; e.color = COLORS[boss ? this.pal[(this.wave + 2) % this.pal.length] : this.col][1]; e.skin = boss ? 7 : this.wave > 3 ? pickOf([0, 0, 1, 2, 4, 6]) : 0; e.name = boss ? 'Chef' : 'Ennemi'; e.level = boss ? 2 : pickOf(p.lv); e.boss = boss; e.frag = boss ? Math.max(.7, 1.6 - this.wave * .05) : p.frag; e.force = boss ? Math.min(1.15, .8 + this.wave * .02) : p.force;
    this.land(e, x, 330); this.left--; const b = Net.bagLive(); if (b) (b.look = b.look || []).push([G.f.indexOf(e), e.style, COLORS.findIndex(c => c[1] === e.color), e.skin, e.name]);
  },
  land(f, x, y) { const c = P => P.reduce((a, b) => Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a), o = G.f.filter(q => q.team !== f.team && q.alive); f.rope = null; f.spawn(x, o.length ? Math.sign(c(o).x - x) || 1 : 1); f.free = f.seen = false; f.gone = 0; f.ai = null; f.y = y; f.ground = false; f.vy = -3; f.inv = 24; f.jumps = 0; f.go('air', 16); f.hipY = y + HIP; },
  tell() { const b = Net.bagLive(); if (b) b.horde = [this.wave, this.kos, this.foesLeft(), this.lives]; },
  foesLeft() { return this.left + G.f.filter(f => f.team && f.alive && !f.out).length; },
  tick() {
    const P = G.f.filter(f => !f.team), E = G.f.filter(f => f.team), up = P.filter(f => f.alive && !f.out);
    for (const e of E) if (!e.alive && !e.free) { if (!e.seen) { e.seen = true; this.kos++; if (e.boss) { this.lives = Math.min(2, this.lives + 1); UI.say('Chef battu', 60); } this.tell(); } if (e.out || ++e.gone > 80) { if (!e.out) for (let i = 0; i < 3; i++) dust(e.x + rnd(-20, 20), e.y + 8, 3); e.out = e.free = true; } }
    /* une seconde chance au départ, une autre par chef battu */
    if (!up.length && this.lives > 0) { if (++this.fall > 75) { this.fall = 0; this.lives--; P.forEach((f, i) => { this.land(f, (i - (P.length - 1) / 2) * 90, 330); f.dmg = { h: 20, b: 20, l: 10 }; f.inv = 110; }); UI.say('Seconde chance', 70); G.sound('cheer'); this.tell(); } return; }
    if (!up.length) { Game.phase = 'end'; Game.t = 0; Game.win = 1; UI.say('Fin de la survie', 95); return; }
    if (this.left > 0) { if (--this.wait <= 0 && E.filter(e => !e.free).length < this.p.max) { const e = E.find(q => q.free); if (e) { this.drop(e); this.wait = 46; this.tell(); } } return; }
    if (E.some(e => !e.free)) return;
    if (!this.rest) { this.rest = 130; UI.say('Vague ' + this.wave + ' réussie', 80); G.sound('cheer'); for (const f of P) { for (const z in f.dmg) f.dmg[z] *= this.p.boss ? .2 : .45; if (!f.alive || f.out) { this.land(f, rnd(-90, 90), 330); f.dmg = { h: 35, b: 35, l: 20 }; } } }
    else if (--this.rest <= 1) this.next();
  },
  /* vague atteinte ; vrai si c'est un record */
  close() { const b = this.best, rec = this.wave > b.w || (this.wave === b.w && this.kos > b.k); if (rec) { this.best = { w: this.wave, k: this.kos }; LS.set('bdv-survie', this.best); } return rec; }
};
const ROUNDS = ['Quart de finale', 'Demi-finale', 'Finale'];
const Coupe = {
  s: LS.get('bdv-tournoi', null), won: LS.get('bdv-coupes', 0),
  get live() { return this.s && Array.isArray(this.s.list) && this.s.list.length === 8 && this.s.r < 3 && !this.s.lost; },
  fresh(lvl = 1) { const nm = mixOf(FIGHTERS), st = mixOf([...Object.keys(STYLES), ...Object.keys(STYLES)]), co = mixOf([1, 2, 3, 4, 5, 6, 7, 8]); this.s = { r: 0, lvl, lost: false, list: Array.from({ length: 8 }, (_, i) => i ? { n: nm[i], style: st[i], color: co[i % 8], skin: Math.floor(Math.random() * SKINS.length), f: Math.random() } : { n: 'Toi' }), w: [[0, 1, 2, 3, 4, 5, 6, 7]] }; this.save(); },
  save() { LS.set('bdv-tournoi', this.s); },
  foe() { return this.s.list[this.s.w[this.s.r][1]]; },
  level() { return clamp(this.s.lvl + this.s.r - 1, 0, 2); },
  stage() { return ['toits', 'bambous', 'falaise'][this.s.r]; },
  /* les autres matchs du tour se jouent en coulisses */
  end(won) { const s = this.s, l = s.w[s.r]; if (!won) { s.lost = true; this.save(); return false; } const n = []; for (let i = 0; i < l.length; i += 2) n.push(i === 0 ? 0 : Math.random() * (s.list[l[i]].f + s.list[l[i + 1]].f) < s.list[l[i]].f ? l[i] : l[i + 1]); s.w.push(n); s.r++; if (s.r === 3) { this.won++; LS.set('bdv-coupes', this.won); } this.save(); return s.r === 3; }
};
