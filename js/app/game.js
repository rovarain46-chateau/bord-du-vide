'use strict';
/* Déroulement d'un match : combattants, manches, score. Aucun élément d'interface ici, seulement des appels à UI. */
const LS = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } } };
const Opt = Object.assign({ vol: 70, mus: 55, mine: 1, gen: 100, ann: 100, speed: 1, vib: 1, shake: 1, pad: 1, left: 0, pads: null }, LS.get('bdv-options', {}));
const SPEEDS = [['Posée', .72], ['Normale', .85], ['Vive', 1]];
Opt.save = () => { LS.set('bdv-options', Object.assign({}, Opt)); Opt.apply(); }; Opt.apply = () => { G.tempo = SPEEDS[Opt.speed][1]; Snd.vol(Opt.gen / 100); Snd.fx = Opt.vol / 70; Snd.ui = Opt.ann / 100; Zik.vol(Opt.mus * Opt.gen / 1e4); };
const DEF = { mode: 'duel', pals: '0', size: 1, level: 1, stage: 'falaise', rounds: 2, loop: 0, dummy: 'stand', slots: [{ ctrl: 'p1', style: 'boxe', color: 0, skin: 1 }, { ctrl: 'ai', style: 'tkd', color: 1, skin: 2 }, { ctrl: 'ai', style: 'capo', color: 4, skin: 4 }, { ctrl: 'ai', style: 'lutte', color: 5, skin: 6 }] };
/* modes : duel · equipe · parcours · spectateur · entrainement · survie · tournoi · live · lecon · wifi */
const ROUTE = [
  { n: 'Le débutant', skin: 0, style: 'boxe', color: 8, level: 0, stage: 'falaise' }, { n: 'La liane', skin: 4, style: 'capo', color: 4, level: 0, stage: 'bambous' }, { n: 'La semelle', skin: 2, style: 'tkd', color: 1, level: 1, stage: 'toits' }, { n: 'L’étau', skin: 6, style: 'lutte', color: 5, level: 1, stage: 'falaise' },
  { n: 'Les jumeaux', skin: 3, style: 'boxe', color: 2, level: 1, stage: 'toits', duo: { style: 'tkd', color: 3, skin: 3 } }, { n: 'Le balancier', skin: 5, style: 'capo', color: 7, level: 2, stage: 'bambous' }, { n: 'La faux', skin: 9, style: 'tkd', color: 9, level: 2, stage: 'falaise' }, { n: 'Le gardien du vide', skin: 7, style: 'lutte', color: 6, level: 2, stage: 'bambous', rounds: 2 }];
const Game = {
  cfg: Object.assign({}, DEF, LS.get('bordduvide', {})), screen: 'home', playing: false, paused: false, phase: 'fight', t: 0, score: [0, 0], need: 2, round: 1, route: LS.get('bdv-parcours', { at: 0, best: 0 }),
  get train() { return this.cfg.mode === 'entrainement'; }, get cup() { return this.cfg.mode === 'tournoi' || this.cfg.mode === 'live'; }, get watch() { return this.cfg.mode === 'spectateur' || (this.cup && !(this.screen === 'over' ? this.own : Coupe.mine)); }, get remote() { return Net.role === 'guest'; },
  /* places 0 et 2 : équipe de gauche · 1 et 3 : équipe de droite */
  slots() {
    const c = this.cfg, s = c.slots.slice(0, c.size * 2).map(x => ({ ...x })); if (c.mode === 'wifi') return Net.slots();
    if (c.mode === 'parcours') { const r = ROUTE[this.route.at], out = [{ ...c.slots[0], ctrl: 'p1' }, { ctrl: 'ai', style: r.style, color: r.color, skin: r.skin, name: r.n, level: r.level }]; if (r.duo) { out[1].name = 'Jumeau'; out.push({ ctrl: 'ai', style: 'lutte', color: 4, name: 'Allié', level: 1 }, { ctrl: 'ai', name: 'Jumelle', level: r.level, ...r.duo }); } for (const o of out.slice(1)) if (o.color === out[0].color) o.color = o.color === 9 ? 8 : 9; return out; }
    if (this.cup) return Live.boss ? Live.bossSlots() : !Coupe.s || Live.air && Live.phase === 'salle' ? mixOf(Object.keys(STYLES)).slice(0, 2).map((k, i) => ({ ctrl: 'ai', style: k, color: i ? 2 : 0, skin: 0, name: STYLES[k].n, level: 2 })) : Coupe.slots();
    if (c.mode === 'survie') { const P = [{ ...c.slots[0], ctrl: 'p1' }], n = c.pals === 'p2' ? 0 : +c.pals || 0; if (c.pals === 'p2' && !Input.touch) P.push({ ...c.slots[1], ctrl: 'p2' }); for (let i = 0; i < n; i++) P.push({ ...c.slots[2 + i], ctrl: 'ai', level: 1, name: n > 1 ? 'Allié ' + (i + 1) : 'Allié' }); for (let i = 1; i < P.length; i++) while (P.slice(0, i).some(q => q.color === P[i].color)) P[i].color = (P[i].color + 1) % 9; return Survie.slots(P); }
    if (this.watch) for (const x of s) x.ctrl = 'ai'; if (this.train || c.mode === 'lecon') { s.length = 2; s[1].ctrl = 'ai'; } if (c.mode === 'duel' || c.mode === 'equipe' || this.train || c.mode === 'lecon') s[0].ctrl = 'p1'; return s;
  },
  build(slots, level, stage) {
    G.stage = STAGES[stage]; G.horde = null; const me = slots.filter(s => s.ctrl !== 'ai').length, two = slots.length > 2;
    G.f = slots.map((s, i) => { const side = s.team ?? i % 2; return new Fighter({ slot: i, team: side, ctrl: s.ctrl, style: s.style, color: COLORS[s.color][1], skin: skinId(s.skin), level: s.level ?? (side === 0 && me ? Math.min(level === 3 ? 1 : level, 2) : level), name: s.name || (s.ctrl === 'p1' ? (me > 1 ? 'Joueur 1' : 'Toi') : s.ctrl === 'p2' ? 'Joueur 2' : side === 0 && me ? 'Allié' : !me ? STYLES[s.style].n : two ? 'Rival ' + (i === 1 ? 1 : 2) : 'Rival') }); });
    if (!me && !two && G.f[0].name === G.f[1].name) G.f[1].name += ' 2'; this.place(); if (Survie.on) Survie.prepare(); if (this.cup && Coupe.s && Coupe.s.quick) for (const f of G.f) f.frag = 1.55;
  },
  spot(i) { if (Survie.on) return [0, -95, 95, -190][i] ?? 0; return (i % 2 ? 1 : -1) * (Math.min(130, G.stage.W * .42) + (i > 1 ? 82 : 0)); },
  place() { G.f.forEach((f, i) => { const x = this.spot(i); f.spawn(x, -Math.sign(x) || 1); }); G.fx = []; G.pops = []; G.slow = 0; G.ts = 1; G.stop = 0; G.shake = G.punch = 0; G.focus = null; },
  start(quick) {
    const c = this.cfg, m = c.mode, r = ROUTE[this.route.at]; Snd.init(); this.no = (this.no || 0) + 1; if (m !== 'lecon' && m !== 'wifi') LS.set('bordduvide', c);
    this.build(this.slots(), this.train || m === 'lecon' ? 3 : c.level, m === 'parcours' ? r.stage : this.cup ? Coupe.stage() : m === 'lecon' ? 'falaise' : c.stage);
    if (Survie.on) Survie.prepare(); if (G.f[0].ctrl === 'p1') G.f[0].skin = Prog.wear(G.f[0].skin);
    this.score = [0, 0]; this.need = this.train || m === 'lecon' ? 0 : m === 'parcours' ? r.rounds || 1 : this.cup ? (Coupe.s.w[Coupe.s.r].length === 2 && !Live.boss ? 2 : 1) : Survie.on ? 1 : c.rounds; this.round = 1; this.playing = true; this.paused = false; Input.duo = G.f.some(f => f.ctrl === 'p2') && !Input.touch; Input.clear(); this.speed = 1;
    UI.show('play'); this.own = this.cup && Coupe.mine; Replay.clear(); this.vsT = quick || this.need === 0 || Survie.on ? 0 : 84; if (this.vsT) UI.versus(); this.intro(); moveCam(true); cam.z *= .8; if (m === 'lecon') Lesson.begin(); Net.onStart();
  },
  intro() { this.phase = 'intro'; this.t = 0; if (this.need && !this.vsT) UI.say(Survie.on ? 'Survie' : this.need === 1 ? 'Prêts' : 'Manche ' + this.round, 60); if (!this.need) { this.phase = 'fight'; } },
  control(f) {
    const c = f.cmd, s = this.screen, ph = this.phase, quiet = () => { c.x = c.y = 0; c.G = false; };
    if (s === 'moves' && f.slot === 1 || s === 'setup' || s === 'moves' || s === 'route' || s === 'arena' || s === 'antenne') return quiet();
    if (ph === 'intro' && this.playing) { quiet(); if (f.ctrl === 'p1' || f.ctrl === 'p2') Input.edges[f.ctrl === 'p2' ? 1 : 0].length = 0; return; }
    if (ph === 'end' && f.alive && !f.out && f.team === this.win) return quiet();
    if (f.ctrl === 'p1') Input.apply(0, f); else if (f.ctrl === 'p2') Input.apply(1, f); else if (f.ctrl.startsWith('net')) Net.apply(f); else if (this.cfg.mode === 'lecon' && this.playing) Lesson.dummy(f); else if (this.train && this.playing && f.slot === 1) this.dummy(f); else think(f);
  },
  /* partenaire d'entraînement : immobile, en garde, attaque lente, ou vraie IA */
  dummy(f, k = this.cfg.dummy) {
    const c = f.cmd; if (k === 'ai') { f.level = this.cfg.level; if (f.ai && !f.ai.want) f.ai = null; return think(f); } f.ai = f.ai || { hold: 0 }; f.level = 3; c.x = c.y = 0; c.G = k === 'guard'; if (k !== 'attack') return;
    const e = f.enemy, d = e ? Math.abs(e.x - f.x) : 999; f.wait = (f.wait || 0) + 1; if (!e) return; if (d > 96) c.x = Math.sign(e.x - f.x) * .8; else if (f.wait > 75 && f.state === 'stand') { f.wait = 0; press(f, ['P', 'K'][Math.floor(Math.random() * 2)], ['', 'F', 'D'][Math.floor(Math.random() * 3)]); }
  },
  step() {
    if (this.remote && this.playing) return Net.play();
    if (this.vsT > 0) { if (--this.vsT === 0) { UI.versus(false); this.intro(); } return; }
    if (Live.air && Live.tick()) return;
    UI.tick(); this.t++; const ph = this.phase, s = this.screen, live = [0, 1].map(t => G.f.some(f => f.team === t && f.alive && !f.out));
    for (const f of G.f) this.control(f); stepWorld(); Net.push(); if (this.playing) Replay.rec();
    if (s === 'setup' || s === 'route' || s === 'arena' || s === 'antenne') return this.keepSpots(); if (s === 'moves') return UI.demoStep();
    if (G.horde && this.playing) { if (ph === 'intro') { if (this.t > 50) { this.phase = 'fight'; Survie.next(); } } else if (ph === 'fight') Survie.tick(); else if (this.t > 130) this.over(); return; }
    if (ph === 'intro' && this.playing && this.t === 6 && this.round === 1 && this.need) for (const f of G.f) if (f.state === 'stand') f.go(f.S.salut, 16);
    if (ph === 'intro' && this.t > 62) { this.phase = 'fight'; if (this.playing) { UI.say('Combattez', 42); Snd.play('bell'); } }
    if (ph === 'fight') {
      if (!this.need && this.playing) for (const f of G.f) { if (f.comboT <= 0 && f.alive) for (const z in f.dmg) f.dmg[z] = Math.max(0, f.dmg[z] - .5); }
      if (this.cfg.mode === 'lecon' && this.playing) Lesson.tick();
      if (!live[0] || !live[1]) { this.phase = 'end'; this.t = 0; this.win = live[0] ? 0 : live[1] ? 1 : -1; const l = G.f.filter(f => f.team !== this.win).pop(); if (this.playing) UI.say(l && l.out && l.state !== 'ko' ? 'Éjecté !' : 'K.O.', 95); }
    } else if (ph === 'end') {
      for (const f of G.f) if (this.t > 70 && f.team === this.win && f.alive && f.state === 'stand' && f.ground) f.go(f.S.win, 12);
      if (this.t === 1 && this.win >= 0 && this.need && this.playing) this.score[this.win]++;
      if (this.t > (this.need ? 175 : 90) && s !== 'over') { if (this.playing && this.need && this.score[this.win] >= this.need) return this.over(); if (!this.playing) return this.attract(); this.round++; this.place(); this.intro(); }
    }
  },
  over() {
    Replay.keep(); this.playing = false; const c = this.cfg, w = this.win, me = G.f.filter(f => f.ctrl !== 'ai'), solo = me.length === 1 || me.every(f => f.team === (me[0] || {}).team), won = me.length > 0 && me[0].team === w;
    let title = !me.length ? (G.f.find(f => f.team === w) || G.f[0]).name + ' gagne' : solo ? (won ? 'Victoire' : 'Défaite') : (me.find(f => f.team === w) || me[0]).name + ' gagne', next = null;
    if (c.mode === 'parcours') { const R = this.route; if (won) { R.at++; R.best = Math.max(R.best, R.at); next = R.at < ROUTE.length ? 'Suivant' : 'Terminer'; if (R.at >= ROUTE.length) { title = 'Parcours terminé'; R.done = (R.done || 0) + 1; } } LS.set('bdv-parcours', R); }
    this.fin = {}; if (this.cup) { if (Live.air) return Live.after(w); const own = this.own, nm = Coupe.title(); Coupe.set(Coupe.side[w < 0 ? 0 : w]); if (!own) return UI.show('arena'); const t = Coupe.done && won; this.fin = { cup: true, title: t }; title = t ? 'Tournoi gagné' : won ? Coupe.won1(nm) : 'Éliminé'; next = Coupe.done ? 'Voir le tableau' : 'Suite du tournoi'; }
    if (Survie.on) { this.fin = { rec: Survie.close() }; title = this.fin.rec ? 'Nouveau record' : 'Vague ' + Survie.wave; next = 'Rejouer'; }
    UI.result(title, won, next); Net.onOver();
  },
  /* fond animé des menus */
  attract() {
    const k = Object.keys(STYLES).sort(() => Math.random() - .5), c = COLORS.map((_, i) => i).filter(i => i !== 9 && i !== 6).sort(() => Math.random() - .5); c.sort((a, b) => (b === 0) - (a === 0)); const st = Object.keys(STAGES);
    this.build([{ ctrl: 'ai', style: k[0], color: c[0], skin: 1 + Math.floor(Math.random() * 9) }, { ctrl: 'ai', style: k[1], color: c[1], skin: 1 + Math.floor(Math.random() * 9) }], 2, this.screen === 'home' ? st[Math.floor(Math.random() * 3)] : this.cfg.stage); G.f.forEach(f => f.level = 2); this.phase = 'intro'; this.t = 40; moveCam(true);
  },
  preview() { this.build(this.slots(), 3, this.cup ? Coupe.stage() : this.cfg.mode === 'parcours' ? ROUTE[Math.min(this.route.at, 7)].stage : this.cfg.stage); this.phase = 'fight'; },
  keepSpots() { G.f.forEach((f, i) => { if (G.horde && f.team) return; const h = this.spot(i); if (f.state === 'stand') { const d = h - f.x; f.cmd.x = Math.abs(d) > 6 ? clamp(d / 40, -1, 1) : 0; if (Math.abs(f.cmd.x) < .3 && f.cmd.x) f.cmd.x = .3 * Math.sign(f.cmd.x); } if (f.out) f.spawn(h, -Math.sign(h)); }); },
  random() { const k = Object.keys(STYLES), r = a => a[Math.floor(Math.random() * a.length)], c = COLORS.map((_, i) => i).sort(() => Math.random() - .5); this.cfg.slots.forEach((s, i) => { s.style = r(k); s.color = c[i]; s.skin = Math.floor(Math.random() * SKINS.length); }); this.cfg.stage = r(Object.keys(STAGES)); },
  pause(p) { if (!this.playing || this.vsT > 0) return; Net.pause(p); this.paused = p; UI.pause(p); Input.clear(); }
};
G.sound = (k, f, d) => { if (!['play', 'over', 'moves', 'setup', 'route', 'arena'].includes(Game.screen)) return; Snd.play(k, d); Net.sound(k, d); Replay.sound(k, d); if ((k === 'hit' || k === 'ko') && Input.touch && Opt.vib && Game.screen === 'play' && f && f.ctrl === 'p1') buzz(k === 'ko' ? 60 : 14); };
function buzz(n) { if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) try { navigator.vibrate(n); } catch (e) { } }
