# Bord du vide : améliorations

Chaque ligne a son critère. « Fait » veut dire vérifié, pas seulement écrit.

## Fait

| Amélioration | Critère |
|---|---|
| Un coup porté s'arrête à la surface du corps | moins de 1 % des images où un membre entre de plus de 2 px |
| Une esquive passe vraiment à côté | moins de 1 % des images où le coup touche l'esquiveur |
| Les deux corps ne se traversent plus | 0 % des images |
| Réactions aux coups selon la zone, l'angle et la force | trois amplitudes, sept réactions, chacune vue image par image |
| Projections à deux corps liés | cinq projections, mains sur le corps jusqu'au lâcher |
| Endurance et essoufflement retirés | plus aucune jauge ni règle de fatigue |
| Garde qui s'use puis se brise | la garde revient seule dès qu'on arrête de bloquer |
| Trois enchaînements propres à chaque style | le dernier coup est plus fort et porte un nom |
| Attaque à deux en équipe | deux alliés qui touchent la même cible en moins d'une demi-seconde |
| Rattrapage du bord : une main attrape, le corps se balance, puis remonte | aucune articulation ne saute de plus de 12 px d'une image à l'autre (76 avant) |
| Mise à jour en ligne : chaque fichier porte une empreinte (`node tests/version.js ecrire` avant l'envoi) | aucun mélange entre ancienne et nouvelle version à l'ouverture |
| Jambes abîmées : il boite | la hanche tombe sur la jambe touchée |
| Relevés au choix | roulade avant ou arrière, bond, ou relevé simple |
| Coup lancé après une course | l'élan reste valable un court instant |
| IA contre IA | vitesse réglable, combat suivant au hasard, enchaînement automatique |
| Parcours de huit adversaires | progression gardée d'une fois à l'autre |
| Leçon par style | un robot les termine toutes les quatre avec les vraies touches |
| Entraînement | partenaire immobile, en garde, qui attaque ou IA |
| Menus refaits | clavier, manette, souris et doigt |
| Réglages | volume, vitesse, secousses, vibrations, taille et place des boutons |
| Partie Wi-Fi de deux à quatre joueurs | duel, équipes, ou ensemble contre l'IA |
| Application installable | se met à jour seule à l'ouverture, marche hors ligne |

## V2.3 : mouvements et tenues

- Saut refait : élan ramassé, poussée jusqu'à la pointe des pieds, corps étiré, genoux ramassés au sommet, jambes qui cherchent le sol, réception amortie selon la chute.
- Salto plus groupé ; second saut sur place avec les genoux qui remontent.
- Esquive plongeante : de vrais pas au lieu de glisser à genoux. Glissade, charge d'épaule et aú batido : reprise d'appuis naturelle.
- Dix tenues au choix, visibles dans tous les modes et en partie Wi-Fi, sans effet sur le combat.
- Nouveau contrôle `tests/appuis.js` : aucun corps ne flotte au sol, 180 mouvements vérifiés.

## V2.4 : de quoi revenir

- Survie : vagues d'ennemis de plus en plus durs, chef toutes les cinq vagues, seconde chance, record. Seul, avec un ou deux alliés, à deux sur le clavier, ou jusqu'à quatre en Wi-Fi.
- Tournoi : huit combattants, trois tours, tableau, coupes gagnées.
- Niveaux : chaque combat donne des points ; les tenues se débloquent jusqu'au niveau 14.
- Trois défis par jour, avec le compte des jours de suite.
- Musique composée en direct, différente par arène, plus tendue quand le combat chauffe ; volume réglable à part.
- Impacts : trois timbres qui ne se répètent pas, la hauteur monte dans une série.
- 2 contre 2 plus lisible : les IA se répartissent les cibles, attaquent chacune à leur tour et ne se superposent plus.

## V2.5 : le tournoi en direct

- Tournoi à 8, 16 ou 32. Chaque combat entre IA peut être regardé, accéléré ou passé.
- Mode Live pour TikTok : les viewers entrent en écrivant JOUER, choisissent un camp avec 1 ou 2, donnent une consigne à leur combattant. Lecture du chat par TikFinity sur l'ordinateur, ou régie à la main.
- Règles des cadeaux : entrée gratuite, effet connu d'avance, jamais de hasard ni de lot, effets plafonnés par combat.
- Objectif commun à trois paliers, jauges des deux camps, remerciement nommé, moment décisif, champion qui garde sa couronne.
- Répétition avec faux viewers, toujours signalée à l'écran. Fenêtre verticale pour TikTok LIVE Studio.
- Partage : image verticale, clip du K.O. avec le son, texte prêt à copier, aperçu du lien dans les messages.
- Mouvements : esquives et étourdissement sans temps mort, quatre célébrations et quatre saluts, un par style.
- Son : un coup reçu juste après l'activation du son pouvait arrêter le combat. Corrigé.

## V2.6 : tes musiques

- Réglages, « Mes musiques » : ajoute un dossier ou des morceaux. Ils restent dans l'appareil et ne partent jamais en ligne.
- Ordre au hasard sans répétition, nouveau morceau au combat suivant, volume égalisé, titre et « Morceau suivant » dans la pause.
- Chaque titre peut être retiré du programme ; la musique composée par le jeu reste disponible.
- Volumes séparés dans les réglages et dans la pause : général, musique, coups et chocs, annonces et menus.
- Les clips partagés gardent seulement les bruits du combat.

## Ensuite

1. Essai sur de vrais téléphones : taille des boutons, fluidité, vibrations.
2. Écoute au casque : niveau et caractère de chaque impact.
3. Mode en ligne par Internet : demande un serveur.
4. Une quatrième arène avec un sol qui bouge.
5. Un cinquième style.
6. Revoir la fin du combat sous un autre angle.
