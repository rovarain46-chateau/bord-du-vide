/* node tests/version.js        vérifie que chaque fichier du jeu porte la bonne empreinte dans index.html
   node tests/version.js ecrire la met à jour, à faire avant chaque mise en ligne.
   L'empreinte change avec le contenu : le navigateur ne peut pas mélanger une ancienne et une nouvelle version. */
const fs = require('fs'), path = require('path'), crypto = require('crypto'), root = path.join(__dirname, '..'), page = root + '/index.html', old = fs.readFileSync(page, 'utf8'); let n = 0, bad = [];
const html = old.replace(/(src|href)="((?:js\/[^"?]+\.js)|style\.css)(\?v=\w+)?"/g, (m, a, f, v) => { const t = '?v=' + crypto.createHash('md5').update(fs.readFileSync(path.join(root, f), 'utf8').replace(/\r/g, '')).digest('hex').slice(0, 8); n++; if (t !== v) bad.push(f); return `${a}="${f}${t}"`; }).replace(/(name="jeu" content=")(\d+)/, (m, a, v) => a + (+v + (bad.length ? 1 : 0))); /* numéro de version : l'application ne revient jamais en arrière */
if (process.argv.includes('ecrire')) { fs.writeFileSync(page, html); console.log(`${bad.length} empreintes mises à jour sur ${n}`); }
else { console.log(bad.length ? 'à mettre à jour (node tests/version.js ecrire) : ' + bad.join(', ') : `version ok, ${n} fichiers`); process.exitCode = bad.length ? 1 : 0; }
