'use strict';
/* Progression : expérience, niveaux, tenues débloquées et trois défis par jour */
const SKIN_LV = [1, 1, 2, 3, 4, 5, 7, 9, 11, 14], RANKS = [[1, 'Novice'], [4, 'Apprenti'], [8, 'Combattant'], [13, 'Vétéran'], [20, 'Maître'], [30, 'Légende']];
const TASKS = [
  { id: 'win', n: 3, t: 'Gagne 3 combats' }, { id: 'hits', n: 50, t: 'Place 50 coups' }, { id: 'perfect', n: 4, t: 'Réussis 4 esquives parfaites' }, { id: 'parry', n: 3, t: 'Réussis 3 parades' }, { id: 'thr', n: 5, t: 'Réussis 5 projections' }, { id: 'ender', n: 4, t: 'Termine 4 enchaînements' },
  { id: 'wave', n: 5, max: 1, t: 'Atteins la vague 5 en survie' }, { id: 'kos', n: 15, t: 'Bats 15 ennemis en survie' }, { id: 'cup', n: 1, t: 'Gagne un match de tournoi' }, { id: 'clean', n: 1, t: 'Gagne en 2 manches sans en perdre' },
  { id: 's-boxe', n: 1, t: 'Gagne avec la boxe' }, { id: 's-tkd', n: 1, t: 'Gagne avec le taekwondo' }, { id: 's-lutte', n: 1, t: 'Gagne avec la lutte' }, { id: 's-capo', n: 1, t: 'Gagne avec la capoeira' }];
const dayOf = (d = new Date()) => d.getFullYear() * 1e4 + (d.getMonth() + 1) * 100 + d.getDate();
const Prog = {
  d: Object.assign({ xp: 0, day: 0, n: [0, 0, 0], ok: [0, 0, 0], run: 0, last: 0 }, LS.get('bdv-progres', {})),
  cost: l => 100 + 50 * (l - 1),
  at(xp = this.d.xp) { let l = 1; while (xp >= this.cost(l)) { xp -= this.cost(l); l++; } return { l, xp, need: this.cost(l) }; },
  rank(l) { return RANKS.filter(r => l >= r[0]).pop()[1]; },
  open(skin) { return this.at().l >= SKIN_LV[skinId(skin)]; },
  wear(skin) { return this.open(skin) ? skinId(skin) : 0; },
  /* trois défis tirés du jour : les mêmes toute la journée */
  tasks() {
    const t = dayOf(), d = this.d; if (d.day !== t) { const y = new Date(); y.setDate(y.getDate() - 1); if (d.last !== dayOf(y) && d.last !== t) d.run = 0; d.day = t; d.n = [0, 0, 0]; d.ok = [0, 0, 0]; this.save(); }
    let s = t; const r = n => { s = (s * 48271 + 11) % 2147483647; return s % n; }, l = TASKS.slice(), out = []; r(7); r(7); while (out.length < 3) { const k = l.splice(r(l.length), 1)[0]; if (k.id.startsWith('s-') && out.some(o => o.id.startsWith('s-'))) continue; out.push(k); } return out;
  },
  save() { LS.set('bdv-progres', this.d); },
  /* fin de match : m = { won, wave, kos, cup, clean, style, stats } */
  end(m) {
    const d = this.d, T = this.tasks(), a = this.at(), st = m.stats || {}, got = { win: +m.won, hits: st.hits, perfect: st.perfect, parry: st.parry, thr: st.thr, ender: st.ender, wave: m.wave, kos: m.kos, cup: +(m.cup && m.won), clean: +(m.clean && m.won), ['s-' + m.style]: +m.won }, lines = [];
    let xp = 15 + Math.min(40, st.hits || 0) + 5 * Math.min(8, (st.perfect || 0) + (st.parry || 0)) + (m.wave ? m.wave * 10 + m.kos * 3 : m.won ? 40 + 15 * (m.level || 0) : 0); if (m.title) xp += 150;
    T.forEach((t, i) => { if (d.ok[i]) return; const v = got[t.id] || 0; d.n[i] = Math.min(t.n, t.max ? Math.max(d.n[i], v) : d.n[i] + v); if (d.n[i] >= t.n) { d.ok[i] = 1; xp += 60; lines.push('Défi réussi : ' + t.t); if (d.last !== d.day) { d.run++; d.last = d.day; } if (d.ok.every(Boolean)) { xp += 100; lines.push('Les trois défis du jour sont faits'); } } });
    d.xp += xp; const b = this.at(); if (b.l > a.l) { SKIN_LV.forEach((l, i) => { if (l > a.l && l <= b.l) lines.push('Nouvelle tenue : ' + SKINS[i]); }); } this.save(); return { xp, a, b, up: b.l > a.l, lines };
  },
  bar(a, from) { return `<div class="xp" role="img" aria-label="${a.xp} points sur ${a.need}"><i style="width:${Math.round(100 * a.xp / a.need)}%${from !== undefined ? `;--from:${Math.round(from)}%` : ''}"></i></div>`; },
  card() { const a = this.at(), T = this.tasks(), d = this.d; return `<div class="pTop"><b>Niveau ${a.l}</b><span>${this.rank(a.l)}</span></div>${this.bar(a)}<h2>Défis du jour</h2><ul>${T.map((t, i) => `<li class="${d.ok[i] ? 'ok' : ''}"><span>${t.t}</span><b>${d.ok[i] ? 'Fait' : d.n[i] + ' / ' + t.n}</b></li>`).join('')}</ul>${d.run > 1 ? `<p>${d.run} jours de suite</p>` : ''}`; },
  result(r) { return `<div class="pTop"><b>Niveau ${r.b.l}${r.up ? ' atteint' : ''}</b><span>+ ${r.xp} points</span></div>${this.bar(r.b, r.up ? 0 : 100 * r.a.xp / r.a.need)}${r.lines.length ? `<ul>${r.lines.map(l => `<li class="ok"><span>${l}</span></li>`).join('')}</ul>` : ''}`; }
};
