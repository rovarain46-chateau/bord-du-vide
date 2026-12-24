'use strict';
/* touches par action (deux au plus), modifiables dans l'écran « Touches » */
const BIND0 = { solo: { U: ['KeyW', 'ArrowUp'], Dn: ['KeyS', 'ArrowDown'], L: ['KeyA', 'ArrowLeft'], R: ['KeyD', 'ArrowRight'], J: ['Space'], P: ['KeyJ'], K: ['KeyK'], T: ['KeyL'], G: ['KeyU'], D: ['KeyI', 'ShiftLeft'] },
  p1: { U: ['KeyW'], Dn: ['KeyS'], L: ['KeyA'], R: ['KeyD'], J: ['Space'], P: ['KeyF'], K: ['KeyG'], T: ['KeyH'], G: ['KeyR'], D: ['KeyT'] },
  p2: { U: ['ArrowUp'], Dn: ['ArrowDown'], L: ['ArrowLeft'], R: ['ArrowRight'], J: ['Enter'], P: ['KeyK'], K: ['KeyL'], T: ['Semicolon'], G: ['KeyO'], D: ['KeyP'] } };
const BIND = JSON.parse(JSON.stringify(BIND0)), KEYS = { solo: {}, p1: {}, p2: {} };
function mapKeys() { for (const p in BIND) { KEYS[p] = {}; for (const a in BIND[p]) for (const c of BIND[p][a]) KEYS[p][c] = a; } }
function saveBind() { mapKeys(); try { localStorage.setItem('bdv-touches', JSON.stringify(BIND)); } catch (e) { } }
try { const o = JSON.parse(localStorage.getItem('bdv-touches')); for (const p in BIND0) if (o && o[p]) { const seen = new Set(), n = {}; let ok = true; for (const a in BIND0[p]) { n[a] = [].concat(o[p][a] || []).filter(c => typeof c === 'string' && c && !seen.has(c) && seen.add(c)).slice(0, 2); if (!n[a].length) ok = false; } if (ok) BIND[p] = n; } } catch (e) { }
mapKeys();
/* nom affiché : celui du clavier réel quand on le connaît, sinon AZERTY en français */
const LAB = { Space: 'Espace', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Enter: 'Entrée', ShiftLeft: 'Maj gauche', ShiftRight: 'Maj droite', Tab: 'Tab', CapsLock: 'Verr. maj', NumpadEnter: 'Entrée pavé', NumpadAdd: 'Pavé +', NumpadSubtract: 'Pavé −', NumpadMultiply: 'Pavé ×', NumpadDivide: 'Pavé ÷', NumpadDecimal: 'Pavé .', Insert: 'Inser', Home: 'Début', End: 'Fin', PageUp: 'Page ↑', PageDown: 'Page ↓' };
const AZ = /^fr(?!-(CA|CH))/i.test(navigator.language || '') ? { KeyW: 'Z', KeyA: 'Q', KeyQ: 'A', KeyZ: 'W', Semicolon: 'M', KeyM: ',' } : { Semicolon: ';' }, REAL = {};
function keyName(c) { return LAB[c] || REAL[c] || AZ[c] || c.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Pavé '); }
function learnKey(e) { if (e.code && !LAB[e.code] && !/^Numpad/.test(e.code) && e.key && e.key.length === 1 && !e.shiftKey && !e.altKey && !e.ctrlKey && e.key.trim()) REAL[e.code] = e.key.toUpperCase(); }
try { if (navigator.keyboard && navigator.keyboard.getLayoutMap) navigator.keyboard.getLayoutMap().then(m => { for (const [c, k] of m) if (!LAB[c] && k.trim()) REAL[c] = k.toUpperCase(); }).catch(() => { }); } catch (e) { }
const Input = { held: [{}, {}], edges: [[], []], stick: { x: 0, y: 0, id: null }, touch: false, duo: false, pads: [{}, {}],
  down(p, a, touch) { if (!this.held[p][a]) { this.held[p][a] = true; this.edges[p].push(a); if (a === 'U' && !touch) this.edges[p].push('J'); } },
  up(p, a) { this.held[p][a] = false; }, clear() { this.held = [{}, {}]; this.edges = [[], []]; this.stick.x = this.stick.y = 0; this.stick.id = null; },
  apply(p, f) {
    const h = this.held[p], c = f.cmd; let x = (h.R ? 1 : 0) - (h.L ? 1 : 0), y = (h.U ? 1 : 0) - (h.Dn ? 1 : 0), g = !!h.G;
    if (p === 0 && this.stick.id !== null) { x = this.stick.x; y = this.stick.y; }
    const gp = this.pad(p); if (gp) { const ax = gp.axes[0] || 0, ay = -(gp.axes[1] || 0), b = i => gp.buttons[i] && gp.buttons[i].pressed; if (Math.hypot(ax, ay) > .3) { x = ax; y = ay; } if (b(14)) x = -1; if (b(15)) x = 1; if (b(12)) y = 1; if (b(13)) y = -1; if (b(5) || b(7)) g = true;
      const map = { P: 2, K: 3, T: 1, J: 0, D: 4, D2: 6, G: 5, G2: 7 }, o = this.pads[p]; for (const k in map) { const v = b(map[k]); if (v && !o[k]) this.edges[p].push(k[0]); o[k] = v; } }
    c.x = x; c.y = y; c.G = g; for (const e of this.edges[p]) if (e in f.buf) f.buf[e] = 9; this.edges[p].length = 0;
  },
  pad(p) { try { const l = [...navigator.getGamepads()].filter(Boolean); return l[p] || null; } catch (e) { return null; } } };
addEventListener('keydown', e => { learnKey(e); if (!Game.playing || Game.paused) return; for (const [m, p] of Input.duo ? [[KEYS.p1, 0], [KEYS.p2, 1]] : [[KEYS.solo, 0]]) if (m[e.code]) { e.preventDefault(); if (!e.repeat) Input.down(p, m[e.code]); } });
addEventListener('keyup', e => { for (const [m, p] of Input.duo ? [[KEYS.p1, 0], [KEYS.p2, 1]] : [[KEYS.solo, 0]]) if (m[e.code]) Input.up(p, m[e.code]); });
addEventListener('blur', () => Input.clear());
function initTouch() { /* place et taille : voir pads.js */
  const zone = document.getElementById('stick'), knob = document.getElementById('knob'), base = document.getElementById('base'), R = 52; let ox = 0, oy = 0;
  const mv = e => { let x = (e.clientX - ox) / R, y = -(e.clientY - oy) / R; const l = Math.hypot(x, y); if (l > 1) { ox += (x - x / l) * R * .5; oy -= (y - y / l) * R * .5; x /= l; y /= l; } Input.stick.x = Math.abs(x) < .22 ? 0 : x; Input.stick.y = Math.abs(y) < .3 ? 0 : y; base.style.transform = `translate(${ox}px,${oy}px)`; knob.style.transform = `translate(${x * R * .62}px,${-y * R * .62}px)`; };
  zone.addEventListener('pointerdown', e => { if (Input.stick.id !== null) return; Input.stick.id = e.pointerId; ox = e.clientX; oy = e.clientY; base.classList.add('on'); try { zone.setPointerCapture(e.pointerId); } catch (_) { } mv(e); });
  zone.addEventListener('pointermove', e => { if (e.pointerId === Input.stick.id) mv(e); });
  for (const n of ['pointerup', 'pointercancel']) zone.addEventListener(n, e => { if (e.pointerId === Input.stick.id) { Input.stick.id = null; Input.stick.x = Input.stick.y = 0; base.classList.remove('on'); knob.style.transform = ''; } });
  for (const b of document.querySelectorAll('#pads button')) {
    b.addEventListener('pointerdown', e => { e.preventDefault(); b.classList.add('on'); Input.down(0, b.dataset.k, true); try { b.setPointerCapture(e.pointerId); } catch (_) { } });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, () => { b.classList.remove('on'); Input.up(0, b.dataset.k); });
  }
  document.addEventListener('contextmenu', e => { if (Game.playing) e.preventDefault(); });
}
