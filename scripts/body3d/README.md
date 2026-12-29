# 3D body model (frontend/public/models/body.glb)

Built from **BodyParts3D**, © The Database Center for Life Science, licensed under
Creative Commons Attribution-Share Alike 2.1 Japan (CC BY-SA 2.1 JP). The derived model
`body.glb` is distributed under the same license. Source data: the STL release mirrored at
https://github.com/Kevin-Mattheus-Moerman/BodyParts3D (FMA-named parts).

How it was made:
1. `select.py` — picks the superficial muscles and maps each to one of the app's 18 muscle
   groups (see `lib/muscles.js`), plus neck/face muscles (`_muscle`, never coloured) and
   bones for head, hands, feet and frame (`_bone`). Reads `/tmp/all_parts.txt` (STL file →
   FMA label, from the dataset's `FMA.csv`).
2. `build.py [muscle_triangle_budget]` — decimates every part (fast-simplification),
   merges parts per group into one mesh, converts mm/Z-up to metres/Y-up and exports a GLB.
3. `npx gltf-transform weld` then `npx gltf-transform meshopt --level medium` → ~750 KB.
