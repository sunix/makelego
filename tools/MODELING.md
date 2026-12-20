# Reconstruire une notice en 3D

Le modèle 3D d'une notice se trouve dans `site/data/<id>/model/`. Le fichier `index.json` liste les fichiers de pièces, et chacun de ces fichiers JSON correspond à un sous-ensemble. Le rendu est fait par `site/js/lego3d.js` (Three.js), dans l'app comme dans l'outil de vérification.

## Repère et unités

- `x` et `z` sont en **tenons** : 1 = la largeur d'un tenon. `y` est en **hauteurs de plaque** : une plaque = 1, une brique = 3.
- `y` monte. Avec la vue par défaut du livret (`az: -40, el: 33`), +x part vers le **haut-droite** de l'image et +z vers le **bas-droite**.
  Le coin (x min, z min) est donc le point le plus **à gauche** de l'image.
- Une pièce : `{ "step": 14, "part": "plate 2x6", "color": "Red", "pos": [x, y, z], "rot": 0 }`
  - `"AxB"` : A cases le long de x, B cases le long de z quand `rot = 0`. Exemple : `plate 2x6` à rot 0 fait 2 de large en x et 6 de long en z ; à rot 90, il fait 6 en x et 2 en z.
  - `rot` ∈ {0, 90, 180, 270}. Rot 90 tourne la pièce de façon que son axe +x parte vers +z.
  - `pos` = **coin minimal de l'emprise après rotation** (plus petits x et z occupés), et `y` = la base de la pièce.
    Pour une plaque 2x6 à rot 90 posée sur les cases x 3..8, z 1..2 : `pos: [3, y, 1]`.
  - Les positions peuvent être fractionnaires (axe centré sur un coin de tenon, par exemple).
- Empiler : une pièce posée sur une plaque à `y = 0` a `y = 1` ; posée sur une brique à `y = 0`, elle a `y = 3`.

## Pièces disponibles (`part`)

| id | description |
|---|---|
| `brick AxB` | brique (hauteur 3) ; `brick 1x2x2` = brique haute (hauteur 6) |
| `plate AxB` | plaque (hauteur 1) |
| `tile AxB` | plaque lisse, sans tenons |
| `corner_brick 2x2`, `corner_plate 2x2` | pièce d'angle en L. À rot 0, elle occupe les cases (0,0), (1,0) et (0,1) : la case vide est en (+x, +z) |
| `round_brick 2x2`, `round_plate 2x2` | rondes 2x2 |
| `round_brick 4x4`, `round_plate_hole 4x4` | rondes 4x4, avec un trou au centre |
| `inv_slope 1x2` | pente inversée 2x1 : 1 case en x, 2 en z ; le dessous remonte vers +z |
| `slope 1x2` | pente 45° 2x1 ; descend vers +z |
| `jumper 1x2` | plaque jumper |
| `axle N` | axe vertical de N tenons de long |

`color` : Black, Red, Blue, Yellow, White, Dark Bluish Gray, Light Bluish Gray, Trans-Black, etc. (voir `COLORS` dans `lego3d.js`).

## Fichier de sous-ensemble

```json
{
  "submodel": "hat",
  "groups": { "brimB": { "attach": 53 } },
  "views": { "52": { "az": 140, "el": -35 } },
  "parts": [ { "step": 24, "group": "brimB", "part": "plate 2x4", "color": "Red", "pos": [0,0,0], "rot": 0 } ]
}
```

- `views` : caméra par étape (az = rotation autour de la verticale en degrés, el = élévation ; el négatif = vue de dessous). Elle hérite de `default`.
- `groups` : un sous-ensemble construit à part, puis rattaché à l'étape `attach`. Avant cette étape, quand l'étape courante ajoute des pièces du groupe, seul ce groupe est affiché ; sinon il est masqué.

## Vérifier

Le site doit être servi sur le port 8765 (`cd site && python3 -m http.server 8765`).

```bash
node tools/render.mjs --steps 13-20 --out /tmp/r --scans <dossier des scans par étape> --size 600
```

Cette commande produit `r013.png` (le rendu) et `cmp013.jpg` (le scan à gauche, le rendu à droite). Les pièces ajoutées à l'étape sont surlignées en jaune, comme dans le livret.

`node tools/transform.mjs fichier.json --rot 90 --dx 3 --dz -2 [--group G] [--steps a-b] --write` déplace ou tourne un ensemble de pièces.
