/* deux fichiers ne doivent pas déclarer le même nom global */
const fs=require('fs'),path=require('path'),root=path.join(__dirname,'..'),html=fs.readFileSync(root+'/index.html','utf8'),files=[...html.matchAll(/src="(js\/[^"?]+)[^"]*"/g)].map(m=>m[1]);
const src=files.map(f=>fs.readFileSync(root+'/'+f,'utf8').replace(/^'use strict';/,'')).join('\n');try{new Function("'use strict';\n"+src);console.log('noms globaux ok,',files.length,'fichiers')}catch(e){console.log('KO',e.message);process.exit(1)}
