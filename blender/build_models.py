"""
Builds the older bikes (and the old riders) in Blender and exports one model file per item.
The new bikes, the rider Kai, the caps and the jackets are made in tools/workshop (node tools/make-models.js).

Run (no Blender UI needed):
  "D:\\Blender Foundation\\Blender 5.3\\blender.exe" --background --factory-startup --python build_models.py
  (optional: add  -- bike:storm rider:knight  to rebuild only some items)

Outputs (per item):
  ../models/bikes/<id>.glb   + .glb.js   (the .js copy lets the game work when double-clicked, file://)
  ../models/riders/<id>.glb  + .glb.js
  ../models/thumbs/bike-<id>.png, rider-<id>.png   (inventory pictures)

Conventions (the game relies on these):
  - Bike faces +X, Z up, wheels touch z = 0, wheel hub height = 0.52 for every bike.
  - Bike file: objects "Body", "WheelFront", "WheelRear" (wheel origin at the hub).
  - Rider file: object "Rider", origin at the hip (-0.30, 0, 1.16). Every bike keeps the same
    seat / handlebar / footpeg positions so any rider fits any bike.
  - Materials "Paint", "Glow", "Visor" are recoloured per player in the game; the others keep their colour.
"""
import bpy, bmesh, math, os, sys, base64
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
MODELS = os.path.normpath(os.path.join(HERE, "..", "models"))
for sub in ("bikes", "riders", "thumbs"):
    os.makedirs(os.path.join(MODELS, sub), exist_ok=True)
ONLY = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

# ---------------------------------------------------------------- materials
def material(name, base, metallic=0.0, roughness=0.5, emission=None, strength=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    p = m.node_tree.nodes.get("Principled BSDF")
    p.inputs["Base Color"].default_value = (*base, 1)
    p.inputs["Metallic"].default_value = metallic
    p.inputs["Roughness"].default_value = roughness
    if emission:
        p.inputs["Emission Color"].default_value = (*emission, 1)
        p.inputs["Emission Strength"].default_value = strength
    return m

M = {
    "Paint":  material("Paint",  (0.02, 0.22, 0.85), metallic=0.55, roughness=0.22),
    "Glow":   material("Glow",   (0.6, 0.95, 1.0), emission=(0.0, 0.85, 1.0), strength=6.0),
    "Dark":   material("Dark",   (0.018, 0.02, 0.026), metallic=0.4, roughness=0.32),
    "Tire":   material("Tire",   (0.012, 0.012, 0.014), roughness=0.62),
    "Chrome": material("Chrome", (0.8, 0.82, 0.86), metallic=1.0, roughness=0.12),
    "Glass":  material("Glass",  (0.02, 0.04, 0.07), metallic=0.3, roughness=0.04),
    "Accent": material("Accent", (0.82, 0.84, 0.88), metallic=0.35, roughness=0.28),
    "Suit":   material("Suit",   (0.03, 0.035, 0.045), metallic=0.15, roughness=0.45),
    "Visor":  material("Visor",  (0.02, 0.05, 0.12), metallic=0.7, roughness=0.05),
    # caps + jackets (fixed colours; only Paint / Glow / Visor follow the player's colour)
    "CapRed":  material("CapRed",  (0.62, 0.04, 0.05), roughness=0.7),
    "CapWhite": material("CapWhite", (0.85, 0.85, 0.86), roughness=0.7),
    "Knit":    material("Knit",    (0.05, 0.42, 0.40), roughness=0.9),
    "KnitRib": material("KnitRib", (0.82, 0.80, 0.72), roughness=0.9),
    "Steel":   material("Steel",   (0.42, 0.44, 0.48), metallic=0.6, roughness=0.45),
    "Bone":    material("Bone",    (0.86, 0.80, 0.64), roughness=0.55),
    "Gold":    material("Gold",    (0.95, 0.62, 0.12), metallic=0.8, roughness=0.35),
    "Gem":     material("Gem",     (0.8, 0.05, 0.2), emission=(1.0, 0.05, 0.25), strength=2.0),
    "Leather": material("Leather", (0.22, 0.10, 0.04), roughness=0.55),
    "Fur":     material("Fur",     (0.80, 0.70, 0.55), roughness=0.95),
    "Rib":     material("Rib",     (0.10, 0.12, 0.07), roughness=0.85),
    "Wool":    material("Wool",    (0.55, 0.04, 0.06), roughness=0.85),
    "Cream":   material("Cream",   (0.86, 0.82, 0.72), roughness=0.6),
    "Nylon":   material("Nylon",   (0.86, 0.87, 0.90), roughness=0.5),
    "Black":   material("Black",   (0.02, 0.02, 0.025), roughness=0.6),
    "Cotton":  material("Cotton",  (0.32, 0.34, 0.37), roughness=0.95),
    "Puffer":  material("Puffer",  (0.95, 0.38, 0.05), roughness=0.6),
    # second wave of items (bikes, riders, caps, jackets)
    "Wasp":    material("Wasp",    (0.95, 0.66, 0.02), roughness=0.4),
    "Amber":   material("Amber",   (1.0, 0.62, 0.12), metallic=0.2, roughness=0.15),
    "Ice":     material("Ice",     (0.62, 0.84, 1.0), metallic=0.1, roughness=0.12),
    "Pearl":   material("Pearl",   (0.88, 0.9, 0.92), metallic=0.2, roughness=0.3),
    "Rust":    material("Rust",    (0.42, 0.16, 0.05), metallic=0.3, roughness=0.85),
    "Wood":    material("Wood",    (0.48, 0.3, 0.12), roughness=0.9),
    "Brass":   material("Brass",   (0.75, 0.47, 0.15), metallic=0.7, roughness=0.35),
    "Yellow":  material("Yellow",  (0.95, 0.74, 0.04), roughness=0.6),
    "Lime":    material("Lime",    (0.45, 0.85, 0.08), roughness=0.55),
    "Sky":     material("Sky",     (0.1, 0.5, 0.95), roughness=0.5),
    "Violet":  material("Violet",  (0.45, 0.12, 0.85), roughness=0.45),
    "Pink":    material("Pink",    (0.95, 0.42, 0.62), roughness=0.7),
    "Teal":    material("Teal",    (0.04, 0.68, 0.64), roughness=0.7),
    "Lacquer": material("Lacquer", (0.7, 0.03, 0.04), metallic=0.1, roughness=0.25),
    "Satin":   material("Satin",   (0.03, 0.03, 0.035), roughness=0.25),
    # third wave: mascot + hero riders and their bikes
    "Dino":    material("Dino",    (0.16, 0.52, 0.10), roughness=0.45),
    "Shark":   material("Shark",   (0.30, 0.35, 0.42), metallic=0.1, roughness=0.4),
    "Fox":     material("Fox",     (0.92, 0.34, 0.05), roughness=0.5),
    "Navy":    material("Navy",    (0.03, 0.08, 0.42), roughness=0.45),
    "Mint":    material("Mint",    (0.36, 0.84, 0.60), roughness=0.45),
    "AlienSkin": material("AlienSkin", (0.36, 0.74, 0.18), roughness=0.5),
    "Bubble":  material("Bubble",  (0.75, 0.92, 1.0), roughness=0.05),
    # anime lead + anime bikes
    "Skin":    material("Skin",    (0.96, 0.74, 0.60), roughness=0.6),
    "Hair":    material("Hair",    (0.90, 0.92, 0.97), roughness=0.5),
    "Iris":    material("Iris",    (0.02, 0.62, 0.62), emission=(0.0, 0.55, 0.55), strength=0.6),
}
_bp = M["Bubble"].node_tree.nodes.get("Principled BSDF")
_bp.inputs["Alpha"].default_value = 0.22
for _attr, _val in (("surface_render_method", "BLENDED"), ("blend_method", "BLEND")):
    try:
        setattr(M["Bubble"], _attr, _val)
    except Exception:
        pass
def set_suit(rgb, metal=0.15, rough=0.45):
    p = M["Suit"].node_tree.nodes.get("Principled BSDF")
    p.inputs["Base Color"].default_value = (*rgb, 1)
    p.inputs["Metallic"].default_value = metal
    p.inputs["Roughness"].default_value = rough

# ---------------------------------------------------------------- mesh helpers
def finish(obj, mat, subsurf=1, smooth=True):
    obj.data.materials.append(M[mat])
    if smooth:
        for poly in obj.data.polygons:
            poly.use_smooth = True
    if subsurf:
        mod = obj.modifiers.new("Subsurf", "SUBSURF")
        mod.levels = subsurf
        mod.render_levels = subsurf
    return obj

def new_object(name, verts, faces):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    bm = bmesh.new(); bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh); bm.free()
    obj = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(obj)
    return obj

def superellipse(a, p):
    c, s = math.cos(a), math.sin(a)
    return (math.copysign(abs(c) ** (2 / p), c), math.copysign(abs(s) ** (2 / p), s))

def loft(name, sections, mat, n=20, p=2.6, subsurf=1, caps=True, smooth=True):
    """sections: list of (x, y, z, width, height). Cross-sections in the YZ plane."""
    verts, faces = [], []
    for (x, y, z, w, h) in sections:
        for i in range(n):
            cy, cz = superellipse(2 * math.pi * i / n, p)
            verts.append((x, y + cy * w / 2, z + cz * h / 2))
    for s in range(len(sections) - 1):
        for i in range(n):
            a, b = s * n + i, s * n + (i + 1) % n
            faces.append((a, b, b + n, a + n))
    if caps:
        faces.append(tuple(range(n)))
        last = (len(sections) - 1) * n
        faces.append(tuple(range(last, last + n)))
    return finish(new_object(name, verts, faces), mat, subsurf, smooth)

def torus(name, major, minor, loc, mat, seg=40, ring=10, keep=None, subsurf=1):
    """Torus whose axis is Blender Y (a wheel). keep(v) can drop faces to make an arc."""
    verts, faces = [], []
    for i in range(seg):
        u = 2 * math.pi * i / seg
        for j in range(ring):
            v = 2 * math.pi * j / ring
            r = major + minor * math.cos(v)
            verts.append((r * math.cos(u), minor * math.sin(v), r * math.sin(u)))
    for i in range(seg):
        for j in range(ring):
            a = i * ring + j
            b = i * ring + (j + 1) % ring
            c = ((i + 1) % seg) * ring + (j + 1) % ring
            d = ((i + 1) % seg) * ring + j
            if keep is None or all(keep(verts[k]) for k in (a, b, c, d)):
                faces.append((a, b, c, d))
    obj = new_object(name, verts, faces)
    obj.location = loc
    return finish(obj, mat, subsurf=subsurf)

def cylinder_y(name, radius, length, loc, mat, seg=20):
    verts, faces = [], []
    for side in (-1, 1):
        for i in range(seg):
            a = 2 * math.pi * i / seg
            verts.append((radius * math.cos(a), side * length / 2, radius * math.sin(a)))
    for i in range(seg):
        j = (i + 1) % seg
        faces.append((i, j, j + seg, i + seg))
    faces.append(tuple(range(seg))); faces.append(tuple(range(seg, 2 * seg)))
    obj = new_object(name, verts, faces)
    obj.location = loc
    return finish(obj, mat, subsurf=0, smooth=False)

def limb(name, p1, p2, r1, r2, mat, n=12, flat=1.0, subsurf=1, smooth=True):
    """Rounded capsule from p1 to p2, radius r1 -> r2. flat < 1 squashes it sideways."""
    p1, p2 = Vector(p1), Vector(p2)
    d = (p2 - p1).normalized()
    u = d.cross(Vector((0, 0, 1)))
    if u.length < 1e-3:
        u = d.cross(Vector((1, 0, 0)))
    u.normalize()
    v = d.cross(u).normalized()
    ts = [0.0, 0.04, 0.14, 0.3, 0.5, 0.7, 0.86, 0.96, 1.0]
    verts, faces = [], []
    for t in ts:
        r = r1 + (r2 - r1) * t
        cap = math.sqrt(max(0.0, 1 - (max(0.0, 0.14 - t) / 0.14) ** 2)) if t < 0.14 else \
              math.sqrt(max(0.0, 1 - (max(0.0, t - 0.86) / 0.14) ** 2))
        rr = max(r * cap, 0.004)
        c = p1 + (p2 - p1) * t
        for i in range(n):
            a = 2 * math.pi * i / n
            verts.append(tuple(c + u * (math.cos(a) * rr * flat) + v * (math.sin(a) * rr)))
    for s in range(len(ts) - 1):
        for i in range(n):
            a, b = s * n + i, s * n + (i + 1) % n
            faces.append((a, b, b + n, a + n))
    faces.append(tuple(range(n)))
    last = (len(ts) - 1) * n
    faces.append(tuple(range(last, last + n)))
    return finish(new_object(name, verts, faces), mat, subsurf, smooth)

def joint(name, p, r, mat="Suit"):
    return limb(name, p, (p[0] + 0.001, p[1], p[2] + 0.001), r, r, mat)

def ext(a, b, k=0.035):
    """Extend segment a->b by k at both ends so neighbouring limbs overlap (no gaps)."""
    a, b = Vector(a), Vector(b); d = (b - a).normalized() * k
    return tuple(a - d), tuple(b + d)

def join(objs, name):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.convert(target="MESH")          # apply subsurf modifiers
    bpy.ops.object.join()
    obj = bpy.context.view_layer.objects.active
    obj.name = name; obj.data.name = name
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    return obj

def set_origin(obj, loc):
    bpy.context.scene.cursor.location = loc
    bpy.ops.object.select_all(action="DESELECT"); obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.origin_set(type="ORIGIN_CURSOR")

# ---------------------------------------------------------------- shared bike ergonomics
WZ = 0.52          # hub height (same for every bike: the game spins wheels with this radius)
WX = 0.86          # wheel x offset

def cockpit(parts, seat_z=1.06, screen=True, bar_y=0.31):
    """Seat, handlebars and grips in the same place on every bike (riders are posed for this)."""
    parts.append(loft("Seat", [
        (-0.70, 0, seat_z - 0.03, 0.10, 0.04), (-0.58, 0, seat_z, 0.26, 0.08),
        (-0.30, 0, seat_z + 0.01, 0.30, 0.09), (-0.08, 0, seat_z, 0.26, 0.08),
        (0.02, 0, seat_z - 0.01, 0.10, 0.04)], "Dark", p=3))
    parts.append(cylinder_y("Bar", 0.022, bar_y * 2, (0.40, 0, 1.12), "Chrome"))
    for side in (-1, 1):
        parts.append(cylinder_y(f"Grip{side}", 0.032, 0.11, (0.40, side * 0.30, 1.12), "Dark"))
    if screen:
        parts.append(loft("Screen", [
            (0.38, 0, 1.09, 0.30, 0.04), (0.55, 0, 1.17, 0.26, 0.04), (0.70, 0, 1.13, 0.14, 0.03)], "Glass", n=16, p=3))

def side_stripes(parts, shell, inset=0.004, mat="Glow"):
    for side in (-1, 1):
        stripe = [(x, side * (w / 2 + inset), z - h * 0.05, 0.022, 0.03) for (x, _, z, w, h) in shell[1:-1]]
        parts.append(loft(f"Stripe{side}", stripe, mat, n=8, p=2))

# ---------------------------------------------------------------- wheels
def wheel(name, x, style):
    loc = (x, 0, WZ)
    P = []
    if style.startswith("sport"):  # anime sport wheel: slim tyre, coloured split spokes, neon ring, brake disc
        rim = style.split(":")[1] if ":" in style else "Dark"
        P.append(torus(name + "Tire", 0.43, 0.085, loc, "Tire", seg=48, ring=12))
        P.append(torus(name + "Rim", 0.345, 0.028, loc, rim, seg=48, ring=8))
        P.append(cylinder_y(name + "Hub", 0.07, 0.20, loc, "Chrome", seg=20))
        P.append(cylinder_y(name + "Disc", 0.20, 0.012, (x, 0.075, WZ), "Steel", seg=32))
        for s in (-1, 1):
            r = torus(name + f"Glow{s}", 0.365, 0.02, loc, "Glow", seg=48, ring=8); r.location = (x, s * 0.062, WZ); P.append(r)
        for k in range(6):
            a = k * 2 * math.pi / 6
            for d in (-0.12, 0.12):
                P.append(limb(name + f"Spoke{k}{d}", (x + math.cos(a) * 0.07, d * 0.3, WZ + math.sin(a) * 0.07),
                              (x + math.cos(a + d) * 0.33, d * 0.15, WZ + math.sin(a + d) * 0.33), 0.016, 0.012, rim, n=6, subsurf=0))
    elif style.startswith("toy"):  # chunky toy tyre, coloured cover, thick neon ring ("toy:<cover material>")
        cover = style.split(":")[1] if ":" in style else "Dark"
        t = torus(name + "Tire", 0.425, 0.095, loc, "Tire", seg=48, ring=12); t.scale = (1, 1.25, 1); P.append(t)
        P.append(cylinder_y(name + "Cover", 0.33, 0.20, loc, cover, seg=40))
        P.append(cylinder_y(name + "Hub", 0.075, 0.25, loc, "Chrome", seg=20))
        for s in (-1, 1):
            r = torus(name + f"Glow{s}", 0.31, 0.032, loc, "Glow", seg=48, ring=8); r.location = (x, s * 0.10, WZ); P.append(r)
            for k in range(5):
                a = k * 2 * math.pi / 5
                P.append(limb(name + f"Spoke{s}{k}", (x + math.cos(a) * 0.09, s * 0.104, WZ + math.sin(a) * 0.09),
                              (x + math.cos(a) * 0.25, s * 0.104, WZ + math.sin(a) * 0.25), 0.022, 0.018, "Chrome", n=8))
    w = join(P, name)
    set_origin(w, loc)
    return w

def cyl_z(name, c, r, h, mat, seg=28):
    """Upright cylinder (axis Blender Z) centred at c."""
    o = cylinder_y(name, r, h, (0, 0, 0), mat, seg=seg)
    o.rotation_euler = (math.pi / 2, 0, 0); o.location = c
    return o

def box(name, c, sx, sy, sz, mat):
    x, y, z = c
    return loft(name, [(x - sx / 2, y, z, sy, sz), (x + sx / 2, y, z, sy, sz)], mat, n=8, p=8, subsurf=0)

# ---------------------------------------------------------------- third wave: mascot + hero bikes (toy style)
TOY = [(-1.22, 0, 0.99, 0.10, 0.08), (-1.02, 0, 0.98, 0.34, 0.22), (-0.72, 0, 0.93, 0.42, 0.34), (-0.40, 0, 0.83, 0.42, 0.54),
       (-0.06, 0, 0.78, 0.40, 0.58), (0.24, 0, 0.82, 0.46, 0.58), (0.50, 0, 0.88, 0.46, 0.46), (0.74, 0, 0.93, 0.40, 0.32),
       (0.92, 0, 0.95, 0.30, 0.22), (1.02, 0, 0.95, 0.10, 0.08)]

def top_z(shell, x):
    s = sec_at(shell, x); return s[2] + s[4] / 2

def half_w(shell, x):
    return sec_at(shell, x)[3] / 2

def toy_body(parts, mat, shell=TOY, stripes="Glow"):
    parts.append(loft("Shell", shell, mat, n=24, subsurf=2))
    if stripes:
        side_stripes(parts, shell, mat=stripes)
    parts.append(loft("Engine", [(-0.48, 0, 0.56, 0.10, 0.08), (-0.38, 0, 0.52, 0.28, 0.26), (0.05, 0, 0.47, 0.30, 0.28),
                                 (0.40, 0, 0.53, 0.26, 0.24), (0.52, 0, 0.58, 0.08, 0.06)], "Dark", p=4))
    x0, _, z0, _, _ = shell[0]
    parts.append(loft("Taillight", [(x0 - 0.02, 0, z0, 0.02, 0.02), (x0 + 0.02, 0, z0, 0.16, 0.03), (x0 + 0.06, 0, z0, 0.02, 0.02)], "Glow", n=12, p=4))
    cockpit(parts, screen=False)

def under_panel(parts, name, shell, i0, i1, mat, drop=0.2, kw=0.82, kh=0.68):
    """Lighter belly panel along the underside (sections i0..i1 of the shell)."""
    parts.append(loft(name, [(x, 0, z - h * drop, w * kw, h * kh) for (x, _, z, w, h) in shell[i0:i1]], mat, n=20))

def bike_raptor():
    """RAPTOR: dinosaur bike – toothy head up front, orange back spikes, long tail."""
    parts = []
    toy_body(parts, "Dino")
    under_panel(parts, "Belly", TOY, 2, -2, "Cream")
    parts.append(blob("Head", (1.04, 0, 1.02), 0.29, 0.21, 0.19, "Dino"))
    parts.append(blob("Mouth", (1.22, 0, 0.96), 0.12, 0.16, 0.03, "Black"))
    teeth(parts, "ToothU", 1.04, 0.29, 0.21, 0.985, 6, 0.045, up=False)
    teeth(parts, "ToothL", 1.04, 0.29, 0.21, 0.935, 5, 0.04, up=True)
    for s in (-1, 1):
        eye(parts, f"Eye{s}", (1.10, s * 0.11, 1.16), 0.065, (0.7, s * 0.6, 0.2), white="Yellow")
    head_top = lambda x: 1.02 + 0.19 * math.sqrt(max(0.0, 1 - ((x - 1.04) / 0.29) ** 2))
    spikes = [(x, top_z(TOY, x)) for x in (-1.10, -0.96, -0.82)] + [(x, head_top(x)) for x in (0.86, 0.98, 1.10)]
    pts = [(-1.12, 0, 1.00), (-1.40, 0, 1.08), (-1.64, 0, 1.20), (-1.82, 0, 1.34)]
    parts.append(tube("Tail", pts, [0.13, 0.09, 0.05, 0.006], "Dino"))
    spikes += [(-1.38, 1.16), (-1.60, 1.24)]
    for i, (x, z) in enumerate(spikes):
        sz = 0.11 if abs(x) < 1.2 else 0.08
        parts.append(limb(f"Spike{i}", (x, 0, z - 0.025), (x - 0.06, 0, z + sz), sz * 0.45, 0.004, "Puffer", n=8, subsurf=0))
    return parts, "toy:Dark"

def bike_bamboo():
    """BAMBOO: panda bike – round white head with black ears and eye patches, black tail cowl with a paw print."""
    parts = []
    toy_body(parts, "Pearl")
    cowl = [(-1.24, 0, 0.99, 0.12, 0.10), (-1.02, 0, 0.98, 0.36, 0.24), (-0.80, 0, 0.94, 0.44, 0.34), (-0.66, 0, 0.92, 0.44, 0.36)]
    parts.append(loft("Cowl", [(x, 0, z, w * 1.03 + 0.01, h * 1.03 + 0.01) for (x, _, z, w, h) in cowl], "Black", n=24))
    parts.append(blob("Head", (1.02, 0, 1.00), 0.24, 0.22, 0.22, "Pearl"))
    parts.append(joint("Nose", (1.255, 0, 0.975), 0.03, "Black"))
    for s in (-1, 1):
        parts.append(joint(f"Ear{s}", (0.96, s * 0.15, 1.20), 0.065, "Black"))
        parts.append(blob(f"Patch{s}", (1.215, s * 0.085, 1.04), 0.04, 0.05, 0.065, "Black", n=14, k=6))
        parts.append(joint(f"EyeDot{s}", (1.25, s * 0.085, 1.055), 0.018, "CapWhite"))
        y = s * (half_w(cowl, -0.92) * 1.03 + 0.012)
        pad = cylinder_y(f"Paw{s}", 0.055, 0.02, (-0.92, y, 0.92), "Pearl", seg=16); parts.append(pad)
        for k, (dx, dz) in enumerate(((-0.07, 0.06), (0.0, 0.085), (0.07, 0.06))):
            parts.append(cylinder_y(f"Toe{s}{k}", 0.022, 0.02, (-0.92 + dx, y, 0.92 + dz), "Pearl", seg=12))
    return parts, "toy:Black"

def bike_finbite():
    """FINBITE: shark bike – torpedo body, toothy grin, gills, dorsal fin and a tail fin."""
    SH = [(-1.22, 0, 0.98, 0.10, 0.10), (-1.02, 0, 0.98, 0.34, 0.26), (-0.72, 0, 0.93, 0.42, 0.34), (-0.40, 0, 0.84, 0.42, 0.54),
          (-0.06, 0, 0.80, 0.40, 0.56), (0.24, 0, 0.83, 0.46, 0.56), (0.52, 0, 0.88, 0.46, 0.46), (0.80, 0, 0.93, 0.40, 0.34),
          (1.04, 0, 0.95, 0.32, 0.24), (1.22, 0, 0.94, 0.18, 0.12), (1.32, 0, 0.93, 0.04, 0.04)]
    parts = []
    toy_body(parts, "Shark", SH)
    under_panel(parts, "Belly", SH, 1, -1, "Pearl", drop=0.22, kw=0.84, kh=0.6)
    parts.append(blob("Mouth", (1.18, 0, 0.90), 0.10, 0.12, 0.025, "Black"))
    teeth(parts, "ToothU", 1.00, 0.31, 0.15, 0.915, 6, 0.035, up=False, span=0.7)
    teeth(parts, "ToothL", 1.00, 0.30, 0.15, 0.885, 5, 0.03, up=True, span=0.65)
    for s in (-1, 1):
        parts.append(joint(f"Eye{s}", (1.10, s * (half_w(SH, 1.10) - 0.01), 0.99), 0.03, "Glow"))
        for k in range(3):
            x = 0.62 + k * 0.08
            parts.append(box(f"Gill{s}{k}", (x, s * half_w(SH, x), 0.90), 0.018, 0.03, 0.13, "Dark"))
    fin = [(-0.74, 0, 1.12, 0.06, 0.04), (-0.84, 0, 1.18, 0.07, 0.16), (-0.94, 0, 1.25, 0.07, 0.30), (-1.04, 0, 1.33, 0.06, 0.46),
           (-1.10, 0, 1.45, 0.05, 0.40), (-1.15, 0, 1.58, 0.03, 0.14)]
    parts.append(loft("Dorsal", fin, "Shark", n=10, p=2.2))
    parts.append(limb("TailUp", (-1.16, 0, 1.00), (-1.56, 0, 1.34), 0.10, 0.02, "Shark", n=12, flat=0.25))
    parts.append(limb("TailDown", (-1.16, 0, 0.96), (-1.46, 0, 0.78), 0.08, 0.02, "Shark", n=12, flat=0.25))
    return parts, "toy:Dark"

def bike_kitsune():
    """KITSUNE: fox bike – pointed ears, white muzzle and chest, huge fluffy tail."""
    parts = []
    toy_body(parts, "Fox")
    under_panel(parts, "Chest", TOY, 4, -1, "Pearl")
    parts.append(blob("Head", (1.04, 0, 1.00), 0.24, 0.19, 0.16, "Fox"))
    parts.append(blob("Muzzle", (1.18, 0, 0.95), 0.14, 0.13, 0.08, "Pearl"))
    parts.append(joint("Nose", (1.32, 0, 0.97), 0.03, "Black"))
    for s in (-1, 1):
        parts.append(limb(f"Eye{s}", (1.18, s * 0.10, 1.05), (1.20, s * 0.13, 1.075), 0.022, 0.018, "Black", n=8))
        parts.append(limb(f"Ear{s}", (0.98, s * 0.10, 1.10), (0.93, s * 0.15, 1.34), 0.07, 0.006, "Fox", n=10, subsurf=0))
        parts.append(limb(f"EarTip{s}", (0.945, s * 0.137, 1.28), (0.93, s * 0.15, 1.345), 0.03, 0.004, "Black", n=8, subsurf=0))
    pts = [(-1.08, 0, 1.00), (-1.32, 0, 1.10), (-1.50, 0, 1.30), (-1.56, 0, 1.55), (-1.50, 0, 1.76)]
    parts.append(tube("Tail", pts[:4], [0.08, 0.16, 0.20, 0.17], "Fox", n=18))
    parts.append(tube("TailTip", [(-1.555, 0, 1.50)] + pts[3:], [0.18, 0.175, 0.03], "Pearl", n=18))
    return parts, "toy:Dark"

def bike_inferno():
    """INFERNO: fire engine bike – siren light, ladder on the back, hose reels, gold badge."""
    parts = []
    toy_body(parts, "Lacquer", stripes="Yellow")
    parts.append(cyl_z("SirenBase", (0.84, 0, 1.08), 0.065, 0.05, "Chrome"))
    parts.append(joint("Siren", (0.84, 0, 1.13), 0.06, "Gem"))
    parts.append(loft("Headlight", [(1.00, 0, 0.95, 0.02, 0.02), (1.04, 0, 0.95, 0.18, 0.05), (1.08, 0, 0.95, 0.02, 0.02)], "Glow", n=12, p=4))
    a, b = Vector((-0.74, 0, 1.13)), Vector((-1.42, 0, 1.40))
    for s in (-1, 1):
        parts.append(limb(f"Rail{s}", tuple(a + Vector((0, s * 0.12, 0))), tuple(b + Vector((0, s * 0.12, 0))), 0.016, 0.016, "Chrome", n=8))
        reel = cylinder_y(f"Reel{s}", 0.12, 0.06, (-0.92, s * 0.24, 0.98), "Steel", seg=24); parts.append(reel)
        h = torus(f"Hose{s}", 0.10, 0.025, (-0.92, s * 0.275, 0.98), "Yellow", seg=28, ring=8); parts.append(h)
        y = s * (half_w(TOY, 0.50) + 0.005)
        parts.append(cylinder_y(f"Badge{s}", 0.08, 0.02, (0.50, y, 0.86), "Gold", seg=6))
        parts.append(cylinder_y(f"BadgeGlow{s}", 0.035, 0.024, (0.50, y, 0.86), "Glow", seg=12))
    for k in range(1, 6):
        p = a + (b - a) * (k / 6)
        parts.append(limb(f"Rung{k}", (p.x, -0.12, p.z), (p.x, 0.12, p.z), 0.012, 0.012, "Chrome", n=6, subsurf=0))
    return parts, "toy:Dark"

def bike_scarab():
    """SCARAB: pharaoh bike – white and gold with blue stripes, a golden beetle nose and winged tail."""
    parts = []
    toy_body(parts, "Pearl", stripes="Gold")
    for i in range(7):
        x = -1.00 + i * 0.13 if i < 3 else 0.30 + (i - 3) * 0.17
        parts.append(ring_sec(f"Stripe{i}", TOY, x, x + 0.06, 1.02, 0.004, "Navy"))
    parts.append(blob("Beetle", (1.04, 0, 1.02), 0.22, 0.17, 0.13, "Gold"))
    parts.append(limb("Split", (0.84, 0, 1.14), (1.24, 0, 1.07), 0.012, 0.01, "Navy", n=6))
    parts.append(blob("BeetleHead", (1.27, 0, 0.99), 0.06, 0.09, 0.06, "Gold", n=14, k=6))
    for s in (-1, 1):
        for k in range(3):
            x = 0.94 + k * 0.10
            parts.append(limb(f"Leg{s}{k}", (x, s * 0.15, 0.96), (x + 0.04, s * 0.24, 0.87), 0.016, 0.012, "Gold", n=6))
        chain(parts, f"Wing{s}", [(-0.80, s * 0.20, 1.08), (-1.10, s * 0.30, 1.22), (-1.38, s * 0.36, 1.34)], [0.09, 0.08, 0.03], "Gold", n=12, flat=0.25)
        chain(parts, f"WingStripe{s}", [(-0.84, s * 0.215, 1.15), (-1.12, s * 0.31, 1.28), (-1.34, s * 0.355, 1.37)], [0.018, 0.016, 0.006], "Navy", n=6)
    return parts, "toy:Navy"

# ---------------------------------------------------------------- anime sport bikes (compact: short wheelbase, full fairing)
SWR, SWF, SK = -0.74, 0.80, 0.9     # rear / front wheel x, wheel scale (smaller wheels -> tail sits above the rear wheel)
SHELL = [(-1.08, 0, 1.18, 0.03, 0.03), (-1.00, 0, 1.16, 0.12, 0.08), (-0.84, 0, 1.09, 0.24, 0.16), (-0.64, 0, 1.00, 0.30, 0.18),
         (-0.46, 0, 0.93, 0.30, 0.26), (-0.22, 0, 0.86, 0.30, 0.48), (0.04, 0, 0.86, 0.34, 0.52), (0.28, 0, 0.88, 0.38, 0.52),
         (0.44, 0, 0.99, 0.40, 0.34), (0.58, 0, 1.08, 0.40, 0.26), (0.76, 0, 1.15, 0.34, 0.24), (0.94, 0, 1.15, 0.24, 0.16),
         (1.06, 0, 1.13, 0.10, 0.06), (1.12, 0, 1.12, 0.02, 0.02)]

def sport_frame(parts, body, trim, shell=SHELL, faceted=False, seat="Dark", stripes="Glow"):
    """Shared anime sport-bike layout. Seat, bars and pegs sit where the rider pose expects them on every bike."""
    kw = dict(n=8, p=1.6, subsurf=0, smooth=False) if faceted else dict(n=24, p=2.8, subsurf=2)
    parts.append(loft("Shell", shell, body, **kw))
    if stripes:
        side_stripes(parts, shell, mat=stripes)
    hz = WZ * SK
    for s in (-1, 1):
        parts.append(limb(f"Fork{s}", (0.62, s * 0.10, 1.10), (SWF, s * 0.10, hz), 0.03, 0.028, "Chrome", n=10))
        parts.append(limb(f"Swing{s}", (-0.18, s * 0.12, 0.62), (SWR, s * 0.12, hz), 0.035, 0.03, trim, n=10))
        parts.append(limb(f"Peg{s}", (-0.08, s * 0.16, 0.58), (-0.04, s * 0.25, 0.58), 0.016, 0.014, "Chrome", n=6))
    parts.append(loft("Engine", [(-0.24, 0, 0.58, 0.12, 0.12), (-0.16, 0, 0.52, 0.26, 0.30), (0.20, 0, 0.50, 0.26, 0.32), (0.30, 0, 0.56, 0.12, 0.14)], "Dark", p=4))
    parts.append(loft("Screen", [(0.48, 0, 1.21, 0.26, 0.03), (0.62, 0, 1.31, 0.22, 0.03), (0.74, 0, 1.30, 0.12, 0.02)], "Glass", n=12, p=3))
    for s in (-1, 1):       # slit headlights
        parts.append(limb(f"Light{s}", (0.98, s * 0.06, 1.16), (1.07, s * 0.025, 1.135), 0.017, 0.012, "Glow", n=8))
    parts.append(limb("Exhaust", (-0.10, 0.15, 0.46), (-0.66, 0.17, 0.80), 0.045, 0.05, "Steel", n=12))
    parts.append(limb("ExhaustTip", (-0.65, 0.17, 0.795), (-0.72, 0.172, 0.835), 0.055, 0.055, "Glow", n=12))
    parts.append(loft("Emitter", [(-1.10, 0, 1.18, 0.02, 0.02), (-1.07, 0, 1.18, 0.12, 0.05), (-1.04, 0, 1.18, 0.02, 0.02)], "Glow", n=12, p=4))
    f = torus("FenderFront", 0.50, 0.028, (SWF, 0, hz), body, seg=40, ring=8, keep=lambda v: v[2] > 0.12 and v[0] > -0.30); f.scale = (1, 1.5, 1); parts.append(f)
    cockpit(parts, screen=False)
    if seat != "Dark":
        parts.append(loft("SeatPad", [(-0.66, 0, 1.075, 0.20, 0.03), (-0.30, 0, 1.095, 0.26, 0.04), (-0.02, 0, 1.08, 0.20, 0.03)], seat, n=12, p=3))

def side_at(shell, x, z_off=0.0, s=1, out=0.004):
    """Point on the side of the shell at x (s = side), for decals."""
    q = sec_at(shell, x)
    return (x, s * (q[3] / 2 + out), q[2] + z_off)

def blade(parts, name, a, b, r, mat, flat=0.25):
    parts.append(limb(name, a, b, r, 0.003, mat, n=10, flat=flat, subsurf=0))

def wheels(rim):
    return {"rear": ("sport:" + rim, SWR, SK), "front": ("sport:" + rim, SWF, SK)}

def bike_storm():
    """STORM: white and teal, sharp blade fairings."""
    parts = []
    sport_frame(parts, "Pearl", "Teal", stripes="Teal")
    blade(parts, "NoseBlade", (0.66, 0, 1.30), (1.16, 0, 1.36), 0.06, "Pearl", flat=0.3)
    for s in (-1, 1):
        a = side_at(SHELL, 0.90, 0.0, s); b = (0.48, s * 0.24, 1.26)
        blade(parts, f"SideBlade{s}", a, b, 0.07, "Pearl")
        parts.append(limb(f"SideEdge{s}", (a[0] - 0.02, a[1] * 1.05, a[2] - 0.02), (b[0] + 0.03, b[1] * 1.02, b[2] - 0.03), 0.008, 0.004, "Teal", n=6, subsurf=0))
        blade(parts, f"TailBlade{s}", (-0.62, s * 0.12, 1.08), (-1.16, s * 0.18, 1.34), 0.06, "Pearl")
        parts.append(limb(f"TailEdge{s}", (-0.66, s * 0.135, 1.11), (-1.12, s * 0.18, 1.32), 0.008, 0.004, "Teal", n=6, subsurf=0))
        parts.append(loft(f"Panel{s}", [(x, s * (w / 2 + 0.003), z - h * 0.18, 0.02, h * 0.4) for (x, _, z, w, h) in SHELL[5:9]], "Teal", n=8, p=3))
    return parts, wheels("Teal")

def bike_crimson():
    """CRIMSON: red and white racer, pointed nose, swept fins, flame decals."""
    shell = SHELL[:-2] + [(1.10, 0, 1.12, 0.08, 0.05), (1.20, 0, 1.10, 0.02, 0.02)]
    parts = []
    sport_frame(parts, "Lacquer", "CapWhite", shell=shell, stripes="CapWhite")
    for s in (-1, 1):       # white flame tongues licking backwards
        for k, (x, dz, ln) in enumerate(((0.98, 0.0, 0.28), (0.86, -0.06, 0.36), (0.74, 0.05, 0.24), (0.30, -0.10, 0.30), (0.12, 0.02, 0.22))):
            a = side_at(shell, x, dz, s)
            parts.append(limb(f"Flame{s}{k}", a, (x - ln, a[1] * 1.03, a[2] + 0.05), 0.035, 0.003, "CapWhite", n=8, flat=0.25, subsurf=0))
        blade(parts, f"Fin{s}", (-0.60, s * 0.13, 1.08), (-1.12, s * 0.16, 1.40), 0.07, "Lacquer")
        parts.append(limb(f"FinEdge{s}", (-0.62, s * 0.145, 1.11), (-1.10, s * 0.165, 1.38), 0.008, 0.004, "CapWhite", n=6, subsurf=0))
    return parts, wheels("Lacquer")

def bike_nightfall():
    """NIGHTFALL: matte black stealth bike, flat angular panels, glowing lines, crescent emblem."""
    parts = []
    sport_frame(parts, "Satin", "Black", faceted=True)
    for s in (-1, 1):
        c = side_at(SHELL, 0.62, 0.02, s, out=0.01)
        moon = torus(f"Moon{s}", 0.075, 0.013, c, "Glow", seg=28, ring=6, keep=lambda v: v[0] < 0.025)
        parts.append(moon)
        blade(parts, f"Spine{s}", (-0.58, s * 0.10, 1.10), (-1.04, s * 0.12, 1.30), 0.05, "Satin")
        parts.append(loft(f"Line{s}", [(x, s * (w / 2 + 0.004), z - h * 0.25, 0.018, 0.022) for (x, _, z, w, h) in SHELL[4:9]], "Glow", n=8, p=2))
    return parts, wheels("Black")

def flower(parts, name, c, r, side):
    """Five-petal cherry blossom on the bike's side (side = +1 / -1)."""
    for k in range(5):
        a = math.pi / 2 + k * 2 * math.pi / 5
        parts.append(blob(f"{name}P{k}", (c[0] + math.cos(a) * r * 0.55, c[1], c[2] + math.sin(a) * r * 0.55), r * 0.42, 0.008, r * 0.42, "Pink", n=10, k=5, subsurf=0))
    parts.append(joint(f"{name}C", (c[0], c[1] + side * 0.006, c[2]), r * 0.22, "CapWhite"))

def bike_sakura():
    """SAKURA: white and pink, curved shell, cherry blossom decals, pink seat."""
    parts = []
    sport_frame(parts, "Pearl", "Pink", seat="Pink", stripes="Pink")
    for s in (-1, 1):
        parts.append(loft(f"Belly{s}", [(x, s * (w / 2 + 0.003), z - h * 0.30, 0.02, h * 0.30) for (x, _, z, w, h) in SHELL[4:10]], "Pink", n=8, p=3))
        for i, (x, dz, r) in enumerate(((0.80, 0.02, 0.065), (0.94, -0.02, 0.045), (0.20, 0.06, 0.06), (0.02, -0.08, 0.045), (-0.84, 0.0, 0.045))):
            flower(parts, f"Bloom{s}{i}", side_at(SHELL, x, dz, s, out=0.006), r, s)
    return parts, wheels("Pink")

def bike_aegis():
    """AEGIS: blue and gold armoured bike with a shield-shaped front fairing."""
    parts = []
    sport_frame(parts, "Navy", "Gold", stripes="Gold")
    parts.append(blob("ShieldRim", (0.965, 0, 1.15), 0.05, 0.25, 0.22, "Gold", n=20, k=6))
    parts.append(blob("Shield", (0.985, 0, 1.15), 0.05, 0.225, 0.195, "Navy", n=20, k=6))
    parts.append(limb("ShieldTip", (1.00, 0, 0.97), (1.01, 0, 0.90), 0.05, 0.004, "Gold", n=8, subsurf=0))
    parts.append(star("Crest", (1.03, 0, 1.16), 0.09, (0, 1, 0), (0, 0, 1), "Gold", t=0.02))
    for s in (-1, 1):       # gold-trimmed armour plates on the tank and tail
        for i, x in enumerate((0.18, -0.86)):
            c = side_at(SHELL, x, 0.0, s, out=0.008)
            h = sec_at(SHELL, x)[4]
            parts.append(blob(f"Plate{s}{i}", c, 0.12, 0.01, h * 0.3, "Navy", n=8, k=4, subsurf=0))
            parts.append(limb(f"PlateTop{s}{i}", (x - 0.12, c[1] * 1.01, c[2] + h * 0.3), (x + 0.12, c[1] * 1.01, c[2] + h * 0.3), 0.01, 0.01, "Gold", n=6, subsurf=0))
            parts.append(limb(f"PlateBot{s}{i}", (x - 0.12, c[1] * 1.01, c[2] - h * 0.3), (x + 0.12, c[1] * 1.01, c[2] - h * 0.3), 0.01, 0.01, "Gold", n=6, subsurf=0))
    return parts, wheels("Gold")

BIKES = {"storm": bike_storm, "crimson": bike_crimson, "nightfall": bike_nightfall, "sakura": bike_sakura, "aegis": bike_aegis,
         "raptor": bike_raptor, "bamboo": bike_bamboo, "finbite": bike_finbite, "kitsune": bike_kitsune, "inferno": bike_inferno, "scarab": bike_scarab}

def build_bike(bid, prefix=""):
    parts, spec = BIKES[bid]()
    if isinstance(spec, str):
        spec = {"rear": (spec, -WX, 1.0), "front": (spec, WX, 1.0)}
    objs = [join(parts, prefix + "Body")]
    for key, nm in (("rear", "WheelRear"), ("front", "WheelFront")):
        style, x, k = spec[key]
        w = wheel(prefix + nm, x, style)
        if k != 1.0:                       # a bigger / smaller wheel still touches the ground
            w.scale = (k, k, k); w.location = (x, 0, WZ * k)
        objs.append(w)
    return objs

# ---------------------------------------------------------------- the five riders (same pose, different gear)
HIP = (-0.30, 0.0, 1.16)
HX, HZ = 0.08, -0.10   # helmet offset

RIDERS = {
    "racer-01": dict(suit=(0.03, 0.035, 0.045), bulk=1.0, shoulder="pad", helmet="classic", back="plate"),
    "striker":  dict(suit=(0.06, 0.065, 0.075), bulk=1.05, shoulder="big", helmet="crest", back="armor"),
    "spectre":  dict(suit=(0.012, 0.02, 0.05), bulk=0.9, shoulder="none", helmet="band", back="lines"),
    "bulwark":  dict(suit=(0.05, 0.055, 0.04), bulk=1.18, shoulder="pauldron", helmet="heavy", back="pack"),
    "zephyr":   dict(suit=(0.6, 0.62, 0.66), bulk=0.95, shoulder="pad", helmet="fins", back="scarf"),
    # second wave. hs = head size (caps are fitted to it), metal/rough = suit finish
    "knight":   dict(suit=(0.55, 0.57, 0.6), metal=0.75, rough=0.3, bulk=1.1, shoulder="pauldron", helmet="knight", back="cape", hs=1.06, boot=1.15),
    "astro":    dict(suit=(0.86, 0.86, 0.84), rough=0.8, bulk=1.18, shoulder="none", helmet="astro", back="tanks", hs=1.36),
    "shadow":   dict(suit=(0.02, 0.02, 0.025), rough=0.5, bulk=0.92, shoulder="none", helmet="ninja", back="sash", hs=1.0),
    "robo":     dict(suit=(0.92, 0.66, 0.05), metal=0.3, rough=0.4, bulk=1.1, shoulder="bolt", helmet="robo", back="vent", hs=1.16, torso_p=5.0, joints="Dark"),
    "diver":    dict(suit=(0.05, 0.16, 0.09), rough=0.75, bulk=1.15, shoulder="none", helmet="diver", back="airtank", hs=1.3, boot=1.35),
    # third wave: mascot costumes + heroes. cx/cz = head centre for caps, glove/bootm/knee = materials,
    # torso = torso material, belly/belt/bands/collar/stars = extra trims
    "dino":    dict(suit=(0.16, 0.52, 0.10), bulk=1.12, shoulder="none", helmet="dino", back="dinotail", hs=1.2, cx=0.32, cz=1.64,
                    belly="Cream", glove="Suit", bootm="Suit", knee="Puffer", boot=1.2),
    "panda":   dict(suit=(0.02, 0.02, 0.025), rough=0.6, bulk=1.15, shoulder="none", helmet="panda", back="none", hs=1.2, cx=0.32, cz=1.62,
                    torso="Pearl", glove="Black", bootm="Black", knee="Black", boot=1.2),
    "shark":   dict(suit=(0.30, 0.35, 0.42), metal=0.1, rough=0.4, bulk=1.1, shoulder="none", helmet="shark", back="none", hs=1.2, cx=0.31, cz=1.62,
                    belly="Pearl", glove="Suit", bootm="Suit", knee="Dark", boot=1.15),
    "fox":     dict(suit=(0.92, 0.34, 0.05), rough=0.5, bulk=1.05, shoulder="none", helmet="fox", back="foxtail", hs=1.16, cx=0.31, cz=1.62,
                    belly="Pearl", glove="Leather", bootm="Leather", knee="Leather", boot=1.15),
    "frog":    dict(suit=(0.45, 0.85, 0.08), rough=0.55, bulk=1.08, shoulder="none", helmet="frog", back="none", hs=1.25, cx=0.32, cz=1.61,
                    belly="Yellow", glove="Suit", bootm="Suit", knee="Rib", boot=1.2),
    "ember":   dict(suit=(0.70, 0.03, 0.04), metal=0.1, rough=0.35, bulk=1.1, shoulder="pad", helmet="fire", back="firetank", hs=1.12,
                    bands="Yellow", glove="Black", bootm="Black", knee="Black", boot=1.15),
    "lucha":   dict(suit=(0.45, 0.12, 0.85), rough=0.4, bulk=1.1, shoulder="none", helmet="lucha", back="cape", cape="Violet", hs=1.0,
                    belt="Gold", buckle=True, glove="Suit", bootm="Suit", knee="Gold", boot=1.15),
    "pharaoh": dict(suit=(0.88, 0.86, 0.80), rough=0.5, bulk=1.05, shoulder="none", helmet="pharaoh", back="none", hs=1.12,
                    collar=True, belt="Gold", glove="Suit", bootm="Gold", knee="Gold", boot=1.1),
    "wizard":  dict(suit=(0.03, 0.08, 0.42), rough=0.45, bulk=1.05, shoulder="none", helmet="wizard", back="staff", hs=1.0,
                    stars=True, belt="Steel", glove="Suit", bootm="Suit", knee="Steel"),
    "alien":   dict(suit=(0.36, 0.84, 0.60), rough=0.45, bulk=1.05, shoulder="none", helmet="alien", back="jet", hs=1.35, cx=0.31, cz=1.62,
                    glove="Chrome", bootm="Chrome", knee="Chrome", boot=1.2),
}

# Heads of the second-wave riders (the first five use the shared helmet loft below).
# Head centre ~ (0.31, 0, 1.60); the neck ends at (0.27, 0, 1.56).
HC = (0.31, 0.0, 1.60)
def head_knight(R, hs):
    def H(x, z, ww, hh): return (x + HX, 0, z + HZ, ww * hs, hh * hs)
    R.append(loft("Helmet", [H(0.07, 1.68, 0.06, 0.06), H(0.10, 1.69, 0.22, 0.22), H(0.17, 1.70, 0.28, 0.29), H(0.27, 1.69, 0.29, 0.29),
                             H(0.36, 1.67, 0.26, 0.25), H(0.41, 1.65, 0.18, 0.16), H(0.43, 1.64, 0.06, 0.05)], "Suit", n=24, p=2.7, subsurf=2))
    R.append(loft("Slit", [(0.38 + HX, 0, 1.59, 0.24, 0.024), (0.42 + HX, 0, 1.585, 0.19, 0.022), (0.445 + HX, 0, 1.58, 0.08, 0.016)], "Gem", n=12, p=3, subsurf=0))
    R.append(loft("Ridge", [(0.10 + HX, 0, 1.73, 0.03, 0.03), (0.30 + HX, 0, 1.755, 0.035, 0.04), (0.48 + HX, 0, 1.66, 0.03, 0.03)], "Suit", n=8, p=2))
    plume = [(0.18 + HX, 0, 1.76, 0.04, 0.05), (0.08 + HX, 0, 1.86, 0.07, 0.14), (-0.10 + HX, 0, 1.88, 0.07, 0.14), (-0.26 + HX, 0, 1.80, 0.05, 0.10), (-0.36 + HX, 0, 1.70, 0.02, 0.03)]
    R.append(loft("Plume", plume, "CapRed", n=12, p=2.2))

def head_astro(R, hs):
    R.append(joint("Dome", HC, 0.14 * hs, "Visor"))
    R.append(joint("Face", (HC[0] - 0.02, 0, HC[2] - 0.01), 0.10, "Dark"))
    R.append(limb("Collar", (0.13, 0, 1.45), (0.21, 0, 1.52), 0.15, 0.15, "Suit", n=20))
    R.append(limb("CollarRing", (0.20, 0, 1.51), (0.22, 0, 1.525), 0.16, 0.16, "Puffer", n=20))
    R.append(cylinder_y("Lamp", 0.03, 0.04, (HC[0] + 0.04, 0.17, HC[2] + 0.08), "Glow"))

def head_ninja(R, hs):
    def H(x, z, ww, hh): return (x + HX, 0, z + HZ, ww * hs, hh * hs)
    R.append(loft("Helmet", [H(0.07, 1.68, 0.04, 0.04), H(0.10, 1.69, 0.21, 0.21), H(0.17, 1.70, 0.27, 0.27), H(0.25, 1.69, 0.27, 0.27),
                             H(0.33, 1.67, 0.24, 0.22), H(0.39, 1.65, 0.15, 0.13), H(0.41, 1.64, 0.03, 0.03)], "Suit", n=24, p=2.2, subsurf=2))
    R.append(loft("EyeSlit", [(0.34 + HX, 0, 1.59, 0.22, 0.02), (0.38 + HX, 0, 1.585, 0.17, 0.022), (0.405 + HX, 0, 1.58, 0.06, 0.015)], "Gem", n=12, p=3, subsurf=0))
    R.append(loft("Wrap", [(0.20 + HX, 0, 1.60, 0.285, 0.05), (0.26 + HX, 0, 1.60, 0.29, 0.05)], "CapRed", n=20, p=2.2, subsurf=0))
    for s in (-1, 1):   # headband tails flowing back
        R.append(loft(f"Tail{s}", [(0.14 + HX, s * 0.06, 1.62, 0.05, 0.015), (-0.10 + HX, s * 0.10, 1.64, 0.06, 0.015), (-0.34 + HX, s * 0.14, 1.60, 0.05, 0.012)], "CapRed", n=8, p=3))

def head_robo(R, hs):
    cx, cz = HC[0] - 0.01, HC[2]
    R.append(loft("Head", [(cx - 0.17, 0, cz, 0.30, 0.28), (cx + 0.16, 0, cz, 0.30, 0.28)], "Suit", n=16, p=7, subsurf=1))
    R.append(loft("Screen", [(cx + 0.155, 0, cz, 0.24, 0.18), (cx + 0.175, 0, cz, 0.23, 0.17)], "Visor", n=16, p=6, subsurf=0))
    for s in (-1, 1):
        R.append(box(f"Eye{s}", (cx + 0.18, s * 0.055, cz + 0.01), 0.012, 0.045, 0.06, "Glow"))
        R.append(cylinder_y(f"Ear{s}", 0.055, 0.03, (cx, s * 0.16, cz), "Dark"))
    R.append(limb("Antenna", (cx - 0.02, 0, cz + 0.13), (cx - 0.06, 0, cz + 0.27), 0.01, 0.008, "Chrome", n=6, subsurf=0))
    R.append(joint("AntennaBall", (cx - 0.06, 0, cz + 0.28), 0.03, "Gold"))

def head_diver(R, hs):
    R.append(joint("Helmet", HC, 0.14 * hs, "Brass"))
    for name, c, axis in (("Front", (HC[0] + 0.17, 0, HC[2]), "x"), ("SideL", (HC[0], 0.175, HC[2]), "y"), ("SideR", (HC[0], -0.175, HC[2]), "y")):
        g = cylinder_y("Glass" + name, 0.065, 0.03, (0, 0, 0), "Visor", seg=20)
        r = torus("Rim" + name, 0.07, 0.016, (0, 0, 0), "Brass", seg=28, ring=6)
        for o in (g, r):
            if axis == "x":
                o.rotation_euler = (0, 0, math.pi / 2)
            o.location = c; R.append(o)
    for k in (-1, 1):    # grille bars on the front window
        R.append(limb(f"Bar{k}", (HC[0] + 0.19, k * 0.025, HC[2] + 0.06), (HC[0] + 0.19, k * 0.025, HC[2] - 0.06), 0.007, 0.007, "Brass", n=6, subsurf=0))
    R.append(cyl_z("Valve", (HC[0] - 0.04, 0, HC[2] + 0.18), 0.035, 0.05, "Brass"))
    R.append(loft("Breastplate", [(0.04, 0, 1.44, 0.30, 0.10), (0.14, 0, 1.48, 0.50, 0.16), (0.24, 0, 1.52, 0.30, 0.10)], "Brass", n=20, p=2.4))
    pts = [(HC[0] - 0.12, 0, HC[2] + 0.10), (HC[0] - 0.30, 0, HC[2] + 0.14), (HC[0] - 0.45, 0, 1.70)]
    for i in range(2):
        R.append(limb(f"Hose{i}", *ext(pts[i], pts[i + 1], 0.01), 0.025, 0.025, "Dark", n=8))

# ---- third wave helpers
def blob(name, c, rx, ry, rz, mat, n=22, k=10, p=2.2, subsurf=1):
    """Rounded ellipsoid along X centred at c (radii rx, ry, rz)."""
    secs = []
    for i in range(k + 1):
        t = i / k
        f = max(math.sqrt(max(0.0, 1 - (2 * t - 1) ** 2)), 0.08)
        secs.append((c[0] - rx + 2 * rx * t, c[1], c[2], 2 * ry * f, 2 * rz * f))
    return loft(name, secs, mat, n=n, p=p, subsurf=subsurf)

def eye(P, name, c, r, d=(1, 0, 0), pupil=0.55, white="CapWhite", black="Black"):
    d = Vector(d).normalized()
    P.append(joint(name, c, r, white))
    P.append(joint(name + "P", tuple(Vector(c) + d * r * 0.62), r * pupil, black))

def teeth(P, name, cx, rx, ry, z, count, size, up, span=0.62, mat="CapWhite", fwd=0.93):
    """A row of cone teeth on the front of an ellipsoid (centre x cx, radii rx / ry), pointing up or down."""
    for i in range(count):
        y = (-1 + 2 * (i + 0.5) / count) * ry * span
        x = cx + rx * math.sqrt(max(0.0, 1 - (y / ry) ** 2)) * fwd
        P.append(limb(f"{name}{i}", (x, y, z), (x + 0.01, y, z + (size if up else -size)), size * 0.5, 0.004, mat, n=6, subsurf=0))

def tube(name, pts, radii, mat, n=16, steps=6, subsurf=1):
    """One smooth tapering tube along a curve through pts (Catmull-Rom), radii per point. Good for tails and hats."""
    P = [Vector(p) for p in pts]
    ext_pts = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]
    samples = []
    for i in range(len(P) - 1):
        p0, p1, p2, p3 = ext_pts[i], ext_pts[i + 1], ext_pts[i + 2], ext_pts[i + 3]
        for k in range(steps if i < len(P) - 2 else steps + 1):
            t = k / steps
            pos = 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3)
            samples.append((pos, radii[i] + (radii[i + 1] - radii[i]) * t))
    verts, faces = [], []
    up = Vector((0, 1, 0))
    for j, (pos, r) in enumerate(samples):
        a = samples[max(j - 1, 0)][0]; b = samples[min(j + 1, len(samples) - 1)][0]
        tng = (b - a).normalized()
        u = up - tng * up.dot(tng)
        if u.length < 1e-4:
            u = Vector((0, 0, 1)) - tng * tng.z
        u.normalize(); v = tng.cross(u).normalized(); up = u
        for i in range(n):
            ang = 2 * math.pi * i / n
            verts.append(tuple(pos + (u * math.cos(ang) + v * math.sin(ang)) * max(r, 0.003)))
    rings = len(samples)
    for s in range(rings - 1):
        for i in range(n):
            a0, b0 = s * n + i, s * n + (i + 1) % n
            faces.append((a0, b0, b0 + n, a0 + n))
    faces.append(tuple(range(n))); faces.append(tuple(range((rings - 1) * n, rings * n)))
    return finish(new_object(name, verts, faces), mat, subsurf)

def chain(P, name, pts, radii, mat, n=14, flat=1.0, mats=None):
    """Tapering tube through pts (radii per point), e.g. tails."""
    for i in range(len(pts) - 1):
        P.append(limb(f"{name}{i}", *ext(pts[i], pts[i + 1], 0.02), radii[i], radii[i + 1], (mats[i] if mats else mat), n=n, flat=flat))

def star(name, c, r, u, v, mat, t=0.012):
    """Flat five-point star at c in the plane spanned by u, v."""
    c, u, v = Vector(c), Vector(u).normalized(), Vector(v).normalized()
    nrm = u.cross(v).normalized() * (t / 2)
    ring = []
    for i in range(10):
        a = math.pi / 2 + i * math.pi / 5
        rr = r if i % 2 == 0 else r * 0.45
        ring.append(u * (math.cos(a) * rr) + v * (math.sin(a) * rr))
    verts = [tuple(c + nrm + p) for p in ring] + [tuple(c - nrm + p) for p in ring] + [tuple(c + nrm), tuple(c - nrm)]
    faces = [(i, (i + 1) % 10, 20) for i in range(10)] + [((i + 1) % 10 + 10, i + 10, 21) for i in range(10)]
    faces += [(i, i + 10, (i + 1) % 10 + 10, (i + 1) % 10) for i in range(10)]
    return finish(new_object(name, verts, faces), mat, subsurf=0, smooth=False)

def helmet_shell(R, mat, hs=1.0, p=2.2):
    """The standard racing helmet + visor (top of the shell is at about z 1.735)."""
    def H(x, z, ww, hh): return (x + HX, 0, z + HZ, ww * hs, hh * hs)
    R.append(loft("Helmet", [H(0.07, 1.68, 0.04, 0.04), H(0.10, 1.69, 0.20, 0.20), H(0.17, 1.70, 0.27, 0.27), H(0.25, 1.69, 0.28, 0.27),
                             H(0.33, 1.67, 0.24, 0.22), H(0.38, 1.65, 0.14, 0.12), H(0.40, 1.64, 0.03, 0.03)], mat, n=24, p=p, subsurf=2))
    R.append(loft("Visor", [(0.28 + HX, 0, 1.685 + HZ, 0.22 * hs, 0.04), (0.32 + HX, 0, 1.68 + HZ, 0.255 * hs, 0.12),
                            (0.37 + HX, 0, 1.665 + HZ, 0.20 * hs, 0.10), (0.405 + HX, 0, 1.655 + HZ, 0.06, 0.03)], "Visor", n=20, p=2.4))

# ---- mascot costume heads: a big round head with the visor in its open mouth
def head_dino(R, hs):
    R.append(blob("Head", (0.31, 0, 1.65), 0.17, 0.165, 0.16, "Suit"))
    R.append(blob("Snout", (0.44, 0, 1.60), 0.13, 0.14, 0.11, "Suit"))
    R.append(blob("Visor", (0.52, 0, 1.60), 0.07, 0.115, 0.05, "Visor"))
    teeth(R, "ToothU", 0.44, 0.13, 0.14, 1.648, 6, 0.035, up=False)
    teeth(R, "ToothL", 0.44, 0.13, 0.14, 1.552, 5, 0.03, up=True)
    for s in (-1, 1):
        eye(R, f"Eye{s}", (0.37, s * 0.10, 1.76), 0.045, (0.7, s * 0.45, 0.3))
    for i, x in enumerate((0.36, 0.26, 0.16)):           # orange spikes over the top of the head
        zt = 1.65 + 0.16 * math.sqrt(max(0.0, 1 - ((x - 0.31) / 0.17) ** 2)) - 0.02
        R.append(limb(f"HeadSpike{i}", (x, 0, zt), (x - 0.06, 0, zt + 0.10 - i * 0.015), 0.045, 0.004, "Puffer", n=8, subsurf=0))

def head_panda(R, hs):
    R.append(blob("Head", (0.32, 0, 1.62), 0.175, 0.165, 0.165, "Pearl"))
    R.append(blob("Patch", (0.44, 0, 1.60), 0.07, 0.135, 0.075, "Black"))
    R.append(blob("Visor", (0.455, 0, 1.60), 0.07, 0.12, 0.06, "Visor"))
    R.append(joint("Nose", (0.49, 0, 1.69), 0.025, "Black"))
    for s in (-1, 1):
        R.append(joint(f"Ear{s}", (0.24, s * 0.13, 1.77), 0.06, "Black"))

def head_shark(R, hs):
    R.append(blob("Head", (0.33, 0, 1.63), 0.19, 0.16, 0.15, "Suit"))
    R.append(blob("Jaw", (0.38, 0, 1.55), 0.14, 0.13, 0.07, "Pearl"))
    R.append(blob("Visor", (0.48, 0, 1.60), 0.07, 0.12, 0.05, "Visor"))
    teeth(R, "ToothU", 0.33, 0.19, 0.16, 1.645, 7, 0.032, up=False, span=0.58)
    teeth(R, "ToothL", 0.38, 0.14, 0.13, 1.556, 6, 0.028, up=True, span=0.6)
    fin = [(0.42, 0, 1.74, 0.03, 0.04), (0.34, 0, 1.79, 0.04, 0.14), (0.26, 0, 1.84, 0.04, 0.24), (0.20, 0, 1.88, 0.035, 0.28),
           (0.16, 0, 1.945, 0.03, 0.17), (0.13, 0, 1.99, 0.02, 0.06)]
    R.append(loft("Fin", fin, "Suit", n=10, p=2.2))
    for s in (-1, 1):
        R.append(joint(f"Eye{s}", (0.44, s * 0.125, 1.69), 0.024, "Black"))

def head_fox(R, hs):
    R.append(blob("Head", (0.31, 0, 1.63), 0.17, 0.16, 0.155, "Suit"))
    R.append(blob("Muzzle", (0.40, 0, 1.56), 0.11, 0.14, 0.07, "Pearl"))
    R.append(blob("Visor", (0.455, 0, 1.61), 0.07, 0.115, 0.055, "Visor"))
    for s in (-1, 1):
        R.append(limb(f"Ear{s}", (0.29, s * 0.10, 1.73), (0.25, s * 0.15, 1.94), 0.065, 0.006, "Suit", n=10, subsurf=0))
        R.append(limb(f"EarTip{s}", (0.262, s * 0.135, 1.875), (0.25, s * 0.15, 1.945), 0.028, 0.004, "Black", n=8, subsurf=0))
        R.append(blob(f"Cheek{s}", (0.37, s * 0.12, 1.57), 0.07, 0.05, 0.05, "Pearl"))

def head_frog(R, hs):
    R.append(blob("Head", (0.32, 0, 1.62), 0.17, 0.18, 0.14, "Suit"))
    R.append(blob("Jaw", (0.37, 0, 1.545), 0.14, 0.16, 0.06, "Yellow"))
    R.append(blob("Visor", (0.46, 0, 1.605), 0.07, 0.13, 0.05, "Visor"))
    for s in (-1, 1):
        R.append(joint(f"EyeBase{s}", (0.33, s * 0.10, 1.73), 0.075, "Suit"))
        eye(R, f"Eye{s}", (0.345, s * 0.10, 1.765), 0.065, (1, s * 0.15, 0.1), pupil=0.5)

# ---- hero heads
def head_fire(R, hs):
    helmet_shell(R, "Suit", hs)
    brim = [(0.53, 0, 1.675, 0.10, 0.02), (0.47, 0, 1.678, 0.34, 0.025), (0.31, 0, 1.66, 0.44, 0.03), (0.10, 0, 1.63, 0.44, 0.03),
            (-0.06, 0, 1.59, 0.32, 0.025), (-0.12, 0, 1.575, 0.08, 0.02)]
    R.append(loft("Brim", brim, "Suit", n=20, p=2.4))
    R.append(loft("Comb", [(0.12, 0, 1.74, 0.03, 0.03), (0.26, 0, 1.765, 0.035, 0.05), (0.40, 0, 1.73, 0.03, 0.03)], "Suit", n=8, p=2))
    R.append(loft("Badge", [(0.455, 0, 1.735, 0.10, 0.11), (0.475, 0, 1.73, 0.085, 0.095)], "Gold", n=12, p=3, subsurf=0))
    R.append(loft("BadgeMark", [(0.476, 0, 1.73, 0.03, 0.05), (0.481, 0, 1.73, 0.025, 0.04)], "Glow", n=8, p=3, subsurf=0))

def head_lucha(R, hs):
    helmet_shell(R, "Suit", hs, p=2.3)
    for s in (-1, 1):       # gold flame brows around the eyes
        chain(R, f"Brow{s}", [(0.47, s * 0.02, 1.665), (0.42, s * 0.10, 1.69), (0.33, s * 0.14, 1.72), (0.24, s * 0.13, 1.75)],
              [0.016, 0.018, 0.014, 0.006], "Gold", n=8)
        chain(R, f"Cheek{s}", [(0.46, s * 0.04, 1.555), (0.40, s * 0.11, 1.55), (0.32, s * 0.14, 1.57)], [0.014, 0.014, 0.006], "Gold", n=8)
    R.append(loft("Crest", [(0.12, 0, 1.72, 0.02, 0.02), (0.20, 0, 1.745, 0.05, 0.03), (0.34, 0, 1.745, 0.06, 0.03), (0.45, 0, 1.69, 0.03, 0.02)], "Gold", n=10, p=2))

def head_pharaoh(R, hs):
    helmet_shell(R, "Gold", hs)
    R.append(dome("Nemes", 0.27, 1.60, 1.12, "Navy", lift=0.02, front=0.08))
    for i, (x, rad) in enumerate(((0.18, 0.15), (0.25, 0.165), (0.32, 0.155))):
        a = torus(f"Stripe{i}", rad, 0.014, (0, 0, 0), "Gold", seg=32, ring=6, keep=lambda v: v[2] > -0.02)
        a.rotation_euler = (0, 0, math.pi / 2); a.location = (x, 0, 1.60); R.append(a)
    for s in (-1, 1):       # striped side flaps down to the shoulders
        pts = [(0.30, s * 0.15, 1.64), (0.27, s * 0.17, 1.57), (0.24, s * 0.19, 1.50), (0.21, s * 0.21, 1.43), (0.18, s * 0.22, 1.37)]
        chain(R, f"Flap{s}", pts, [0.08, 0.09, 0.10, 0.11, 0.11], "Navy", n=12, flat=0.35, mats=["Navy", "Gold", "Navy", "Gold"])
    R.append(limb("Cobra", (0.44, 0, 1.70), (0.465, 0, 1.78), 0.022, 0.018, "Gold", n=8))
    R.append(joint("CobraHead", (0.468, 0, 1.79), 0.026, "Gold"))
    R.append(limb("Beard", (0.44, 0, 1.53), (0.47, 0, 1.43), 0.022, 0.016, "Gold", n=8))

def head_wizard(R, hs):
    helmet_shell(R, "Suit", hs)
    brim = ring_z("Brim", (0.29, 0, 1.72), 0.19, 0.035, "Suit"); brim.scale = (1, 0.45, 1); R.append(brim)
    R.append(ring_z("Band", (0.28, 0, 1.75), 0.14, 0.022, "Chrome"))
    pts = [(0.28, 0, 1.70), (0.26, 0, 1.86), (0.21, 0, 2.00), (0.12, 0, 2.09), (0.02, 0, 2.08)]
    R.append(tube("Hat", pts, [0.145, 0.085, 0.05, 0.025, 0.006], "Suit", n=18))
    for i, (x, y, z) in enumerate(((0.33, -0.08, 1.86), (0.30, 0.09, 1.80), (0.24, -0.04, 2.0))):
        R.append(star(f"HatStar{i}", (x, y, z), 0.03, (0, 1, 0), (0, 0, 1), "Chrome"))
    chain(R, "Beard", [(0.45, 0, 1.56), (0.44, 0, 1.46), (0.39, 0, 1.38), (0.33, 0, 1.33)], [0.085, 0.07, 0.04, 0.008], "CapWhite", n=14, flat=0.8)
    for s in (-1, 1):
        R.append(limb(f"Moustache{s}", (0.485, 0, 1.555), (0.47, s * 0.10, 1.53), 0.022, 0.01, "CapWhite", n=8))

def head_alien(R, hs):
    c = (0.31, 0, 1.62)
    R.append(blob("Skull", (0.31, 0, 1.65), 0.12, 0.11, 0.12, "AlienSkin"))
    R.append(blob("Chin", (0.36, 0, 1.56), 0.07, 0.06, 0.06, "AlienSkin"))
    for s in (-1, 1):
        R.append(blob(f"Eye{s}", (0.415, s * 0.05, 1.645), 0.03, 0.035, 0.05, "Black", n=12, k=6))
        R.append(limb(f"Antenna{s}", (0.27, s * 0.05, 1.75), (0.22, s * 0.10, 2.00), 0.009, 0.007, "Chrome", n=6, subsurf=0))
        R.append(joint(f"AntennaBall{s}", (0.22, s * 0.10, 2.02), 0.028, "Glow"))
    R.append(limb("Collar", (0.13, 0, 1.45), (0.21, 0, 1.52), 0.16, 0.16, "Chrome", n=20))
    R.append(joint("Dome", c, 0.19, "Bubble"))

NEW_HEADS = {"knight": head_knight, "astro": head_astro, "ninja": head_ninja, "robo": head_robo, "diver": head_diver,
             "dino": head_dino, "panda": head_panda, "shark": head_shark, "fox": head_fox, "frog": head_frog,
             "fire": head_fire, "lucha": head_lucha, "pharaoh": head_pharaoh, "wizard": head_wizard, "alien": head_alien}

def sec_at(secs, x):
    """Loft section interpolated at x (sections sorted by x)."""
    for a, b in zip(secs, secs[1:]):
        if a[0] <= x <= b[0]:
            t = (x - a[0]) / (b[0] - a[0])
            return tuple(a[j] + (b[j] - a[j]) * t for j in range(5))
    return secs[0] if x < secs[0][0] else secs[-1]

def ring_sec(name, secs, x0, x1, k, add, mat, p=2.4):
    a, b = sec_at(secs, x0), sec_at(secs, x1)
    return loft(name, [(s[0], 0, s[2], s[3] * k + add, s[4] * k + add) for s in (a, b)], mat, n=20, p=p)

def torso_extras(R, o, torso):
    """Belly patch, belt, reflective bands, gold collar, stars."""
    if o.get("belly"):       # front of the body (underneath: the rider leans forward)
        R.append(loft("Belly", [(x, 0, z - h * 0.14, ww * 0.66, h * 0.82) for (x, _, z, ww, h) in torso[1:-1]], o["belly"], n=20, p=2.4))
    if o.get("belt"):
        R.append(ring_sec("Belt", torso, -0.37, -0.30, 1.06, 0.02, o["belt"]))
        if o.get("buckle"):
            s = sec_at(torso, -0.335)
            R.append(blob("Buckle", (-0.335, 0, s[2] - s[4] * 0.5 - 0.005), 0.045, 0.09, 0.03, "Gold", n=16, k=6))
    if o.get("bands"):
        for i, x in enumerate((-0.16, 0.02)):
            R.append(ring_sec(f"Band{i}", torso, x, x + 0.05, 1.05, 0.012, o["bands"]))
    if o.get("collar_ring"):  # anime lead: orange collar ring
        R.append(limb("CollarRing", (0.15, 0, 1.475), (0.21, 0, 1.52), 0.075, 0.068, o["collar_ring"], n=16))
    if o.get("collar"):      # pharaoh: wide gold collar with a blue stripe
        R.append(loft("Collar", [(0.06, 0, 1.42, 0.50, 0.33), (0.16, 0, 1.47, 0.38, 0.22)], "Gold", n=20, p=2.4))
        R.append(loft("CollarStripe", [(0.085, 0, 1.435, 0.50, 0.32), (0.11, 0, 1.445, 0.48, 0.30)], "Navy", n=20, p=2.4, subsurf=0))
    if o.get("stars"):       # wizard: silver stars on the back of the robe
        for i, (x, y) in enumerate(((-0.24, 0.06), (-0.10, -0.09), (0.04, 0.07), (-0.02, -0.02), (-0.30, -0.07))):
            s = sec_at(torso, x)
            z = s[2] + s[4] * 0.5 * (1 - (2 * abs(y) / s[3]) ** 2.4) ** (1 / 2.4) + 0.004
            R.append(star(f"Star{i}", (x, y, z), 0.035, (1, 0, 0), (0, 1, 0), "Chrome"))

def build_rider(rid, prefix=""):
    o = RIDERS[rid]; B = o["bulk"]
    set_suit(o["suit"], o.get("metal", 0.15), o.get("rough", 0.45))
    JM = o.get("joints", "Suit")          # elbow / knee joint material
    R = []
    w = lambda v: v * (0.85 + 0.15 * B)     # torso width scales a little with bulk
    torso = [(-0.40, 0, 1.13, w(0.20) * B, 0.16), (-0.32, 0, 1.18, w(0.34) * B, 0.28), (-0.18, 0, 1.28, w(0.36) * B, 0.30),
             (-0.02, 0, 1.37, w(0.42) * B, 0.29), (0.12, 0, 1.44, w(0.44) * B, 0.25), (0.20, 0, 1.48, w(0.22) * B, 0.12)]
    R.append(loft("Torso", torso, o.get("torso", "Suit"), n=20, p=o.get("torso_p", 2.4)))
    torso_extras(R, o, torso)
    # ---- back
    if o["back"] in ("plate", "armor"):
        mat = "Paint" if o["back"] == "plate" else "Accent"
        R.append(loft("BackPlate", [(-0.24, 0, 1.41, 0.06, 0.03), (-0.18, 0, 1.44, 0.24 * B, 0.05), (-0.02, 0, 1.52, 0.30 * B, 0.05),
                                    (0.12, 0, 1.57, 0.26 * B, 0.05), (0.16, 0, 1.58, 0.06, 0.03)], mat, n=12, p=3))
        R.append(limb("Spine", (-0.17, 0, 1.475), (0.12, 0, 1.605), 0.012, 0.012, "Glow", n=8))
        if o["back"] == "armor":
            for s in (-1, 1):
                R.append(limb(f"BackStripe{s}", (-0.15, s * 0.08, 1.47), (0.10, s * 0.10, 1.59), 0.014, 0.014, "Paint", n=8))
    elif o["back"] == "lines":
        for k, s in enumerate((-1, 0, 1)):
            R.append(limb(f"Line{k}", (-0.30, s * 0.10, 1.31 + abs(s) * -0.02), (0.14, s * 0.13, 1.57 - abs(s) * 0.02), 0.011, 0.011, "Glow", n=8))
    elif o["back"] == "pack":
        R.append(loft("Pack", [(-0.20, 0, 1.53, 0.30, 0.10), (-0.16, 0, 1.56, 0.34, 0.14), (0.08, 0, 1.64, 0.34, 0.14), (0.12, 0, 1.64, 0.30, 0.10)], "Dark", n=16, p=6))
        for k in range(3):
            cx = -0.12 + k * 0.09
            R.append(loft(f"Cell{k}", [(cx - 0.025, 0, 1.63 + k * 0.03, 0.26, 0.02), (cx + 0.025, 0, 1.64 + k * 0.03, 0.26, 0.02)], "Glow", n=10, p=6, subsurf=0))
    elif o["back"] == "scarf":
        R.append(limb("Spine", (-0.17, 0, 1.475), (0.12, 0, 1.605), 0.012, 0.012, "Glow", n=8))
        sc = []
        for k in range(9):
            t = k / 8
            sc.append((0.18 - t * 0.95, math.sin(t * 5.5) * 0.06 * t, 1.55 + t * 0.12 - t * t * 0.04, 0.14 - t * 0.05, 0.022))
        R.append(loft("Scarf", sc, "Paint", n=10, p=4))
        R.append(loft("ScarfTip", [(sc[-1][0] + 0.02, sc[-1][1], sc[-1][2], 0.09, 0.024), (sc[-1][0] - 0.08, sc[-1][1], sc[-1][2] - 0.005, 0.02, 0.016)], "Glow", n=10, p=4, subsurf=0))
    elif o["back"] == "cape":        # knight: red cape from the shoulders, flowing back over the seat
        cape = [(0.10, 0, 1.50, 0.40 * B, 0.04), (-0.10, 0, 1.52, 0.46 * B, 0.05), (-0.40, 0, 1.42, 0.50 * B, 0.05),
                (-0.70, 0, 1.28, 0.54 * B, 0.04), (-0.92, 0, 1.16, 0.50 * B, 0.03)]
        R.append(loft("Cape", cape, o.get("cape", "CapRed"), n=16, p=3.5))
        if o.get("cape") == "Violet":    # lucha: gold trim along the cape edges
            for s in (-1, 1):
                chain(R, f"CapeTrim{s}", [(x, s * ww * 0.5, z) for (x, _, z, ww, _) in cape[1:]], [0.014] * 4, "Gold", n=6)
    elif o["back"] == "dinotail":    # dino: thick tail + orange spikes down the back
        pts = [(-0.36, 0, 1.19), (-0.60, 0, 1.24), (-0.84, 0, 1.31), (-1.04, 0, 1.40), (-1.18, 0, 1.47)]
        R.append(tube("Tail", pts, [0.12, 0.095, 0.07, 0.04, 0.008], "Suit"))
        for i, x in enumerate((-0.24, -0.10, 0.04, -0.52, -0.76, -0.98)):
            if x > -0.3:
                sec = sec_at(torso, x); zt = sec[2] + sec[4] * 0.5 - 0.01
            else:
                t = (-0.36 - x) / 0.82; zt = 1.19 + t * 0.28 + (0.1 - t * 0.07)
            sz = 0.11 if x > -0.3 else 0.08 - i * 0.004
            R.append(limb(f"BackSpike{i}", (x, 0, zt - 0.02), (x - 0.05, 0, zt + sz), sz * 0.45, 0.004, "Puffer", n=8, subsurf=0))
    elif o["back"] == "foxtail":     # fox: big bushy tail with a white tip
        pts = [(-0.36, 0, 1.19), (-0.56, 0, 1.27), (-0.78, 0, 1.40), (-0.96, 0, 1.56), (-1.06, 0, 1.72), (-1.08, 0, 1.80)]
        R.append(tube("Tail", pts[:4], [0.06, 0.13, 0.17, 0.16], "Suit", n=18))
        R.append(tube("TailTip", [(-0.94, 0, 1.54)] + pts[3:], [0.163, 0.165, 0.105, 0.012], "Pearl", n=18))
    elif o["back"] == "firetank":    # firefighter: steel air tank with a red cap and straps
        R.append(limb("AirTank", (-0.24, 0, 1.55), (0.08, 0, 1.70), 0.09, 0.09, "Steel", n=16))
        R.append(limb("TankCap", (0.08, 0, 1.70), (0.14, 0, 1.73), 0.05, 0.04, "Suit", n=12))
        R.append(limb("Hose", (0.10, 0.08, 1.70), (0.18, 0.16, 1.50), 0.02, 0.02, "Black", n=8))
        for s in (-1, 1):
            R.append(limb(f"Strap{s}", (-0.10, s * 0.10, 1.66), (-0.10, s * 0.16, 1.36), 0.018, 0.018, "Yellow", n=6))
    elif o["back"] == "staff":       # wizard: wooden staff across the back with a glowing orb
        R.append(limb("Staff", (-0.62, -0.14, 1.38), (0.06, 0.15, 1.84), 0.022, 0.02, "Wood", n=10))
        R.append(joint("Orb", (0.10, 0.17, 1.88), 0.055, "Glow"))
        R.append(torus("OrbClaw", 0.06, 0.012, (0.10, 0.17, 1.88), "Chrome", seg=24, ring=6))
        R.append(limb("StaffStrap", (-0.22, -0.18, 1.40), (-0.18, 0.18, 1.48), 0.016, 0.016, "Leather", n=6))
    elif o["back"] == "jet":         # alien: chrome jet pack with glowing nozzles
        for s in (-1, 1):
            R.append(limb(f"Tank{s}", (-0.22, s * 0.09, 1.50), (0.10, s * 0.09, 1.66), 0.07, 0.07, "Chrome", n=16))
            R.append(limb(f"Nozzle{s}", (-0.26, s * 0.09, 1.48), (-0.32, s * 0.09, 1.45), 0.05, 0.04, "Glow", n=12))
        R.append(box("PackBox", (-0.05, 0, 1.62), 0.20, 0.12, 0.08, "Mint"))
    elif o["back"] == "tanks":       # astro: twin air tanks + orange control box
        for s in (-1, 1):
            R.append(limb(f"Tank{s}", (-0.22, s * 0.09, 1.50), (0.10, s * 0.09, 1.66), 0.07, 0.07, "Pearl", n=16))
            R.append(limb(f"TankCap{s}", (0.10, s * 0.09, 1.66), (0.15, s * 0.09, 1.685), 0.035, 0.03, "Chrome", n=10))
        R.append(box("PackBox", (-0.05, 0, 1.62), 0.20, 0.12, 0.08, "Puffer"))
        R.append(box("PackLight", (-0.05, 0, 1.665), 0.08, 0.06, 0.012, "Glow"))
    elif o["back"] == "sash":        # shadow: red waist sash with trailing ends
        R.append(loft("Sash", [(-0.38, 0, 1.15, w(0.26) * B * 1.12, 0.22), (-0.28, 0, 1.20, w(0.35) * B * 1.12, 0.31)], "CapRed", n=20, p=2.4, subsurf=0))
        for s in (-1, 1):
            R.append(loft(f"SashEnd{s}", [(-0.36, s * 0.08, 1.30, 0.07, 0.015), (-0.58, s * 0.12, 1.26, 0.08, 0.015), (-0.80, s * 0.16, 1.18, 0.06, 0.012)], "CapRed", n=8, p=3))
    elif o["back"] == "vent":        # robo: back unit with a glowing grille
        R.append(box("BackUnit", (-0.05, 0, 1.56), 0.34, 0.30, 0.10, "Dark"))
        for k in range(4):
            R.append(box(f"Grille{k}", (-0.16 + k * 0.07, 0, 1.615), 0.025, 0.24, 0.012, "Glow"))
    elif o["back"] == "airtank":     # diver: brass air tank on the back
        R.append(limb("AirTank", (-0.24, 0, 1.55), (0.08, 0, 1.70), 0.09, 0.09, "Brass", n=16))
        for s in (-1, 1):
            R.append(limb(f"Strap{s}", (-0.10, s * 0.10, 1.66), (-0.10, s * 0.16, 1.36), 0.018, 0.018, "Dark", n=6))
    # ---- neck + helmet
    R.append(limb("Neck", (0.15, 0, 1.47), (0.27, 0, 1.56), 0.065 * B, 0.058 * B, "Suit"))
    hs = 1.1 if o["helmet"] == "heavy" else 1.0
    if o["helmet"] in NEW_HEADS:
        NEW_HEADS[o["helmet"]](R, o.get("hs", 1.0))
    else:
        old_helmet(R, o, hs, B)
    rest_of_rider(R, o, rid, B, JM)
    r = join(R, prefix + "Rider")
    set_origin(r, HIP)
    return [r]

def old_helmet(R, o, hs, B):
    def H(x, z, ww, hh): return (x + HX, 0, z + HZ, ww * hs, hh * hs)
    R.append(loft("Helmet", [H(0.07, 1.68, 0.04, 0.04), H(0.10, 1.69, 0.20, 0.20), H(0.17, 1.70, 0.27, 0.27), H(0.25, 1.69, 0.28, 0.27),
                             H(0.33, 1.67, 0.24, 0.22), H(0.38, 1.65, 0.14, 0.12), H(0.40, 1.64, 0.03, 0.03)],
                  "Accent" if o["helmet"] == "fins" else "Paint", n=24, p=2.0 if o["helmet"] == "band" else 2.2, subsurf=2))
    R.append(loft("Visor", [(0.28 + HX, 0, 1.685 + HZ, 0.22 * hs, 0.04), (0.32 + HX, 0, 1.68 + HZ, 0.255 * hs, 0.12),
                            (0.37 + HX, 0, 1.665 + HZ, 0.20 * hs, 0.10), (0.405 + HX, 0, 1.655 + HZ, 0.06, 0.03)], "Visor", n=20, p=2.4))
    top = 1.79 + HZ + (hs - 1) * 0.1
    if o["helmet"] in ("classic", "fins"):
        R.append(loft("HelmetStripe", [(0.09 + HX, 0, top, 0.01, 0.01), (0.12 + HX, 0, top + 0.01, 0.03, 0.02), (0.26 + HX, 0, top + 0.02, 0.03, 0.02),
                                       (0.36 + HX, 0, top - 0.03, 0.03, 0.02), (0.38 + HX, 0, top - 0.045, 0.01, 0.01)], "Glow" if o["helmet"] == "classic" else "Paint", n=8, p=2))
    if o["helmet"] == "crest":
        R.append(loft("Crest", [(0.03 + HX, 0, top - 0.02, 0.015, 0.02), (0.10 + HX, 0, top + 0.03, 0.025, 0.08), (0.24 + HX, 0, top + 0.03, 0.025, 0.06),
                                (0.34 + HX, 0, top - 0.02, 0.015, 0.02)], "Paint", n=10, p=2.4))
        R.append(limb("CrestGlow", (0.07 + HX, 0, top + 0.07), (0.30 + HX, 0, top + 0.04), 0.008, 0.008, "Glow", n=6))
        R.append(loft("Chin", [(0.36 + HX, 0, 1.58 + HZ, 0.12, 0.05), (0.43 + HX, 0, 1.585 + HZ, 0.05, 0.03)], "Dark", n=12, p=3))
    if o["helmet"] == "band":
        R.append(loft("Band", [(0.20 + HX, 0, 1.70 + HZ, 0.285, 0.025), (0.30 + HX, 0, 1.695 + HZ, 0.29, 0.03), (0.40 + HX, 0, 1.66 + HZ, 0.16, 0.025)], "Glow", n=20, p=2.2))
    if o["helmet"] == "heavy":
        R.append(loft("ChinGuard", [(0.30 + HX, 0, 1.56 + HZ, 0.20, 0.06), (0.40 + HX, 0, 1.57 + HZ, 0.18, 0.08), (0.47 + HX, 0, 1.59 + HZ, 0.08, 0.05)], "Dark", n=16, p=3))
        for s in (-1, 1):
            R.append(limb(f"Antenna{s}", (0.08 + HX, s * 0.09, 1.76 + HZ), (-0.12 + HX, s * 0.12, 1.86 + HZ), 0.008, 0.005, "Chrome", n=6, subsurf=0))
            R.append(joint(f"AntTip{s}", (-0.12 + HX, s * 0.12, 1.86 + HZ), 0.016, "Glow"))
    if o["helmet"] == "fins":
        for s in (-1, 1):
            R.append(loft(f"EarFin{s}", [(0.22 + HX, s * 0.135, 1.70 + HZ, 0.02, 0.06), (0.10 + HX, s * 0.15, 1.73 + HZ, 0.02, 0.05), (-0.02 + HX, s * 0.16, 1.77 + HZ, 0.01, 0.02)], "Paint", n=8, p=2.4))

def rest_of_rider(R, o, rid, B, JM):
    # ---- arms and legs
    for s in (-1, 1):
        sh, el, gr = (0.12, s * 0.21 * B, 1.42), (0.25, s * 0.29, 1.24), (0.40, s * 0.30, 1.13)
        if o["shoulder"] == "pad":
            R.append(limb(f"Shoulder{s}", (0.07, s * 0.19 * B, 1.45), (0.17, s * 0.23 * B, 1.41), 0.092 * B, 0.078 * B, "Paint"))
        elif o["shoulder"] == "big":
            R.append(loft(f"Shoulder{s}", [(0.03, s * 0.23, 1.47, 0.14, 0.06), (0.10, s * 0.25, 1.49, 0.20, 0.10), (0.20, s * 0.26, 1.45, 0.17, 0.08), (0.24, s * 0.26, 1.42, 0.08, 0.04)], "Paint", n=12, p=5))
            R.append(limb(f"ShoulderGlow{s}", (0.04, s * 0.335, 1.47), (0.21, s * 0.34, 1.43), 0.009, 0.009, "Glow", n=6))
        elif o["shoulder"] == "bolt":
            R.append(cylinder_y(f"Shoulder{s}", 0.085 * B, 0.08, (0.13, s * 0.24 * B, 1.43), "Dark", seg=16))
            R.append(cylinder_y(f"Bolt{s}", 0.03, 0.09, (0.13, s * 0.245 * B, 1.43), "Chrome", seg=8))
        elif o["shoulder"] == "pauldron":
            R.append(limb(f"Shoulder{s}", (0.04, s * 0.22 * B, 1.47), (0.20, s * 0.27 * B, 1.42), 0.13, 0.11, "Paint"))
            R.append(limb(f"PauldronRim{s}", (0.05, s * 0.33 * B, 1.42), (0.19, s * 0.36 * B, 1.37), 0.03, 0.03, "Accent"))
        else:
            R.append(joint(f"Shoulder{s}", (0.13, s * 0.21 * B, 1.43), 0.075 * B))
        R.append(limb(f"UpperArm{s}", *ext(sh, el), 0.066 * B, 0.056 * B, "Suit"))
        R.append(limb(f"Forearm{s}", *ext(el, gr), 0.056 * B, 0.046 * B, "Suit"))
        R.append(joint(f"Elbow{s}", el, 0.06 * B, JM))
        R.append(limb(f"ArmGlow{s}", (sh[0] + 0.02, s * (0.28 + 0.06 * (B - 1)), 1.39), (el[0] - 0.01, s * (0.345 + 0.05 * (B - 1)), 1.25), 0.011, 0.011, "Glow", n=8))
        if rid == "striker":
            R.append(limb(f"Guard{s}", (el[0] + 0.03, s * 0.31, 1.22), (gr[0] - 0.06, s * 0.315, 1.15), 0.06, 0.055, "Accent", flat=0.7))
        R.append(limb(f"Glove{s}", (gr[0] - 0.05, gr[1], gr[2] + 0.02), (gr[0] + 0.03, gr[1], gr[2] - 0.01), 0.052 * B, 0.046 * B, o.get("glove", "Dark")))
        hip, knee = (HIP[0], s * 0.12, HIP[2] - 0.02), (0.10, s * 0.25, 0.94)
        ankle, toe = (-0.13, s * 0.22, 0.60), (0.04, s * 0.20, 0.56)
        R.append(limb(f"Thigh{s}", *ext(hip, knee), 0.098 * B, 0.072 * B, "Suit"))
        R.append(limb(f"Shin{s}", *ext(knee, ankle), 0.07 * B, 0.052 * B, "Suit"))
        R.append(joint(f"KneeJ{s}", knee, 0.074 * B, JM))
        R.append(limb(f"Knee{s}", (0.07, s * 0.27, 0.96), (0.14, s * 0.285, 0.91), 0.068 * B, 0.058 * B, o.get("knee", "Accent" if rid in ("striker", "bulwark") else "Paint")))
        R.append(limb(f"LegGlow{s}", (hip[0] + 0.05, s * 0.21, hip[2] - 0.01), (knee[0] - 0.05, s * 0.325, knee[2] + 0.03), 0.011, 0.011, "Glow", n=8))
        boot = 1.25 if rid == "bulwark" else o.get("boot", 1.0)
        R.append(limb(f"Boot{s}", *ext(ankle, toe, 0.02), 0.062 * boot, 0.05 * boot, o.get("bootm", "Dark"), flat=0.8))
        if o.get("bands"):       # reflective bands on forearm, thigh and shin
            for nm, a, b, r in (("Fore", el, gr, 0.058 * B), ("Thigh", hip, knee, 0.092 * B), ("Shin", knee, ankle, 0.068 * B)):
                m = tuple(a[j] + (b[j] - a[j]) * 0.5 for j in range(3)); d = Vector(b) - Vector(a); d = d.normalized() * 0.025
                R.append(limb(f"Band{nm}{s}", tuple(Vector(m) - d), tuple(Vector(m) + d), r, r, o["bands"], n=14, subsurf=0))
        if rid == "spectre":
            R.append(limb(f"ShinGlow{s}", (knee[0] - 0.02, s * 0.29, knee[2] - 0.04), (ankle[0] + 0.03, s * 0.27, ankle[2] + 0.06), 0.01, 0.01, "Glow", n=6))

# ---------------------------------------------------------------- caps (worn over the helmet), fitted per rider
def ring_z(name, c, R, r, mat, seg=36):
    """Horizontal ring (axis Blender Z) around point c."""
    t = torus(name, R, r, (0, 0, 0), mat, seg=seg, ring=8)
    t.rotation_euler = (math.pi / 2, 0, 0)
    t.location = c
    return t

def dome(name, cx, cz, k, mat, lift=0.04, w=0.31, h=0.25, back=0.17, front=0.10, n=22):
    """Shell over the top of the helmet (its lower half hides inside the helmet)."""
    secs = []
    for i in range(9):
        t = i / 8
        x = cx - back * k + (back + front) * k * t
        f = math.sin(math.pi * (0.08 + 0.84 * t)) ** 0.55
        secs.append((x, 0, cz + lift * k, w * k * f, h * k * f))
    return loft(name, secs, mat, n=n, p=2.2, subsurf=1)

# ---------------------------------------------------------------- jackets (over the torso + upper arms), fitted per rider
# ---------------------------------------------------------------- export + thumbnails
def export(objs, path, var):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_apply=True, export_yup=True)
    with open(path, "rb") as f:
        b64 = base64.b64encode(f.read()).decode("ascii")
    with open(path + ".js", "w") as f:
        f.write('(window.NR_MODELS=window.NR_MODELS||{})["' + var + '"]="' + b64 + '";\n')
    print("EXPORTED", path, os.path.getsize(path), "bytes")

def remove(objs):
    for o in objs:
        bpy.data.objects.remove(o, do_unlink=True)

# render setup (transparent thumbnails)
world = bpy.data.worlds.new("World"); scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (0.55, 0.7, 0.9, 1)
world.node_tree.nodes["Background"].inputs[1].default_value = 0.9
sun = bpy.data.objects.new("Sun", bpy.data.lights.new("Sun", "SUN"))
sun.data.energy = 3.5; sun.rotation_euler = (math.radians(50), 0, math.radians(30))
scene.collection.objects.link(sun)
cam = bpy.data.objects.new("Cam", bpy.data.cameras.new("Cam")); cam.data.lens = 50
scene.collection.objects.link(cam); scene.camera = cam
for engine in ("BLENDER_EEVEE", "BLENDER_EEVEE_NEXT", "BLENDER_WORKBENCH"):
    try:
        scene.render.engine = engine
        break
    except TypeError:
        continue
try:
    scene.eevee.taa_render_samples = 24
except Exception:
    pass
scene.render.resolution_x, scene.render.resolution_y = 480, 300
scene.render.film_transparent = True
try:
    scene.view_settings.view_transform = "AgX"
except TypeError:
    pass

def look_at(obj, target):
    d = Vector(target) - obj.location
    obj.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()

def thumb(path, cam_loc, target):
    cam.location = cam_loc; look_at(cam, target)
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)

def wanted(kind, iid):
    return not ONLY or f"{kind}:{iid}" in ONLY

# reference bike that riders are shown on in their thumbnails (not exported)
ref = None

for bid in BIKES:
    if not wanted("bike", bid):
        continue
    objs = build_bike(bid)
    export(objs, os.path.join(MODELS, "bikes", bid + ".glb"), "bike:" + bid)
    long_view = ((3.9, -4.3, 1.85), (-0.2, 0, 0.8))
    bview = long_view if bid in ("raptor", "kitsune", "finbite", "inferno") else ((3.3, -3.6, 1.55), (0, 0, 0.62))
    thumb(os.path.join(MODELS, "thumbs", f"bike-{bid}.png"), *bview)
    remove(objs)

for rid in RIDERS:
    if not wanted("rider", rid):
        continue
    if ref is None:
        ref = build_bike("storm", prefix="_Ref")
        for o in ref:
            o.hide_render = False
    objs = build_rider(rid)
    export(objs, os.path.join(MODELS, "riders", rid + ".glb"), "rider:" + rid)
    thumb(os.path.join(MODELS, "thumbs", f"rider-{rid}.png"), (1.95, -2.35, 1.85), (0.05, 0, 1.22))
    remove(objs)

print("DONE")
