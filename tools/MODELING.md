# Rebuilding instructions in 3D

The 3D model of an instruction set lives in `site/data/<id>/model/`. The `index.json` file lists the part files, and each of these JSON files is one sub-assembly. Rendering is done by `site/js/lego3d.js` (Three.js), both in the app and in the checking tool.

## Axes and units

- `x` and `z` are in **studs**: 1 = the width of one stud. `y` is in **plate heights**: a plate = 1, a brick = 3.
- `y` points up. In the booklet's default view (`az: -40, el: 33`), +x goes **up-right** in the image and +z goes **down-right**.
  The (min x, min z) corner is therefore the **leftmost** point of the image.
- A piece: `{ "step": 14, "part": "plate 2x6", "color": "Red", "pos": [x, y, z], "rot": 0 }`
  - `"AxB"`: A cells along x and B cells along z when `rot = 0`. Example: `plate 2x6` at rot 0 is 2 wide in x and 6 long in z; at rot 90 it is 6 in x and 2 in z.
  - `rot` ∈ {0, 90, 180, 270}. Rot 90 turns the piece so that its +x axis points to +z.
  - `pos` = **minimum corner of the footprint after rotation** (smallest x and z occupied), and `y` = the bottom of the piece.
    For a 2x6 plate at rot 90 covering cells x 3..8, z 1..2: `pos: [3, y, 1]`.
  - Positions can be fractional (for example, an axle centered on a stud corner).
- Stacking: a piece on a plate at `y = 0` has `y = 1`; on a brick at `y = 0`, it has `y = 3`.
- `"flip": true` turns a piece upside down (half turn around the x axis), keeping its footprint: its z direction is reversed.
  Used for the mirrored end cap of the Quarkus stand.

## Available parts (`part`)

| id | description |
|---|---|
| `brick AxB` | brick (height 3); `brick 1x2x2` = tall brick (height 6) |
| `plate AxB` | plate (height 1) |
| `tile AxB` | smooth plate, no studs |
| `corner_brick 2x2`, `corner_plate 2x2` | L-shaped corner piece. At rot 0 it covers cells (0,0), (1,0) and (0,1): the empty cell is at (+x, +z) |
| `round_brick 2x2`, `round_plate 2x2` | 2x2 round pieces |
| `round_brick 4x4`, `round_plate_hole 4x4` | 4x4 round pieces, with a hole in the middle |
| `inv_slope 1x2` | 2x1 inverted slope: 1 cell in x, 2 in z; the underside rises toward +z |
| `slope 1x2` | 2x1 45° slope; goes down toward +z |
| `step_plate 1x2` | inverted curved slope 2x1x2/3 (BrickLink 24201): two studs on two levels |
| `jumper 1x2` | jumper plate |
| `axle N` | vertical axle, N studs long |
| `wedge 2x4` | wedge plate 2x4 (51739): full edge at x=0, short edge at x=2 (z 1..3). Two of them, full edge against full edge, make a hexagon |
| `wedge_l 2x2`, `wedge_r 2x2` | wedge plates 2x2 left/right (24299 / 24307): a strip of 2 studs at z 0..1, a triangular wing at z 1..2 |
| `wedge_l 2x4`, `wedge_r 2x4` | pointed wedge plates 4x2 left/right (65429 / 65426): right triangle, full edge at x=0 (resp. x=2), point at z=0 |
| `quarter_tile 1x1` | quarter round tile (25269), centre of the quarter disc at the (0,0) corner |
| `tile_cut 2x2` | tile 2x2 with two curved cutouts (3396), at the (0,0) and (2,2) corners |
| `round_corner 3x3` | round corner plate 3x3 (30357): the rounded corner is at (0,0), the arc is centred on (3,3) |
| `round_corner_ring 3x3` | the same with a curved cutout (68568): a ring around (3,3) |
| `macaroni_tile 2x2` | round corner tile 2x2 macaroni (27925): a ring around (2,2) |
| `bracket 1x2` | bracket 1x1 - 1x2 up (73825): vertical plate at z 0..0.4 (studs towards -z, 5 plates high), 1x1 base at z 0.4..1.4 at its foot. Footprint 1 x 1.4 |
| `curved_brick 1x4` | brick 1x4x1⅓ with curved top (6191), lying on its side: 10 plates high, cross-section 1 (x) x 1.6 (z), curve centred on (x 0, z 1.6) |

`color`: Black, Red, Blue, Yellow, White, Dark Bluish Gray, Light Bluish Gray, Trans-Black, etc. (see `COLORS` in `lego3d.js`).

## Sub-assembly file

```json
{
  "submodel": "hat",
  "groups": { "brimB": { "attach": 53 } },
  "views": { "52": { "az": 140, "el": -35 } },
  "parts": [ { "step": 24, "group": "brimB", "part": "plate 2x4", "color": "Red", "pos": [0,0,0], "rot": 0 } ]
}
```

- `views`: camera per step (az = rotation around the vertical axis in degrees, el = elevation; a negative el = view from below). It inherits from `default`.
- In `index.json`, `assembly.place.<submodel>` positions each sub-model in the final assembly: `pos`, `rot` (around y),
  `flip`, and `rz` (tilt around z, applied before `rot`). The Quarkus logo is built lying flat and stood up with `"rot": -90, "rz": 90`.
- `groups`: a sub-assembly built separately, then attached at step `attach`. Before that step, when the current step adds pieces to the group, only the group is shown; otherwise it is hidden.

## Checking

The site must be served on port 8765 (`./start.sh`).

```bash
node tools/render.mjs --steps 13-20 --out /tmp/r --scans <folder of per-step scans> --size 600
python3 tools/check-collisions.py
```

The first command produces `r013.png` (the render) and `cmp013.jpg` (the scan on the left, the render on the right). Pieces added at the step are highlighted in yellow, as in the booklet. The second one lists overlapping pieces, and must report 0.

`node tools/transform.mjs file.json --rot 90 --dx 3 --dz -2 [--group G] [--steps a-b] --write` moves or rotates a set of pieces.
