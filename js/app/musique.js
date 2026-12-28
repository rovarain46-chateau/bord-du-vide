'use strict';
/* Musique composée en direct : thèmes par arène, phrases renouvelées toutes les 32 mesures, intensité qui suit le combat. Aucun fichier à charger. Pistes prend la place si le joueur a ajouté ses musiques. */
const SONGS = {
  menu: { bpm: 84, root: 50, sc: [0, 2, 3, 7, 8], bass: [0, 0, 3, 4], lead: 'koto', kit: .25, dens: .42 },
  falaise: { bpm: 100, root: 50, sc: [0, 2, 3, 7, 8], bass: [0, 3, 0, 4], lead: 'koto', kit: .8, dens: .55 },
  toits: { bpm: 122, root: 45, sc: [0, 3, 5, 7, 10], bass: [0, 0, 2, 4], lead: 'lame', kit: 1, dens: .5, drive: 1 },
  bambous: { bpm: 108, root: 52, sc: [0, 2, 5, 7, 9], bass: [0, 4, 3, 0], lead: 'flute', kit: .7, dens: .4 },
  survie: { bpm: 134, root: 45, sc: [0, 1, 5, 7, 8], bass: [0, 0, 1, 0], lead: 'koto', kit: 1.1, dens: .62, drive: 1 }
};
const Zik = {
  v: .55, bus: null, id: '', step: 0, at: 0, heat: 0,
  vol(v) { this.v = v; },
  init() {
    const c = Snd.ctx; this.bus = c.createGain(); this.bus.gain.value = 0; this.low = c.createBiquadFilter(); this.low.type = 'lowpass'; this.low.frequency.value = 16000; const comp = c.createDynamicsCompressor(); this.bus.connect(this.low); this.low.connect(comp); comp.connect(c.destination);
    /* écho court, pour l'espace */
    const d = c.createDelay(1), f = c.createGain(), w = c.createGain(); d.delayTime.value = .29; f.gain.value = .32; w.gain.value = .26; this.echo = c.createGain(); this.echo.connect(d); d.connect(f); f.connect(d); d.connect(w); w.connect(this.bus);
    /* corde pincée calculée une fois, puis jouée à toutes les hauteurs */
    const n = Math.round(c.sampleRate / 220), len = Math.round(c.sampleRate * 1.7), b = this.str = c.createBuffer(1, len, c.sampleRate), x = b.getChannelData(0); this.strF = c.sampleRate / (n + .5); let last = 0; for (let i = 0; i < n; i++) { last = lerp(last, Math.random() * 2 - 1, .72); x[i] = last; } for (let i = n; i < len; i++) x[i] = .4985 * (x[i - n] + x[i - n - 1 < 0 ? 0 : i - n - 1]); let top = 0; for (const s of x) top = Math.max(top, Math.abs(s)); for (let i = 0; i < len; i++) x[i] *= .9 / top * Math.min(1, (len - i) / 3000);
  },
  hz: m => 440 * Math.pow(2, (m - 69) / 12),
  env(t, a, d, v) { const g = Snd.ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0008, t + a + d); g.connect(this.bus); return g; },
  osc(t, f, d, v, type, a = .005, wet = 0, cut = 0) { const c = Snd.ctx, o = c.createOscillator(), g = this.env(t, a, d, v); o.type = type; o.frequency.setValueAtTime(f, t); if (cut) { const q = c.createBiquadFilter(); q.type = 'lowpass'; q.frequency.setValueAtTime(cut, t); q.frequency.exponentialRampToValueAtTime(cut * .3, t + d); o.connect(q); q.connect(g); } else o.connect(g); if (wet) g.connect(this.echo); o.start(t); o.stop(t + a + d + .03); return o; },
  noise(t, d, f, v, type = 'highpass') { const c = Snd.ctx, s = c.createBufferSource(), q = c.createBiquadFilter(); s.buffer = Snd.noise; q.type = type; q.frequency.value = f; s.connect(q); q.connect(this.env(t, .001, d, v)); s.start(t, Math.random() * .7, d + .05); },
  pluck(t, m, v, wet = 1) { const s = Snd.ctx.createBufferSource(), g = Snd.ctx.createGain(); s.buffer = this.str; s.playbackRate.value = this.hz(m) / this.strF; g.gain.value = v; s.connect(g); g.connect(this.bus); if (wet) g.connect(this.echo); s.start(t); },
  drum(t, v, hi) { const o = this.osc(t, hi ? 170 : 104, hi ? .2 : .42, v, 'sine', .002); o.frequency.exponentialRampToValueAtTime(hi ? 95 : 42, t + (hi ? .09 : .16)); this.noise(t, .035, hi ? 900 : 420, v * .3, 'lowpass'); },
  lead(t, m, d, v) { const k = this.song.lead; if (k === 'koto') this.pluck(t, m, v * 1.1); else if (k === 'flute') { const o = this.osc(t, this.hz(m), d * 1.3, v * .5, 'sine', .05, 1), l = Snd.ctx.createOscillator(), g = Snd.ctx.createGain(); l.frequency.value = 5.2; g.gain.value = this.hz(m) * .008; l.connect(g); g.connect(o.frequency); l.start(t); l.stop(t + d * 1.3 + .1); this.osc(t, this.hz(m) * 2, d * .7, v * .09, 'sine', .04, 1); this.noise(t, .09, 2600, v * .07); } else { this.osc(t, this.hz(m), d, v * .3, 'sawtooth', .008, 1, 2600); this.osc(t, this.hz(m) * 1.004, d, v * .18, 'square', .008, 0, 1700); } },
  note(d) { const s = this.song.sc, n = s.length; return this.song.root + 24 + s[((d % n) + n) % n] + 12 * Math.floor(d / n); },
  /* une phrase de deux mesures : rythme tiré au sort, mélodie par petits pas, fin sur une note stable */
  phrase() { const r = [], q = this.song.dens; let d = Math.floor(rnd(0, 5)), dir = Math.random() < .5 ? 1 : -1; for (let i = 0; i < 32; i++) { const strong = i % 8 === 0 ? .92 : i % 4 === 0 ? .72 : i % 2 === 0 ? .5 : .13; if (Math.random() < strong * q * 1.25) { d += Math.random() < .72 ? dir : -dir * (1 + Math.floor(rnd(0, 2))); if (d > 8) dir = -1; if (d < -1) dir = 1; if (Math.random() < .2) dir = -dir; r.push([i, d]); } } if (r.length) r[r.length - 1][1] = pickOf([0, 5, 3]); return r; },
  vary(p) { return p.map(([i, d], k) => k > p.length * .55 && Math.random() < .5 ? [i, d + pickOf([-1, 1, 2])] : [i, d]); },
  compose() { const a = this.phrase(), b = this.phrase(); this.parts = [a, this.vary(a), b, this.vary(a)]; this.kickP = pickOf([[0, 6, 10], [0, 8, 11], [0, 3, 8], [0, 10]]); this.hiP = pickOf([[4, 12], [4, 12, 15], [4, 7, 12]]); this.turnB = Math.floor(rnd(0, 3)); },
  want() { if (Game.playing) return Survie.on ? 'survie' : Object.keys(STAGES).find(k => STAGES[k] === G.stage); return 'menu'; },
  tick() {
    const c = Snd.ctx; if (!c || c.state !== 'running') return; if (!this.bus) this.init(); const now = c.currentTime, on = Snd.on && this.v > 0 && !document.hidden, id = this.want();
    if (id !== this.id) { this.id = id; this.song = SONGS[id]; this.step = 0; this.at = now + .12; this.compose(); }
    /* le ralenti et la pause étouffent la musique */
    const dim = Game.paused || (G.slow > 0 && G.focus && Game.playing); this.bus.gain.setTargetAtTime(on ? this.v * (id === 'menu' ? .34 : .44) * (dim ? .6 : 1) : 0, now, .08); this.low.frequency.setTargetAtTime(dim ? 480 : 16000, now, dim ? .05 : .25);
    if (Pistes.tick(on) || !on) { this.at = now + .1; return; }
    const F = Game.playing ? G.f.filter(f => f.alive && !f.out) : [], hot = F.length ? Math.max(...F.map(f => Math.max(f.show.h, f.show.b))) / 100 : 0; this.heat = lerp(this.heat, Survie.on ? clamp(.35 + Survie.wave * .06, 0, 1) : hot, .01);
    const sp = 60 / this.song.bpm / 4; if (this.at < now - .3) this.at = now + .05; while (this.at < now + .22) { this.beat(this.at, sp); this.at += sp; this.step++; }
  },
  beat(t, sp) {
    const S = this.song, i = this.step % 16, bar = Math.floor(this.step / 16), sec = Math.floor(bar / 8) % 4, h = this.heat, pos = this.step % 32, intro = bar < 4, calm = sec === 2 && h < .55; if (this.step && bar % 32 === 0 && i === 0) this.compose(); const fill = bar % 8 === 7 && i > 9;
    /* basse */
    const deg = S.bass[Math.floor(bar / 2) % 4], bn = S.root - 12 + S.sc[deg % S.sc.length]; if (S.drive ? i % 2 === 0 && (i % 4 === 0 || h > .3 || i % 8 === 6) : i === 0 || i === 6 && bar % 2 || i === 10) { if (S.drive) this.osc(t, this.hz(bn + (i % 8 === 6 ? 12 : 0)), sp * 1.7, .34, 'sawtooth', .006, 0, 520 + h * 900); else this.pluck(t, bn + 12, .55, 0), this.osc(t, this.hz(bn), sp * 5, .26, 'sine', .01); }
    /* nappe */
    if (i === 0 && bar % 2 === 0 && !S.drive) for (const k of [0, 2, 4]) this.osc(t, this.hz(S.root + S.sc[(deg + k) % 5] + 12), sp * 28, .035, 'triangle', .5);
    /* percussions */
    const k = S.kit; if (!intro || k >= 1) { if (this.kickP.includes(i) && !(calm && i)) this.drum(t, .62 * k); if (this.hiP.includes(i) && !calm && k > .4) this.drum(t, .36 * k, 1); if (fill && k > .4) this.drum(t, .2 + .05 * (i - 9), i % 2); if (k > .4 && i % (h > .5 ? 1 : 2) === 0 && !calm) this.noise(t, i % 4 === 2 ? .07 : .025, 7000, (i % 4 === 2 ? .09 : .045) * (.7 + h * .6)); if (h > .6 && i % 8 === 4) this.noise(t, .16, 1700, .2, 'bandpass'); } if (bar % 16 === 0 && i === 0 && bar && k > .4) this.noise(t, 1.4, 3500, .13);
    /* mélodie : se tait parfois pour laisser respirer */
    if (intro && S.kit > .4 || sec === 3 && bar % 8 < 2) return; const p = this.parts[Math.floor(bar / 2) % 4]; for (const [q, d] of p) if (q === pos) { this.lead(t, this.note(d), sp * 3, .34); if (S.lead === 'koto' && h > .4 && Math.random() < .25) this.pluck(t + sp / 2, this.note(d + 2), .16); }
    if (sec === 1 && i === 8 && Math.random() < .5) this.pluck(t, this.note(pickOf([5, 7, 9])) + 12, .12);
  }
};
