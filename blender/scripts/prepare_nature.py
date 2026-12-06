"""Slim Poly Haven (CC0) nature scans into browser-ready GLBs for the Ashwood.

Run inside Blender:  exec(open(r"<repo>/blender/scripts/prepare_nature.py").read())
then call the functions below. Raw scans: assets-src/polyhaven/<id>/<id>.gltf.
Output: public/world/<name>.glb (gltf-transform compresses them afterwards).

Trees: Poly Haven firs are ~90% needle cards (4-triangle alpha planes). We keep a random
fraction of the cards and grow each kept card about its own centre so the crown keeps its
coverage, and decimate only the trunk, on its own (decimating it inside the joined mesh
collapses it).
"""
import bpy, bmesh, os, random
from mathutils import Vector

REPO = r"C:\Users\sammi\gametypeshiet"
SRC = os.path.join(REPO, "assets-src", "polyhaven")
OUT = os.path.join(REPO, "public", "world")


def clear():
    bpy.ops.wm.read_homefile(use_empty=True)


def import_scan(asset_id):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(SRC, asset_id, asset_id + ".gltf"))
    return [o for o in bpy.data.objects if o not in before and o.type == 'MESH']


def tris(o):
    return sum(len(p.vertices) - 2 for p in o.data.polygons)


def select_only(*objs):
    for s in bpy.context.selected_objects:
        s.select_set(False)
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]


def thin_cards(o, mat_tag, keep, grow, seed=7):
    """Keep a fraction of the alpha-card islands using material `mat_tag`, enlarged by `grow`."""
    rnd = random.Random(seed)
    me = o.data
    idx = [i for i, m in enumerate(me.materials) if m and mat_tag in m.name]
    if not idx:
        return
    card = set(idx)
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.faces.ensure_lookup_table()
    seen, kill = set(), []
    for f in bm.faces:
        if f.material_index not in card or f.index in seen:
            continue
        island, stack = [], [f]
        seen.add(f.index)
        while stack:
            g = stack.pop()
            island.append(g)
            for e in g.edges:
                for h in e.link_faces:
                    if h.index not in seen and h.material_index in card:
                        seen.add(h.index)
                        stack.append(h)
        if rnd.random() > keep:
            kill.extend(island)
        else:
            verts = {v for g in island for v in g.verts}
            c = sum((v.co for v in verts), Vector()) / len(verts)
            for v in verts:
                v.co = c + (v.co - c) * grow
    bmesh.ops.delete(bm, geom=kill, context='FACES')
    bm.to_mesh(me)
    bm.free()


def decimate_part(o, mat_tag, ratio):
    """Split the faces using material `mat_tag`, decimate them alone, join them back."""
    tags = [i for i, m in enumerate(o.data.materials) if m and mat_tag in m.name]
    if not tags:
        return
    select_only(o)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='DESELECT')
    for i in tags:
        o.active_material_index = i
        bpy.ops.object.material_slot_select()
    bpy.ops.mesh.separate(type='SELECTED')
    bpy.ops.object.mode_set(mode='OBJECT')
    part = [s for s in bpy.context.selected_objects if s != o][0]
    d = part.modifiers.new('dec', 'DECIMATE')
    d.ratio = ratio
    select_only(part)
    bpy.ops.object.modifier_apply(modifier='dec')
    select_only(o, part)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.join()


def decimate(o, ratio):
    d = o.modifiers.new('dec', 'DECIMATE')
    d.ratio = ratio
    select_only(o)
    bpy.ops.object.modifier_apply(modifier='dec')


def ground(o):
    """Origin at the base centre, standing on z = 0, no transforms left."""
    select_only(o)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    bb = [o.matrix_world @ Vector(c) for c in o.bound_box]
    cx = sum(v.x for v in bb) / 8
    cy = sum(v.y for v in bb) / 8
    mz = min(v.z for v in bb)
    me = o.data
    for v in me.vertices:
        v.co -= Vector((cx - o.location.x, cy - o.location.y, mz - o.location.z))
    o.location = (0, 0, 0)


def export(objs, name):
    os.makedirs(OUT, exist_ok=True)
    select_only(*objs)
    path = os.path.join(OUT, name + ".glb")
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', use_selection=True, export_apply=True,
        export_yup=True, export_texcoords=True, export_normals=True, export_materials='EXPORT',
        export_image_format='AUTO', export_animations=False, export_extras=False,
    )
    return path, os.path.getsize(path)
