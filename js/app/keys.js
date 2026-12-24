'use strict';
/* Écran « Touches » : s'ouvre depuis le menu ou la pause, sans quitter le combat */
const Keys = {
  prof: 'solo', wait: null, from: null, open: false,
  acts: [['U', 'Haut (saute aussi)'], ['Dn', 'Bas'], ['L', 'Gauche'], ['R', 'Droite'], ['J', 'Saut'], ['P', 'Poing'], ['K', 'Pied'], ['T', 'Tête'], ['G', 'Garde'], ['D', 'Esquive']],
  name(a) { return this.acts.find(x => x[0] === a)[1].replace(/ \(.*/, ''); },
  show(prof) { this.from = document.activeElement; this.open = true; if (prof) this.prof = prof; this.wait = null; Input.clear(); $('#keys').hidden = false; this.say(); this.draw(); $('#keysX').focus({ preventScroll: true }); },
  close() { this.open = false; this.wait = null; $('#keys').hidden = true; Input.clear(); if (Game.screen === 'moves') this.help(); if (this.from && this.from.isConnected) this.from.focus({ preventScroll: true }); },
  say(t) { $('#keysH').textContent = t || 'Choisis une case, puis appuie sur la touche voulue.'; },
  draw() {
    $('#keysP').innerHTML = [['solo', 'Seul'], ['p1', 'À deux : joueur 1'], ['p2', 'À deux : joueur 2']].map(([k, n]) => `<button data-p="${k}" aria-pressed="${k === this.prof}">${n}</button>`).join('');
    const w = this.wait; $('#keysL').innerHTML = this.acts.map(([a, n]) => `<div><span>${n}</span>${[0, 1].map(i => { const c = BIND[this.prof][a][i], on = w && w.a === a && w.i === i; return `<button data-k="${a}" data-i="${i}" class="${on ? 'wait' : c ? '' : 'none'}" aria-label="${n}, ${i ? 'deuxième touche' : 'touche'} : ${c ? keyName(c) : 'aucune'}">${on ? 'Appuie…' : c ? keyName(c).replace(/</g, '&lt;') : '+'}</button>`; }).join('')}</div>`).join('');
  },
  pick(a, i) { const n = BIND[this.prof][a].length; this.wait = { a, i: Math.min(i, n) }; this.say(`${this.name(a)} : appuie sur une touche. Échap annule${n > 1 || i < n && n > 1 ? ', Suppr efface' : ''}.`); this.draw(); this.focus(a, this.wait.i); },
  focus(a, i) { const b = $(`#keysL [data-k="${a}"][data-i="${i}"]`); if (b) b.focus({ preventScroll: true }); },
  end(t) { const w = this.wait; this.wait = null; this.say(t); this.draw(); if (w) this.focus(w.a, w.i); },
  key(e) {
    if (!this.open) return; learnKey(e);
    if (!this.wait) { if (e.code === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); this.close(); } return; }
    e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return; const { a, i } = this.wait, c = e.code, B = BIND[this.prof];
    if (c === 'Escape') return this.end();
    if (c === 'Delete' || c === 'Backspace') { if (B[a].length < 2) return this.end('Il faut garder au moins une touche.'); B[a].splice(i, 1); saveBind(); return this.end(`${this.name(a)} : touche effacée.`); }
    if (!c || /^(F\d+|Meta.*|Control.*|Alt.*|ContextMenu|OS.*)$/.test(c)) return this.say('Touche réservée par le navigateur ou Windows. Essaie une autre.');
    /* une touche ne sert qu'une fois : si elle est prise, les deux actions s'échangent leurs touches */
    const old = B[a][i]; let msg = `${this.name(a)} : ${keyName(c)}`;
    for (const p of this.prof === 'solo' ? ['solo'] : ['p1', 'p2']) for (const [b] of this.acts) { const j = BIND[p][b].indexOf(c); if (j < 0 || (p === this.prof && b === a && j === i)) continue;
      const who = this.name(b) + (p !== this.prof ? ` (joueur ${p[1]})` : ''); if (!old && BIND[p][b].length < 2) return this.end(`${keyName(c)} sert déjà pour ${who}.`);
      if (old) { BIND[p][b][j] = old; msg += `. ${who} passe sur ${keyName(old)}`; } else { BIND[p][b].splice(j, 1); msg += `, retirée de ${who}`; } }
    B[a][Math.min(i, B[a].length)] = c; saveBind(); this.end(msg + '.');
  },
  reset() { for (const p of this.prof === 'solo' ? ['solo'] : ['p1', 'p2']) BIND[p] = JSON.parse(JSON.stringify(BIND0[p])); saveBind(); this.end(this.prof === 'solo' ? 'Touches d’origine remises.' : 'Touches d’origine remises pour les deux joueurs.'); },
  /* rappel des touches dans l'écran « Coups » */
  help() { const t = p => [['Bouger', 'U L Dn R'], ['Frapper', 'P K T', ' poing, pied, tête'], ['Défendre', 'G D', ' garde, esquive'], ['Sauter', 'J', ', deux fois en l’air']].map(([n, l, s]) => `<dt>${n}</dt><dd>${l.split(' ').map(a => keyName(BIND[p][a][0]).replace(/</g, '&lt;')).join(' ')}${s ? (s[0] === ',' ? s : ' :' + s) : ''}</dd>`).join(''); $('#mvKeys').innerHTML = t('solo') + `<dt class="sep">À deux</dt><dd class="sep">Joueur 1</dd>${t('p1')}<dt class="sep"></dt><dd class="sep">Joueur 2</dd>${t('p2')}`; }
};
addEventListener('keydown', e => Keys.key(e), true);
$('#keysP').onclick = e => { const b = e.target.closest('button'); if (b) { Keys.prof = b.dataset.p; Keys.wait = null; Keys.say(); Keys.draw(); $(`#keysP [data-p="${Keys.prof}"]`).focus({ preventScroll: true }); } };
$('#keysL').onclick = e => { const b = e.target.closest('button'); if (b) Keys.pick(b.dataset.k, +b.dataset.i); };
$('#keysR').onclick = () => Keys.reset(); $('#keysX').onclick = () => Keys.close(); for (const b of $$('.keysB')) b.onclick = () => Keys.show(Game.playing ? (Input.duo ? 'p1' : 'solo') : undefined);
