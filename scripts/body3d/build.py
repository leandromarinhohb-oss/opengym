# Builds the app's 3D body: loads the selected BodyParts3D STL parts, decimates each to a
# triangle budget, merges parts per group (18 muscle slugs + other muscles + bones), converts
# mm/Z-up to metres/Y-up centred at the feet, and exports one GLB with one named mesh per group.
import json, sys, numpy as np, trimesh, fast_simplification
SRC = '/home/claude/m3d/BodyParts3D/assets/BodyParts3D_data/stl/'
sel = json.load(open('/home/claude/m3d/selection.json'))
MUSCLE_BUDGET, BONE_BUDGET, OTHER_BUDGET = int(sys.argv[1]) if len(sys.argv) > 1 else 150000, 40000, 12000
parts = []
for s in sel:
    m = trimesh.load(SRC + s['file'], force='mesh')
    m.merge_vertices()
    parts.append((s, m))
def budget_for(group):
    return BONE_BUDGET if group == '_bone' else OTHER_BUDGET if group == '_muscle' else MUSCLE_BUDGET
groups = {}
for s, m in parts: groups.setdefault(s['slug'], []).append((s, m))
# budget split: muscles share MUSCLE_BUDGET by surface area across all slugs
mus_area = sum(m.area for s, m in parts if not s['slug'].startswith('_'))
out = {}
for g, items in groups.items():
    total_area = mus_area if not g.startswith('_') else sum(m.area for _, m in items)
    meshes = []
    for s, m in items:
        target = max(120, int(budget_for(g) * m.area / total_area))
        if len(m.faces) > target:
            v, f = fast_simplification.simplify(m.vertices.astype(np.float32), m.faces.astype(np.int64), target_reduction=1 - target / len(m.faces))
            m = trimesh.Trimesh(v, f, process=True)
        meshes.append(m)
    out[g] = trimesh.util.concatenate(meshes)
# coordinates: find bounds over everything, then mm -> m, Z-up -> Y-up, feet at y=0, centred x/z
allv = np.vstack([m.vertices for m in out.values()])
lo, hi = allv.min(0), allv.max(0)
print('bounds mm', lo.round(1), hi.round(1))
cx, cy = (lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2
scene = trimesh.Scene()
tris = 0
for g, m in out.items():
    v = m.vertices.copy()
    x, y, z = v[:, 0] - cx, v[:, 1] - cy, v[:, 2] - lo[2]
    m.vertices = np.column_stack([x, z, -y]) / 1000.0   # Y up, metres; -y: BodyParts3D faces -Y? fixed below if needed
    m.fix_normals()
    m.visual = trimesh.visual.ColorVisuals(m)
    scene.add_geometry(m, node_name=g, geom_name=g)
    tris += len(m.faces)
    print(f'{g:12s} {len(m.faces):7d} tris')
print('total tris', tris)
scene.export('/home/claude/m3d/body_raw.glb')
