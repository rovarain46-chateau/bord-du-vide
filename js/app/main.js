'use strict';
/* Démarrage, boutons, boucle d'images */
{
  const c = Game.cfg; c.slots = DEF.slots.map((d, i) => { const s = Object.assign({}, d, (c.slots || [])[i]); if (!STYLES[s.style]) s.style = d.style; if (!COLORS[s.color]) s.color = d.color; s.skin = skinId(s.skin); if (!/^(p1|p2|ai)$/.test(s.ctrl)) s.ctrl = d.ctrl; return s; }); if (!STAGES[c.stage]) c.stage = 'falaise'; if (!LEVELS[c.level]) c.level = 1; if (!['duel', 'equipe', 'parcours', 'spectateur', 'entrainement'].includes(c.mode)) c.mode = 'duel'; if (c.size !== 2) c.size = 1; delete c.train; if (!SPEEDS[Opt.speed]) Opt.speed = 1;
  initCanvas(); initTouch(); Opt.apply(); if (matchMedia('(pointer:coarse)').matches) setTouch(true); addEventListener('touchstart', () => setTouch(true), { passive: true }); addEventListener('resize', () => setTimeout(() => { fitView(); if (Game.screen === 'play' || PadEdit.on) placePads(); }, 60));
  const full = () => { if (!Input.touch || document.fullscreenElement) return; try { const p = document.documentElement.requestFullscreen && document.documentElement.requestFullscreen(); if (p) p.then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape')).catch(() => { }); } catch (e) { } };
  const home = () => { Game.paused = false; $('#pause').hidden = true; clearTimeout(UI.loopT); $('#again').hidden = false; Net.leave(); Net.back(); Lesson.leave(); UI.show('home'); }, on = (s, f) => { $(s).onclick = f; }, pick = (s, f) => { $(s).onclick = e => { const b = e.target.closest('button'); if (b && !b.disabled) f(b); }; };
  /* accueil */
  const tell = b => { $('#menuD').textContent = b.dataset.t || ''; for (const o of $$('#menu button')) o.classList.toggle('on', o === b); };
  for (const b of $$('#menu button')) { b.addEventListener('focus', () => tell(b)); b.addEventListener('pointerenter', () => tell(b)); } tell($('#menu button'));
  for (const b of $$('[data-m]')) if (b.closest('#menu')) b.onclick = () => UI.mode(b.dataset.m); for (const b of $$('[data-go]')) b.onclick = () => { Snd.init(); UI.show(b.dataset.go); }; for (const b of $$('[data-home]')) b.onclick = home;
  /* préparation, parcours, coups, réglages */
  for (const s of ['#scr-setup', '#scr-route']) $(s).addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) UI.set(b); });
  on('#fight', () => { full(); Game.start(); }); on('#routeGo', () => { full(); Game.start(); }); on('#routeZ', () => { Game.route.at = 0; LS.set('bdv-parcours', Game.route); UI.show('route'); });
  pick('#mvStyles', b => { UI.mv = b.dataset.v; UI.drawMoves(); }); pick('#mvList', b => UI.play1(b.dataset.id)); pick('#mvCombos', b => UI.play1(b.dataset.id)); pick('#setL', b => UI.setting(b)); pick('#learnL', b => { full(); Lesson.open(b.dataset.v); }); pick('#wifiL', b => { if (b.dataset.a) { if (b.dataset.a === 'go') full(); Net.click(b); } });
  /* résultat et pause */
  on('#again', () => { clearTimeout(UI.loopT); const c = Game.cfg; if (c.mode === 'wifi') return Net.go(); if (c.mode === 'parcours' && $('#again').dataset.next) { if (Game.route.at >= ROUTE.length) { Game.route.at = 0; LS.set('bdv-parcours', Game.route); return home(); } return Game.start(); } Game.start(true); });
  on('#change', () => { clearTimeout(UI.loopT); const m = Game.cfg.mode; $('#again').hidden = false; UI.show(m === 'wifi' ? 'wifi' : m === 'parcours' ? 'route' : 'setup'); });
  on('#resume', () => Game.pause(false)); on('#pauseB', () => Game.pause(true)); on('#quit', () => { Game.paused = false; $('#pause').hidden = true; UI.show(Game.cfg.mode === 'parcours' ? 'route' : 'setup'); }); on('#restart', () => { Game.pause(false); Game.start(true); });
  pick('#pauseX', b => { Game.cfg.dummy = b.dataset.v; LS.set('bordduvide', Game.cfg); UI.pause(true); });
  on('#wSpeed', () => { Game.speed = Game.speed === 1 ? 2 : Game.speed === 2 ? .5 : 1; $('#wSpeed').textContent = 'Vitesse ×' + String(Game.speed).replace('.', ','); }); on('#wNext', () => { Game.random(); Game.start(); $('#wSpeed').textContent = 'Vitesse ×1'; });
  const snd = $$('.snd'), ps = () => snd.forEach(b => b.textContent = Snd.on ? 'Couper le son' : 'Remettre le son'); Snd.on = LS.get('bdv-son', 1) !== 2; ps(); snd.forEach(b => b.onclick = () => { Snd.on = !Snd.on; LS.set('bdv-son', Snd.on ? 1 : 2); ps(); });
  /* clavier et manette dans les menus */
  const menu = () => !Game.playing || Game.paused, back = () => { if (PadEdit.on) return PadEdit.close(); if (Game.playing) Game.pause(!Game.paused); else if (Game.screen !== 'home') home(); };
  addEventListener('keydown', e => { if (e.code === 'Escape') return back(); if (!menu() || Keys.wait) return; const d = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.code]; if (d && !(e.target.type === 'range' && d[0])) { e.preventDefault(); navigate(...d); } });
  const was = {}; const gamepad = () => { const p = Input.pad(0); if (!p) return; const b = i => !!(p.buttons[i] && p.buttons[i].pressed), ax = p.axes[0] || 0, ay = p.axes[1] || 0, now = { u: b(12) || ay < -.6, d: b(13) || ay > .6, l: b(14) || ax < -.6, r: b(15) || ax > .6, a: b(0), b: b(1), s: b(9) }, hit = k => now[k] && !was[k]; if (hit('s')) back(); else if (menu()) { if (hit('u')) navigate(0, -1); if (hit('d')) navigate(0, 1); if (hit('l')) navigate(-1, 0); if (hit('r')) navigate(1, 0); if (hit('a') && document.activeElement && document.activeElement.click) { document.activeElement.click(); for (const l of Input.edges) l.length = 0; } if (hit('b') && !Game.playing) back(); } Object.assign(was, now); };
  document.addEventListener('visibilitychange', () => { if (document.hidden && Game.playing && !Game.remote) Game.pause(true); });
  UI.show('home'); let last = 0, acc = 0;
  const frame = now => { requestAnimationFrame(frame); gamepad(); let d = Math.min(60, now - last); last = now; if (Math.abs(d - 16.67) < 2.2) d = 16.667; if (Math.abs(d - 33.33) < 2.2) d = 33.334; if (!Game.paused || Game.remote) { acc += d * (Game.watch && Game.playing ? Game.speed || 1 : 1); let n = 0; while (acc >= 16.6 && n++ < 8) { Game.step(); moveCam(); acc -= 16.667; } if (acc > 40) acc = 0; } render(Game.screen === 'play'); };
  requestAnimationFrame(frame);
  /* ouvert depuis un autre appareil du même Wi-Fi : directement au salon */
  if (/^(192\.168|10|172\.(1[6-9]|2\d|3[01]))\./.test(location.hostname)) UI.show('wifi');
  /* application installable : la version en cache ne sert que hors ligne, la nouvelle est toujours prise en premier */
  if (self === top && isSecureContext && 'serviceWorker' in navigator) { const l = document.createElement('link'); l.rel = 'manifest'; l.href = 'manifest.webmanifest'; document.head.append(l); const i = document.createElement('link'); i.rel = 'apple-touch-icon'; i.href = 'icones/icone-192.png'; document.head.append(i); navigator.serviceWorker.register('sw.js').catch(() => { }); }
}
