# Coach Powerlifting — l'app

L'app mobile du projet. L'athlète l'ouvre, fait la séance affichée et valide ses séries (« comme prévu », « plus facile », « plus dur », « raté »). Tout le reste est automatique : charges, back-offs, deloads, bilans de semaine et de cycle, rotation des variantes, préparation de compétition.

C'est une app web statique (HTML, CSS, JavaScript ; aucune dépendance, aucune étape de build), pensée pour le téléphone, installable sur l'écran d'accueil et utilisable sans réseau. Elle fait tourner le [moteur de référence](../docs/moteur/reference/README.md) tel quel.

## Pages

| Page | Ce qu'on y fait |
|---|---|
| Inscription (4 étapes) | Max connus ou estimés depuis une série, catégorie, poids, niveau, séances par semaine, phase nutritionnelle, matériel, semaine de départ, compétition éventuelle |
| Aujourd'hui | La séance du jour et son bouton, les bilans automatiques à lire, la semaine en un coup d'œil, la pesée du matin, les max estimés |
| Séance | Forme du jour, échauffements, série témoin, top set validé en un geste, back-offs, séries droites, renforcement, minuteur de repos, douleur, manque de temps ; mock meet, ouvertures et essais du jour de compétition |
| Programme | Le plan semaine par semaine (fait, en cours, à venir), et les semaines chargées ou sans salle à signaler |
| Progression | e1RM ± incertitude, total, points IPF GL, projection à 12 semaines, courbes, poids de corps, percentiles, ce que le coach a appris |
| Historique | Chaque séance série par série, et tous les bilans |
| Profil | Phase nutritionnelle, compétition, réglages d'entraînement, correction des max, sauvegarde, journal, remise à zéro |

## Comment c'est construit

| Fichier | Rôle |
|---|---|
| `js/engine.js` | Le moteur : copie exacte de [`docs/moteur/reference/engine.js`](../docs/moteur/reference/engine.js) (un test vérifie que les deux fichiers sont identiques) |
| `js/coach.js` | L'orchestrateur : il sait quel jour on est, quelle séance vient, ce qui a été fait, et appelle la bonne fonction du moteur au bon moment (séance du jour, série validée, fin de séance, fin de semaine, semaine perdue, fin de cycle, phase, compétition, calendrier). Aucune règle d'entraînement n'y est écrite. Fonctionne dans Node comme dans le navigateur |
| `js/store.js` | La sauvegarde : une copie sur l'appareil à chaque changement ; dans la version artefact, une copie privée dans le compte de la personne, qu'elle retrouve sur ses autres appareils (voir « Où sont les données ») |
| `js/ui.js`, `css/app.css` | L'interface : elle affiche ce que calcule le coach et lui transmet les gestes de l'athlète |
| `index.html`, `manifest.webmanifest`, `sw.js`, `icons/` | La version installable (PWA) : icône, plein écran, cache hors ligne |
| `artifact.html` | La même app, publiée comme artefact privé sur claude.ai |
| `test/` | Les tests (voir plus bas) |

Le document de l'athlète est un objet JSON simple (profil, plan, état du moteur, semaine en cours, journal des séances, bilans). Le coach le fait avancer ; l'interface le redessine.

## Où sont les données

**Version installable.** Les données restent sur l'appareil (stockage du navigateur). Le Profil permet d'exporter et d'importer une sauvegarde : c'est le seul moyen de changer de téléphone.

**Version artefact (claude.ai).** En plus de la copie sur l'appareil, chaque personne a une copie privée dans son propre compte Claude : personne d'autre ne peut la lire, pas même le propriétaire de l'artefact. Elle retrouve ses données en ouvrant l'artefact sur un autre appareil. Pour qu'une personne invitée ait cette copie, son accès à l'artefact doit lui permettre de contribuer ; avec un accès en lecture seule, l'app marche, sur l'appareil seulement.

Entre l'appareil et le compte, l'app applique ces règles sans rien demander :

- Le compte est toujours relu avant d'être écrit. Un appareil neuf, ou resté longtemps fermé, prend la copie du compte ; il ne l'écrase jamais.
- Sans réseau, tout s'enregistre sur l'appareil et part dans le compte au retour du réseau.
- Si deux appareils ont chacun du nouveau (une séance faite sans réseau sur le téléphone, un réglage changé entre-temps sur l'ordinateur), la copie qui contient le plus de séances est gardée ; à égalité, celle où l'athlète a le plus saisi, puis la plus récente. Une séance faite n'est jamais perdue au profit d'un réglage.
- « Tout effacer » efface l'appareil et le compte, et les autres appareils l'apprennent à leur prochaine ouverture : leur ancienne copie ne revient pas.
- Deux onglets ouverts sur le même appareil se mettent à jour l'un l'autre.

## Lancer l'app

N'importe quel serveur de fichiers statiques sur ce dossier suffit :

```
python3 -m http.server 8080 --directory app
```

puis ouvrir `http://localhost:8080`. Le Profil permet aussi d'exporter le journal d'entraînement au format lu par `docs/moteur/reference/calibrate.js`.

## Mettre l'app en ligne

Publier le contenu de `app/` sur un hébergement statique en HTTPS. L'installation sur l'écran d'accueil et le mode hors ligne demandent HTTPS.

Le service worker sert les fichiers depuis son cache avant le réseau. Le nom de ce cache est l'empreinte des fichiers. Après toute modification, avant de publier :

```
node app/test/pack.js --write
```

Les tests échouent si cette empreinte n'est plus à jour, ou si un fichier de l'app manque dans la liste du cache.

## Tests

| Commande | Ce qu'elle vérifie |
|---|---|
| `node app/test/coach.test.js` | L'orchestrateur, sans navigateur : mêmes charges que le [programme en cours](../docs/moteur/programme-actuel.md), mêmes e1RM que le rejeu du journal par `calibrate.js`, invariants du plan à chaque semaine, cas limites (séance manquée, semaine perdue, absence, changement de phase, compétition ajoutée, déplacée ou annulée), une année complète, et l'emballage de la version installable |
| `node app/test/store.test.js` | La sauvegarde, sans navigateur, avec un faux compte qui suit le contrat de la base des artefacts : deux appareils, panne de réseau, séance faite sans réseau pendant que l'autre appareil enregistre, « tout effacer », deux onglets, copie illisible ou écrite par une version plus récente, trois ans de données sous la limite de taille |
| `node app/test/e2e.js [dossier de captures]` | L'app dans un navigateur au format téléphone : inscription, séances, écarts, douleur, fin de semaine, absence, compétition (mock meet, ouvertures, jour J), dix mois de données, écran de 320 px, tablette, thème sombre, ouverture sans réseau, version artefact sur deux téléphones qui partagent un compte, deux onglets. Vérifie aussi qu'aucune page ne déborde et qu'aucune erreur n'apparaît dans la console. Demande Playwright et Chromium (`npm install playwright`), environ 5 minutes |

## Limites connues

- La compétition est placée le samedi de sa semaine.
- Le test de max à la maison, la réponse à l'affûtage apprise et la mesure de vitesse de barre (VBT) existent dans le moteur mais n'ont pas encore d'écran.
- Aucune semaine de repos n'est planifiée d'office après une compétition : l'athlète peut marquer la semaine « sans salle » dans le Programme.
- Sans compte (version installable), les données ne quittent pas l'appareil : la sauvegarde exportée est le seul moyen de changer de téléphone.
- Pendant une séance, la version installable garde l'écran allumé. Dans un artefact, ce n'est pas permis : l'écran suit le réglage de veille du téléphone.
- Deux appareils utilisés au même moment, à quelques secondes d'écart : le dernier enregistrement l'emporte. L'app est faite pour un athlète qui passe d'un appareil à l'autre, pas pour deux saisies simultanées.
