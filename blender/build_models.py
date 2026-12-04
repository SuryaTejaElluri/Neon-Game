"""
Builds ALL bikes, riders, caps and jackets for the game in Blender and exports one model file per item.

Run (no Blender UI needed):
  "D:\\Blender Foundation\\Blender 5.3\\blender.exe" --background --factory-startup --python build_models.py
  (optional: add  -- bike:razor rider:striker cap:crown jacket:puffer  to rebuild only some items)

Outputs (per item):
  ../models/bikes/<id>.glb   + .glb.js   (the .js copy lets the game work when double-clicked, file://)
  ../models/riders/<id>.glb  + .glb.js
  ../models/caps/<cap>--<rider>.glb + .glb.js, ../models/jackets/<jacket>--<rider>.glb + .glb.js
      (caps and jackets are fitted to each rider's body, so there is one file per item per rider)
  ../models/thumbs/bike-<id>.png, rider-<id>.png, cap-<id>.png, jacket-<id>.png   (inventory pictures)

Conventions (the game relies on these):
  - Bike faces +X, Z up, wheels touch z = 0, wheel hub height = 0.52 for every bike.
  - Bike file: objects "Body", "WheelFront", "WheelRear" (wheel origin at the hub).
  - Rider file: object "Rider", origin at the hip (-0.30, 0, 1.16). Cap / jacket files: object "Cap" / "Jacket",
    same origin, so the game parents them to the rider. Every bike keeps the same
    seat / handlebar / footpeg positions so any rider fits any bike.
  - Materials "Paint", "Glow", "Visor" are recoloured per player in the game; the others keep their colour.
"""
import bpy, bmesh, math, os, sys, base64
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
MODELS = os.path.normpath(os.path.join(HERE, "..", "models"))
for sub in ("bikes", "riders", "caps", "jackets", "thumbs"):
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

def fender(parts, name, x, radius, minor=0.035, widen=1.6, mat="Paint", above=0.05):
    f = torus(name, radius, minor, (x, 0, WZ), mat, seg=40, ring=8, keep=lambda v: v[2] > above)
    f.scale = (1, widen, 1)
    parts.append(f)

def side_stripes(parts, shell, inset=0.004, mat="Glow"):
    for side in (-1, 1):
        stripe = [(x, side * (w / 2 + inset), z - h * 0.05, 0.022, 0.03) for (x, _, z, w, h) in shell[1:-1]]
        parts.append(loft(f"Stripe{side}", stripe, mat, n=8, p=2))

# ---------------------------------------------------------------- wheels
def wheel(name, x, style):
    loc = (x, 0, WZ)
    P = []
    if style == "hubless":
        WR, T = 0.42, 0.10
        P += [torus(name + "Tire", WR, T, loc, "Tire", seg=48, ring=12),
              torus(name + "Inner", WR - T - 0.015, 0.022, loc, "Glow", seg=48, ring=8)]
        for s in (-1, 1):
            r = torus(name + f"Side{s}", WR, 0.018, loc, "Glow", seg=48, ring=8); r.location = (x, s * T * 0.82, WZ); P.append(r)
    elif style == "blade":
        WR, T = 0.445, 0.075
        P += [torus(name + "Tire", WR, T, loc, "Tire", seg=48, ring=10),
              torus(name + "Rim", WR - T - 0.02, 0.026, loc, "Dark", seg=48, ring=8)]
        for s in (-1, 1):
            r = torus(name + f"Side{s}", WR - 0.01, 0.014, loc, "Glow", seg=48, ring=6); r.location = (x, s * T * 0.85, WZ); P.append(r)
        for k in range(3):
            a = k * 2 * math.pi / 3
            P.append(limb(name + f"Blade{k}", (x + math.cos(a) * 0.05, 0, WZ + math.sin(a) * 0.05),
                          (x + math.cos(a + 0.5) * 0.33, 0, WZ + math.sin(a + 0.5) * 0.33), 0.03, 0.012, "Glow", n=8, flat=0.5))
        P.append(cylinder_y(name + "Hub", 0.06, 0.09, loc, "Chrome"))
    elif style == "fat":
        WR, T = 0.39, 0.13
        t = torus(name + "Tire", WR, T, loc, "Tire", seg=48, ring=12); t.scale = (1, 1.3, 1); P.append(t)
        P.append(cylinder_y(name + "Rim", 0.27, 0.2, loc, "Chrome", seg=32))
        P.append(cylinder_y(name + "Hub", 0.09, 0.26, loc, "Dark", seg=16))
        for s in (-1, 1):
            r = torus(name + f"Glow{s}", 0.23, 0.016, loc, "Glow", seg=40, ring=6); r.location = (x, s * 0.103, WZ); P.append(r)
            for k in range(5):
                a = k * 2 * math.pi / 5
                P.append(limb(name + f"Spoke{s}{k}", (x + math.cos(a) * 0.09, s * 0.104, WZ + math.sin(a) * 0.09),
                              (x + math.cos(a) * 0.22, s * 0.104, WZ + math.sin(a) * 0.22), 0.025, 0.02, "Dark", n=8))
    elif style == "disc":
        WR, T = 0.43, 0.09
        P += [torus(name + "Tire", WR, T, loc, "Tire", seg=48, ring=12),
              cylinder_y(name + "Cover", 0.35, 0.13, loc, "Paint", seg=40),
              cylinder_y(name + "Cap", 0.07, 0.15, loc, "Glow", seg=16)]
        for s in (-1, 1):
            r = torus(name + f"Glow{s}", 0.30, 0.013, loc, "Glow", seg=40, ring=6); r.location = (x, s * 0.066, WZ); P.append(r)
    elif style == "spoke":
        WR, T = 0.445, 0.075
        P += [torus(name + "Tire", WR, T, loc, "Tire", seg=48, ring=10),
              torus(name + "Rim", 0.35, 0.024, loc, "Chrome", seg=48, ring=8),
              cylinder_y(name + "Hub", 0.06, 0.15, loc, "Chrome", seg=16)]
        for k in range(12):
            a = k * 2 * math.pi / 12; s = 1 if k % 2 else -1
            P.append(limb(name + f"Spoke{k}", (x + math.cos(a) * 0.05, s * 0.05, WZ + math.sin(a) * 0.05),
                          (x + math.cos(a + 0.25) * 0.34, 0, WZ + math.sin(a + 0.25) * 0.34), 0.009, 0.009, "Glow", n=6, subsurf=0))
    elif style == "ice":           # faceted crystal rim
        WR, T = 0.43, 0.085
        P.append(torus(name + "Tire", WR, T, loc, "Tire", seg=48, ring=10))
        P.append(torus(name + "Crystal", 0.30, 0.07, loc, "Ice", seg=10, ring=4, subsurf=0))
        P.append(cylinder_y(name + "Hub", 0.08, 0.16, loc, "Ice", seg=6))
        for s in (-1, 1):
            r = torus(name + f"Glow{s}", 0.37, 0.014, loc, "Glow", seg=40, ring=6); r.location = (x, s * 0.07, WZ); P.append(r)
    elif style == "ring":          # wheel hidden behind a white cover inside a glowing ring
        P.append(torus(name + "Tire", 0.44, 0.08, loc, "Tire", seg=48, ring=10))
        P.append(cylinder_y(name + "Cover", 0.40, 0.22, loc, "Pearl", seg=40))
        for s in (-1, 1):
            r = torus(name + f"Ring{s}", 0.42, 0.035, loc, "Glow", seg=48, ring=8); r.location = (x, s * 0.11, WZ); P.append(r)
            c = torus(name + f"Inner{s}", 0.16, 0.02, loc, "Glow", seg=32, ring=6); c.location = (x, s * 0.112, WZ); P.append(c)
    elif style == "knobby":        # off-road tyre with chunky knobs, rusty spokes
        WR, T = 0.42, 0.10
        P.append(torus(name + "Tire", WR, T, loc, "Tire", seg=48, ring=10))
        for k in range(18):
            a = k * 2 * math.pi / 18
            cx, cz = x + math.cos(a) * (WR + T * 0.85), WZ + math.sin(a) * (WR + T * 0.85)
            for s in (-1, 1):
                kn = loft(name + f"Knob{k}{s}", [(-0.025, s * 0.045, 0, 0.06, 0.05), (0.025, s * 0.045, 0, 0.06, 0.05)], "Tire", n=8, p=6, subsurf=0)
                kn.rotation_euler = (0, -a - math.pi / 2, 0)   # knob runs along the tread
                kn.location = (cx, 0, cz); P.append(kn)
        P.append(torus(name + "Rim", 0.31, 0.03, loc, "Rust", seg=40, ring=8))
        P.append(cylinder_y(name + "Hub", 0.07, 0.18, loc, "Dark", seg=16))
        for k in range(8):
            a = k * 2 * math.pi / 8
            P.append(limb(name + f"Spoke{k}", (x + math.cos(a) * 0.06, 0, WZ + math.sin(a) * 0.06), (x + math.cos(a) * 0.30, 0, WZ + math.sin(a) * 0.30), 0.014, 0.012, "Rust", n=6, subsurf=0))
    elif style.startswith("sport"):  # anime sport wheel: slim tyre, coloured split spokes, neon ring, brake disc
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

# ---------------------------------------------------------------- the five bikes
def bike_volt():
    """VOLT MK I: the original sleek hull with hubless glowing wheels."""
    shell = [(-1.28, 0, 1.00, 0.05, 0.04), (-1.12, 0, 1.00, 0.20, 0.10), (-0.88, 0, 0.99, 0.30, 0.16),
             (-0.62, 0, 0.93, 0.36, 0.32), (-0.38, 0, 0.80, 0.40, 0.54), (-0.08, 0, 0.75, 0.38, 0.56),
             (0.22, 0, 0.81, 0.44, 0.56), (0.48, 0, 0.88, 0.42, 0.40), (0.74, 0, 0.95, 0.34, 0.20),
             (1.00, 0, 0.95, 0.24, 0.11), (1.22, 0, 0.92, 0.05, 0.04)]
    parts = [loft("Shell", shell, "Paint", n=24, subsurf=2)]
    side_stripes(parts, shell)
    parts.append(loft("Engine", [(-0.48, 0, 0.56, 0.10, 0.08), (-0.38, 0, 0.52, 0.28, 0.26), (0.05, 0, 0.47, 0.30, 0.28),
                                 (0.40, 0, 0.53, 0.26, 0.24), (0.52, 0, 0.58, 0.08, 0.06)], "Dark", p=4))
    for i, vx in enumerate((-0.18, 0.0, 0.18)):
        parts.append(loft(f"Vent{i}", [(vx - 0.05, 0, 0.47, 0.02, 0.10), (vx - 0.04, 0, 0.47, 0.315, 0.12),
                                       (vx + 0.04, 0, 0.47, 0.315, 0.12), (vx + 0.05, 0, 0.47, 0.02, 0.10)], "Glow", n=12, p=6))
    cockpit(parts)
    parts.append(loft("Headlight", [(1.08, 0, 0.93, 0.02, 0.02), (1.12, 0, 0.93, 0.16, 0.035), (1.18, 0, 0.92, 0.02, 0.02)], "Glow", n=12, p=4))
    parts.append(loft("Taillight", [(-1.26, 0, 1.0, 0.02, 0.02), (-1.20, 0, 1.0, 0.16, 0.03), (-1.14, 0, 1.0, 0.02, 0.02)], "Glow", n=12, p=4))
    fender(parts, "FenderRear", -WX, 0.57); fender(parts, "FenderFront", WX, 0.57)
    return parts, "hubless"

def bike_razor():
    """RAZOR: low, angular wedge with a rear wing and blade wheels."""
    shell = [(-1.32, 0, 1.12, 0.05, 0.03), (-1.16, 0, 1.09, 0.26, 0.09), (-0.88, 0, 1.02, 0.34, 0.20),
             (-0.58, 0, 0.92, 0.38, 0.40), (-0.28, 0, 0.80, 0.40, 0.54), (0.08, 0, 0.77, 0.40, 0.52),
             (0.40, 0, 0.80, 0.38, 0.40), (0.70, 0, 0.78, 0.30, 0.24), (1.00, 0, 0.71, 0.20, 0.12),
             (1.32, 0, 0.64, 0.04, 0.03)]
    parts = [loft("Shell", shell, "Paint", n=24, p=5.0, subsurf=1)]
    # sharp glowing edge along the lower flank
    for s in (-1, 1):
        edge = [(x, s * (w / 2 + 0.006), z - h * 0.42, 0.02, 0.02) for (x, _, z, w, h) in shell[2:-1]]
        parts.append(loft(f"Edge{s}", edge, "Glow", n=8, p=2))
    # dark belly pan
    parts.append(loft("Belly", [(-0.55, 0, 0.55, 0.06, 0.04), (-0.40, 0, 0.50, 0.30, 0.20), (0.30, 0, 0.48, 0.32, 0.20),
                                (0.62, 0, 0.56, 0.06, 0.04)], "Dark", p=6))
    # rear wing on two struts
    parts.append(loft("Wing", [(-1.30, 0, 1.30, 0.62, 0.02), (-1.18, 0, 1.32, 0.64, 0.035), (-1.04, 0, 1.30, 0.58, 0.02)], "Paint", n=16, p=6))
    parts.append(loft("WingGlow", [(-1.31, 0, 1.30, 0.6, 0.012), (-1.29, 0, 1.30, 0.62, 0.014)], "Glow", n=12, p=6, subsurf=0))
    for s in (-1, 1):
        parts.append(limb(f"Strut{s}", (-1.08, s * 0.14, 1.05), (-1.17, s * 0.22, 1.31), 0.018, 0.015, "Dark", n=8))
    # twin slit headlights
    for s in (-1, 1):
        parts.append(loft(f"Head{s}", [(1.02, s * 0.055, 0.73, 0.01, 0.01), (1.10, s * 0.055, 0.71, 0.07, 0.025), (1.18, s * 0.05, 0.69, 0.01, 0.01)], "Glow", n=10, p=4))
    parts.append(loft("Taillight", [(-1.30, 0, 1.08, 0.02, 0.01), (-1.24, 0, 1.08, 0.24, 0.02), (-1.18, 0, 1.08, 0.02, 0.01)], "Glow", n=10, p=6))
    cockpit(parts, screen=False)
    parts.append(loft("Screen", [(0.36, 0, 1.06, 0.30, 0.03), (0.56, 0, 1.11, 0.24, 0.03), (0.74, 0, 1.03, 0.10, 0.02)], "Glass", n=16, p=4))
    fender(parts, "FenderFront", WX, 0.565, minor=0.03, widen=1.4, above=0.12)
    return parts, "blade"

def bike_titan():
    """TITAN: heavy muscle machine – fat tyres, big tank, chrome exhausts."""
    shell = [(-1.24, 0, 0.98, 0.10, 0.06), (-1.10, 0, 0.99, 0.34, 0.14), (-0.84, 0, 0.98, 0.40, 0.18),
             (-0.60, 0, 0.92, 0.42, 0.30), (-0.34, 0, 0.82, 0.44, 0.48), (-0.04, 0, 0.80, 0.46, 0.56),
             (0.24, 0, 0.86, 0.50, 0.56), (0.50, 0, 0.90, 0.48, 0.44), (0.76, 0, 0.92, 0.42, 0.30),
             (0.98, 0, 0.90, 0.32, 0.20), (1.14, 0, 0.88, 0.10, 0.08)]
    parts = [loft("Shell", shell, "Paint", n=24, p=2.3, subsurf=2)]
    # armour bands across the tank
    for i, bx in enumerate((-0.04, 0.24)):
        parts.append(loft(f"Band{i}", [(bx - 0.03, 0, 0.82 + i * 0.05, 0.47 + i * 0.04, 0.57),
                                       (bx + 0.03, 0, 0.82 + i * 0.05, 0.47 + i * 0.04, 0.57)], "Accent", n=20, p=2.3, subsurf=0))
    parts.append(loft("Engine", [(-0.50, 0, 0.56, 0.12, 0.10), (-0.38, 0, 0.50, 0.36, 0.32), (0.10, 0, 0.46, 0.38, 0.34),
                                 (0.44, 0, 0.52, 0.32, 0.28), (0.56, 0, 0.58, 0.10, 0.08)], "Dark", p=4))
    for i, vx in enumerate((-0.22, -0.08, 0.06, 0.20)):
        parts.append(loft(f"Fin{i}", [(vx - 0.02, 0, 0.47, 0.39, 0.30), (vx + 0.02, 0, 0.47, 0.39, 0.30)], "Chrome", n=12, p=4, subsurf=0))
    # chrome exhaust pipes sweeping up at the back, glowing tips
    for s in (-1, 1):
        parts.append(limb(f"Pipe{s}", (-0.30, s * 0.22, 0.40), (-1.05, s * 0.27, 0.70), 0.05, 0.065, "Chrome", n=14))
        parts.append(limb(f"PipeTip{s}", (-1.04, s * 0.27, 0.70), (-1.12, s * 0.275, 0.73), 0.055, 0.055, "Glow", n=14))
    # big round headlight with glow ring
    parts.append(limb("HeadPod", (1.04, 0, 0.90), (1.12, 0, 0.90), 0.12, 0.11, "Dark", n=20))
    parts.append(torus("HeadRing", 0.10, 0.018, (1.135, 0, 0.90), "Glow", seg=32, ring=6))
    parts[-1].rotation_euler = (0, 0, math.pi / 2)     # ring faces forward (+X)
    parts.append(loft("Taillight", [(-1.24, 0, 0.99, 0.02, 0.02), (-1.20, 0, 0.99, 0.30, 0.04), (-1.16, 0, 0.99, 0.02, 0.02)], "Glow", n=12, p=4))
    cockpit(parts)
    fender(parts, "FenderRear", -WX, 0.58, minor=0.05, widen=2.4)
    fender(parts, "FenderFront", WX, 0.58, minor=0.045, widen=2.2)
    return parts, "fat"

def bike_phantom():
    """PHANTOM: smooth teardrop shell, covered disc wheels, tall tail fin."""
    shell = [(-1.34, 0, 1.02, 0.04, 0.04), (-1.18, 0, 1.00, 0.22, 0.16), (-0.90, 0, 0.96, 0.34, 0.30),
             (-0.60, 0, 0.88, 0.40, 0.48), (-0.30, 0, 0.80, 0.42, 0.58), (0.02, 0, 0.78, 0.40, 0.58),
             (0.30, 0, 0.82, 0.44, 0.56), (0.58, 0, 0.84, 0.42, 0.46), (0.86, 0, 0.84, 0.34, 0.32),
             (1.10, 0, 0.82, 0.22, 0.18), (1.30, 0, 0.80, 0.04, 0.04)]
    parts = [loft("Shell", shell, "Paint", n=24, p=2.0, subsurf=2)]
    # glowing belly line + side swoosh
    parts.append(loft("BellyGlow", [(x, 0, z - h / 2 + 0.005, w * 0.25, 0.02) for (x, _, z, w, h) in shell[2:-2]], "Glow", n=8, p=2))
    for s in (-1, 1):
        sw = [(x, s * (w / 2 + 0.004), z + h * (0.05 + 0.25 * k / 6), 0.02, 0.028) for k, (x, _, z, w, h) in enumerate(shell[2:-2])]
        parts.append(loft(f"Swoosh{s}", sw, "Glow", n=8, p=2))
    # tall tail fin
    parts.append(loft("Fin", [(-1.30, 0, 1.08, 0.02, 0.06), (-1.12, 0, 1.20, 0.025, 0.30), (-0.86, 0, 1.12, 0.02, 0.16), (-0.70, 0, 1.06, 0.01, 0.04)], "Paint", n=12, p=2.4))
    parts.append(limb("FinGlow", (-1.22, 0, 1.33), (-0.92, 0, 1.19), 0.012, 0.01, "Glow", n=8))
    parts.append(loft("Engine", [(-0.46, 0, 0.56, 0.10, 0.08), (-0.36, 0, 0.52, 0.30, 0.24), (0.30, 0, 0.50, 0.30, 0.24), (0.44, 0, 0.56, 0.08, 0.06)], "Dark", p=4))
    parts.append(loft("Headlight", [(1.20, 0, 0.84, 0.02, 0.02), (1.25, 0, 0.83, 0.20, 0.03), (1.31, 0, 0.81, 0.02, 0.02)], "Glow", n=12, p=4))
    parts.append(loft("Taillight", [(-1.33, 0, 1.02, 0.02, 0.02), (-1.28, 0, 1.02, 0.14, 0.05), (-1.23, 0, 1.02, 0.02, 0.02)], "Glow", n=12, p=4))
    cockpit(parts, screen=False)
    parts.append(loft("Canopy", [(0.30, 0, 1.08, 0.34, 0.04), (0.50, 0, 1.17, 0.30, 0.05), (0.72, 0, 1.15, 0.22, 0.04), (0.92, 0, 1.03, 0.08, 0.02)], "Glass", n=16, p=3))
    fender(parts, "FenderRear", -WX, 0.575, minor=0.04, widen=1.9)
    fender(parts, "FenderFront", WX, 0.575, minor=0.04, widen=1.9)
    return parts, "disc"

def bike_spark():
    """SPARK: light streetfighter – exposed chrome frame, small tank, spoked wheels."""
    parts = []
    tank = [(-0.12, 0, 0.98, 0.10, 0.08), (0.00, 0, 0.94, 0.36, 0.26), (0.24, 0, 0.94, 0.42, 0.30),
            (0.46, 0, 0.97, 0.36, 0.24), (0.62, 0, 1.00, 0.14, 0.10)]
    parts.append(loft("Tank", tank, "Paint", n=24, p=2.4, subsurf=2))
    parts.append(loft("Tail", [(-1.22, 0, 1.08, 0.04, 0.03), (-1.08, 0, 1.06, 0.18, 0.08), (-0.80, 0, 1.01, 0.24, 0.12), (-0.60, 0, 0.98, 0.22, 0.10), (-0.50, 0, 0.97, 0.06, 0.04)], "Paint", n=20, p=3))
    parts.append(loft("TailGlow", [(-1.23, 0, 1.08, 0.02, 0.012), (-1.18, 0, 1.075, 0.16, 0.02), (-1.12, 0, 1.07, 0.02, 0.012)], "Glow", n=10, p=4))
    # trellis frame
    pts = {"head": (0.66, 0, 0.98), "pivot": (-0.42, 0, 0.58), "top": (-0.40, 0, 0.98), "low": (0.40, 0, 0.52)}
    for s in (-1, 1):
        def P(k, dy=0.12):
            x, y, z = pts[k]; return (x, s * dy, z)
        for a, b in (("head", "top"), ("head", "low"), ("top", "pivot"), ("low", "pivot"), ("head", "pivot")):
            parts.append(limb(f"Frame{s}{a}{b}", *ext(P(a, 0.06 if a == "head" else 0.14), P(b), 0.02), 0.022, 0.022, "Chrome", n=8, subsurf=0))
        parts.append(limb(f"Swing{s}", (-0.42, s * 0.14, 0.58), (-WX, s * 0.13, WZ), 0.035, 0.03, "Dark", n=10))
        parts.append(limb(f"Fork{s}", (0.62, s * 0.10, 1.02), (WX, s * 0.11, WZ), 0.03, 0.026, "Chrome", n=10))
    # engine with glowing cooling fins
    parts.append(loft("Engine", [(-0.34, 0, 0.62, 0.10, 0.10), (-0.24, 0, 0.58, 0.30, 0.32), (0.26, 0, 0.56, 0.30, 0.32), (0.36, 0, 0.60, 0.10, 0.10)], "Dark", p=4))
    for i, vx in enumerate((-0.14, -0.04, 0.06, 0.16)):
        parts.append(loft(f"Cool{i}", [(vx - 0.015, 0, 0.60, 0.32, 0.26), (vx + 0.015, 0, 0.60, 0.32, 0.26)], "Glow", n=12, p=4, subsurf=0))
    # round headlight with glow ring, small fly screen
    parts.append(limb("HeadPod", (0.74, 0, 1.00), (0.82, 0, 0.99), 0.10, 0.09, "Dark", n=16))
    ring = torus("HeadRing", 0.08, 0.015, (0.835, 0, 0.99), "Glow", seg=32, ring=6); ring.rotation_euler = (0, 0, math.pi / 2); parts.append(ring)
    parts.append(loft("Fly", [(0.70, 0, 1.10, 0.20, 0.02), (0.78, 0, 1.16, 0.16, 0.02), (0.84, 0, 1.15, 0.08, 0.015)], "Glass", n=12, p=3))
    cockpit(parts, screen=False)
    fender(parts, "FenderFront", WX, 0.56, minor=0.03, widen=1.4, above=0.15)
    fender(parts, "Hugger", -WX, 0.56, minor=0.03, widen=1.4, mat="Dark", above=0.1)
    return parts, "spoke"

# ---------------------------------------------------------------- second wave: five themed bikes
def cyl_z(name, c, r, h, mat, seg=28):
    """Upright cylinder (axis Blender Z) centred at c."""
    o = cylinder_y(name, r, h, (0, 0, 0), mat, seg=seg)
    o.rotation_euler = (math.pi / 2, 0, 0); o.location = c
    return o

def box(name, c, sx, sy, sz, mat):
    x, y, z = c
    return loft(name, [(x - sx / 2, y, z, sy, sz), (x + sx / 2, y, z, sy, sz)], mat, n=8, p=8, subsurf=0)

def bike_hornet():
    """HORNET: wasp bike – striped abdomen tail with a stinger, wings, bug-eye lights."""
    parts = []
    # abdomen (rear), alternating yellow / black bands
    ab = [(-0.52, 0, 0.96, 0.30, 0.30), (-0.70, 0, 1.00, 0.40, 0.40), (-0.90, 0, 1.04, 0.44, 0.44), (-1.10, 0, 1.06, 0.40, 0.40),
          (-1.28, 0, 1.06, 0.30, 0.30), (-1.42, 0, 1.04, 0.16, 0.16), (-1.50, 0, 1.02, 0.04, 0.04)]
    for i in range(len(ab) - 1):
        parts.append(loft(f"Band{i}", [ab[i], ab[i + 1]], "Wasp" if i % 2 == 0 else "Black", n=22, p=2.2))
    parts.append(limb("Stinger", (-1.48, 0, 1.02), (-1.78, 0, 0.96), 0.035, 0.004, "Black", n=10))
    # thorax / tank and head
    parts.append(loft("Thorax", [(-0.40, 0, 0.92, 0.18, 0.14), (-0.20, 0, 0.88, 0.38, 0.40), (0.20, 0, 0.88, 0.42, 0.44),
                                 (0.52, 0, 0.90, 0.36, 0.34), (0.66, 0, 0.92, 0.16, 0.12)], "Wasp", n=24, p=2.4, subsurf=2))
    parts.append(loft("ThoraxBand", [(0.02, 0, 0.88, 0.43, 0.45), (0.12, 0, 0.88, 0.44, 0.46)], "Black", n=24, p=2.4, subsurf=0))
    parts.append(loft("Head", [(0.62, 0, 0.88, 0.20, 0.18), (0.78, 0, 0.86, 0.34, 0.30), (0.96, 0, 0.84, 0.30, 0.24), (1.08, 0, 0.80, 0.10, 0.08)], "Black", n=20, p=2.2))
    for s in (-1, 1):
        parts.append(joint(f"Eye{s}", (0.90, s * 0.13, 0.90), 0.085, "Glow"))
        parts.append(limb(f"Feeler{s}", (0.95, s * 0.06, 0.98), (1.20, s * 0.16, 1.18), 0.012, 0.008, "Black", n=6))
        # wings: thin amber blades sweeping back and up from behind the seat
        parts.append(loft(f"Wing{s}", [(-0.55, s * 0.16, 1.20, 0.05, 0.02), (-0.80, s * 0.30, 1.42, 0.22, 0.02),
                                        (-1.10, s * 0.38, 1.60, 0.20, 0.02), (-1.28, s * 0.40, 1.70, 0.05, 0.015)], "Amber", n=10, p=2))
        parts.append(limb(f"Vein{s}", (-0.58, s * 0.17, 1.22), (-1.20, s * 0.395, 1.66), 0.008, 0.006, "Glow", n=6, subsurf=0))
        parts.append(limb(f"Leg{s}", (0.10, s * 0.20, 0.70), (-0.30, s * 0.30, 0.42), 0.025, 0.018, "Black", n=8))
    parts.append(loft("Engine", [(-0.40, 0, 0.56, 0.10, 0.08), (-0.30, 0, 0.52, 0.28, 0.24), (0.30, 0, 0.50, 0.28, 0.24), (0.42, 0, 0.56, 0.08, 0.06)], "Dark", p=4))
    cockpit(parts, screen=False)
    fender(parts, "FenderFront", WX, 0.565, minor=0.03, widen=1.4, mat="Black", above=0.12)
    return parts, "blade"

def bike_glacier():
    """GLACIER: faceted ice-crystal armour, frosty spikes, crystal wheels."""
    shell = [(-1.26, 0, 1.02, 0.06, 0.06), (-1.06, 0, 1.00, 0.30, 0.18), (-0.80, 0, 0.96, 0.40, 0.34), (-0.50, 0, 0.86, 0.44, 0.52),
             (-0.16, 0, 0.80, 0.44, 0.58), (0.20, 0, 0.84, 0.48, 0.58), (0.50, 0, 0.88, 0.44, 0.44), (0.80, 0, 0.90, 0.34, 0.26),
             (1.06, 0, 0.88, 0.20, 0.12), (1.24, 0, 0.84, 0.05, 0.05)]
    parts = [loft("Shell", shell, "Ice", n=6, p=1.0, subsurf=0, smooth=False)]
    parts.append(loft("Core", [(x, 0, z - h * 0.18, w * 0.6, h * 0.5) for (x, _, z, w, h) in shell[2:-2]], "Glow", n=8, p=2))
    # crystal spikes along the back and flanks
    spikes = [(-1.10, 0, 1.08, 0.20, 0.07), (-0.92, 0, 1.12, 0.30, 0.08), (-0.72, 0.10, 1.10, 0.26, 0.06), (-0.72, -0.10, 1.10, 0.24, 0.06),
              (0.62, 0.12, 1.04, 0.24, 0.06), (0.62, -0.12, 1.04, 0.24, 0.06), (0.86, 0, 1.00, 0.20, 0.06),
              (-0.30, 0.24, 0.92, 0.16, 0.05), (-0.30, -0.24, 0.92, 0.16, 0.05), (0.20, 0.26, 0.96, 0.18, 0.05), (0.20, -0.26, 0.96, 0.18, 0.05)]
    for i, (x, y, z, ln, r) in enumerate(spikes):
        d = Vector((-0.6 if x < 0 else 0.3, y * 2.5, 1.0)).normalized()
        tip = (x + d.x * ln, y + d.y * ln, z + d.z * ln)
        parts.append(limb(f"Spike{i}", (x, y, z), tip, r, 0.004, "Ice", n=5, subsurf=0, smooth=False))
    parts.append(loft("Headlight", [(1.14, 0, 0.88, 0.02, 0.02), (1.18, 0, 0.88, 0.18, 0.04), (1.22, 0, 0.87, 0.02, 0.02)], "Glow", n=12, p=4))
    cockpit(parts, screen=False)
    parts.append(loft("Screen", [(0.36, 0, 1.08, 0.30, 0.03), (0.56, 0, 1.16, 0.24, 0.03), (0.72, 0, 1.12, 0.10, 0.02)], "Ice", n=6, p=1, subsurf=0, smooth=False))
    fender(parts, "FenderRear", -WX, 0.57, minor=0.04, widen=1.8, mat="Ice"); fender(parts, "FenderFront", WX, 0.57, minor=0.04, widen=1.8, mat="Ice")
    return parts, "ice"

DRAG_FRONT = 1.62     # dragster: long nose, small front wheel
def bike_dragster():
    """DRAGSTER: very long and low, huge rear slick, tiny front wheel, blower engine, tall exhaust stacks."""
    parts = []
    k_front = 0.5
    fz = WZ * k_front
    # rails from the rear axle to the front axle
    for s in (-1, 1):
        parts.append(limb(f"Rail{s}", (-WX, s * 0.12, WZ), (DRAG_FRONT, s * 0.06, fz), 0.03, 0.025, "Chrome", n=8))
    parts.append(loft("Nose", [(0.30, 0, 0.62, 0.30, 0.26), (0.70, 0, 0.50, 0.26, 0.20), (1.20, 0, 0.40, 0.18, 0.14), (1.60, 0, 0.34, 0.12, 0.08), (1.80, 0, 0.32, 0.03, 0.03)], "Paint", n=18, p=2.6, subsurf=2))
    parts.append(loft("NoseGlow", [(0.6, 0, 0.62, 0.02, 0.02), (1.2, 0, 0.48, 0.03, 0.02), (1.7, 0, 0.37, 0.02, 0.015)], "Glow", n=8, p=2))
    parts.append(loft("Tub", [(-0.80, 0, 0.94, 0.20, 0.12), (-0.60, 0, 0.90, 0.40, 0.30), (-0.10, 0, 0.82, 0.40, 0.36), (0.30, 0, 0.72, 0.32, 0.30), (0.40, 0, 0.70, 0.10, 0.08)], "Paint", n=20, p=2.6))
    # engine + blower + scoop
    parts.append(box("Block", (0.30, 0, 0.84), 0.40, 0.30, 0.22, "Chrome"))
    for s in (-1, 1):
        parts.append(box(f"Head{s}", (0.30, s * 0.20, 0.80), 0.36, 0.10, 0.16, "Chrome"))
        for i in range(4):     # header pipes
            parts.append(limb(f"Header{s}{i}", (0.18 + i * 0.08, s * 0.25, 0.80), (0.16 + i * 0.08, s * 0.36, 0.60), 0.022, 0.022, "Chrome", n=8))
    parts.append(box("Blower", (0.30, 0, 1.00), 0.30, 0.22, 0.12, "Dark"))
    parts.append(loft("Scoop", [(0.22, 0, 1.08, 0.18, 0.06), (0.34, 0, 1.14, 0.22, 0.12), (0.44, 0, 1.15, 0.20, 0.12)], "Paint", n=12, p=4))
    # three tall exhaust stacks behind the seat with glowing tips
    for i, y in enumerate((-0.16, 0.0, 0.16)):
        parts.append(limb(f"Stack{i}", (-0.76, y, 0.90), (-0.86, y, 1.78), 0.032, 0.038, "Chrome", n=12))
        parts.append(limb(f"StackTip{i}", (-0.86, y, 1.76), (-0.87, y, 1.84), 0.04, 0.04, "Glow", n=12))
    parts.append(limb("WheelieBar", (-1.0, 0, 0.55), (-1.55, 0, 0.30), 0.02, 0.02, "Chrome", n=8))
    parts.append(joint("WheelieWheel", (-1.56, 0, 0.30), 0.05, "Tire"))
    cockpit(parts, screen=False)
    for s in (-1, 1):
        parts.append(limb(f"FrontStrut{s}", (DRAG_FRONT - 0.15, s * 0.06, 0.36), (DRAG_FRONT, s * 0.07, fz), 0.02, 0.02, "Chrome", n=8))
    return parts, {"rear": ("fat", -WX, 1.2), "front": ("spoke", DRAG_FRONT, k_front)}

def bike_orbit():
    """ORBIT: space-age bubble pod, pearl shell, glass dome, wheels inside glowing rings."""
    shell = [(-1.30, 0, 0.92, 0.10, 0.10), (-1.16, 0, 0.88, 0.42, 0.44), (-0.90, 0, 0.82, 0.58, 0.66), (-0.50, 0, 0.76, 0.62, 0.74),
             (0.00, 0, 0.74, 0.62, 0.76), (0.50, 0, 0.76, 0.60, 0.72), (0.90, 0, 0.80, 0.54, 0.60), (1.14, 0, 0.84, 0.36, 0.38), (1.26, 0, 0.86, 0.08, 0.08)]
    parts = [loft("Shell", shell, "Pearl", n=28, p=2.1, subsurf=2)]
    parts.append(loft("Belt", [(x, 0, z - h * 0.05, w * 1.01, h * 0.12) for (x, _, z, w, h) in shell[1:-1]], "Paint", n=20, p=2.1))
    for s in (-1, 1):   # glowing waist lines
        parts.append(loft(f"Line{s}", [(x, s * (w * 0.505), z + h * 0.12, 0.018, 0.022) for (x, _, z, w, h) in shell[2:-2]], "Glow", n=8, p=2))
    parts.append(loft("Dome", [(0.40, 0, 1.08, 0.30, 0.06), (0.56, 0, 1.18, 0.40, 0.22), (0.80, 0, 1.18, 0.38, 0.22), (1.00, 0, 1.08, 0.24, 0.12), (1.08, 0, 1.02, 0.06, 0.04)], "Glass", n=20, p=2.2, subsurf=2))
    parts.append(joint("Nose", (1.25, 0, 0.86), 0.06, "Glow"))
    parts.append(loft("Taillight", [(-1.30, 0, 0.94, 0.02, 0.02), (-1.27, 0, 0.94, 0.26, 0.05), (-1.24, 0, 0.94, 0.02, 0.02)], "Glow", n=12, p=4))
    cockpit(parts, screen=False)
    return parts, "ring"

def bike_scrapper():
    """SCRAPPER: desert scrap bike – knobby tyres, rusty roll cage, spare tyre and crate on the rack."""
    parts = []
    parts.append(loft("Tank", [(-0.10, 0, 0.98, 0.12, 0.08), (0.02, 0, 0.94, 0.38, 0.28), (0.30, 0, 0.94, 0.42, 0.30), (0.52, 0, 0.98, 0.34, 0.22), (0.64, 0, 1.00, 0.12, 0.08)], "Rust", n=22, p=2.4, subsurf=2))
    parts.append(loft("TankStripe", [(0.0, 0, 1.06, 0.06, 0.02), (0.30, 0, 1.095, 0.07, 0.02), (0.58, 0, 1.08, 0.05, 0.02)], "Paint", n=8, p=2))
    parts.append(box("Rack", (-1.00, 0, 1.02), 0.56, 0.40, 0.04, "Rust"))
    # roll cage behind the seat
    for s in (-1, 1):
        parts.append(limb(f"CageA{s}", (-0.70, s * 0.24, 0.80), (-0.78, s * 0.26, 1.36), 0.025, 0.025, "Rust", n=8))
        parts.append(limb(f"CageB{s}", (-0.78, s * 0.26, 1.36), (-1.26, s * 0.24, 1.30), 0.025, 0.025, "Rust", n=8))
        parts.append(limb(f"CageC{s}", (-1.26, s * 0.24, 1.30), (-1.24, s * 0.22, 0.90), 0.025, 0.025, "Rust", n=8))
        parts.append(limb(f"Swing{s}", (-0.42, s * 0.14, 0.58), (-WX, s * 0.13, WZ), 0.035, 0.03, "Dark", n=10))
        parts.append(limb(f"Fork{s}", (0.62, s * 0.11, 1.06), (WX, s * 0.12, WZ), 0.034, 0.03, "Chrome", n=10))
        parts.append(limb(f"Frame{s}", (0.62, s * 0.08, 0.98), (-0.62, s * 0.18, 0.90), 0.03, 0.03, "Rust", n=8))
    parts.append(limb("CageTop", (-0.78, -0.26, 1.36), (-0.78, 0.26, 1.36), 0.025, 0.025, "Rust", n=8))
    spare = torus("Spare", 0.20, 0.07, (0, 0, 0), "Tire", seg=32, ring=8)
    spare.rotation_euler = (math.pi / 2, 0, 0); spare.location = (-1.02, 0, 1.11); parts.append(spare)
    parts.append(box("Crate", (-1.02, 0, 1.24), 0.24, 0.26, 0.20, "Wood"))
    parts.append(box("CrateBand", (-1.02, 0, 1.24), 0.04, 0.27, 0.21, "Dark"))
    parts.append(loft("Engine", [(-0.34, 0, 0.62, 0.10, 0.10), (-0.24, 0, 0.58, 0.30, 0.32), (0.26, 0, 0.56, 0.30, 0.32), (0.36, 0, 0.60, 0.10, 0.10)], "Dark", p=4))
    parts.append(limb("Exhaust", (0.10, 0.18, 0.50), (-0.95, 0.22, 0.86), 0.04, 0.045, "Rust", n=10))
    parts.append(limb("ExhaustTip", (-0.94, 0.22, 0.86), (-1.02, 0.225, 0.89), 0.05, 0.05, "Glow", n=10))
    parts.append(limb("HeadPod", (0.76, 0, 1.02), (0.84, 0, 1.01), 0.10, 0.09, "Rust", n=16))
    ring = torus("HeadRing", 0.08, 0.015, (0.855, 0, 1.01), "Glow", seg=32, ring=6); ring.rotation_euler = (0, 0, math.pi / 2); parts.append(ring)
    for k in (-1, 0, 1):    # headlight guard bars
        parts.append(limb(f"Guard{k}", (0.86, k * 0.05, 1.09), (0.88, k * 0.05, 0.93), 0.008, 0.008, "Dark", n=6, subsurf=0))
    cockpit(parts, screen=False, bar_y=0.34)
    fender(parts, "FenderFront", WX, 0.58, minor=0.03, widen=1.6, mat="Rust", above=0.25)
    fender(parts, "FenderRear", -WX, 0.58, minor=0.03, widen=1.6, mat="Rust", above=0.3)
    return parts, "knobby"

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

def coil(P, name, a, b, r, turns, mat, wire=0.012, steps=30):
    a, b = Vector(a), Vector(b); d = b - a
    u = d.cross(Vector((0, 0, 1))).normalized(); v = d.normalized().cross(u).normalized()
    pts = [a + d * (i / steps) + (u * math.cos(2 * math.pi * turns * i / steps) + v * math.sin(2 * math.pi * turns * i / steps)) * r for i in range(steps + 1)]
    for i in range(steps):
        P.append(limb(f"{name}{i}", tuple(pts[i]), tuple(pts[i + 1]), wire, wire, mat, n=6, subsurf=0))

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

def bike_leaper():
    """LEAPER: frog bike – bulging eyes, yellow belly, springy frog legs on the back wheel."""
    parts = []
    toy_body(parts, "Lime")
    under_panel(parts, "Belly", TOY, 2, -1, "Yellow", kw=0.84, kh=0.66)
    parts.append(blob("Head", (1.02, 0, 0.98), 0.24, 0.24, 0.16, "Lime"))
    parts.append(blob("Jaw", (1.10, 0, 0.90), 0.18, 0.20, 0.07, "Yellow"))
    parts.append(blob("Smile", (1.16, 0, 0.94), 0.11, 0.17, 0.012, "Black"))
    for s in (-1, 1):
        parts.append(joint(f"EyeBase{s}", (0.98, s * 0.14, 1.11), 0.10, "Lime"))
        eye(parts, f"Eye{s}", (0.99, s * 0.14, 1.15), 0.095, (1, s * 0.1, 0.05), pupil=0.5)
        hip, knee, foot = (-0.36, s * 0.20, 0.80), (-0.62, s * 0.25, 1.00), (-0.84, s * 0.20, 0.62)
        parts.append(limb(f"Thigh{s}", *ext(hip, knee, 0.02), 0.075, 0.06, "Lime", n=12))
        parts.append(limb(f"Shin{s}", *ext(knee, foot, 0.02), 0.05, 0.035, "Lime", n=12))
        coil(parts, f"Spring{s}", knee, foot, 0.075, 4, "Chrome")
    for i, (x, y) in enumerate(((-0.95, 0.05), (-1.10, -0.06), (0.80, 0.08), (0.70, -0.09))):
        parts.append(blob(f"Spot{i}", (x, y, top_z(TOY, x) - 0.005), 0.05, 0.045, 0.02, "Rib", n=12, k=6))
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

def bike_champion():
    """CHAMPION: wrestling bike – masked face with gold brows, flowing cape, title-belt plates."""
    parts = []
    toy_body(parts, "Violet", stripes="Gold")
    parts.append(blob("Mask", (1.04, 0, 1.00), 0.22, 0.19, 0.17, "Violet"))
    for s in (-1, 1):
        parts.append(blob(f"EyeRim{s}", (1.215, s * 0.08, 1.03), 0.04, 0.075, 0.055, "Gold", n=14, k=6))
        parts.append(blob(f"Eye{s}", (1.235, s * 0.08, 1.03), 0.035, 0.06, 0.042, "Glass", n=14, k=6))
        parts.append(cylinder_y(f"Belt{s}", 0.12, 0.03, (0.40, s * 0.25, 0.70), "Gold", seg=24))
        parts.append(star(f"BeltStar{s}", (0.40, s * 0.268, 0.70), 0.06, (1, 0, 0), (0, 0, 1), "Violet"))
    chain(parts, "Crest", [(0.86, 0, 1.13), (1.04, 0, 1.18), (1.20, 0, 1.10), (1.25, 0, 1.02)], [0.02, 0.028, 0.02, 0.008], "Gold", n=8)
    cape = [(-0.66, 0, 1.14, 0.42, 0.03), (-0.86, 0, 1.13, 0.48, 0.03), (-1.10, 0, 1.07, 0.54, 0.03), (-1.36, 0, 0.98, 0.58, 0.03), (-1.50, 0, 0.91, 0.52, 0.02)]
    parts.append(loft("Cape", cape, "Violet", n=16, p=3.5))
    for s in (-1, 1):
        chain(parts, f"CapeTrim{s}", [(x, s * w * 0.5, z) for (x, _, z, w, _) in cape], [0.016] * 5, "Gold", n=6)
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

def bike_arcane():
    """ARCANE: wizard bike – starry blue body, crystal-orb headlight, curled pointy-hat tail."""
    parts = []
    toy_body(parts, "Navy")
    for s in (-1, 1):
        for i, x in enumerate((-0.95, -0.55, 0.05, 0.50)):
            sec = sec_at(TOY, x)
            parts.append(star(f"Star{s}{i}", (x, s * (sec[3] / 2 + 0.006), sec[2] + (0.04 if i % 2 else -0.04)), 0.05 if i % 2 else 0.035, (1, 0, 0), (0, 0, 1), "Chrome"))
    for i, x in enumerate((-1.0, 0.78)):
        parts.append(star(f"TopStar{i}", (x, 0, top_z(TOY, x) + 0.006), 0.04, (1, 0, 0), (0, 1, 0), "Chrome"))
    parts.append(joint("Orb", (1.10, 0, 0.95), 0.10, "Glow"))
    ring = torus("OrbRing", 0.105, 0.02, (1.10, 0, 0.95), "Chrome", seg=32, ring=6); ring.rotation_euler = (0, 0, math.pi / 2); parts.append(ring)
    for s in (-1, 1):
        parts.append(limb(f"OrbClaw{s}", (0.98, s * 0.06, 1.00), (1.12, s * 0.09, 1.06), 0.014, 0.01, "Chrome", n=6))
    pts = [(-1.02, 0, 1.02), (-1.20, 0, 1.24), (-1.36, 0, 1.46), (-1.52, 0, 1.52), (-1.62, 0, 1.44)]
    parts.append(tube("Hat", pts, [0.20, 0.14, 0.08, 0.04, 0.012], "Navy", n=18))
    parts.append(joint("HatBall", (-1.63, 0, 1.42), 0.035, "Chrome"))
    hb = torus("HatBand", 0.18, 0.022, (0, 0, 0), "Chrome", seg=32, ring=6)
    hb.rotation_euler = (math.pi / 2, math.radians(-40), 0); hb.location = (-1.08, 0, 1.08); parts.append(hb)
    return parts, "toy:Navy"

def bike_saucer():
    """SAUCER: alien bike – glass canopy with a little alien inside, flying-saucer ring at the back."""
    parts = []
    toy_body(parts, "Mint")
    parts.append(blob("AlienHead", (0.90, 0, 1.10), 0.07, 0.07, 0.08, "AlienSkin", n=16, k=8))
    for s in (-1, 1):
        parts.append(blob(f"AlienEye{s}", (0.955, s * 0.03, 1.11), 0.015, 0.022, 0.03, "Black", n=10, k=5))
        parts.append(limb(f"Antenna{s}", (0.88, s * 0.03, 1.17), (0.84, s * 0.07, 1.38), 0.008, 0.007, "Chrome", n=6, subsurf=0))
        parts.append(joint(f"AntennaBall{s}", (0.84, s * 0.07, 1.40), 0.025, "Glow"))
    parts.append(blob("Canopy", (0.86, 0, 1.06), 0.30, 0.22, 0.20, "Bubble"))
    r = ring_z("Saucer", (-1.10, 0, 1.10), 0.38, 0.06, "Chrome"); r.scale = (1, 0.5, 1); parts.append(r)
    parts.append(cyl_z("SaucerDisc", (-1.10, 0, 1.10), 0.36, 0.05, "Mint"))
    parts.append(blob("SaucerTop", (-1.10, 0, 1.13), 0.15, 0.15, 0.07, "Pearl", n=16, k=8))
    for k in range(8):
        a = k * 2 * math.pi / 8
        parts.append(joint(f"SaucerLight{k}", (-1.10 + math.cos(a) * 0.42, math.sin(a) * 0.42, 1.10), 0.025, "Glow"))
    return parts, "toy:Dark"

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

BIKES = {"volt-mk1": bike_volt, "razor": bike_razor, "titan": bike_titan, "phantom": bike_phantom, "spark": bike_spark,
         "hornet": bike_hornet, "glacier": bike_glacier, "dragster": bike_dragster, "orbit": bike_orbit, "scrapper": bike_scrapper,
         "raptor": bike_raptor, "bamboo": bike_bamboo, "finbite": bike_finbite, "kitsune": bike_kitsune, "leaper": bike_leaper,
         "inferno": bike_inferno, "champion": bike_champion, "scarab": bike_scarab, "arcane": bike_arcane, "saucer": bike_saucer,
         "storm": bike_storm, "crimson": bike_crimson, "nightfall": bike_nightfall, "sakura": bike_sakura, "aegis": bike_aegis}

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
    # anime lead: the one main character (outfits = caps + jackets)
    "kai":     dict(suit=(0.86, 0.88, 0.92), rough=0.4, bulk=0.94, shoulder="pad", helmet="anime", back="none", hs=1.12, cx=0.30, cz=1.66,
                    bands="Teal", collar_ring="Puffer", glove="Teal", bootm="Teal", boot=1.1),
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

def head_anime(R, hs):
    """Anime lead: face with big eyes, spiky white hair, glowing visor band pushed up on the forehead."""
    c = (0.29, 0, 1.64)
    first = len(R)
    R.append(limb("NeckSkin", (0.20, 0, 1.52), (0.29, 0, 1.59), 0.05, 0.048, "Skin", n=12))
    R.append(blob("Skull", c, 0.13, 0.115, 0.13, "Skin"))
    R.append(blob("Face", (0.35, 0, 1.575), 0.09, 0.085, 0.075, "Skin"))
    R.append(joint("Nose", (0.438, 0, 1.592), 0.01, "Skin"))
    for s in (-1, 1):
        R.append(joint(f"Ear{s}", (0.28, s * 0.113, 1.615), 0.026, "Skin"))
        R.append(blob(f"EyeWhite{s}", (0.402, s * 0.05, 1.625), 0.016, 0.036, 0.044, "CapWhite", n=12, k=6, subsurf=0))
        R.append(blob(f"Iris{s}", (0.411, s * 0.05, 1.62), 0.012, 0.026, 0.036, "Iris", n=12, k=6, subsurf=0))
        R.append(blob(f"Pupil{s}", (0.418, s * 0.05, 1.617), 0.007, 0.013, 0.02, "Black", n=10, k=5, subsurf=0))
        R.append(joint(f"Shine{s}", (0.421, s * 0.04, 1.636), 0.008, "CapWhite"))
        R.append(limb(f"Brow{s}", (0.405, s * 0.025, 1.676), (0.392, s * 0.08, 1.688), 0.007, 0.006, "Hair", n=6, subsurf=0))
        R.append(limb(f"Grin{s}", (0.436, 0, 1.546), (0.428, s * 0.03, 1.552), 0.006, 0.005, "Black", n=6, subsurf=0))
    # hair: a cap over the top/back + spikes sweeping back
    R.append(blob("HairCap", (0.26, 0, 1.68), 0.13, 0.12, 0.11, "Hair"))
    spikes = []
    for e, step, ln in ((10, 40, 0.13), (35, 36, 0.16), (60, 45, 0.17), (85, 360, 0.15)):
        for a in range(0, 360, step):
            ca, sa = math.cos(math.radians(a)), math.sin(math.radians(a))
            if ca > 0.25 and e < 50:          # leave the face clear
                continue
            spikes.append((e, a, ln))
    for i, (e, a, ln) in enumerate(spikes):
        ce, se = math.cos(math.radians(e)), math.sin(math.radians(e))
        d = Vector((ce * math.cos(math.radians(a)), ce * math.sin(math.radians(a)), se))
        base = Vector((0.26, 0, 1.68)) + Vector((d.x * 0.11, d.y * 0.105, d.z * 0.095))
        tipdir = (d * 0.7 + Vector((-0.75, 0, 0.25))).normalized()
        R.append(limb(f"Spike{i}", tuple(base), tuple(base + tipdir * ln), 0.05, 0.004, "Hair", n=7, subsurf=0))
    for i, y in enumerate((-0.07, -0.02, 0.035, 0.08)):   # bangs falling over the forehead
        R.append(limb(f"Bang{i}", (0.33, y, 1.75), (0.41 + 0.01 * (i % 2), y * 1.2, 1.665), 0.035, 0.004, "Hair", n=7, subsurf=0))
    # visor band pushed up on the forehead
    band = ring_z("Band", (0.285, 0, 1.722), 0.132, 0.014, "Dark"); band.rotation_euler = (math.pi / 2, -0.3, 0); R.append(band)
    R.append(blob("Visor", (0.405, 0, 1.752), 0.022, 0.10, 0.022, "Glow", n=14, k=6))
    k, pv = 1.15, Vector((0.22, 0, 1.53))          # anime proportions: a slightly bigger head, grown from the neck
    for o in R[first:]:
        o.location = pv * (1 - k) + Vector(o.location) * k
        o.scale = (o.scale[0] * k, o.scale[1] * k, o.scale[2] * k)

NEW_HEADS = {"anime": head_anime, "knight": head_knight, "astro": head_astro, "ninja": head_ninja, "robo": head_robo, "diver": head_diver,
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
# Helmet: centre x = 0.25 + ..., centre z = 1.60, half width/height 0.14 / 0.135 (x1.1 for the "heavy" helmet).
def head_of(rid):
    o = RIDERS[rid]
    hs = o.get("hs", 1.1 if o["helmet"] == "heavy" else 1.0)
    return o.get("cx", 0.21 + HX), o.get("cz", 1.60), hs      # cx, cz, scale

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

def build_cap(cap, rid):
    cx, cz, k = head_of(rid)
    top = cz + 0.135 * k
    P = []
    if cap == "snapback":
        P.append(dome("Crown", cx, cz, k, "CapRed"))
        P.append(loft("Brim", [(cx + 0.06 * k, 0, top - 0.035 * k, 0.27 * k, 0.018), (cx + 0.16 * k, 0, top - 0.045 * k, 0.26 * k, 0.018),
                               (cx + 0.25 * k, 0, top - 0.065 * k, 0.20 * k, 0.016), (cx + 0.28 * k, 0, top - 0.072 * k, 0.08 * k, 0.012)], "CapWhite", n=16, p=4))
        P.append(joint("Button", (cx - 0.02 * k, 0, top + 0.03 * k), 0.022 * k, "CapWhite"))
        P.append(loft("Panel", [(cx - 0.14 * k, 0, top - 0.005, 0.02, 0.02), (cx + 0.06 * k, 0, top + 0.035 * k, 0.025, 0.02)], "CapWhite", n=8, p=2))
    elif cap == "beanie":
        P.append(dome("Knit", cx, cz, k, "Knit", lift=0.06, w=0.31, h=0.33, back=0.17, front=0.11))
        P.append(ring_z("Cuff", (cx - 0.03 * k, 0, cz + 0.06 * k), 0.142 * k, 0.03 * k, "KnitRib"))
        P.append(joint("Pompom", (cx - 0.03 * k, 0, top + 0.10 * k), 0.06 * k, "KnitRib"))
    elif cap == "viking":
        P.append(dome("Helm", cx, cz, k, "Steel", lift=0.05, w=0.32, h=0.28))
        P.append(ring_z("Rim", (cx - 0.03 * k, 0, cz + 0.05 * k), 0.145 * k, 0.022 * k, "Gold"))
        P.append(loft("Ridge", [(cx - 0.16 * k, 0, top - 0.02, 0.025, 0.03), (cx - 0.02 * k, 0, top + 0.04 * k, 0.035, 0.035),
                                (cx + 0.10 * k, 0, top - 0.01, 0.025, 0.03)], "Gold", n=8, p=2))
        for s in (-1, 1):
            pts = [(cx - 0.03 * k, s * 0.13 * k, cz + 0.08 * k), (cx - 0.03 * k, s * 0.22 * k, cz + 0.13 * k),
                   (cx - 0.06 * k, s * 0.27 * k, cz + 0.22 * k), (cx - 0.09 * k, s * 0.26 * k, cz + 0.31 * k)]
            rs = [0.045, 0.036, 0.024, 0.012, 0.004]
            for j in range(3):
                P.append(limb(f"Horn{s}{j}", *ext(pts[j], pts[j + 1], 0.012), rs[j] * k, rs[j + 1] * k, "Bone", n=10))
    elif cap == "crown":
        c = (cx - 0.03 * k, 0, top - 0.02 * k)
        P.append(ring_z("Band", c, 0.10 * k, 0.022 * k, "Gold"))
        for i in range(8):
            a = 2 * math.pi * i / 8
            bx, by = c[0] + math.cos(a) * 0.10 * k, math.sin(a) * 0.10 * k
            tipx, tipy = c[0] + math.cos(a) * 0.115 * k, math.sin(a) * 0.115 * k
            P.append(limb(f"Spike{i}", (bx, by, c[2]), (tipx, tipy, c[2] + 0.085 * k), 0.026 * k, 0.006, "Gold", n=8))
            P.append(joint(f"Gem{i}", (tipx, tipy, c[2] + 0.09 * k), 0.013 * k, "Gem"))
        P.append(joint("FrontGem", (c[0] + 0.12 * k, 0, c[2]), 0.022 * k, "Gem"))
    elif cap == "mohawk":
        secs = []
        for i in range(11):
            t = i / 10
            x = cx - 0.20 * k + 0.32 * k * t
            hgt = 0.04 + 0.13 * math.sin(math.pi * min(1, t * 1.1)) * (0.6 + 0.4 * abs(math.sin(t * 15)))
            secs.append((x, 0, top - 0.02 + hgt / 2, 0.045 * k, hgt * k))
        P.append(loft("Fin", secs, "Glow", n=10, p=3))
    elif cap == "tophat":
        c = (cx - 0.02 * k, 0, top)
        P.append(cyl_z("Brim", (c[0], 0, c[2] - 0.01 * k), 0.19 * k, 0.018, "Black", seg=36))
        P.append(cyl_z("Tall", (c[0], 0, c[2] + 0.13 * k), 0.105 * k, 0.26 * k, "Black", seg=32))
        P.append(cyl_z("Band", (c[0], 0, c[2] + 0.035 * k), 0.108 * k, 0.05 * k, "CapRed", seg=32))
        P.append(dome("Base", cx, cz, k, "Black", lift=0.02, w=0.29, h=0.22))
    elif cap == "cowboy":
        P.append(dome("Crown", cx, cz, k, "Leather", lift=0.07, w=0.27, h=0.30, back=0.15, front=0.11))
        P.append(loft("Brim", [(cx - 0.25 * k, 0, top - 0.02, 0.10 * k, 0.02), (cx - 0.16 * k, 0, top - 0.035, 0.44 * k, 0.02), (cx + 0.02 * k, 0, top - 0.04, 0.52 * k, 0.02),
                               (cx + 0.18 * k, 0, top - 0.035, 0.42 * k, 0.02), (cx + 0.27 * k, 0, top - 0.02, 0.10 * k, 0.02)], "Leather", n=20, p=2.0))
        for s in (-1, 1):   # curled-up brim sides
            P.append(limb(f"Curl{s}", (cx - 0.13 * k, s * 0.22 * k, top - 0.005), (cx + 0.15 * k, s * 0.22 * k, top - 0.005), 0.035 * k, 0.035 * k, "Leather", n=10))
        P.append(ring_z("Band", (cx - 0.02 * k, 0, top + 0.01), 0.128 * k, 0.018 * k, "Wood"))
        P.append(joint("Star", (cx + 0.11 * k, 0, top + 0.015), 0.022 * k, "Gold"))
    elif cap == "propeller":
        cols = ["CapRed", "Puffer", "Yellow", "Lime", "Sky", "Violet"]
        for i, m in enumerate(cols):      # six coloured gores
            a0, a1 = 2 * math.pi * i / 6, 2 * math.pi * (i + 1) / 6
            verts, faces = [(cx - 0.02 * k, 0, top + 0.03 * k)], []
            rings = 6
            for r in range(1, rings + 1):
                el = math.pi / 2 * (1 - r / rings)
                for j in range(5):
                    a = a0 + (a1 - a0) * j / 4
                    verts.append((cx - 0.02 * k + math.cos(a) * math.cos(el) * 0.155 * k, math.sin(a) * math.cos(el) * 0.155 * k, cz + 0.035 * k + math.sin(el) * 0.135 * k))
            for j in range(4):
                faces.append((0, 1 + j, 2 + j))
            for r in range(rings - 1):
                for j in range(4):
                    a = 1 + r * 5 + j; faces.append((a, a + 1, a + 6, a + 5))
            P.append(finish(new_object(f"Gore{i}", verts, faces), m, subsurf=1))
        P.append(ring_z("Rim", (cx - 0.02 * k, 0, cz + 0.035 * k), 0.155 * k, 0.018 * k, "Sky"))
        P.append(limb("Stem", (cx - 0.02 * k, 0, top + 0.02 * k), (cx - 0.02 * k, 0, top + 0.09 * k), 0.012, 0.012, "Chrome", n=6, subsurf=0))
        P.append(joint("Knob", (cx - 0.02 * k, 0, top + 0.095 * k), 0.022 * k, "CapRed"))
        for s in (-1, 1):
            P.append(loft(f"Blade{s}", [(cx - 0.02 * k - 0.03, s * 0.02, top + 0.09 * k, 0.01, 0.01), (cx - 0.02 * k, s * 0.12 * k, top + 0.09 * k, 0.05 * k, 0.012),
                                        (cx - 0.02 * k + 0.02, s * 0.22 * k, top + 0.09 * k, 0.04 * k, 0.01)], "Sky", n=8, p=3))
    elif cap == "catears":
        band = torus("Band", 0.15 * k, 0.014 * k, (0, 0, 0), "Pink", seg=40, ring=6, keep=lambda v: v[2] > -0.02)
        band.rotation_euler = (0, 0, math.pi / 2); band.location = (cx - 0.02 * k, 0, cz + 0.02 * k); P.append(band)
        for s in (-1, 1):
            base = (cx - 0.02 * k, s * 0.085 * k, top - 0.01)
            tip = (cx - 0.04 * k, s * 0.14 * k, top + 0.13 * k)
            P.append(limb(f"Ear{s}", base, tip, 0.06 * k, 0.006, "Pink", n=10, flat=0.45))
            P.append(limb(f"Inner{s}", (base[0] + 0.012, base[1] + s * 0.004, base[2] + 0.01), (tip[0] + 0.01, tip[1], tip[2] - 0.02), 0.04 * k, 0.005, "CapWhite", n=10, flat=0.3))
    elif cap == "pirate":
        P.append(dome("Crown", cx, cz, k, "Black", lift=0.06, w=0.29, h=0.28))
        c = (cx - 0.02 * k, 0, top - 0.01)
        corners = [(c[0] + 0.21 * k, 0.0), (c[0] - 0.13 * k, 0.19 * k), (c[0] - 0.13 * k, -0.19 * k)]
        for i in range(3):              # three upturned flaps: thin upright walls arching between the corners
            (ax, ay), (bx, by) = corners[i], corners[(i + 1) % 3]
            mx, my = (ax + bx) / 2, (ay + by) / 2
            A, Mid, Bp = (ax, ay, c[2] + 0.03 * k), (mx, my, c[2] + 0.09 * k), (bx, by, c[2] + 0.03 * k)
            P.append(limb(f"FlapA{i}", A, Mid, 0.035 * k, 0.07 * k, "Black", n=12, flat=0.22))
            P.append(limb(f"FlapB{i}", Mid, Bp, 0.07 * k, 0.035 * k, "Black", n=12, flat=0.22))
            P.append(limb(f"TrimA{i}", (ax, ay, c[2] + 0.045 * k), (mx, my, c[2] + 0.105 * k), 0.011, 0.011, "Gold", n=6, subsurf=0))
            P.append(limb(f"TrimB{i}", (mx, my, c[2] + 0.105 * k), (bx, by, c[2] + 0.045 * k), 0.011, 0.011, "Gold", n=6, subsurf=0))
        P.append(joint("Skull", (c[0] + 0.15 * k, 0, c[2] + 0.07 * k), 0.032 * k, "CapWhite"))
        for s in (-1, 1):
            P.append(joint(f"SkullEye{s}", (c[0] + 0.178 * k, s * 0.012 * k, c[2] + 0.075 * k), 0.009 * k, "Black"))
    o = join(P, "Cap")
    set_origin(o, HIP)
    return [o]

# ---------------------------------------------------------------- jackets (over the torso + upper arms), fitted per rider
def build_jacket(jk, rid):
    o = RIDERS[rid]; B = o["bulk"]
    w = lambda v: v * (0.85 + 0.15 * B)
    torso = [(-0.38, 0, 1.14, w(0.24) * B, 0.20), (-0.32, 0, 1.18, w(0.34) * B, 0.28), (-0.18, 0, 1.28, w(0.36) * B, 0.30),
             (-0.02, 0, 1.37, w(0.42) * B, 0.29), (0.12, 0, 1.44, w(0.44) * B, 0.25), (0.19, 0, 1.475, w(0.26) * B, 0.15)]
    puff = 1.06 if jk == "puffer" else 1.0
    shell = [(x, y, z, (ww * 1.1 + 0.03) * puff, (hh * 1.12 + 0.03) * puff) for (x, y, z, ww, hh) in torso]
    body = {"bomber": "Leather", "varsity": "Wool", "racer": "Nylon", "hoodie": "Cotton", "puffer": "Puffer",
            "tuxedo": "Satin", "hawaiian": "Teal", "punk": "Black", "windbreaker": "Violet", "samurai": "Lacquer"}[jk]
    sleeve = {"varsity": "Cream"}.get(jk, body)
    cuff = {"bomber": "Rib", "varsity": "Wool", "racer": "Black", "hoodie": "Cotton", "puffer": "Black",
            "tuxedo": "CapWhite", "hawaiian": "Teal", "punk": "Black", "windbreaker": "CapWhite", "samurai": "Black"}[jk]
    sleeves = {"hawaiian": "short", "punk": "none"}.get(jk, "long")
    jp = 4.0 if o.get("torso_p") else 2.4          # boxy riders get a boxier jacket
    P = []
    if jk == "puffer":           # quilted: a row of bulging segments
        for i in range(len(shell) - 1):
            a, b = shell[i], shell[i + 1]
            mid = tuple((a[j] + b[j]) / 2 for j in range(3)) + ((a[3] + b[3]) / 2 * 1.07, (a[4] + b[4]) / 2 * 1.07)
            P.append(loft(f"Quilt{i}", [a, mid, b], body, n=20, p=2.4))
    elif jk == "windbreaker":    # colour blocks: white at the waist, lime band, purple shoulders
        for i, m in enumerate(["CapWhite", "CapWhite", "Lime", "Violet", "Violet"]):
            P.append(loft(f"Block{i}", [shell[i], shell[i + 1]], m, n=20, p=jp, caps=(i in (0, 4))))
    else:
        P.append(loft("Body", shell, body, n=20, p=jp))
    # hem at the waist, collar at the neck
    hx, _, hz, hw, hh = shell[0]
    P.append(loft("Hem", [(hx - 0.01, 0, hz, hw * 1.02, hh * 1.02), (hx + 0.05, 0, hz + 0.03, hw * 1.04 + 0.01, hh * 1.04 + 0.01)], cuff, n=20, p=2.4))
    nx, _, nz, nw, nh = shell[-1]
    collar_mat = "Fur" if jk == "bomber" else cuff
    big = 1.35 if jk == "bomber" else 1.1
    P.append(loft("Collar", [(nx - 0.06, 0, nz - 0.03, nw * big, nh * big), (nx + 0.02, 0, nz + 0.01, nw * big * 0.95, nh * big * 0.95),
                             (nx + 0.05, 0, nz + 0.025, nw * 0.7, nh * 0.7)], collar_mat, n=20, p=2.2))
    # sleeves: upper arm + half the forearm, with a cuff
    for s in (-1, 1):
        sh, el, gr = (0.12, s * 0.21 * B, 1.42), (0.25, s * 0.29, 1.24), (0.40, s * 0.30, 1.13)
        cuff_pt = tuple(el[j] + (gr[j] - el[j]) * 0.55 for j in range(3))
        r1, r2 = (0.066 * B + 0.02) * puff, (0.056 * B + 0.018) * puff
        if sleeves == "none":        # vest: just a rounded armhole edge
            P.append(joint(f"Armhole{s}", (0.12, s * 0.205 * B, 1.43), 0.085 * B, body))
            continue
        if sleeves == "short":       # short sleeve to mid upper arm
            mid = tuple(sh[j] + (el[j] - sh[j]) * 0.6 for j in range(3))
            P.append(limb(f"Sleeve{s}", *ext(sh, mid, 0.03), r1 * 1.08, r1 * 1.05, sleeve))
            continue
        if jk == "puffer":
            P.append(limb(f"SleeveA{s}", *ext(sh, tuple((sh[j] + el[j]) / 2 for j in range(3)), 0.02), r1 * 1.12, r1 * 1.05, sleeve))
            P.append(limb(f"SleeveB{s}", *ext(tuple((sh[j] + el[j]) / 2 for j in range(3)), el, 0.02), r1 * 1.05, r2 * 1.12, sleeve))
        else:
            P.append(limb(f"Sleeve{s}", *ext(sh, el), r1, r2, sleeve))
        P.append(joint(f"ElbowS{s}", el, r2 * 1.02, sleeve))
        P.append(limb(f"SleeveLow{s}", el, cuff_pt, r2 * 0.98, r2 * 0.9, sleeve))
        d = Vector(cuff_pt) - Vector(el)
        P.append(limb(f"Cuff{s}", tuple(Vector(cuff_pt) - d.normalized() * 0.02), tuple(Vector(cuff_pt) + d.normalized() * 0.025), r2 * 0.98, r2 * 0.95, cuff))
        if jk == "varsity":
            P.append(limb(f"CuffStripe{s}", tuple(Vector(cuff_pt) - d.normalized() * 0.05), tuple(Vector(cuff_pt) - d.normalized() * 0.035), r2 * 0.96, r2 * 0.96, "Cream"))
        if jk == "samurai":          # sode: stacked shoulder plates hanging over the upper arm
            for i in range(3):
                z0 = 1.48 - i * 0.07
                P.append(loft(f"Sode{s}{i}", [(0.04 + i * 0.02, s * (0.25 * B + i * 0.015), z0, 0.04, 0.16), (0.22 + i * 0.02, s * (0.28 * B + i * 0.015), z0 - 0.04, 0.04, 0.17)],
                              "Lacquer" if i % 2 == 0 else "Black", n=10, p=4))
                P.append(limb(f"SodeLace{s}{i}", (0.06 + i * 0.02, s * (0.27 * B + i * 0.015), z0 - 0.07), (0.20 + i * 0.02, s * (0.30 * B + i * 0.015), z0 - 0.11), 0.008, 0.008, "Gold", n=6, subsurf=0))
        if jk == "racer":
            P.append(limb(f"ArmStripe{s}", (sh[0] + 0.01, s * (abs(sh[1]) + r1 * 0.85), sh[2] + 0.01), (el[0], s * (abs(el[1]) + r2 * 0.85), el[2] + 0.01), 0.014, 0.014, "Glow", n=8))
            P.append(limb(f"Shoulder{s}", (0.06, s * 0.17 * B, 1.47), (0.16, s * 0.22 * B, 1.44), 0.075 * B, 0.07 * B, "Black"))
    # back details (the back is +Z: the rider leans forward)
    def back_z(x):      # top surface of the shell at x
        for i in range(len(shell) - 1):
            a, b = shell[i], shell[i + 1]
            if a[0] <= x <= b[0]:
                t = (x - a[0]) / (b[0] - a[0]); return a[2] + (b[2] - a[2]) * t + ((a[4] + (b[4] - a[4]) * t) / 2)
        return shell[-1][2]
    if jk == "racer":
        for s in (-1, 1):
            P.append(loft(f"BackStripe{s}", [(x, s * 0.07 * B, back_z(x) - 0.006, 0.035, 0.02) for x in (-0.32, -0.18, -0.02, 0.12)], "Glow", n=8, p=2))
        P.append(loft("BackPanel", [(x, 0, back_z(x) - 0.01, 0.06 * B, 0.025) for x in (-0.30, -0.18, -0.02, 0.10)], "Black", n=8, p=3))
    if jk == "varsity":   # big letter patch: a chevron on the back
        z = back_z(-0.10)
        P.append(loft("PatchL", [(-0.20, -0.07, back_z(-0.20) - 0.012, 0.035, 0.03), (-0.02, 0.0, back_z(-0.02) - 0.012, 0.04, 0.03)], "Cream", n=8, p=3))
        P.append(loft("PatchR", [(-0.20, 0.07, back_z(-0.20) - 0.012, 0.035, 0.03), (-0.02, 0.0, back_z(-0.02) - 0.012, 0.04, 0.03)], "Cream", n=8, p=3))
    def surf(x, ang, lift=0.0):  # a point on the jacket surface at x, angle around the body (0 = side, 90 = back) + its normal
        for i in range(len(shell) - 1):
            a, b = shell[i], shell[i + 1]
            if a[0] <= x <= b[0]:
                t = (x - a[0]) / (b[0] - a[0]); zc = a[2] + (b[2] - a[2]) * t; ww = a[3] + (b[3] - a[3]) * t; hh = a[4] + (b[4] - a[4]) * t
                cy, cz = superellipse(math.radians(ang), jp)
                n = Vector((0, cy * hh, cz * ww)).normalized()
                return Vector((x, cy * ww / 2, zc + cz * hh / 2)) + n * lift, n
        return Vector((x, 0, shell[-1][2])), Vector((0, 0, 1))
    if jk == "tuxedo":           # coat tails, white shirt collar, red bow tie under the chin
        for s in (-1, 1):
            P.append(loft(f"CoatTail{s}", [(-0.34, s * 0.07, back_z(-0.34) - 0.03, 0.12, 0.03), (-0.52, s * 0.08, back_z(-0.36) - 0.06, 0.12, 0.025), (-0.70, s * 0.09, back_z(-0.36) - 0.12, 0.09, 0.02)], "Satin", n=10, p=3))
        p0 = (0.25, 0, 1.40)
        for s in (-1, 1):
            P.append(limb(f"Bow{s}", p0, (p0[0] - 0.01, s * 0.06, p0[2] - 0.01), 0.012, 0.03, "CapRed", n=10, flat=0.6))
        P.append(joint("Knot", p0, 0.018, "CapRed"))
        for s in (-1, 1):
            pt, n = surf(0.0, 90 + s * 35, 0.004)
            P.append(loft(f"Lapel{s}", [(0.0, pt.y, pt.z, 0.05, 0.012), (0.16, pt.y * 0.6, pt.z - 0.02, 0.04, 0.012)], "Black", n=8, p=3))
    if jk == "hawaiian":         # big hibiscus flowers all over
        spots = [(-0.30, 70, "Pink"), (-0.26, 120, "Yellow"), (-0.14, 95, "Yellow"), (-0.10, 40, "Pink"), (-0.08, 150, "Pink"),
                 (0.02, 80, "Pink"), (0.04, 125, "Yellow"), (0.10, 20, "Yellow"), (0.10, 165, "Yellow"), (-0.22, 10, "Pink"), (-0.22, 175, "Yellow"), (0.12, 100, "Pink")]
        for i, (x, ang, m) in enumerate(spots):
            pt, n = surf(x, ang, 0.002)
            P.append(limb(f"Flower{i}", tuple(pt - n * 0.004), tuple(pt + n * 0.01), 0.045, 0.045, m, n=10))
            P.append(limb(f"FlowerC{i}", tuple(pt + n * 0.004), tuple(pt + n * 0.016), 0.014, 0.014, "Yellow" if m == "Pink" else "CapRed", n=8, subsurf=0))
    if jk == "punk":             # silver spikes on the shoulders and back, a chain at the hip
        for i, (x, ang) in enumerate([(0.10, 20), (0.10, 160), (0.04, 35), (0.04, 145), (-0.04, 60), (-0.04, 120), (-0.14, 75), (-0.14, 105), (-0.24, 90), (0.0, 90)]):
            pt, n = surf(x, ang, 0.0)
            P.append(limb(f"Spike{i}", tuple(pt - n * 0.005), tuple(pt + n * 0.07), 0.022, 0.003, "Chrome", n=8))
        for i in range(6):
            t = i / 5; a = -0.36 + 0.24 * t
            pt, n = surf(max(-0.375, a), 5, 0.01)
            ring = torus(f"Chain{i}", 0.018, 0.005, (0, 0, 0), "Chrome", seg=12, ring=4, subsurf=0)
            ring.rotation_euler = (0, 0.6 * (i % 2), 0); ring.location = (pt.x, pt.y + 0.01, pt.z - 0.06 * math.sin(math.pi * t)); P.append(ring)
            ring2 = ring.copy(); ring2.data = ring.data.copy(); scene.collection.objects.link(ring2); ring2.location = (pt.x, -pt.y - 0.01, pt.z - 0.06 * math.sin(math.pi * t)); P.append(ring2)
    if jk == "windbreaker":      # hood collar
        z0 = back_z(0.10)
        P.append(loft("Hood", [(-0.02, 0, z0 - 0.02, 0.10, 0.04), (0.04, 0, z0 + 0.02, 0.30 * B, 0.10), (0.13, 0, z0 + 0.05, 0.32 * B, 0.12),
                               (0.20, 0, z0 + 0.04, 0.26 * B, 0.09), (0.23, 0, z0 + 0.02, 0.12, 0.04)], "Violet", n=20, p=2.4))
    if jk == "samurai":          # lamellar rows + gold cords on the back
        for i, x in enumerate((-0.30, -0.20, -0.10, 0.0, 0.10)):
            a = next(j for j in range(len(shell) - 1) if shell[j][0] <= x <= shell[j + 1][0])
            sa, sb = shell[a], shell[a + 1]; t = (x - sa[0]) / (sb[0] - sa[0])
            sec = tuple(sa[j] + (sb[j] - sa[j]) * t for j in range(5))
            P.append(loft(f"Row{i}", [(x - 0.012, 0, sec[2], sec[3] * 1.04, sec[4] * 1.05), (x + 0.012, 0, sec[2], sec[3] * 1.04, sec[4] * 1.05)], "Black", n=20, p=jp, subsurf=0))
        P.append(ring_z("Knot", (0.0, 0, back_z(0.0) + 0.01), 0.04, 0.012, "Gold"))
        for s in (-1, 1):
            P.append(limb(f"Cord{s}", (0.0, s * 0.03, back_z(0.0) + 0.005), (-0.18, s * 0.10, back_z(-0.18) + 0.005), 0.009, 0.009, "Gold", n=6, subsurf=0))
    if jk == "bomber":
        P.append(loft("Zip", [(x, 0, back_z(x) - 0.004, 0.012, 0.012) for x in (-0.34, -0.18, -0.02, 0.12)], "Chrome", n=6, p=2, subsurf=0))
    if jk == "hoodie":   # hood bunched behind the neck + drawstrings
        z0 = back_z(0.10)
        P.append(loft("Hood", [(-0.02, 0, z0 - 0.02, 0.10, 0.04), (0.04, 0, z0 + 0.02, 0.30 * B, 0.10), (0.13, 0, z0 + 0.05, 0.32 * B, 0.12),
                               (0.20, 0, z0 + 0.04, 0.26 * B, 0.09), (0.23, 0, z0 + 0.02, 0.12, 0.04)], "Cotton", n=20, p=2.4))
        for s in (-1, 1):
            P.append(limb(f"String{s}", (0.24, s * 0.05, 1.47), (0.30, s * 0.06, 1.33), 0.008, 0.008, "Nylon", n=6, subsurf=0))
    o = join(P, "Jacket")
    set_origin(o, HIP)
    return [o]

CAPS = ["snapback", "beanie", "viking", "crown", "mohawk", "tophat", "cowboy", "propeller", "catears", "pirate"]
JACKETS = ["bomber", "varsity", "racer", "hoodie", "puffer", "tuxedo", "hawaiian", "punk", "windbreaker", "samurai"]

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

# "fit:<rider>" tokens rebuild every cap + jacket, but only fitted to those riders (e.g. after adding new riders)
FIT = [t[4:] for t in ONLY if t.startswith("fit:")]
def wanted(kind, iid):
    if FIT and kind in ("cap", "jacket") and not any(t.startswith(("cap:", "jacket:")) for t in ONLY):
        return True
    return not ONLY or f"{kind}:{iid}" in ONLY

# reference bike that riders are shown on in their thumbnails (not exported)
ref = None

for bid in BIKES:
    if not wanted("bike", bid):
        continue
    objs = build_bike(bid)
    export(objs, os.path.join(MODELS, "bikes", bid + ".glb"), "bike:" + bid)
    long_view = ((3.9, -4.3, 1.85), (-0.2, 0, 0.8))
    bview = {"dragster": ((4.3, -4.7, 2.0), (0.25, 0, 0.85)), "raptor": long_view, "kitsune": long_view, "arcane": long_view,
             "finbite": long_view, "inferno": long_view, "champion": long_view}.get(bid, ((3.3, -3.6, 1.55), (0, 0, 0.62)))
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

# caps + jackets: one file per (item, rider) so each fits that rider's body; thumbnails on the main character
THUMB_RIDER = "kai"
gear_jobs = [("cap", c, build_cap) for c in CAPS if wanted("cap", c)] + [("jacket", j, build_jacket) for j in JACKETS if wanted("jacket", j)]
if gear_jobs:
    if ref is None:
        ref = build_bike("storm", prefix="_Ref")
    ref_rider = build_rider(THUMB_RIDER, prefix="_RefR")
    for kind, gid, fn in gear_jobs:
        for rid in (FIT or RIDERS):
            objs = fn(gid, rid)
            export(objs, os.path.join(MODELS, kind + "s", f"{gid}--{rid}.glb"), f"{kind}:{gid}--{rid}")
            if rid == THUMB_RIDER:
                if kind == "cap":
                    thumb(os.path.join(MODELS, "thumbs", f"cap-{gid}.png"), (1.2, -1.5, 2.12), (0.24, 0, 1.73))
                else:
                    thumb(os.path.join(MODELS, "thumbs", f"jacket-{gid}.png"), (1.25, -1.75, 2.15), (0.0, 0, 1.33))
            remove(objs)

print("DONE")
