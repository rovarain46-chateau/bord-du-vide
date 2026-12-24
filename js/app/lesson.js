'use strict';
/* Leçons : bases communes, puis ce qui fait le style. Chaque étape se valide sur un vrai coup, une vraie garde, une vraie chute. */
const NAMES = { P: 'Poing', K: 'Pied', T: 'Tête', G: 'Garde', D: 'Esquive', J: 'Saut', U: '↑', Dn: '↓' };
const cap = a => `<kbd>${Input.touch ? NAMES[a] : keyName(BIND.solo[a][0]).replace(/</g, '&lt;')}</kbd>`;
const dirCap = d => { const f = G.f[0], r = !f || f.dir > 0; if (d === 'D') return cap('Dn'); if (d === 'U') return cap('U'); const right = (d === 'F') === r; return Input.touch ? `<kbd>${right ? '→' : '←'}</kbd>` : cap(right ? 'R' : 'L'); };
const THROWN = { F: 'vers l’avant', B: 'vers l’arrière', D: 'vers le bas' };
const Lesson = {
  id: 'boxe', i: 0, steps: [], done: 0,
  make(id) {
    const S = STYLES[id], co = Object.entries(S.combos), th = Object.entries(S.m).filter(([, v]) => typeof v === 'string'), st = k => f => f.stats[k] || 0, seq = s => [...s].map(cap).join(' ');
    const combo = ([k, o]) => ({ n: o.n, t: () => `${seq(k)} à la suite, au contact. Le dernier coup est propre à la ${S.n.toLowerCase()} et frappe plus fort.`, dummy: 'stand', v: st('c' + o.n), need: 1 });
    const grab = ([k, v]) => ({ n: THROWS[v].n, t: () => `De tout près : ${dirCap(k[1])} et ${cap('T')}. La projection part ${THROWN[k[1]]}, même à travers une garde.`, dummy: 'guard', v: st('thr'), need: 1 });
    const air = { n: 'Coup en l’air', t: () => `${cap('J')} puis ${cap('K')} pendant le saut.`, dummy: 'stand', v: st('air'), need: 1 }, run = { n: 'Coup lancé', t: () => `Prends de l’élan, puis ${cap('K')} en pleine course.`, dummy: 'stand', v: st('run'), need: 1 };
    const counter = { n: 'Contre', t: () => 'Esquive au dernier moment, puis frappe tout de suite : le coup est renforcé.', dummy: 'attack', v: st('cnt'), need: 1, cue: 'D' };
    const own = id === 'boxe' ? [combo(co[0]), combo(co[1]), counter, grab(th[0])] : id === 'tkd' ? [combo(co[0]), combo(co[1]), air, grab(th[0])] : id === 'lutte' ? [grab(th[0]), grab(th[1]), grab(th[2]), combo(co[1])] : [combo(co[0]), combo(co[1]), run, grab(th[1])];
    return [
      { n: 'Se déplacer', t: () => Input.touch ? 'Avec le stick, va au contact, puis recule.' : `${cap('L')} ${cap('R')} pour aller au contact, puis reculer.`, dummy: 'stand', v: f => { const d = Math.abs(G.f[1].x - f.x); if (d < 105) this.near = 1; return (this.near || 0) + (this.near && d > 190 ? 1 : 0); }, need: 2 },
      { n: 'Frapper', t: () => `${seq('PPP')} : trois coups de poing à la suite.`, dummy: 'stand', v: st('zP'), need: 3 },
      { n: 'Viser les jambes', t: () => `${cap('Dn')} et ${cap('K')}. Sa garde est haute, ses jambes sont libres. Des jambes touchées le ralentissent.`, dummy: 'guard', v: st('leg'), need: 2 },
      { n: 'Se protéger', t: () => `Garde ${cap('G')} appuyé pendant ses coups.`, dummy: 'attack', v: st('block'), need: 3, cue: 'G' },
      { n: 'Esquive parfaite', t: () => `${cap('D')} juste avant l’impact, quand la touche devient jaune. Le temps ralentit.`, dummy: 'attack', v: st('perfect'), need: 1, cue: 'D' },
      ...own,
      { n: 'Éjecter', t: () => `Il est affaibli. Pousse-le hors de l’arène avec tes coups les plus forts.`, dummy: 'stand', v: () => G.f[1].out || !G.f[1].alive ? 1 : 0, need: 1, weak: true }
    ];
  },
  open(id) { const c = Game.cfg; this.back = { mode: c.mode, slots: c.slots, size: c.size }; this.id = id; c.mode = 'lecon'; c.size = 1; c.slots = c.slots.map((s, i) => ({ ...s, ...(i === 0 ? { style: id } : i === 1 ? { style: 'boxe' } : {}) })); if (c.slots[0].color === c.slots[1].color) c.slots[1].color = c.slots[0].color === 1 ? 2 : 1; Game.start(true); },
  leave() { if (this.back) { Object.assign(Game.cfg, this.back); this.back = null; } $('#lesson').hidden = true; },
  begin() { this.i = 0; this.done = 0; this.steps = this.make(this.id); G.f[1].name = 'Partenaire'; this.enter(); },
  enter() { const s = this.steps[this.i], f = G.f[0]; this.wait = 0; this.near = 0; this.base = s.v(f); if (s.need === 2 && this.i === 0) this.base = 0; this.draw(); },
  draw() {
    const e = $('#lesson'), s = this.steps[this.i]; e.hidden = false; e.className = ''; if (!s) { e.className = 'end'; e.innerHTML = `<h2>${STYLES[this.id].n} : leçon terminée</h2><p>Tu connais les bases et les enchaînements du style.</p><div class="acts"><button data-x="fight">Combattre</button><button data-x="learn">Autre style</button></div>`; return; }
    const n = clamp(s.v(G.f[0]) - this.base, 0, s.need); e.innerHTML = `<h2>${s.n}${s.need > 1 && this.i ? ` <small>${n} sur ${s.need}</small>` : ''}</h2><button data-x="skip">Passer</button><p>${s.t()}</p><div class="dots">${this.steps.map((_, i) => `<i class="${i < this.i ? 'on' : i === this.i ? 'now' : ''}"></i>`).join('')}</div>`; this.shown = n; this.dir = G.f[0].dir;
  },
  dummy(f) { const s = this.steps[this.i]; Game.dummy(f, s ? s.dummy : 'stand'); },
  tick() {
    const s = this.steps[this.i], [f, v] = G.f, e = $('#lesson'); if (!s) return; if (s.weak) { for (const z in v.dmg) v.dmg[z] = Math.max(v.dmg[z], 78); }
    if (this.wait > 0) { if (--this.wait === 0) { this.i++; if (this.i < this.steps.length) this.enter(); else { const d = LS.get('bdv-lecons', {}); d[this.id] = 1; LS.set('bdv-lecons', d); Snd.play('bell'); this.draw(); } } return; }
    const n = s.v(f) - this.base; if (n >= s.need) { this.wait = 70; e.className = 'ok'; e.querySelector('h2').textContent = 'Bien joué'; Snd.play('parry'); return; }
    if (clamp(n, 0, s.need) !== this.shown || f.dir !== this.dir) this.draw(); const m = v.move, soon = s.cue && v.state === 'attack' && m && m.a && v.t > m.a[0] - 13 && v.t < m.a[1]; e.classList.toggle('cue', !!soon);
  }
};
$('#lesson').onclick = e => { const b = e.target.closest('[data-x]'); if (!b) return; const x = b.dataset.x; b.blur(); if (x === 'skip') { Lesson.i++; if (Lesson.i < Lesson.steps.length) Lesson.enter(); else Lesson.draw(); } else { const id = Lesson.id; Lesson.leave(); if (x === 'learn') UI.show('learn'); else { Game.cfg.slots[0].style = id; UI.mode('duel'); } } };
