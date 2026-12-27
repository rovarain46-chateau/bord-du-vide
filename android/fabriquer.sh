#!/bin/bash
# Fabrique l'APK non signé à partir du jeu : bash android/fabriquer.sh   (Linux, SDK Android et Java)
# Résultat : android/sortie/brut.apk, et android/sortie/vieux.apk qui sert à essayer la mise à jour.
set -euo pipefail
cd "$(dirname "$0")"; VERSION=$(cat version.txt); CODE=${VERSION%% *}; NOM=${VERSION##* }
B=$(ls -d "$ANDROID_HOME"/build-tools/3[4-9]* | sort -V | tail -1); P=$(ls -d "$ANDROID_HOME"/platforms/android-3[4-9]/android.jar | sort -V | tail -1); echo "outils $B, $P"
rm -rf sortie; mkdir -p sortie/{assets/jeu,assets/polices,classes,dex}; cp -r res sortie/res
cp -r ../index.html ../style.css ../manifest.webmanifest ../js ../icones sortie/assets/jeu/
mkdir -p sortie/res/{drawable-nodpi,mipmap-xxxhdpi}; cp ../icones/icone-maskable-512.png sortie/res/drawable-nodpi/icone_masque.png; cp ../icones/icone-192.png sortie/res/mipmap-xxxhdpi/icone.png
# polices de la page, pour qu'elles marchent sans connexion
URL=$(grep -o 'https://fonts.googleapis.com/css2[^"]*' ../index.html); curl -sSf --retry 3 -A 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36' "$URL" -o sortie/assets/polices/polices.css
grep -o 'https://fonts.gstatic.com/[^)]*' sortie/assets/polices/polices.css | sort -u | while read -r u; do curl -sSf --retry 3 "$u" -o "sortie/assets/polices/$(basename "$u")"; done
curl -sSf --retry 3 https://raw.githubusercontent.com/google/fonts/main/ofl/barlowcondensed/OFL.txt -o sortie/assets/polices/OFL.txt
[ "$(ls sortie/assets/polices/*.woff2 | wc -l)" -ge 3 ]
# code
javac -Xlint:-options --release 11 -encoding UTF-8 -cp "$P" -d sortie/classes src/*.java
"$B/d8" --release --min-api 24 --lib "$P" --output sortie/dex $(find sortie/classes -name '*.class')
"$B/aapt2" compile --dir sortie/res -o sortie/res.zip
paquet() { "$B/aapt2" link -I "$P" --manifest AndroidManifest.xml -A sortie/assets --min-sdk-version 24 --target-sdk-version 34 --version-code "$CODE" --version-name "$NOM" -o sortie/base.apk sortie/res.zip; (cd sortie/dex && zip -q -X ../base.apk classes.dex); "$B/zipalign" -f -p 4 sortie/base.apk "sortie/$1.apk"; rm sortie/base.apk; }
paquet brut
# fausse vieille version : une page et un fichier différents
J=sortie/assets/jeu; printf '\n/* vieux */\n' >> $J/js/app/qr.js; H=$(md5sum $J/js/app/qr.js | cut -c1-8); sed -i "/<meta name=\"jeu\"/d; s/<title>/<title>ANCIENNE /; s/qr\.js?v=[0-9a-f]*/qr.js?v=$H/" $J/index.html; paquet vieux
keytool -genkeypair -keystore sortie/essai.p12 -storetype PKCS12 -storepass essai123 -keypass essai123 -alias essai -keyalg RSA -keysize 2048 -validity 30 -dname CN=essai
"$B/apksigner" sign --ks sortie/essai.p12 --ks-pass pass:essai123 sortie/vieux.apk
if [ -f bord-du-vide.apk ]; then cp bord-du-vide.apk sortie/final.apk; else cp sortie/brut.apk sortie/final.apk; "$B/apksigner" sign --ks sortie/essai.p12 --ks-pass pass:essai123 sortie/final.apk; fi
"$B/apksigner" verify --verbose --print-certs --min-sdk-version 24 sortie/final.apk; "$B/aapt2" dump badging sortie/final.apk | head -12; ls -l sortie/*.apk
