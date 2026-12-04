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
}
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

BIKES = {"volt-mk1": bike_volt, "razor": bike_razor, "titan": bike_titan, "phantom": bike_phantom, "spark": bike_spark,
         "hornet": bike_hornet, "glacier": bike_glacier, "dragster": bike_dragster, "orbit": bike_orbit, "scrapper": bike_scrapper}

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

NEW_HEADS = {"knight": head_knight, "astro": head_astro, "ninja": head_ninja, "robo": head_robo, "diver": head_diver}

def build_rider(rid, prefix=""):
    o = RIDERS[rid]; B = o["bulk"]
    set_suit(o["suit"], o.get("metal", 0.15), o.get("rough", 0.45))
    JM = o.get("joints", "Suit")          # elbow / knee joint material
    R = []
    w = lambda v: v * (0.85 + 0.15 * B)     # torso width scales a little with bulk
    R.append(loft("Torso", [(-0.40, 0, 1.13, w(0.20) * B, 0.16), (-0.32, 0, 1.18, w(0.34) * B, 0.28), (-0.18, 0, 1.28, w(0.36) * B, 0.30),
                            (-0.02, 0, 1.37, w(0.42) * B, 0.29), (0.12, 0, 1.44, w(0.44) * B, 0.25), (0.20, 0, 1.48, w(0.22) * B, 0.12)],
                  "Suit", n=20, p=o.get("torso_p", 2.4)))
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
        R.append(loft("Cape", [(0.10, 0, 1.50, 0.40 * B, 0.04), (-0.10, 0, 1.52, 0.46 * B, 0.05), (-0.40, 0, 1.42, 0.50 * B, 0.05),
                               (-0.70, 0, 1.28, 0.54 * B, 0.04), (-0.92, 0, 1.16, 0.50 * B, 0.03)], "CapRed", n=16, p=3.5))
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
        R.append(limb(f"Glove{s}", (gr[0] - 0.05, gr[1], gr[2] + 0.02), (gr[0] + 0.03, gr[1], gr[2] - 0.01), 0.052 * B, 0.046 * B, "Dark"))
        hip, knee = (HIP[0], s * 0.12, HIP[2] - 0.02), (0.10, s * 0.25, 0.94)
        ankle, toe = (-0.13, s * 0.22, 0.60), (0.04, s * 0.20, 0.56)
        R.append(limb(f"Thigh{s}", *ext(hip, knee), 0.098 * B, 0.072 * B, "Suit"))
        R.append(limb(f"Shin{s}", *ext(knee, ankle), 0.07 * B, 0.052 * B, "Suit"))
        R.append(joint(f"KneeJ{s}", knee, 0.074 * B, JM))
        R.append(limb(f"Knee{s}", (0.07, s * 0.27, 0.96), (0.14, s * 0.285, 0.91), 0.068 * B, 0.058 * B, "Accent" if rid in ("striker", "bulwark") else "Paint"))
        R.append(limb(f"LegGlow{s}", (hip[0] + 0.05, s * 0.21, hip[2] - 0.01), (knee[0] - 0.05, s * 0.325, knee[2] + 0.03), 0.011, 0.011, "Glow", n=8))
        boot = 1.25 if rid == "bulwark" else o.get("boot", 1.0)
        R.append(limb(f"Boot{s}", *ext(ankle, toe, 0.02), 0.062 * boot, 0.05 * boot, "Dark", flat=0.8))
        if rid == "spectre":
            R.append(limb(f"ShinGlow{s}", (knee[0] - 0.02, s * 0.29, knee[2] - 0.04), (ankle[0] + 0.03, s * 0.27, ankle[2] + 0.06), 0.01, 0.01, "Glow", n=6))

# ---------------------------------------------------------------- caps (worn over the helmet), fitted per rider
# Helmet: centre x = 0.25 + ..., centre z = 1.60, half width/height 0.14 / 0.135 (x1.1 for the "heavy" helmet).
def head_of(rid):
    o = RIDERS[rid]
    hs = o.get("hs", 1.1 if o["helmet"] == "heavy" else 1.0)
    return 0.21 + HX, 1.60, hs      # cx, cz, scale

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

def wanted(kind, iid):
    return not ONLY or f"{kind}:{iid}" in ONLY

# reference bike that riders are shown on in their thumbnails (not exported)
ref = None

for bid in BIKES:
    if not wanted("bike", bid):
        continue
    objs = build_bike(bid)
    export(objs, os.path.join(MODELS, "bikes", bid + ".glb"), "bike:" + bid)
    bview = {"dragster": ((4.3, -4.7, 2.0), (0.25, 0, 0.85))}.get(bid, ((3.3, -3.6, 1.55), (0, 0, 0.62)))
    thumb(os.path.join(MODELS, "thumbs", f"bike-{bid}.png"), *bview)
    remove(objs)

for rid in RIDERS:
    if not wanted("rider", rid):
        continue
    if ref is None:
        ref = build_bike("volt-mk1", prefix="_Ref")
        for o in ref:
            o.hide_render = False
    objs = build_rider(rid)
    export(objs, os.path.join(MODELS, "riders", rid + ".glb"), "rider:" + rid)
    thumb(os.path.join(MODELS, "thumbs", f"rider-{rid}.png"), (1.95, -2.35, 1.85), (0.05, 0, 1.22))
    remove(objs)

# caps + jackets: one file per (item, rider) so each fits that rider's body; thumbnails on Racer 01
gear_jobs = [("cap", c, build_cap) for c in CAPS if wanted("cap", c)] + [("jacket", j, build_jacket) for j in JACKETS if wanted("jacket", j)]
if gear_jobs:
    if ref is None:
        ref = build_bike("volt-mk1", prefix="_Ref")
    ref_rider = build_rider("racer-01", prefix="_RefR")
    for kind, gid, fn in gear_jobs:
        for rid in RIDERS:
            objs = fn(gid, rid)
            export(objs, os.path.join(MODELS, kind + "s", f"{gid}--{rid}.glb"), f"{kind}:{gid}--{rid}")
            if rid == "racer-01":
                if kind == "cap":
                    thumb(os.path.join(MODELS, "thumbs", f"cap-{gid}.png"), (1.2, -1.5, 2.12), (0.24, 0, 1.73))
                else:
                    thumb(os.path.join(MODELS, "thumbs", f"jacket-{gid}.png"), (1.25, -1.75, 2.15), (0.0, 0, 1.33))
            remove(objs)

print("DONE")
