/* Signe l'APK avec la clé gardée sur l'ordinateur (format de signature Android v2, sans outil à installer)
   node android/signer.js brut.apk "../Bord du vide - cle Android" android/bord-du-vide.apk */
const fs = require('fs'), path = require('path'), C = require('crypto'), [, , brut, dossier, sortie] = process.argv;
const cle = C.createPrivateKey(fs.readFileSync(path.join(dossier, 'cle.pem'))), cert = new C.X509Certificate(fs.readFileSync(path.join(dossier, 'certificat.pem'))), apk = fs.readFileSync(brut);
const u32 = n => { const b = Buffer.alloc(4); b.writeUInt32LE(n); return b; }, u64 = n => { const b = Buffer.alloc(8); b.writeBigUInt64LE(BigInt(n)); return b; }, lp = (...l) => { const b = Buffer.concat(l); return Buffer.concat([u32(b.length), b]); }, sha = (...l) => { const h = C.createHash('sha256'); for (const b of l) h.update(b); return h.digest(); };
if (!cert.checkPrivateKey(cle)) throw Error('la clé et le certificat ne vont pas ensemble');
let fin = apk.length - 22; while (fin >= 0 && !(apk.readUInt32LE(fin) === 0x06054b50 && fin + 22 + apk.readUInt16LE(fin + 20) === apk.length)) fin--; if (fin < 0) throw Error('ce fichier n’est pas un APK');
const cd = apk.readUInt32LE(fin + 16), taille = apk.readUInt32LE(fin + 12); if (cd + taille !== fin || apk.subarray(cd - 16, cd).toString() === 'APK Sig Block 42') throw Error('APK déjà signé ou inattendu');
const parts = [apk.subarray(0, cd), apk.subarray(cd, fin), apk.subarray(fin)], morceaux = [];
for (const p of parts) for (let i = 0; i < p.length; i += 1 << 20) { const m = p.subarray(i, i + (1 << 20)); morceaux.push(sha(Buffer.from([0xa5]), u32(m.length), m)); }
const ALGO = 0x0103, resume = sha(Buffer.from([0x5a]), u32(morceaux.length), ...morceaux), donnees = Buffer.concat([lp(lp(u32(ALGO), lp(resume))), lp(lp(cert.raw)), lp()]);
const signataire = lp(lp(donnees), lp(lp(u32(ALGO), lp(C.sign('sha256', donnees, cle)))), lp(cert.publicKey.export({ type: 'spki', format: 'der' }))), v2 = lp(signataire);
const paire = Buffer.concat([u64(v2.length + 4), u32(0x7109871a), v2]), n = paire.length + 24, bloc = Buffer.concat([u64(n), paire, u64(n), Buffer.from('APK Sig Block 42')]);
const queue = Buffer.from(parts[2]); queue.writeUInt32LE(cd + bloc.length, 16); fs.writeFileSync(sortie, Buffer.concat([parts[0], bloc, parts[1], queue])); console.log('signé', sortie, fs.statSync(sortie).size, 'octets');
