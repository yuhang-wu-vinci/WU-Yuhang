# Moteur de référence

Implémentation JavaScript des règles de la [spécification v0.3](../specification.md). Ce sont des fonctions pures, sans dépendance, utilisables dans Node comme dans un navigateur (`window.PLEngine`). Ce code sert à vérifier les règles et à produire les documents : ce n'est pas encore le code de l'app.

| Fichier | Rôle | Commande |
|---|---|---|
| `engine.js` | Le moteur : templates, vagues RPE, top sets et back-offs, deloads, semaines de pic, tentatives, plans types, validation en un geste, prédiction de l'e1RM | — |
| `test.js` | Cas de test de la spécification (§16) et charges des documents déjà publiés | `node test.js` |
| `gen-catalog.js` | Régénère le [catalogue des blocs](../blocs-et-templates.md) | `node gen-catalog.js` |
| `simulateur.html` | Simulateur interactif : plan, séances, validation des top sets, journal de l'e1RM | ouvrir le fichier dans un navigateur |

**Pas encore implémenté** (voir l'en-tête de `engine.js`) : planificateur générique, lift prioritaire, readiness, fatigue et volume adaptatif, rotation des variantes, validateur d'invariants.

**Pour l'app mobile** : ce code tourne tel quel en JavaScript, par exemple dans une app React Native. Sur une autre plateforme, les tests donnent les valeurs attendues.
