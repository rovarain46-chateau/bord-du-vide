/* node tests/tout.js : lance toutes les vérifications du moteur, trois à la fois, et affiche le bilan de chacune */
const { spawn } = require('child_process'), path = require('path'), dir = path.join(__dirname, '..').replace(/\\/g, '/');
const L = [['noms'], ['version'], ['coups'], ['sauts'], ['fluidite'], ['duo'], ['accroche'], ['appuis'], ['bords'], ['contacts'], ['chutes'], ['equilibre', 9, 'falaise'], ['equilibre', 9, 'toits'], ['equilibre', 9, 'bambous']];
let bad = 0; const next = () => { const t = L.shift(); if (!t) return; const p = spawn(process.execPath, [path.join(__dirname, t[0] + '.js'), dir, ...t.slice(1).map(String)]); let o = ''; p.stdout.on('data', d => o += d); p.stderr.on('data', d => o += d);
  p.on('close', c => { if (c) bad++; console.log(`\n[${c ? 'ERREUR' : 'ok'}] ${t.join(' ')}\n` + o.trim().split('\n').slice(-(t[0] === 'equilibre' || t[0] === 'contacts' ? 4 : 1)).map(s => '  ' + s.trim().slice(0, 230)).join('\n')); next(); }); };
for (let i = 0; i < 3; i++) next(); process.on('exit', () => { console.log(bad ? `\n${bad} en erreur` : '\nTout est passé'); process.exitCode = bad ? 1 : 0; });
