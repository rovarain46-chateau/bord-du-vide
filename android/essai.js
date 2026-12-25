/* Essai de l'APK dans un téléphone Android virtuel : node android/essai.js (adb branché, image google_apis) */
const { execFileSync } = require('child_process'), fs = require('fs'), path = require('path'), S = path.join(__dirname, 'sortie'), PK = 'io.github.rovarain46chateau.borduvide';
const adb = (...a) => execFileSync('adb', a, { maxBuffer: 1 << 26 }), sh = c => adb('shell', c).toString().trim(), wait = ms => new Promise(r => setTimeout(r, ms));
let bad = 0; const ok = (n, v, d) => { if (!v) bad++; console.log(`[${v ? 'ok' : 'ERREUR'}] ${n}${d === undefined ? '' : ' : ' + (typeof d === 'string' ? d : JSON.stringify(d))}`); };
const shot = n => fs.writeFileSync(path.join(S, n + '.png'), adb('exec-out', 'screencap', '-p'));
const logs = () => sh('logcat -d -s BordDuVide:*').split('\n').filter(l => /BordDuVide *:/.test(l)).map(l => l.replace(/.*BordDuVide *: */, ''));
const net = on => sh(`cmd connectivity airplane-mode ${on ? 'disable' : 'enable'}`), stop = () => sh('am force-stop ' + PK), start = () => sh(`am start -W -n ${PK}/.Jeu`);
const pose = f => { try { adb('uninstall', PK); } catch (e) { } adb('install', path.join(S, f)); };
let n = 0, ws, w; const ev = async e => { const r = await new Promise(r => { const id = ++n; w.set(id, r); ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression: `(async()=>{${e}})()`, awaitPromise: true, returnByValue: true } })); }); return r.result && r.result.exceptionDetails ? 'ERR ' + r.result.exceptionDetails.exception?.description : r.result?.result?.value; };
const brancher = async () => { for (let i = 0; i < 40; i++) { try { const pid = sh('pidof ' + PK).split(' ')[0]; adb('forward', 'tcp:9222', 'localabstract:webview_devtools_remote_' + pid); const l = await (await fetch('http://127.0.0.1:9222/json')).json(), p = l.find(t => t.type === 'page' && /bord-du-vide/.test(t.url)); if (p) { ws = new WebSocket(p.webSocketDebuggerUrl.replace(/ws:\/\/[^/]*/, 'ws://127.0.0.1:9222')); w = new Map(); ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id) { w.get(d.id)(d); w.delete(d.id); } }; await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; }); return; } } catch (e) { } await wait(1000); } throw Error('page introuvable'); };
const toucher = async expr => { const r = await ev(`const e=${expr};if(!e)return null;const b=e.getBoundingClientRect();return [(b.left+b.width/2)*devicePixelRatio,(b.top+b.height/2)*devicePixelRatio,screen.width*devicePixelRatio,innerWidth*devicePixelRatio]`); if (!Array.isArray(r)) return ok('bouton ' + expr, false, r); sh(`input tap ${Math.round(r[0] + decal)} ${Math.round(r[1])}`); }; let decal = 0;
const bouton = t => `[...document.querySelectorAll('button')].find(e=>e.offsetParent&&/^${t}/.test(e.textContent.trim()))`;
(async () => {
  console.log('Android', sh('getprop ro.build.version.release'), sh('dumpsys package com.google.android.webview | grep versionName | head -1'), sh('wm size'));
  /* 1. toute première ouverture sans aucune connexion */
  net(false); await wait(2000); pose('final.apk'); sh('logcat -c'); console.log(start().split('\n').filter(l => /Time/.test(l)).join(' ')); await wait(6000); await brancher(); await wait(3000);
  const e = await ev(`await document.fonts.ready;const m=await fetch('manifest.webmanifest').then(r=>r.status);return {titre:document.title,ecran:Game.screen,large:innerWidth>innerHeight,taille:[innerWidth,innerHeight,devicePixelRatio],polices:[...document.fonts].filter(f=>f.status==='loaded').length,sw:(await navigator.serviceWorker.getRegistrations()).length,manifeste:m,tactile:Input.touch}`);
  ok('ouverture sans connexion', e && e.titre === 'Bord du vide' && e.ecran === 'home', e); ok('paysage', e.large); ok('polices sans connexion', e.polices > 0, e.polices); ok('pas de service worker', e.sw === 0); shot('1-menu');
  /* 2. combat au doigt */
  await toucher(bouton('1 contre 1')); await wait(1500); shot('2-choix'); ok('écran de choix', await ev('return Game.screen') === 'setup'); await toucher(bouton('Combattre')); await wait(5000);
  const p = await ev(`let n=0;const t0=performance.now();await new Promise(r=>{const f=()=>{n++;performance.now()-t0<3000?requestAnimationFrame(f):r()};f()});return {ecran:Game.screen,ips:Math.round(n/3),visee:G.f.length}`); ok('combat lancé', p && p.ecran === 'play', p); shot('3-combat');
  sh('input swipe 300 800 520 800 900'); await wait(300); shot('4-combat');
  sh('input keyevent 4'); await wait(900); ok('retour met en pause', await ev('return Game.paused') === true); shot('5-pause'); sh('input keyevent 4'); await wait(900); ok('retour reprend', await ev('return Game.paused') === false);
  sh('input keyevent 3'); await wait(2000); start(); await wait(2000); ok('pause quand on quitte l’appli', await ev('return Game.paused') === true);
  await toucher(`document.querySelector('#quit')`); await wait(900); sh('input keyevent 4'); await wait(900); ok('retour à l’accueil', await ev('return Game.screen') === 'home');
  await ev(`localStorage.setItem('essai','oui')`); sh('input keyevent 4'); await wait(2000); ok('retour quitte', !/borduvide/.test(sh('dumpsys activity activities | grep -m1 -E "topResumedActivity|mResumedActivity" || true')));
  /* 3. avec connexion */
  net(true); await wait(9000); stop(); sh('logcat -c'); start(); await wait(9000); await brancher(); ok('réglages gardés', await ev(`return localStorage.getItem('essai')`) === 'oui'); ok('contrôle de version', logs().some(l => /déjà à jour|nouvelle version prête/.test(l)), logs());
  /* 4. une vieille version se remplace seule */
  pose('vieux.apk'); sh('logcat -c'); start(); await wait(12000); await brancher(); const a = await ev('return document.title'), l1 = logs(); stop(); start(); await wait(6000); await brancher(); const b = await ev('return document.title'); ok('mise à jour seule', a === 'ANCIENNE Bord du vide' && b === 'Bord du vide', { a, b, l1, l2: logs() }); shot('6-apres-maj');
  net(false); await wait(1500); stop(); start(); await wait(6000); await brancher(); ok('nouvelle version sans connexion', await ev('return document.title') === 'Bord du vide');
  const c = sh('logcat -b crash -d | grep -A12 borduvide | head -30 || true'); ok('aucun plantage', !c, c); console.log(bad ? bad + ' en erreur' : 'Tout est passé'); process.exit(bad ? 1 : 0);
})().catch(e => { try { shot('echec'); } catch (_) { } console.log('ERREUR', e.stack, logs(), sh('logcat -b crash -d | tail -30')); process.exit(1); });
