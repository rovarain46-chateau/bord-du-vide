'use strict';
/* Écrans et menus */
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
/* vignettes : le vrai moteur dessine un stickman dans une pose donnée */
const SIGN = { boxe: ['hook', 13], tkd: ['highkick', 19], lutte: ['hammerfist', 9], capo: ['meialua', 25] }, _pc = {};
function portrait(style, color, move, t, w = 120, h = 120, z = .74, dy = 0, dx = 0, flip, halo = '#ffffff') {
  const [tone, skin] = String(color).split('~'); /* couleur~tenue */
  const key = [style, color, move, t, w, h, z, flip, halo].join(); if (_pc[key]) return _pc[key]; const c = document.createElement('canvas'), d = 2, f = new Fighter({ style, color: tone, skin: skinId(+skin), ctrl: 'x', level: 3 }), old = g, st = G.stage; c.width = w * d; c.height = h * d; G.stage = STAGES.falaise;
  f.spawn(0, flip ? -1 : 1); if (REACT[move]) { evalKeys(f.S.react[move], t, f.cur); f.state = 'stand'; } else if (move) { f.move = MOVES[move]; f.tgt = null; f.state = 'attack'; f.t = t; f.pose(0); f.cur.set(f.A); } f.off.fill(0); f.fresh = true; f.hipOff = 0; f.wasG = undefined; f.lk.R = { e: 0, st: 0 }; f.lk.L = { e: 0, st: 0 }; f.sq = f.sqv = 0; f.place(0); if (MOVES[move] && MOVES[move].air) f.hipY = 62;
  g = c.getContext('2d'); g.scale(d, d); g.translate(w / 2 + dx, h - 8 - dy); g.scale(z * h / 120, -z * h / 120); try { drawFighter(f, { halo }); } finally { g = old; G.stage = st; } return _pc[key] = c.toDataURL();
}
function stagePic(id) { if (_pc[id]) return _pc[id]; const c = document.createElement('canvas'), o = [g, VW, VH, cam.x, cam.y, cam.z]; c.width = 240; c.height = 120; g = c.getContext('2d'); VW = 240; VH = 120; cam.x = 0; cam.y = 60; cam.z = .16; const S = STAGES[id]; try { backdrop(id); g.save(); g.translate(120, 74); g.scale(.16, -.16); g.translate(0, -30); slab(0, 0, S.W, 190, THEME[id], true); for (const p of S.plats) slab(p.x, p.y, p.w, 22, THEME[id]); g.restore(); } finally { [g, VW, VH, cam.x, cam.y, cam.z] = o; } return _pc[id] = c.toDataURL('image/jpeg', .85); }
const tint = s => COLORS[s.color][1] + '~' + skinId(s.skin);
const press1 = (a, v, on, inner, more = '') => `<button data-a="${a}" data-v="${v}" aria-pressed="${!!on}" ${more}>${inner}</button>`;
const segs = (a, l, cur) => l.map(([v, n]) => press1(a, v, String(cur) === String(v), n)).join('');
const UI = {
  tab: [0, 1], msgT: 0,
  show(s) {
    const G0 = Game; G0.screen = s; document.body.dataset.s = s; for (const e of $$('.scr')) e.hidden = e.id !== 'scr-' + s; $('#hud').hidden = s !== 'play'; document.body.classList.toggle('watch', G0.watch && s === 'play'); $('#wNext').textContent = G0.cup ? 'Passer ce combat' : 'Autre combat'; document.body.classList.toggle('lecon', G0.cfg.mode === 'lecon' && s === 'play'); if (s !== 'play') { G0.playing = false; $('#msg').classList.remove('go'); $('#lesson').hidden = true; this.versus(false); }
    if (s === 'home') { G0.attract(); $('#prog').innerHTML = Prog.card(); } if (s === 'arena') { if (G0.cfg.mode === 'tournoi') { Coupe.use('tournoi'); if (!Coupe.s) Coupe.fresh(); if (Coupe.s.view === 'mine' && Coupe.s.n) Coupe.skip(); } this.drawArena(); G0.preview(); } if (s === 'live') Live.prep(); if (s === 'antenne') { G0.preview(); Live.draw(); } if (s === 'setup') { this.drawSetup(); G0.preview(); } if (s === 'route') { this.drawRoute(); G0.preview(); } if (s === 'moves') { this.drawMoves(); Keys.help(); } if (s === 'settings') this.drawSettings(); if (s === 'learn') this.drawLearn(); if (s === 'wifi') Net.open();
    if (s === 'play') placePads(); fitView(); moveCam(s !== 'over'); this.focus($('#scr-' + s));
  },
  focus(root) { const b = root && (root.querySelector('.main:not([hidden])') || root.querySelector('button')); if (b && !Input.touch) b.focus({ preventScroll: true }); },
  say(t, n) { const m = $('#msg'); m.textContent = t; m.classList.remove('go'); void m.offsetWidth; m.classList.add('go'); this.msgT = n; Net.say(t, n); },
  tick() { if (this.msgT > 0 && --this.msgT <= 0) $('#msg').classList.remove('go'); },
  /* carton « X contre Y » avant le match */
  versus(on = true) {
    const v = $('#vs'); v.hidden = !on; if (!on) return; for (const t of [0, 1]) { const l = G.f.filter(f => f.team === t); v.children[t].innerHTML = l.map(f => `<img alt="" src="${portrait(f.style, f.color + '~' + skinId(f.skin), SIGN[f.style][0], SIGN[f.style][1], l.length > 1 ? 214 : 300, 260, .66, 0, 0, t === 1, t ? '#a9c3e0' : '#f3b9a8')}">`).join('') + `<b>${l.map(f => f.name).join(' et ')}</b><span>${l.map(f => f.S.n).join(', ') === l.map(f => f.name).join(', ') ? '' : l.map(f => f.S.n).join(', ')}</span>`; v.children[t].style.setProperty('--n', l.length); }
  },
  /* ───── préparation ───── */
  mode(m) { const c = Game.cfg; c.mode = m; c.size = m === 'equipe' ? 2 : m === 'spectateur' ? c.size : 1; if (m === 'entrainement') c.slots[1].ctrl = 'ai'; Snd.init(); this.show(m === 'live' ? 'live' : m === 'parcours' ? 'route' : m === 'survie' || m === 'tournoi' ? 'arena' : 'setup'); },
  title() { const c = Game.cfg; return { duel: '1 contre 1', equipe: '2 contre 2', spectateur: 'IA contre IA', entrainement: 'Entraînement', parcours: 'Parcours', survie: 'Survie', tournoi: 'Tournoi', live: 'Live', wifi: 'Partie Wi-Fi' }[c.mode] || ''; },
  styleCards(i, cur, color) { return `<div class="cards">${Object.values(STYLES).map(S => press1('style', S.id, cur === S.id, `<img alt="" src="${portrait(S.id, cur === S.id ? color : '#171b1f', ...SIGN[S.id], 120, 88, .64)}"><b>${S.n}</b>`, `data-i="${i}"`)).join('')}</div>`; },
  /* tenue : une ligne avec deux flèches */
  skins(i, cur) { return `<div class="skin" role="group" aria-label="Tenue"><button data-a="skin" data-v="-1" data-i="${i}" aria-label="Tenue précédente">‹</button><span aria-live="polite">${SKINS[skinId(cur)]}${i === 0 && !Prog.open(cur) ? `<small>Niveau ${SKIN_LV[skinId(cur)]}</small>` : ''}</span><button data-a="skin" data-v="1" data-i="${i}" aria-label="Tenue suivante">›</button></div>`; },
  bars(id) { const S = STYLES[id]; return `<div class="about"><p>${S.short}</p><dl>${['Vitesse', 'Force', 'Esquive', 'Saisie'].map((n, k) => `<dt>${n}</dt><dd aria-label="${S.bars[k]} sur 5">${'<i class="on"></i>'.repeat(S.bars[k])}${'<i></i>'.repeat(5 - S.bars[k])}</dd>`).join('')}</dl></div>`; },
  swatches(i, cur) { return `<div class="cols" role="group" aria-label="Couleur">${COLORS.map((k, q) => press1('color', q, cur === q, '', `data-i="${i}" aria-label="${k[0]}" title="${k[0]}" style="background:${k[1]}"`)).join('')}</div>`; },
  drawSetup() {
    const c = Game.cfg, fine = !Input.touch, two = c.size === 2, w = Game.watch, tr = Game.train; $('#setT').textContent = this.title();
    for (const t of [0, 1]) {
      const ids = two ? [t, t + 2] : [t]; if (!ids.includes(this.tab[t])) this.tab[t] = ids[0]; const i = this.tab[t], s = c.slots[i];
      const nm = k => w ? (two ? 'IA ' + (k > 1 ? 2 : 1) : 'IA') : k === 0 ? 'Toi' : k === 2 ? 'Allié' : two ? 'Rival ' + (k > 1 ? 2 : 1) : tr ? 'Partenaire' : 'Adversaire';
      const who = !w && !tr && i !== 0 && fine ? `<div class="seg sm">${[['ai', 'IA'], ['p2', 'Joueur 2']].map(([k, n]) => press1('ctrl', k, s.ctrl === k, n, `data-i="${i}"`)).join('')}</div>` : '';
      $('#team' + t).innerHTML = `${two ? `<div class="seg tabs">${ids.map(k => press1('tab', k, k === i, `<i style="background:${COLORS[c.slots[k].color][1]}"></i>${nm(k)}`, `data-i="${t}"`)).join('')}</div>` : `<h2>${nm(i)}</h2>`}${this.styleCards(i, s.style, tint(s))}${this.bars(s.style)}${this.swatches(i, s.color)}${this.skins(i, s.skin)}${who}`;
    }
    $('#optStage').innerHTML = Object.entries(STAGES).map(([k, s]) => press1('stage', k, c.stage === k, `<img alt="" src="${stagePic(k)}"><span>${s.n}</span>`)).join('');
    const row = (n, h) => `<div class="row"><span>${n}</span><div class="seg sm">${h}</div></div>`;
    $('#optRows').innerHTML = (w ? row('Combattants', segs('size', [[1, '1 contre 1'], [2, '2 contre 2']], c.size)) : '') + (tr ? row('Partenaire', segs('dummy', [['stand', 'Immobile'], ['guard', 'Garde'], ['attack', 'Attaque'], ['ai', 'IA']], c.dummy)) : '') + (!tr || c.dummy === 'ai' ? row('Niveau de l’IA', segs('level', LEVELS.slice(0, 3).map((l, i) => [i, l.n]), c.level)) : '') + (tr ? '' : row('Manches', segs('rounds', [[1, '1'], [2, '2'], [3, '3']], c.rounds))) + (w ? row('Enchaîner', segs('loop', [[0, 'Non'], [1, 'Combats au hasard']], c.loop)) : '');
    $('#fight').textContent = w ? 'Lancer le combat' : tr ? 'S’entraîner' : 'Combattre';
  },
  set(b) {
    const { a, v } = b.dataset, i = +b.dataset.i, c = Game.cfg; Snd.init(); Snd.play('tick');
    if (a === 'tab') this.tab[i] = +v; else if (['level', 'rounds', 'loop'].includes(a)) c[a] = +v; else if (a === 'dummy') c.dummy = v; else if (a === 'pals') { c.pals = v; Game.preview(); } else if (a === 'cupLv' || a === 'cupN' || a === 'cupV') { Coupe.fresh(a === 'cupLv' ? { lvl: +v } : a === 'cupN' ? { size: +v } : { view: v }); Game.preview(); } else if (a === 'size') { c.size = +v; Game.preview(); fitView(); } else if (a === 'stage') { c.stage = v; Game.preview(); } else {
      const s = c.slots[i]; if (a === 'color') { const o = c.slots.find((q, k) => k !== i && k < c.size * 2 && q.color === +v); if (o) o.color = s.color; s.color = +v; G.f.forEach((f, k) => { if (c.slots[k] && !['parcours', 'survie', 'tournoi'].includes(c.mode)) f.color = COLORS[c.slots[k].color][1]; else if (k === 0) f.color = COLORS[s.color][1]; }); } else if (a === 'skin') { s.skin = (skinId(s.skin) + +v + SKINS.length) % SKINS.length; const f = G.f[i]; if (f) { f.skin = s.skin; f.rope = null; } } else if (a === 'ctrl') { if (v === 'p2') c.slots.forEach((q, k) => { if (k && q.ctrl === 'p2') q.ctrl = 'ai'; }); s.ctrl = v; }
      else { s.style = v; const f = G.f[i]; if (f) { f.style = v; f.S = STYLES[v]; f.gk = 0; f.go('stand', 14); const p = { boxe: 'hook', tkd: 'spinhook', lutte: 'hammerfist', capo: 'meialua' }[v]; setTimeout(() => { if (['setup', 'route', 'arena'].includes(Game.screen) && f.state === 'stand' && f.style === v) { f.cmd.x = 0; startAttack(f, p); } }, 240); } }
    }
    const sel = `.scr:not([hidden]) [data-a="${a}"][data-v="${v}"]` + (b.dataset.i ? `[data-i="${b.dataset.i}"]` : ''); if (Game.screen === 'route') this.drawRoute(); else if (Game.screen === 'arena') this.drawArena(); else this.drawSetup(); const n = $(sel); if (n) n.focus({ preventScroll: true }); LS.set('bordduvide', c);
  },
  /* ───── survie et tournoi ───── */
  drawArena() {
    const c = Game.cfg, s = c.slots[0], cup = c.mode === 'tournoi', row = (n, h) => `<div class="row"><span>${n}</span><div class="seg sm">${h}</div></div>`; $('#arT').textContent = this.title(); $('#arZ').hidden = !cup || !Coupe.s.n || Coupe.done; $('#arS').hidden = $('#arJ').hidden = $('#arP').hidden = true;
    $('#arMe').innerHTML = `<h2>Toi</h2>${this.styleCards(0, s.style, tint(s))}${this.bars(s.style)}${this.swatches(0, s.color)}${this.skins(0, s.skin)}`;
    if (!cup) { if (Input.touch && c.pals === 'p2') c.pals = '0'; const b = Survie.best; $('#arX').innerHTML = row('Avec toi', segs('pals', [['0', 'Personne'], ['1', 'Un allié'], ['2', 'Deux alliés'], ...(Input.touch ? [] : [['p2', 'Joueur 2']])], c.pals)) + row('Arène', segs('stage', Object.entries(STAGES).map(([k, v]) => [k, v.n]), c.stage)); $('#arN').innerHTML = b.w ? `<b>Record : vague ${b.w}</b><span>${b.k} ennemis battus</span>` : '<b>Tiens le plus longtemps possible</b><span>Tu reprends des forces entre deux vagues.</span>'; $('#arGo').textContent = 'Commencer'; return; }
    const S = Coupe.s, go = $('#arGo'), N = $('#arN');
    $('#arX').innerHTML = (S.n ? '' : row('Combattants', segs('cupN', [[8, '8'], [16, '16'], [32, '32']], S.size)) + row('Autres combats', segs('cupV', [['all', 'Les regarder'], ['mine', 'Les passer']], S.view)) + row('Niveau', segs('cupLv', LEVELS.slice(0, 3).map((l, i) => [i, l.n]), S.lvl))) + this.bracket();
    if (Coupe.done) { const q = Coupe.champ(); N.innerHTML = `<b>${q.me ? 'Tu gagnes le tournoi' : q.n + ' gagne le tournoi'}</b><span>${S.size} combattants${Coupe.won ? ` · Coupes gagnées : ${Coupe.won}` : ''}</span>`; go.textContent = 'Nouveau tournoi'; $('#arP').hidden = false; return; }
    const [A, B] = Coupe.pair().map(i => Coupe.who(i)), mine = Coupe.mine, o = A.me ? B : A, last = S.last && S.view === 'all' ? `${S.list[S.last[0]].n} élimine ${S.list[S.last[1]].n}. ` : '';
    N.innerHTML = `<b>${mine ? Coupe.title() : A.n + ' contre ' + B.n}</b><span>${last}${mine ? `Contre ${o.n}, ${STYLES[o.style].n.toLowerCase()}` : `${Coupe.title()}, ${STYLES[A.style].n.toLowerCase()} contre ${STYLES[B.style].n.toLowerCase()}`}${S.w[S.r].length === 2 ? ', en 2 manches' : ''}</span>`; go.textContent = mine ? 'Combattre' : 'Regarder'; $('#arS').hidden = mine; $('#arJ').hidden = mine; $('#arJ').textContent = S.lost ? 'Voir le gagnant' : 'Jusqu’à mon combat';
  },
  /* tableau : les matchs du tour quand il y a du monde, puis l'arbre des trois derniers tours */
  bracket() {
    const S = Coupe.s, n = S.w[S.r].length, nm = (k, out) => { if (k === undefined || k === null) return '<li class="free"></li>'; const q = Coupe.who(k); return `<li class="${out ? 'out' : ''} ${q.me ? 'me' : ''}"><i style="background:${COLORS[q.color][1]}"></i>${q.n}</li>`; };
    if (n > 8) return `<div class="duels" style="--k:${n / 2}" aria-label="${Coupe.title()}">${Array.from({ length: n / 2 }, (_, i) => { const a = S.w[S.r][2 * i], b = S.w[S.r][2 * i + 1], w = (S.w[S.r + 1] || [])[i]; return `<ol class="${i === S.m ? 'now' : ''}">${nm(a, w === b)}${nm(b, w === a)}</ol>`; }).join('')}</div>`;
    return `<div class="cup">${[8, 4, 2].map(k => { const r = Math.log2(S.size / k), l = S.w[r] || [], w = S.w[r + 1]; return `<ol class="${r === S.r ? 'now' : ''}" aria-label="${ROUND[k]}">${Array.from({ length: k }, (_, i) => nm(l[i], w && w[i >> 1] !== undefined && w[i >> 1] !== l[i])).join('')}</ol>`; }).join('')}</div>`;
  },
  /* ───── parcours ───── */
  drawRoute() {
    const R = Game.route, c = Game.cfg, s = c.slots[0]; if (R.at >= ROUTE.length) R.at = 0; const r = ROUTE[R.at];
    $('#routeMe').innerHTML = `<h2>Toi</h2>${this.styleCards(0, s.style, tint(s))}${this.bars(s.style)}${this.swatches(0, s.color)}${this.skins(0, s.skin)}`;
    $('#routeL').innerHTML = ROUTE.map((q, i) => `<li class="${i < R.at ? 'done' : i === R.at ? 'now' : ''}"><img alt="" src="${portrait(q.style, i <= R.at ? tint(q) : '#59636b', ...SIGN[q.style], 84, 84, .7, 0, 0, true, i === R.at ? '#ffffff' : i < R.at ? '#5b7a9c' : '#152f4e')}"><b>${i + 1}</b></li>`).join('');
    $('#routeN').innerHTML = `<b>${r.n}</b><span>${STYLES[r.style].n}${r.duo ? ' et ' + STYLES[r.duo.style].n.toLowerCase() + ', avec un allié' : ''} · ${STAGES[r.stage].n} · ${LEVELS[r.level].n}${r.rounds ? ' · ' + r.rounds + ' manches' : ''}</span>`; $('#routeGo').textContent = R.at ? 'Combat ' + (R.at + 1) : 'Commencer'; $('#routeZ').hidden = !R.at;
  },
  /* ───── liste des coups ───── */
  mv: 'boxe', demo: null,
  drawMoves() {
    const S = STYLES[this.mv], arrow = { '': '', F: '→ ', B: '← ', D: '↓ ', U: '↑ ' }, bn = { P: 'Poing', K: 'Pied', T: 'Tête' }, L = [], add = (cmd, id) => { const t = id[0] === '@'; L.push([cmd, id, t ? THROWS[id.slice(1)].n : MOVES[id].n]); };
    for (const b of ['P', 'K', 'T']) for (const d of ['', 'F', 'B', 'D', 'U']) { const v = S.m[b + d]; if (!v) continue; if (typeof v === 'string') add(arrow[d] + bn[b], '@' + v); else v.forEach((id, i) => add(arrow[d] + Array(i + 1).fill(bn[b]).join(', '), id)); }
    add('Course + Poing', S.m.RP[0]); add('Course + Pied', S.m.RK[0]); for (const [k, n] of [['AP', 'Saut + Poing'], ['APD', 'Saut + ↓ Poing'], ['AK', 'Saut + Pied'], ['AKF', 'Saut + → Pied'], ['AKD', 'Saut + ↓ Pied']]) add(n, S.m[k][0]);
    const card = ([c, id, n]) => `<button data-id="${id}"><b>${n}</b><span>${c}</span></button>`;
    $('#mvStyles').innerHTML = Object.values(STYLES).map(s => press1('m', s.id, s.id === this.mv, s.n)).join(''); $('#mvCombos').innerHTML = Object.entries(S.combos).map(([k, o]) => card([[...k].map(x => bn[x]).join(', '), '+' + k, o.n])).join(''); $('#mvList').innerHTML = L.map(card).join('');
    Game.build([{ ctrl: 'p1', style: this.mv, color: 0 }, { ctrl: 'ai', style: 'boxe', color: 1 }], 3, 'falaise'); G.f[0].name = G.f[1].name = ''; Game.phase = 'fight'; this.demo = null;
  },
  demoStep() {
    const [a, b] = G.f; for (const f of G.f) { f.grd = 100; f.stale = []; if (f.comboT <= 0) f.dmg = { h: 12, b: 12, l: 12 }; } if (a.out || b.out || Math.abs(a.x) > 330 || Math.abs(b.x) > 420) Game.place(); if (!this.demo && a.state === 'stand' && b.state === 'stand') { const d = Math.abs(b.x - a.x), s = Math.sign(b.x - a.x); a.cmd.x = d > 150 ? .8 * s : d < 90 ? -.8 * s : 0; }
    const D = this.demo; if (!D) return; if (D.air) { if (a.state === 'air' && a.vy < 5) { this.demo = null; startAttack(a, D.id); } } else if (D.seq) { if (D.i >= D.seq.length || a.state === 'stand' && D.i > 0) return void (this.demo = null); if ((D.i === 0 && a.state === 'stand') || (a.contact > 0 && a.t > a.move.a[0] + 2 && D.at !== a.atk)) { a.cmd.x = a.cmd.y = 0; D.at = a.atk; a.buf[D.seq[D.i++]] = 8; } }
  },
  play1(id) { Snd.init(); const [a, b] = G.f; Game.place(); const co = id[0] === '+', m = MOVES[id], t = id[0] === '@', r = co ? 84 : t ? 76 : REACH[a.S.id + id] * .86; a.x = -Math.min(120, r / 2); b.x = Math.min(120, r / 2); a.dir = 1; b.dir = -1; a.cmd.x = a.cmd.y = 0; this.demo = null; if (co) this.demo = { seq: id.slice(1), i: 0 }; else if (m && m.air) { a.buf.J = 5; this.demo = { id, air: 1 }; } else startAttack(a, id); },
  /* ───── réglages ───── */
  drawSettings() {
    const row = (n, h, d = '') => `<div class="row"><span>${n}${d ? `<small>${d}</small>` : ''}</span>${h}</div>`, sg = (a, l, cur) => `<div class="seg">${segs(a, l, cur)}</div>`, yn = [[1, 'Oui'], [0, 'Non']];
    $('#setL').innerHTML = this.vols() + row('Vitesse du jeu', sg('speed', SPEEDS.map((s, i) => [i, s[0]]), Opt.speed)) + row('Secousses de l’écran', sg('shake', yn, Opt.shake))
      + (Input.touch ? row('Vibrations', sg('vib', yn, Opt.vib)) + row('Taille des boutons', sg('pad', [[0, 'Petite'], [1, 'Moyenne'], [2, 'Grande']], Opt.pad)) + row('Main du stick', sg('left', [[0, 'Gauche'], [1, 'Droite']], Opt.left)) + row('Place des boutons', `<button data-a="edit">Déplacer</button>`) : row('Touches du clavier', `<button data-a="keys">Changer</button>`)) + `<div id="zk">${Pistes.panel()}</div>`;
  },
  /* volumes : les mêmes dans les réglages et dans la pause */
  vols(p) { return (p ? '' : `<div class="row"><span>Son</span><div class="seg">${segs('son', [[1, 'Oui'], [0, 'Non']], +Snd.on)}</div></div>`) + [['gen', 'Volume général'], ['mus', 'Musique'], ['vol', 'Coups et chocs'], ['ann', 'Annonces et menus']].map(([k, n]) => `<div class="row vol"><span>${n}</span><input type="range" data-vol="${k}" min="0" max="100" step="5" value="${Opt[k]}" aria-label="${n}"><output>${Opt[k]} %</output></div>`).join(''); },
  volume(e) { const k = e.target.dataset.vol; if (!k) return; Opt[k] = +e.target.value; Opt.save(); Snd.init(); e.target.nextElementSibling.textContent = Opt[k] + ' %'; if (e.type === 'change' && k !== 'mus') Snd.play(k === 'ann' ? 'bell' : 'hit', 7); },
  setting(b) { const { a, v } = b.dataset; Snd.init(); if (a === 'son') return Snd.on !== !!+v ? void $('.snd').click() : undefined; if (a.startsWith('zk')) return Pistes.click(b); if (a === 'keys') return Keys.show(); if (a === 'edit') return PadEdit.open(); Opt[a] = +v; if (a === 'pad' || a === 'left') Opt.pads = null; Opt.save(); Snd.play('tick'); this.drawSettings(); const n = $(`#setL [data-a="${a}"][data-v="${v}"]`); if (n) n.focus({ preventScroll: true }); },
  drawLearn() { const c = Game.cfg.slots[0], done = LS.get('bdv-lecons', {}); $('#learnL').innerHTML = Object.values(STYLES).map(S => `<button data-v="${S.id}"><img alt="" src="${portrait(S.id, tint(c), ...SIGN[S.id], 200, 210, .72, 14)}"><b>${S.n}</b><span>${done[S.id] ? 'Terminé, à revoir quand tu veux' : S.short}</span></button>`).join(''); },
  /* ───── pause et résultat ───── */
  pause(p) { $('#pause').hidden = !p; if (!p) return; const c = Game.cfg, tr = Game.train; $('#pauseX').innerHTML = tr ? `<div class="row"><span>Partenaire</span><div class="seg sm">${segs('dummy', [['stand', 'Immobile'], ['guard', 'Garde'], ['attack', 'Attaque'], ['ai', 'IA']], c.dummy)}</div></div>` : ''; $('#pauseX').insertAdjacentHTML('beforeend', Pistes.row() + this.vols(1)); $('#quit').hidden = c.mode === 'lecon' || c.mode === 'wifi'; $('#restart').hidden = c.mode === 'wifi'; $('#resume').focus(); },
  result(title, won, next) {
    $('#overT').textContent = title; const sv = Survie.on, L = sv ? G.f.filter(f => !f.team) : G.f, two = L.length > 2 || (sv && L.length > 1), me = G.f.find(f => f.ctrl === 'p1'), F = Game.fin || {}; $('#overN').textContent = sv ? `${Survie.kos} ${Survie.kos > 1 ? 'ennemis battus' : 'ennemi battu'}` : `${Game.score[0]} – ${Game.score[1]}`;
    const P = $('#overP'), pr = me && Game.cfg.mode !== 'spectateur' ? Prog.end({ won: !sv && me.team === Game.win, wave: sv ? Survie.wave : 0, kos: sv ? Survie.kos : 0, cup: F.cup, title: F.title, clean: Game.need > 1 && !Game.score[1 - me.team], style: me.S.id, stats: me.stats, level: Math.max(0, ...G.f.filter(f => f.team !== me.team && f.ctrl === 'ai').map(f => f.level)) }) : null; P.hidden = !pr; if (pr) { P.innerHTML = Prog.result(pr); if (pr.up) setTimeout(() => Snd.play('level'), 500); } Snd.play(won ? 'win' : 'lose');
    $('#overS').innerHTML = `<thead><tr><th></th>${L.map(f => `<td><i style="background:${f.color}"></i>${f.name}</td>`).join('')}</tr></thead><tbody>${[['Coups placés', 'hits'], ['Esquives parfaites', 'perfect'], ['Parades', 'parry'], ['Projections', 'thr'], ['Enchaînements', 'ender'], ...(two ? [['Attaques à deux', 'duo']] : [])].map(([n, k]) => { const v = L.map(f => f.stats[k] || 0), m = Math.max(...v); return `<tr><th>${n}</th>${v.map(x => `<td class="${x && x === m ? 'best' : ''}">${x}</td>`).join('')}</tr>`; }).join('')}</tbody>`;
    const a = $('#again'); a.textContent = next || (Game.cfg.mode === 'parcours' ? 'Réessayer' : 'Revanche'); a.dataset.next = next || ''; $('#change').textContent = { parcours: 'Parcours', tournoi: 'Tableau', survie: 'Préparer' }[Game.cfg.mode] || 'Changer'; this.show('over'); clearTimeout(this.loopT); if (Game.cfg.mode === 'spectateur' && Game.cfg.loop) this.loopT = setTimeout(() => { if (Game.screen === 'over' && Game.watch) { Game.random(); Game.start(); } }, 5200);
  }
};
/* zone de l'écran laissée libre par les panneaux */
function fitView() {
  view.l = view.r = view.t = view.b = 0; const s = Game.screen, port = VH > VW, box = q => { const e = $(q); return e ? e.getBoundingClientRect() : { width: 0, height: 0 }; };
  if (s === 'antenne') { view.t = port ? VH * .1 : 20; view.b = port ? VH * .52 : VH * (VH < 481 ? .62 : Live.phase === 'avant' ? .56 : .46); } else if (s === 'play') { view.t = Game.cfg.mode === 'lecon' ? 90 : Live.air ? (port ? VH * .3 : 118) : VH < 460 ? 58 : 78; if (Live.air) view.b = port ? VH * .44 : 40; if (Input.touch && !Game.watch) view.b = port ? Math.min(270, VH * .36) : 6; } else if (s === 'home' || s === 'moves' || s === 'over' || s === 'settings') { const r = box('#scr-' + s + ' .band'); if (port) view.b = r.height; else view.l = r.width; } else if (s === 'setup') { if (port) { view.b = VH * .7; view.t = 74; } else { view.l = box('#team0').width; view.r = box('#team1').width; view.b = box('#opts').height + 6; view.t = 40; } } else if (s === 'arena') { if (port) { view.b = VH * .64; view.t = 74; } else { view.l = box('#arMe').width; view.b = box('#arB').height; } } else if (s === 'route') { if (port) { view.b = VH * .64; view.t = 74; } else { view.l = box('#routeMe').width; view.b = box('#routeB').height; } }
}
function setTouch(v) { if (Input.touch === v) return; Input.touch = v; document.body.classList.toggle('touch', v); if (Game.screen === 'setup') UI.drawSetup(); if (Game.screen === 'settings') UI.drawSettings(); if (Game.screen === 'play') placePads(); fitView(); }
/* flèches et manette : passe au bouton voisin */
function navigate(dx, dy) {
  const top = !$('#keys').hidden ? $('#keys') : !$('#pause').hidden ? $('#pause') : $('.scr:not([hidden])'); if (!top) return; const L = [...top.querySelectorAll('button,input')].filter(b => b.offsetParent && !b.disabled), c = document.activeElement; if (!L.includes(c)) { UI.focus(top); return; }
  if (dx && c.type === 'range') { dx > 0 ? c.stepUp() : c.stepDown(); for (const t of ['input', 'change']) c.dispatchEvent(new Event(t, { bubbles: true })); return; }
  const r = c.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; let best = null, bs = 1e9; for (const b of L) if (b !== c) { const q = b.getBoundingClientRect(), a = q.left + q.width / 2 - x, e = q.top + q.height / 2 - y, f = dx ? a * dx : e * dy, o = dx ? Math.max(0, Math.abs(e) - (r.height + q.height) / 4) : Math.max(0, Math.abs(a) - (r.width + q.width) / 4); if (f > 4 && f + o * 3 < bs) { bs = f + o * 3; best = b; } } if (best) { best.focus(); best.scrollIntoView({ block: 'nearest' }); Snd.play('tick'); }
}
