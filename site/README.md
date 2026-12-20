# MakeLego — PWA d'instructions de montage

Site statique installable (PWA), sans build et sans dépendance serveur.

## Lancer en local

```bash
cd site && python3 -m http.server 8765
# puis http://localhost:8765
```

L'installation PWA et le mode hors-ligne demandent HTTPS ou `localhost`. N'importe quel hébergement statique convient (GitHub Pages, Netlify, Surge…).

## Fonctions

- **Bibliothèque** : notices intégrées (`data/library.json`) + notices importées depuis le navigateur.
- **Lecteur** : page par page (flèches, swipe, miniatures, « aller à l'étape »), zoom au clic, reprise à la dernière page. Les pièces des étapes de la page sont affichées à côté.
- **Liste des pièces** : total par couleur, type ou étape, filtre « jusqu'à l'étape N », compteurs « trouvées » pour trier son vrac, export CSV.
- **Import** : PDF (converti en images dans le navigateur avec pdf.js), images, ou export `.makelego.json`. Les notices importées sont stockées dans IndexedDB.
- **Édition** : associer les étapes aux pages et saisir ou corriger les pièces. Pour une notice intégrée, les corrections sont enregistrées en local et peuvent être annulées.

## Ajouter une notice intégrée (pour tous les visiteurs)

1. Mettre les pages dans `data/<id>/pages/pNNN.jpg` (environ 1200 px de large), et des miniatures de 240 px dans `data/<id>/thumbs/`.
2. Créer `data/<id>/set.json` sur le modèle de `data/redhat-fedora/set.json` (`pages[].steps` et `steps{n: [{type,size,color,qty}]}`).
   Astuce : importer la notice dans l'app, saisir les pièces, puis « Exporter (.json) » et reprendre les `steps`.
3. Ajouter l'entrée dans `data/library.json` et le `set.json` dans `SHELL_FILES` de `sw.js`. Incrémenter ensuite `ml-shell-v1`.

## Données Red Hat Fedora

La liste des pièces a été relevée à partir des photos du livret : 116 étapes et 249 pièces (le total indiqué sur le livret).
Les pièces dont la lecture est incertaine sont marquées ⚠︎ dans l'app.
