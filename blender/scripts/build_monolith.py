"""Model the Monolith: a colossal brutalist fortress (mood reference: the user's image 1).

Run inside Blender: exec(open(r"<repo>/blender/scripts/build_monolith.py").read()); build(); export_monolith()
Geometry only: materials are named slots that the game replaces with its own shaders
(world-space triplanar concrete, emissive light). Units are metres, facade faces -Y
(the glTF exporter turns that into +Z, toward the player walking up the valley).

Named nodes the game reads:
  Monolith (concrete mass), Detail (ribs, ledges, railings, scaffold; dark metal and concrete),
  Glow_Cyan / Glow_Red / Glow_Blue (emissive), Beam_00.. (empties: sky-beam emitters),
  Gate (empty at the gate threshold), Heart (empty inside, for the binding scene).
"""
import bpy, bmesh, math, os, random
from mathutils import Vector

REPO = r"C:\Users\sammi\gametypeshiet"
OUT = os.path.join(REPO, "public", "world", "monolith.glb")
RND = random.Random(42)


def mat(name, color, emit=None, strength=0.0, rough=0.9, metal=0.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if emit:
        b.inputs['Emission Color'].default_value = (*emit, 1)
        b.inputs['Emission Strength'].default_value = strength
    return m


def box(name, x0, x1, y0, y1, z0, z1, material, coll, bevel=0.0):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector((x1 - x0, y1 - y0, z1 - z0)), verts=bm.verts)
    bmesh.ops.translate(bm, vec=Vector(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)), verts=bm.verts)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    coll.objects.link(o)
    o.data.materials.append(material)
    if bevel:
        b = o.modifiers.new('bevel', 'BEVEL')
        b.width = bevel
        b.segments = 2
        b.limit_method = 'ANGLE'
    return o


def cut(target, x0, x1, y0, y1, z0, z1, coll):
    c = box('cutter', x0, x1, y0, y1, z0, z1, target.data.materials[0], coll)
    m = target.modifiers.new('cut', 'BOOLEAN')
    m.operation = 'DIFFERENCE'
    m.object = c
    m.solver = 'EXACT'
    apply_mods(target)
    bpy.data.objects.remove(c, do_unlink=True)


def apply_mods(o):
    """Bake modifiers into the mesh without operators (no UI context needed)."""
    if not o.modifiers:
        return
    dg = bpy.context.evaluated_depsgraph_get()
    dg.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    old = o.data
    o.modifiers.clear()
    o.data = me
    if old.users == 0:
        bpy.data.meshes.remove(old)


def join(objs, name):
    """Merge meshes into one object in world space, keeping each part's materials."""
    for o in objs:
        apply_mods(o)
    bm = bmesh.new()
    mats = []
    for o in objs:
        tmp = bmesh.new()
        tmp.from_mesh(o.data)
        tmp.transform(o.matrix_world)
        remap = []
        for m in o.data.materials:
            if m not in mats:
                mats.append(m)
            remap.append(mats.index(m))
        for f in tmp.faces:
            f.material_index = remap[f.material_index] if remap else 0
        me_tmp = bpy.data.meshes.new('tmp')
        tmp.to_mesh(me_tmp)
        tmp.free()
        bm.from_mesh(me_tmp)
        bpy.data.meshes.remove(me_tmp)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for m in mats:
        me.materials.append(m)
    keep = objs[0]
    coll = keep.users_collection[0]
    for o in objs:
        bpy.data.objects.remove(o, do_unlink=True)
    out = bpy.data.objects.new(name, me)
    coll.objects.link(out)
    return out


def empty(name, loc, coll, size=1.0):
    e = bpy.data.objects.new(name, None)
    e.empty_display_size = size
    e.location = loc
    coll.objects.link(e)
    return e


def cylinder_between(name, a, b, r, material, coll, verts=6):
    a, b = Vector(a), Vector(b)
    d = b - a
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=verts, radius1=r, radius2=r, depth=d.length)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    o.location = (a + b) / 2
    o.rotation_mode = 'QUATERNION'
    o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d.normalized())
    coll.objects.link(o)
    o.data.materials.append(material)
    return o


def build():
    coll = bpy.data.collections.get('Monolith') or bpy.data.collections.new('Monolith')
    if coll.name not in bpy.context.scene.collection.children:
        bpy.context.scene.collection.children.link(coll)
    for o in list(coll.objects):
        bpy.data.objects.remove(o, do_unlink=True)

    concrete = mat('Concrete', (0.32, 0.33, 0.34))
    concrete_dark = mat('ConcreteDark', (0.18, 0.19, 0.2))
    metal = mat('Metal', (0.05, 0.05, 0.055), rough=0.55, metal=0.8)
    cyan = mat('Glow_Cyan', (0.2, 0.6, 0.7), emit=(0.45, 0.88, 1.0), strength=12)
    red = mat('Glow_Red', (0.6, 0.15, 0.1), emit=(1.0, 0.32, 0.18), strength=10)
    blue = mat('Glow_Blue', (0.1, 0.3, 0.8), emit=(0.25, 0.55, 1.0), strength=14)

    mass, detail, glow_c, glow_r, glow_b = [], [], [], [], []

    # --- the mass: stacked slabs, stepped back, a tower crown ---
    A = box('A', -48, 12, 0, 64, 0, 118, concrete, coll, bevel=0.25)       # main face, holds the gate
    B = box('B', 12, 54, 7, 64, 0, 136, concrete, coll, bevel=0.25)        # taller block, set back
    C = box('C', -82, -48, 12, 64, -2, 82, concrete, coll, bevel=0.25)     # left wing
    D = box('D', 16, 44, 18, 46, 136, 158, concrete, coll, bevel=0.2)      # crown, the two red eyes
    E = box('E', -44, 6, 10, 56, 118, 126, concrete_dark, coll, bevel=0.2) # roof deck on A
    P = box('Plinth', -92, 64, -8, 70, -6, 6, concrete_dark, coll, bevel=0.3)
    # the gate: a tall recess cut into A
    cut(A, -24, -10, -1, 7, -1, 28, coll)
    # deep vertical grooves on B, horizontal setbacks on A
    for gx in (20, 32, 44):
        cut(B, gx - 0.8, gx + 0.8, 6, 9.2, 8, 128, coll)
    for gz in (44, 86):
        cut(A, -49, 13, -1, 1.2, gz - 0.9, gz + 0.9, coll)
    mass += [A, B, C, D, E, P]

    # --- ribs: buttresses on A and C ---
    for i, x in enumerate([-44, -35, -6, 3]):
        detail.append(box(f'rib{i}', x - 1.3, x + 1.3, -3.5, 0.5, 0, 112, concrete, coll, bevel=0.15))
    for i, x in enumerate([-78, -66, -54]):
        detail.append(box(f'ribC{i}', x - 1.2, x + 1.2, 8.5, 12.5, -2, 76, concrete, coll, bevel=0.15))
    # gate frame: two massive pillars and a lintel
    detail.append(box('gateL', -28, -24, -6, 0.5, 0, 34, concrete, coll, bevel=0.2))
    detail.append(box('gateR', -10, -6, -6, 0.5, 0, 34, concrete, coll, bevel=0.2))
    detail.append(box('lintel', -28, -6, -6, 0.5, 30, 34, concrete, coll, bevel=0.2))
    # the plinth is notched between the gate pillars, and a landing at the waterline meets the
    # causeway, so the walk ends level with the threshold
    cut(P, -24, -10, -9, 0.5, 0, 7, coll)
    detail.append(box('landing', -32, -2, -24, -8, -2.2, 0, concrete_dark, coll))
    for s in range(3):  # steps falling away into the water either side of the landing
        for side in (-1, 1):
            x0, x1 = (-32 - (s + 1) * 1.6, -32 - s * 1.6) if side < 0 else (-2 + s * 1.6, -2 + (s + 1) * 1.6)
            detail.append(box(f'step{s}_{side}', x0, x1, -24 + s, -8, -2.2, -0.45 * (s + 1), concrete_dark, coll))
    # railings along roof edges and the crown
    for (x0, x1, y, z) in [(-46, 10, 10.5, 126), (14, 52, 7.5, 136), (16, 44, 18.5, 158)]:
        n = int((x1 - x0) / 2.5)
        for k in range(n + 1):
            x = x0 + k * (x1 - x0) / n
            detail.append(box(f'post{x0}_{k}', x - 0.06, x + 0.06, y - 0.06, y + 0.06, z, z + 1.2, metal, coll))
        detail.append(box(f'rail{x0}', x0, x1, y - 0.05, y + 0.05, z + 1.15, z + 1.25, metal, coll))
    # scaffolding on the left wing: a lattice of beams
    for i in range(6):
        x = -80 + i * 6
        detail.append(box(f'scafV{i}', x - 0.15, x + 0.15, 7.6, 7.9, 40, 96, metal, coll))
    for j in range(8):
        z = 42 + j * 7
        detail.append(box(f'scafH{j}', -80.5, -49.5, 7.6, 7.9, z - 0.12, z + 0.12, metal, coll))
        detail.append(box(f'deck{j}', -80.5, -49.5, 5.6, 8.0, z - 0.06, z, metal, coll))
    # pipes and antenna masts on the crown
    for i, x in enumerate([20, 27, 38]):
        detail.append(cylinder_between(f'mast{i}', (x, 30, 158), (x, 30, 158 + 8 + i * 4), 0.18, metal, coll))
    detail.append(cylinder_between('pipe0', (54.5, 20, 4), (54.5, 20, 120), 1.2, metal, coll, 10))
    detail.append(cylinder_between('pipe1', (54.5, 28, 4), (54.5, 28, 96), 0.9, metal, coll, 10))

    # --- light: slits, eyes, the gate glow ---
    glow_c.append(box('gateGlow', -23.5, -10.5, 6.4, 6.6, 0, 27.5, cyan, coll))
    for i, (x, z0, z1) in enumerate([(-40, 52, 80), (-14, 92, 112), (-2, 52, 78), (26, 30, 60), (38, 90, 126)]):
        y = 6.95 if x > 12 else -0.05
        glow_c.append(box(f'slit{i}', x - 0.35, x + 0.35, y - 0.1, y + 0.1, z0, z1, cyan, coll))
    for i, (x0, x1, z) in enumerate([(-72, -58, 60), (-46, -30, 100), (16, 30, 112)]):
        y = 11.95 if x1 < -48 else (6.95 if x0 > 12 else -0.05)
        glow_c.append(box(f'hslit{i}', x0, x1, y - 0.1, y + 0.1, z - 0.3, z + 0.3, cyan, coll))
    glow_r.append(box('eyeL', 22, 25, 17.9, 18.1, 147, 151, red, coll))
    glow_r.append(box('eyeR', 31, 34, 17.9, 18.1, 147, 151, red, coll))
    glow_b.append(box('panel', 2, 5, -0.15, 0.05, 6, 10, blue, coll))
    # beam emitters along the crown and roof (the row of lights in the reference)
    beam_coll = coll
    for i in range(14):
        x = -44 + i * 7
        z = 127.5 if x < 12 else (137.5 if x < 54 else 127.5)
        glow_c.append(box(f'lamp{i}', x - 0.5, x + 0.5, 10.0 if x < 12 else 7.0, 11.0 if x < 12 else 8.0, z - 0.4, z + 0.4, cyan, coll))
        empty(f'Beam_{i:02d}', (x, 10.5 if x < 12 else 7.5, z), beam_coll, 2)

    empty('Gate', (-17, -10, 0), coll, 4)
    empty('Heart', (-17, 34, 4), coll, 4)

    join(mass, 'Monolith')
    join(detail, 'Detail')
    join(glow_c, 'Glow_Cyan')
    join(glow_r, 'Glow_Red')
    join(glow_b, 'Glow_Blue')
    return coll


def export_monolith():
    coll = bpy.data.collections['Monolith']
    for s in bpy.context.view_layer.objects:
        s.select_set(s.name in coll.objects)
    bpy.ops.export_scene.gltf(
        filepath=OUT, export_format='GLB', use_selection=True, export_apply=True, export_yup=True,
        export_materials='EXPORT', export_animations=False, export_extras=False,
    )
    return OUT, os.path.getsize(OUT)
