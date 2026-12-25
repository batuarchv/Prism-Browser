# Prism hero: the Prism logo as a real glass pyramid in a dark, hazy space. A white beam enters one face, a glowing
# path crosses the glass, and the light leaves the other face split into a spectrum that rises into the haze.
# The pyramid floats (no floor) unless --floor is given.
# Same pyramid proportions and logo view as scripts/blender/prism-logo.py (assets/prism-pyramid.json).
#   Blender -b --python-exit-code 1 -P scripts/blender/prism-hero.py -- <out-dir> [--preview] [--shots hero,icon]
#     [--samples N] [--scale F] [--look spectrum|azure] [--blend PATH]
# Writes <out-dir>/<shot>.exr (multilayer, uncompressed, one pass per light group: beam, spectrum, studio, glow)
# and <shot>.png (AgX). Grading (bloom, grain, vignette, light-group balance) is done afterwards by hero-grade.py.
import bpy, sys, math, os, json, random
from mathutils import Vector, Matrix

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def opt(name, default=None, cast=str):
    return cast(argv[argv.index(name) + 1]) if name in argv else default
outdir = os.path.abspath(argv[0] if argv and not argv[0].startswith('--') else 'hero')
preview = '--preview' in argv
samples = opt('--samples', 64 if preview else 512, int)
scale = opt('--scale', 0.5 if preview else 1.0, float)
shots = opt('--shots', 'hero,icon').split(',')
look = opt('--look', 'spectrum')
os.makedirs(outdir, exist_ok=True)

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
CAM = json.load(open(os.path.join(ROOT, 'assets', 'prism-pyramid.json')))
R, T, FOCAL, H = Matrix(CAM['rotation']), Vector(CAM['translation']), CAM['focal'], CAM['height']

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
vl = scene.view_layers[0]
for g in ('beam', 'spectrum', 'studio', 'glow', 'backdrop'):
    vl.lightgroups.add(name=g)

def link(o): scene.collection.objects.link(o); return o
def aim(o, target): o.rotation_euler = (Vector(target) - o.location).to_track_quat('-Z', 'Y').to_euler()

# ---------- the pyramid (base side 1, height H, sitting on the floor) ----------
C = {'L': (-.5, .5, 0), 'F': (-.5, -.5, 0), 'R': (.5, -.5, 0), 'Q': (.5, .5, 0), 'A': (0, 0, H)}
keys = list(C)
mesh = bpy.data.meshes.new('Prism')
mesh.from_pydata([Vector(C[k]) for k in keys], [], [[keys.index(k) for k in f] for f in
                 (('L', 'Q', 'R', 'F'), ('F', 'R', 'A'), ('R', 'Q', 'A'), ('Q', 'L', 'A'), ('L', 'F', 'A'))])
mesh.validate(); mesh.update()
prism = link(bpy.data.objects.new('Prism', mesh))
bpy.context.view_layer.objects.active = prism; prism.select_set(True)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT')
bev = prism.modifiers.new('Bevel', 'BEVEL'); bev.width = 0.006; bev.segments = 5; bev.limit_method = 'ANGLE'
bev.harden_normals = True
glass = bpy.data.materials.new('Glass'); glass.use_nodes = True
b = glass.node_tree.nodes['Principled BSDF']
b.inputs['Base Color'].default_value = (1, 1, 1, 1)
b.inputs['Transmission Weight'].default_value = 1.0
b.inputs['Roughness'].default_value = 0.0
b.inputs['IOR'].default_value = 1.52
if 'Dispersion' in b.inputs: b.inputs['Dispersion'].default_value = 1.2   # flint-like, exaggerated for fire
# A very faint cool body so the thick parts read as glass, not air.
ab = glass.node_tree.nodes.new('ShaderNodeVolumeAbsorption')
ab.inputs['Color'].default_value = (.80, .92, 1.0, 1); ab.inputs['Density'].default_value = 0.12
glass.node_tree.links.new(ab.outputs['Volume'], glass.node_tree.nodes['Material Output'].inputs['Volume'])
mesh.materials.append(glass)

def face_point(a, b2, c, w=(1/3, 1/3, 1/3), out=0.0):
    pa, pb, pc = Vector(C[a]), Vector(C[b2]), Vector(C[c])
    n = (pb - pa).cross(pc - pa).normalized()
    return pa * w[0] + pb * w[1] + pc * w[2] + n * out, n
# The beam enters the left face (L,F,A) and leaves the right face (R,Q,A), a little below the middle.
ENTRY, n_in = face_point('L', 'F', 'A', (.40, .40, .20))
EXIT, n_out = face_point('R', 'Q', 'A', (.31, .31, .38))
if n_in.x > 0: n_in = -n_in
if n_out.x < 0: n_out = -n_out

# ---------- haze: a big box of thin, uneven fog so beams show ----------
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 1, 1)); fog = bpy.context.active_object; fog.name = 'Haze'
fog.scale = (30, 30, 14)
fm = bpy.data.materials.new('Haze'); fm.use_nodes = True; nt = fm.node_tree
nt.nodes.remove(nt.nodes['Principled BSDF'])
vol = nt.nodes.new('ShaderNodeVolumePrincipled')
vol.inputs['Color'].default_value = ((.75, .85, 1.0, 1) if look == 'azure' else (.95, .97, 1.0, 1))
vol.inputs['Anisotropy'].default_value = 0.35
noise = nt.nodes.new('ShaderNodeTexNoise'); noise.inputs['Scale'].default_value = 0.55; noise.inputs['Detail'].default_value = 4
noise.inputs['Roughness'].default_value = 0.6
mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = 0.35; mr.inputs['From Max'].default_value = 0.8
mr.inputs['To Min'].default_value = 0.01; mr.inputs['To Max'].default_value = 0.07
nt.links.new(noise.outputs['Fac'], mr.inputs['Value']); nt.links.new(mr.outputs['Result'], vol.inputs['Density'])
nt.links.new(vol.outputs['Volume'], nt.nodes['Material Output'].inputs['Volume'])
fog.data.materials.append(fm)
fog.visible_shadow = True

if '--floor' in argv:
    # ---------- floor: black, glossy, faintly uneven ----------
    bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, 0)); floor = bpy.context.active_object; floor.name = 'Floor'
    flm = bpy.data.materials.new('Floor'); flm.use_nodes = True; fnt = flm.node_tree; fb = fnt.nodes['Principled BSDF']
    fb.inputs['Base Color'].default_value = (.012, .013, .016, 1)
    fb.inputs['Roughness'].default_value = 0.16
    fn = fnt.nodes.new('ShaderNodeTexNoise'); fn.inputs['Scale'].default_value = 1.6; fn.inputs['Detail'].default_value = 6
    fr = fnt.nodes.new('ShaderNodeMapRange'); fr.inputs['To Min'].default_value = 0.10; fr.inputs['To Max'].default_value = 0.22
    fnt.links.new(fn.outputs['Fac'], fr.inputs['Value']); fnt.links.new(fr.outputs['Result'], fb.inputs['Roughness'])
    floor.data.materials.append(flm)

# ---------- world: almost black, a hint of deep blue ----------
world = bpy.data.worlds.new('Night'); scene.world = world; world.use_nodes = True
world.node_tree.nodes['Background'].inputs['Color'].default_value = ((.002, .006, .018, 1) if look == 'azure' else (.0015, .002, .004, 1))
world.lightgroup = 'studio'

# ---------- the white beam coming in from the upper left, behind ----------
d_in = Vector((1.0, -0.22, 0.30)).normalized()   # from the lower left, rising
def spot(name, loc, target, energy, color, size_deg, blend=0.25, radius=0.0, group='beam'):
    l = bpy.data.lights.new(name, 'SPOT'); l.energy = energy; l.color = color
    l.spot_size = math.radians(size_deg); l.spot_blend = blend; l.shadow_soft_size = radius
    o = link(bpy.data.objects.new(name, l)); o.location = loc; aim(o, target); o.lightgroup = group; return o
start = ENTRY - d_in * 9.0
spot('BeamIn', start, ENTRY, 8.0e6, (1.0, .985, .96) if look == 'spectrum' else (.85, .93, 1.0), 0.9, 0.35, 0.01)

# The light travelling inside the glass: a soft volumetric glow from entry to exit (dense core, smoky falloff),
# plus soft glows where the beam meets each face. Seen through the glass, its dispersion adds the colour fringes.
def glow_volume(mat_name, strength, color, radial_scale):
    m = bpy.data.materials.new(mat_name); m.use_nodes = True; t = m.node_tree; t.nodes.remove(t.nodes['Principled BSDF'])
    tc = t.nodes.new('ShaderNodeTexCoord'); sx = t.nodes.new('ShaderNodeSeparateXYZ'); t.links.new(tc.outputs['Object'], sx.inputs[0])
    cx = t.nodes.new('ShaderNodeCombineXYZ'); t.links.new(sx.outputs['X'], cx.inputs['X']); t.links.new(sx.outputs['Y'], cx.inputs['Y'])
    if radial_scale[2]: t.links.new(sx.outputs['Z'], cx.inputs['Z'])
    ln = t.nodes.new('ShaderNodeVectorMath'); ln.operation = 'LENGTH'; t.links.new(cx.outputs['Vector'], ln.inputs[0])
    fall = t.nodes.new('ShaderNodeMapRange'); fall.inputs['From Min'].default_value = 0; fall.inputs['From Max'].default_value = 1
    fall.inputs['To Min'].default_value = 1; fall.inputs['To Max'].default_value = 0; fall.interpolation_type = 'SMOOTHERSTEP'
    t.links.new(ln.outputs['Value'], fall.inputs['Value'])
    pw = t.nodes.new('ShaderNodeMath'); pw.operation = 'POWER'; pw.inputs[1].default_value = 3.0; t.links.new(fall.outputs['Result'], pw.inputs[0])
    mul = t.nodes.new('ShaderNodeMath'); mul.operation = 'MULTIPLY'; mul.inputs[1].default_value = strength; t.links.new(pw.outputs['Value'], mul.inputs[0])
    ev = t.nodes.new('ShaderNodeVolumePrincipled'); ev.inputs['Density'].default_value = 0.0
    ev.inputs['Emission Color'].default_value = (*color, 1); t.links.new(mul.outputs['Value'], ev.inputs['Emission Strength'])
    t.links.new(ev.outputs['Volume'], t.nodes['Material Output'].inputs['Volume'])
    return m
path = EXIT - ENTRY
bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=1, depth=path.length * 0.96, location=(ENTRY + EXIT) / 2)
fil = bpy.context.active_object; fil.name = 'InnerBeam'
fil.rotation_euler = path.to_track_quat('Z', 'Y').to_euler(); fil.scale = (0.085, 0.085, 1)
fil.data.materials.append(glow_volume('InnerBeam', 28, (1, .97, .94), (1, 1, 0))); fil.lightgroup = 'glow'
fil.visible_shadow = False
for name, p, s_ in (('HitIn', ENTRY, 0.10), ('HitOut', EXIT, 0.08)):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=1, location=p); hs = bpy.context.active_object; hs.name = name; hs.scale = (s_,) * 3
    hs.data.materials.append(glow_volume(name, 90, (1, .96, .92), (1, 1, 1))); hs.lightgroup = 'glow'; hs.visible_shadow = False

# The glass holds a little scattered light: a slightly smaller pyramid of faint blue-white emission.
ih = link(bpy.data.objects.new('InnerHaze', mesh.copy())); ih.data.materials.clear()
ih.scale = (.93, .93, .93); ih.location = (0, 0, H * .025)
ihm = bpy.data.materials.new('InnerHaze'); ihm.use_nodes = True; it = ihm.node_tree; it.nodes.remove(it.nodes['Principled BSDF'])
iv = it.nodes.new('ShaderNodeVolumePrincipled'); iv.inputs['Density'].default_value = 0.0
iv.inputs['Emission Color'].default_value = (.70, .85, 1.0, 1); iv.inputs['Emission Strength'].default_value = 0.3
it.links.new(iv.outputs['Volume'], it.nodes['Material Output'].inputs['Volume'])
ih.data.materials.append(ihm); ih.lightgroup = 'glow'; ih.visible_shadow = False

# A deep blue glow far behind, like light beyond a window: the glass refracts it, so the pyramid reads as lit glass.
_cam = -(R.transposed() @ T); _p = Vector((0, 0, H * .45)); _bc = _cam + (_p - _cam) * ((9 - _cam.y) / (_p.y - _cam.y))
bpy.ops.mesh.primitive_plane_add(size=1, location=_bc); bd = bpy.context.active_object; bd.name = 'Backdrop'
bd.scale = (70, 40, 1); bd.rotation_euler = (math.radians(90), 0, 0)
bm_ = bpy.data.materials.new('Backdrop'); bm_.use_nodes = True; bt = bm_.node_tree; bt.nodes.remove(bt.nodes['Principled BSDF'])
btc = bt.nodes.new('ShaderNodeTexCoord'); bmap = bt.nodes.new('ShaderNodeMapping'); bmap.inputs['Scale'].default_value = (3.2, 5.6, 1)
bt.links.new(btc.outputs['Object'], bmap.inputs['Vector'])
bg = bt.nodes.new('ShaderNodeTexGradient'); bg.gradient_type = 'SPHERICAL'; bt.links.new(bmap.outputs['Vector'], bg.inputs['Vector'])
bp = bt.nodes.new('ShaderNodeMath'); bp.operation = 'POWER'; bp.inputs[1].default_value = 2.2; bt.links.new(bg.outputs['Fac'], bp.inputs[0])
be = bt.nodes.new('ShaderNodeEmission'); be.inputs['Color'].default_value = (.06, .22, 1.0, 1) if look != 'mono' else (.6, .7, 1, 1)
bms = bt.nodes.new('ShaderNodeMath'); bms.operation = 'MULTIPLY'; bms.inputs[1].default_value = 2.5
bt.links.new(bp.outputs['Value'], bms.inputs[0]); bt.links.new(bms.outputs['Value'], be.inputs['Strength'])
bt.links.new(be.outputs['Emission'], bt.nodes['Material Output'].inputs['Surface'])
bd.data.materials.append(bm_); bd.lightgroup = 'backdrop'; bd.visible_shadow = False
bd.visible_volume_scatter = False

# ---------- the spectrum fanning out of the right face, falling onto the floor ----------
def wavelength_rgb(nm):   # approximate visible spectrum, linear-ish, saturated
    if nm < 440: r, g, bb = (440 - nm) / 60, 0, 1
    elif nm < 490: r, g, bb = 0, (nm - 440) / 50, 1
    elif nm < 510: r, g, bb = 0, 1, (510 - nm) / 20
    elif nm < 580: r, g, bb = (nm - 510) / 70, 1, 0
    elif nm < 645: r, g, bb = 1, (645 - nm) / 65, 0
    else: r, g, bb = 1, 0, 0
    f = .35 + .65 * (nm - 380) / 40 if nm < 420 else (.35 + .65 * (700 - nm) / 50 if nm > 650 else 1)
    return tuple((max(0, c) * f) ** 2.2 for c in (r, g, bb))
N = 24
src = EXIT + n_out * 0.02
az0 = math.radians(-10)
for i in range(N):
    t = i / (N - 1)
    nm = 680 - t * 280                      # red lowest, violet highest: the fan opens upward
    el = math.radians(9.0 + t * 26.0)
    az = az0 + math.radians(-4 + 8 * t)
    d = Vector((math.cos(el) * math.cos(az), math.cos(el) * math.sin(az), math.sin(el)))
    spot(f'Spectrum{i:02d}', src, src + d, 1.0e5, wavelength_rgb(nm), 3.6, 0.7, 0.0, 'spectrum')

# ---------- studio: soft strips the glass reflects, so its edges and faces read ----------
only_prism = bpy.data.collections.new('OnlyPrism'); only_prism.objects.link(prism)
def area(name, loc, target, energy, sx, sy, color=(1, 1, 1)):
    l = bpy.data.lights.new(name, 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y = sx, sy; l.energy = energy; l.color = color
    o = link(bpy.data.objects.new(name, l)); o.location = loc; aim(o, target); o.lightgroup = 'studio'
    o.visible_volume_scatter = False; o.visible_diffuse = False
    try: o.light_linking.receiver_collection = only_prism
    except Exception as ex: print('light linking', ex)
    return o
area('StripLeft', (-2.6, 1.6, 1.6), (0, 0, .4), 70, .25, 3.0, (.85, .92, 1))
area('StripRight', (2.8, 1.8, 1.4), (0, 0, .4), 55, .25, 3.0, (.9, .95, 1))
area('Top', (0, .8, 4.2), (0, 0, .4), 90, 2.5, 1.2, (.92, .96, 1))
area('Back', (0, 4.5, 1.6), (0, 0, .4), 30, 5, 2.5, (.7, .82, 1))

# ---------- cameras ----------
cam_loc = -(R.transposed() @ T)
cam_rot = (R.transposed() @ Matrix.Diagonal((1, -1, -1))).to_4x4()
def camera(name, lens, shift_x=0.0, shift_y=0.0, back=0.0, fstop=5.6):
    cd = bpy.data.cameras.new(name); cd.sensor_fit = 'HORIZONTAL'; cd.sensor_width = 36; cd.lens = lens
    cd.shift_x, cd.shift_y = shift_x, shift_y; cd.clip_start = .05; cd.clip_end = 200
    o = link(bpy.data.objects.new(name, cd))
    fwd = Vector((R[2][0], R[2][1], R[2][2]))
    o.matrix_world = Matrix.Translation(cam_loc - fwd * back) @ cam_rot
    cd.dof.use_dof = True; cd.dof.focus_distance = (cam_loc - fwd * back - Vector((0, 0, H * .4))).length; cd.dof.aperture_fstop = fstop
    return o
SHOTS = {
    # 16:9 wallpaper: the logo's own view, pulled back, pyramid a little left of centre so the spectrum has room.
    'hero': (camera('Hero', 40, shift_x=0.10, shift_y=0.02, back=1.5, fstop=4.0), 3840, 2160),
    # Square: the exact logo framing (as the app icon draws it), the beams crossing the frame.
    # App icon art (full bleed; the macOS squircle mask is applied afterwards): pyramid centred, a little low, so
    # the beam crosses in from the left and the spectrum rises to the upper right.
    'icon': (camera('Icon', FOCAL / 1024 * 36 * 0.70, shift_x=0.02, shift_y=0.06, fstop=8.0), 2048, 2048),
}

# ---------- render ----------
scene.render.engine = 'CYCLES'
try:
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'NONE' if os.environ.get('PRISM_CPU') else os.environ.get('PRISM_DEVICE', 'METAL'); prefs.get_devices()
    for dv in prefs.devices: dv.use = True
    scene.cycles.device = 'CPU' if os.environ.get('PRISM_CPU') else 'GPU'
except Exception as ex: print('device', ex)
c = scene.cycles
c.samples = samples; c.use_denoising = True; c.use_adaptive_sampling = True; c.adaptive_threshold = 0.01
c.max_bounces = 32; c.transmission_bounces = 32; c.glossy_bounces = 8; c.diffuse_bounces = 3; c.volume_bounces = 1
c.transparent_max_bounces = 16; c.caustics_refractive = False; c.caustics_reflective = False; c.blur_glossy = 0.5
c.sample_clamp_indirect = 6.0
for attr, v in (('volume_step_rate', 1.0), ('volume_max_steps', 512)):
    try: setattr(c, attr, v)
    except Exception: pass
scene.render.film_transparent = False
try:
    scene.view_settings.view_transform = 'AgX'
    for lk in ('AgX - Punchy', 'Punchy'):
        try: scene.view_settings.look = lk; break
        except Exception: pass
except Exception: scene.view_settings.view_transform = 'Filmic'
scene.view_settings.exposure = 0.0

blend = opt('--blend')
if blend:
    scene.camera = SHOTS['hero'][0]; scene.render.resolution_x, scene.render.resolution_y = 3840, 2160
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(blend)); print('PRISM_BLEND', blend)

def set_format(kind):
    s = scene.render.image_settings
    if kind == 'exr':
        try: s.media_type = 'MULTI_LAYER_IMAGE'
        except Exception: pass
        try: s.file_format = 'OPEN_EXR_MULTILAYER'
        except Exception: s.file_format = 'OPEN_EXR'
        s.color_depth = '16'; s.exr_codec = 'NONE'
    else:
        try: s.media_type = 'IMAGE'
        except Exception: pass
        s.file_format = 'PNG'; s.color_mode = 'RGB'; s.color_depth = '16'

for name in shots:
    cam, w, h = SHOTS[name]
    scene.camera = cam
    scene.render.resolution_x, scene.render.resolution_y = int(w * scale), int(h * scale)
    scene.render.resolution_percentage = 100
    set_format('exr'); scene.render.filepath = os.path.join(outdir, name + '.exr')
    bpy.ops.render.render(write_still=True)
    set_format('png')
    bpy.data.images['Render Result'].save_render(filepath=os.path.join(outdir, name + '.png'), scene=scene)
    print('PRISM_HERO', name, flush=True)
open(os.path.join(outdir, 'DONE'), 'w').write('ok\n')
