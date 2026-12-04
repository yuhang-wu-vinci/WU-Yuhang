# Moteur de référence

Implémentation JavaScript des règles de la [spécification v0.5](../specification.md). Ce sont des fonctions pures, sans dépendance, utilisables dans Node comme dans un navigateur (`window.PLEngine`). Ce code sert à vérifier les règles et à produire les documents : ce n'est pas encore le code de l'app.

| Fichier | Rôle | Commande |
|---|---|---|
| `engine.js` | Le moteur : templates, vagues RPE et leurs modulateurs (dont le lift prioritaire), top sets et back-offs, deloads, semaines de pic, tentatives, planificateur de compétition, cycles off-season, validation en un geste avec « de combien ? », prédiction et lissage de l'e1RM avec tendance, ratios des variantes appris, vitesse de progression apprise pour chaque lift, projections, bilan de cycle, signaux et score de fatigue, deload repoussé, validateur d'invariants | — |
| `test.js` | Cas de test de la spécification (§16), charges des documents publiés et relecture des 72 créneaux du [programme en cours](../programme-actuel.md) | `node test.js` |
| `audit.js` | Audit de cohérence : génère toutes les combinaisons de plans (41 472) et vérifie chaque séance contre les invariants, puis 11 contrôles (progression, tentatives, enchaînement des blocs, lift prioritaire, deload repoussé, planificateur de 2 à 60 semaines, « de combien ? », premier bilan…) | `node audit.js` |
| `simulate.js` | Simulations : des athlètes virtuels qui progressent plus ou moins vite valident leurs top sets pendant un an, avec la v0.5 et la v0.4 du moteur ; mesure si le moteur suit leur vraie force (≈ 12 s pour 200 années par scénario) | `node simulate.js [N]` |
| `gen-catalog.js` | Régénère le [catalogue des blocs](../blocs-et-templates.md) | `node gen-catalog.js` |
| `gen-cycles.js` | Régénère [tous les cycles](../cycles.md) : off-season des 3 phases, prépas de 16 semaines, planificateur, année type | `node gen-cycles.js` |
| `gen-progression.js` | Régénère le [document de progression](../progression.md) à partir du moteur, de l'audit et des simulations (≈ 20 s) | `node gen-progression.js` |
| `gen-percentiles.js` | Réécrit la table des percentiles (§6.4) dans `engine.js` à partir d'un export d'[OpenPowerlifting](https://www.openpowerlifting.org) (domaine public), FFForce, SBD raw, 5 ans. Le script ne touche pas au réseau : la commande de téléchargement est dans son en-tête | `node gen-percentiles.js <dossier> [--dry]` |
| `simulateur.html` | Simulateur interactif (v0.5, S 170 / B 115 / D 175, sèche sans compétition par défaut) : plan, séances, validation des top sets avec « de combien ? », ratios des variantes appris, lift prioritaire, deload repoussé, journal de l'e1RM et bilan de fin de cycle | ouvrir le fichier dans un navigateur |

**Pas encore implémenté** (voir l'en-tête de `engine.js`) : tentatives en direct (§13.3). Depuis la v0.5 (lots 1 à 5 de la v0.6) : poids et phases, calendrier, séance du jour (check-in, série témoin, douleur, technique dégradée), décision hebdomadaire et deload réactif, cas limites du §14, échauffements (INV-03), buffer de fatigue appris, ressenti sur les séries droites, courbe reps-% (option), double progression du renforcement, incrément par lift, VBT (option), rotation des variantes filtrée par le matériel, points faibles et « où ça a coincé ? », lift prioritaire détecté (ratio, progression, percentile). L'[audit v0.5](../audit-v05.md#6-ce-qui-reste) détaille ce qui restait à la v0.5.

**Pour l'app mobile** : ce code tourne tel quel en JavaScript, par exemple dans une app React Native. Sur une autre plateforme, les tests donnent les valeurs attendues.
