# Moteur de référence

Implémentation JavaScript des règles de la [spécification v0.4](../specification.md). Ce sont des fonctions pures, sans dépendance, utilisables dans Node comme dans un navigateur (`window.PLEngine`). Ce code sert à vérifier les règles et à produire les documents : ce n'est pas encore le code de l'app.

| Fichier | Rôle | Commande |
|---|---|---|
| `engine.js` | Le moteur : templates, vagues RPE et leurs modulateurs, top sets et back-offs, deloads, semaines de pic, tentatives, plans types, validation en un geste, prédiction et lissage de l'e1RM avec tendance, vitesse de progression apprise pour chaque lift, projections, bilan de cycle, validateur d'invariants | — |
| `test.js` | Cas de test de la spécification (§16), charges des documents publiés et relecture des 72 créneaux du [programme en cours](../programme-actuel.md) | `node test.js` |
| `audit.js` | Audit de cohérence : génère toutes les combinaisons de plans (41 472) et vérifie chaque séance contre les invariants, puis le modèle de progression, les tentatives et l'enchaînement des blocs | `node audit.js` |
| `simulate.js` | Simulations : des athlètes virtuels qui progressent plus ou moins vite valident leurs top sets pendant un an ; mesure si le moteur suit leur vraie force | `node simulate.js` |
| `gen-catalog.js` | Régénère le [catalogue des blocs](../blocs-et-templates.md) | `node gen-catalog.js` |
| `gen-progression.js` | Régénère le [document de progression](../progression.md) à partir du moteur, de l'audit et des simulations (≈ 20 s) | `node gen-progression.js` |
| `simulateur.html` | Simulateur interactif : plan, séances, validation des top sets, journal de l'e1RM et bilan de fin de cycle | ouvrir le fichier dans un navigateur |

**Pas encore implémenté** (voir l'en-tête de `engine.js`) : planificateur générique (§7.5), readiness (§10.1), signaux de fatigue de la semaine (§12.2), rotation des variantes (§5.6).

**Pour l'app mobile** : ce code tourne tel quel en JavaScript, par exemple dans une app React Native. Sur une autre plateforme, les tests donnent les valeurs attendues.
