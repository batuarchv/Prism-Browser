# The Prism logo as a clean 3D object for the app and the browser UI: the glass pyramid (current proportions and
# logo view, assets/prism-pyramid.json), a white beam entering from the lower left and a spectrum leaving upward to
# the right. Plain backgrounds, no haze, no grain: pure white for light mode, pure black for dark mode.
#   Blender -b --python-exit-code 1 -P scripts/blender/prism-logo-3d.py -- <out-dir> [--themes light,dark]
#     [--size N] [--samples N] [--zoom F]
# Writes <out-dir>/prism-3d-<theme>.png (16-bit RGB) and DONE.
import bpy, sys, math, os, json
from mathutils import Vector, Matrix

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def opt(name, default=None, cast=str):
    return cast(argv[argv.index(name) + 1]) if name in argv else default
outdir = os.path.abspath(argv[0] if argv and not argv[0].startswith('--') else 'logo-3d')
size, samples = opt('--size', 2048, int), opt('--samples', 256, int)
themes = opt('--themes', 'light,dark').split(',')
zoom = opt('--zoom', 0.60, float)
os.makedirs(outdir, exist_ok=True)

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
CAM = json.load(open(os.path.join(ROOT, 'assets', 'prism-pyramid.json')))
R, T, FOCAL, H = Matrix(CAM['rotation']), Vector(CAM['translation']), CAM['focal'], CAM['height']
CAM_LOC = -(R.transposed() @ T)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
def link(o): scene.collection.objects.link(o); return o
def aim(o, target): o.rotation_euler = (Vector(target) - o.location).to_track_quat('-Z', 'Y').to_euler()
def nodes(mat):
    mat.use_nodes = True; t = mat.node_tree
    for n in list(t.nodes):
        if n.type != 'OUTPUT_MATERIAL': t.nodes.remove(n)
    return t, t.nodes['Material Output']

# ---------- pyramid ----------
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
bev = prism.modifiers.new('Bevel', 'BEVEL'); bev.width = 0.006; bev.segments = 5; bev.limit_method = 'ANGLE'; bev.harden_normals = True
glass = bpy.data.materials.new('Glass'); t, out = nodes(glass)
b = t.nodes.new('ShaderNodeBsdfPrincipled')
b.inputs['Base Color'].default_value = (1, 1, 1, 1); b.inputs['Transmission Weight'].default_value = 1.0
b.inputs['Roughness'].default_value = 0.0; b.inputs['IOR'].default_value = 1.52
if 'Dispersion' in b.inputs: b.inputs['Dispersion'].default_value = 1.0
t.links.new(b.outputs['BSDF'], out.inputs['Surface'])
ab = t.nodes.new('ShaderNodeVolumeAbsorption'); ab.inputs['Color'].default_value = (.78, .90, .98, 1); ab.inputs['Density'].default_value = 0.35
t.links.new(ab.outputs['Volume'], out.inputs['Volume'])
mesh.materials.append(glass)

def face_point(a, b2, c, w, outward_x):
    pa, pb, pc = Vector(C[a]), Vector(C[b2]), Vector(C[c])
    n = (pb - pa).cross(pc - pa).normalized()
    if (n.x > 0) != outward_x: n = -n
    return pa * w[0] + pb * w[1] + pc * w[2], n
ENTRY, n_in = face_point('L', 'F', 'A', (.40, .40, .20), False)
EXIT, n_out = face_point('R', 'Q', 'A', (.31, .31, .38), True)

# ---------- light as soft ribbons (camera-facing strips with soft edges; they mix over the background, so they
# read the same on white and on black) ----------
def spectrum(u):   # u 0 = red .. 1 = violet, saturated sRGB-ish linear
    stops = [(0, (1, .02, .03)), (.18, (1, .32, 0)), (.34, (1, .85, 0)), (.5, (.10, .95, .15)), (.66, (0, .65, 1)),
             (.82, (.10, .15, 1)), (1, (.45, .05, 1))]
    return stops
def ribbon(name, p0, d, length, w0, w1, colors, alpha, fade_in=0.0, fade_out=1.0, strength=1.0, segs=24):
    d = d.normalized(); verts, faces, uvs = [], [], []
    for i in range(segs + 1):
        v = i / segs; p = p0 + d * (length * v)
        side = d.cross((CAM_LOC - p).normalized()).normalized()
        w = w0 + (w1 - w0) * v
        verts += [p - side * w / 2, p + side * w / 2]
        if i: faces.append((2 * i - 2, 2 * i - 1, 2 * i + 1, 2 * i))
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update()
    uv = me.uv_layers.new(name='UV')
    for loop in me.loops:
        k = loop.vertex_index; uv.data[loop.index].uv = (k % 2, (k // 2) / segs)
    o = link(bpy.data.objects.new(name, me))
    m = bpy.data.materials.new(name); t, out = nodes(m)
    tc = t.nodes.new('ShaderNodeUVMap'); sx = t.nodes.new('ShaderNodeSeparateXYZ'); t.links.new(tc.outputs['UV'], sx.inputs[0])
    # across: bell-shaped soft edge
    c1 = t.nodes.new('ShaderNodeMath'); c1.operation = 'MULTIPLY_ADD'; c1.inputs[1].default_value = 2; c1.inputs[2].default_value = -1
    t.links.new(sx.outputs['X'], c1.inputs[0])
    sq = t.nodes.new('ShaderNodeMath'); sq.operation = 'POWER'; sq.inputs[1].default_value = 2; t.links.new(c1.outputs['Value'], sq.inputs[0])
    bell = t.nodes.new('ShaderNodeMapRange'); bell.inputs['From Min'].default_value = 0; bell.inputs['From Max'].default_value = 1
    bell.inputs['To Min'].default_value = 1; bell.inputs['To Max'].default_value = 0; bell.interpolation_type = 'SMOOTHSTEP'
    t.links.new(sq.outputs['Value'], bell.inputs['Value'])
    # along: fade in / fade out
    fi = t.nodes.new('ShaderNodeMapRange'); fi.inputs['From Min'].default_value = 0; fi.inputs['From Max'].default_value = max(fade_in, 1e-4)
    fi.interpolation_type = 'SMOOTHSTEP'; t.links.new(sx.outputs['Y'], fi.inputs['Value'])
    fo = t.nodes.new('ShaderNodeMapRange'); fo.inputs['From Min'].default_value = fade_out; fo.inputs['From Max'].default_value = 1.0
    fo.inputs['To Min'].default_value = 1; fo.inputs['To Max'].default_value = 0; fo.interpolation_type = 'SMOOTHSTEP'
    t.links.new(sx.outputs['Y'], fo.inputs['Value'])
    m1 = t.nodes.new('ShaderNodeMath'); m1.operation = 'MULTIPLY'; t.links.new(bell.outputs['Result'], m1.inputs[0]); t.links.new(fi.outputs['Result'], m1.inputs[1])
    m2 = t.nodes.new('ShaderNodeMath'); m2.operation = 'MULTIPLY'; t.links.new(m1.outputs['Value'], m2.inputs[0]); t.links.new(fo.outputs['Result'], m2.inputs[1])
    m3 = t.nodes.new('ShaderNodeMath'); m3.operation = 'MULTIPLY'; m3.inputs[1].default_value = alpha; t.links.new(m2.outputs['Value'], m3.inputs[0])
    ramp = t.nodes.new('ShaderNodeValToRGB'); cr = ramp.color_ramp
    cr.elements[0].position, cr.elements[0].color = colors[0][0], (*colors[0][1], 1)
    cr.elements[1].position, cr.elements[1].color = colors[-1][0], (*colors[-1][1], 1)
    for pos, col in colors[1:-1]: cr.elements.new(pos).color = (*col, 1)
    t.links.new(sx.outputs['X'], ramp.inputs['Fac'])
    em = t.nodes.new('ShaderNodeEmission'); em.inputs['Strength'].default_value = strength; t.links.new(ramp.outputs['Color'], em.inputs['Color'])
    tr = t.nodes.new('ShaderNodeBsdfTransparent')
    mix = t.nodes.new('ShaderNodeMixShader'); t.links.new(m3.outputs['Value'], mix.inputs['Fac'])
    t.links.new(tr.outputs['BSDF'], mix.inputs[1]); t.links.new(em.outputs['Emission'], mix.inputs[2])
    t.links.new(mix.outputs['Shader'], out.inputs['Surface'])
    try: m.surface_render_method = 'BLENDED'
    except Exception: pass
    me.materials.append(m)
    o.visible_shadow = False; o.visible_diffuse = False; o.visible_glossy = True
    return o, em

d_in = Vector((1.0, -0.22, 0.30)).normalized()
d_mid = (EXIT - ENTRY).normalized()
# fan direction: the middle of the spectrum, rising to the upper right, a touch toward the camera
d_out = Vector((math.cos(math.radians(22)) * math.cos(math.radians(-10)), math.cos(math.radians(22)) * math.sin(math.radians(-10)),
                math.sin(math.radians(22))))
WHITE = [(0, (1, 1, 1)), (1, (1, 1, 1))]
beam, beam_em = ribbon('BeamIn', ENTRY - d_in * 1.15, d_in, 1.15, 0.085, 0.085, WHITE, 0.95, fade_in=0.6, fade_out=0.999)
inner, inner_em = ribbon('BeamInside', ENTRY, d_mid, (EXIT - ENTRY).length, 0.075, 0.07, WHITE, 0.55, fade_in=0.02, fade_out=0.98)
fan, fan_em = ribbon('Spectrum', EXIT, d_out, 1.05, 0.06, 0.48, spectrum(0), 0.95, fade_in=0.01, fade_out=0.35)

# small soft flares where the light meets each face
def flare(name, p, r, a):
    o, em = ribbon(name, p - Vector((0, 0, r)), Vector((0, 0, 1)), 2 * r, 2 * r, 2 * r, WHITE, a, fade_in=0.5, fade_out=0.5)
    return em
flare_in = flare('FlareIn', ENTRY, 0.07, 0.9); flare_out = flare('FlareOut', EXIT, 0.06, 0.8)

# ---------- studio ----------
only_prism = bpy.data.collections.new('OnlyPrism'); only_prism.objects.link(prism)
def area(name, loc, energy, sx, sy, color=(1, 1, 1)):
    l = bpy.data.lights.new(name, 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y = sx, sy; l.energy = energy; l.color = color
    o = link(bpy.data.objects.new(name, l)); o.location = loc; aim(o, (0, 0, .35))
    try: o.light_linking.receiver_collection = only_prism
    except Exception: pass
    return o
lights = {
    'Key': area('Key', (-2.4, -2.6, 3.4), 300, 2.6, 2.6),
    'StripL': area('StripL', (-2.6, 1.6, 1.4), 120, .3, 3.0, (.9, .95, 1)),
    'StripR': area('StripR', (2.8, 1.8, 1.2), 100, .3, 3.0, (.92, .96, 1)),
    'Top': area('Top', (0, .6, 4.2), 160, 3, 1.6),
}

world = bpy.data.worlds.new('World'); scene.world = world; world.use_nodes = True
wt = world.node_tree; wo = wt.nodes['World Output']
for n in list(wt.nodes):
    if n.type != 'OUTPUT_WORLD': wt.nodes.remove(n)
wo = next(n for n in wt.nodes if n.type == 'OUTPUT_WORLD')
# The camera sees a flat background; the glass refracts and reflects a soft studio gradient.
lp = wt.nodes.new('ShaderNodeLightPath')
co = wt.nodes.new('ShaderNodeTexCoord'); sz = wt.nodes.new('ShaderNodeSeparateXYZ'); wt.links.new(co.outputs['Generated'], sz.inputs[0])
ramp = wt.nodes.new('ShaderNodeValToRGB'); wt.links.new(sz.outputs['Z'], ramp.inputs['Fac'])
env = wt.nodes.new('ShaderNodeBackground'); wt.links.new(ramp.outputs['Color'], env.inputs['Color'])
flat = wt.nodes.new('ShaderNodeBackground')
wmix = wt.nodes.new('ShaderNodeMixShader'); wt.links.new(lp.outputs['Is Camera Ray'], wmix.inputs['Fac'])
wt.links.new(env.outputs['Background'], wmix.inputs[1]); wt.links.new(flat.outputs['Background'], wmix.inputs[2])
wt.links.new(wmix.outputs['Shader'], wo.inputs['Surface'])

def set_theme(name):
    cr = ramp.color_ramp
    while len(cr.elements) > 2: cr.elements.remove(cr.elements[1])
    if name == 'light':
        stops = [(0, (.55, .66, .76)), (.47, (.74, .84, .92)), (.53, (.93, .97, 1.0)), (1, (1, 1, 1))]
        flat.inputs['Color'].default_value = (1, 1, 1, 1); flat.inputs['Strength'].default_value = 1.0
        env.inputs['Strength'].default_value = 1.0
        beam_em.inputs['Strength'].default_value = 1.0; inner_em.inputs['Strength'].default_value = 1.0
        fan_em.inputs['Strength'].default_value = 1.0; flare_in.inputs['Strength'].default_value = 1.0; flare_out.inputs['Strength'].default_value = 1.0
        # a white beam on white needs a faint cool core to be seen at all
        for em in (beam_em, inner_em, flare_in, flare_out):
            r = em.inputs['Color'].links[0].from_node.color_ramp
            for e in r.elements: e.color = (.80, .87, .96, 1)
        energy = 1.0
    else:
        stops = [(0, (.004, .006, .010)), (.47, (.02, .03, .05)), (.53, (.10, .13, .18)), (1, (.22, .26, .32))]
        flat.inputs['Color'].default_value = (0, 0, 0, 1); flat.inputs['Strength'].default_value = 1.0
        env.inputs['Strength'].default_value = 1.0
        for em in (beam_em, inner_em, flare_in, flare_out):
            r = em.inputs['Color'].links[0].from_node.color_ramp
            for e in r.elements: e.color = (1, .98, .95, 1)
        beam_em.inputs['Strength'].default_value = 1.3; inner_em.inputs['Strength'].default_value = 1.2
        fan_em.inputs['Strength'].default_value = 0.75; flare_in.inputs['Strength'].default_value = 2.5; flare_out.inputs['Strength'].default_value = 2.0
        energy = 0.8
    cr.elements[0].position, cr.elements[0].color = stops[0][0], (*stops[0][1], 1)
    cr.elements[1].position, cr.elements[1].color = stops[-1][0], (*stops[-1][1], 1)
    for pos, col in stops[1:-1]: cr.elements.new(pos).color = (*col, 1)
    for k, o in lights.items(): o.data.energy = {'Key': 300, 'StripL': 120, 'StripR': 100, 'Top': 160}[k] * energy

# ---------- camera: the logo's own view, pulled out so the light fits ----------
cd = bpy.data.cameras.new('Logo'); cd.sensor_fit = 'HORIZONTAL'; cd.sensor_width = 36; cd.lens = FOCAL / 1024 * 36 * zoom
cd.shift_x, cd.shift_y = opt('--shift-x', 0.03, float), opt('--shift-y', 0.035, float); cd.clip_start = .05; cd.clip_end = 100
cam = link(bpy.data.objects.new('Logo', cd)); scene.camera = cam
cam.matrix_world = Matrix.Translation(CAM_LOC) @ (R.transposed() @ Matrix.Diagonal((1, -1, -1))).to_4x4()

scene.render.engine = 'CYCLES'
try:
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'NONE' if os.environ.get('PRISM_CPU') else os.environ.get('PRISM_DEVICE', 'METAL'); prefs.get_devices()
    for dv in prefs.devices: dv.use = True
    scene.cycles.device = 'CPU' if os.environ.get('PRISM_CPU') else 'GPU'
except Exception as ex: print('device', ex)
c = scene.cycles
c.samples = samples; c.use_denoising = True; c.use_adaptive_sampling = True; c.adaptive_threshold = 0.005
c.max_bounces = 32; c.transmission_bounces = 32; c.transparent_max_bounces = 32; c.glossy_bounces = 8
c.caustics_refractive = False; c.caustics_reflective = False; c.sample_clamp_indirect = 8
scene.view_settings.view_transform = 'Standard'; scene.view_settings.look = 'None'
scene.render.resolution_percentage = 100
s = scene.render.image_settings
try: s.media_type = 'IMAGE'
except Exception: pass
s.file_format = 'PNG'; s.color_depth = '16'
light_objs = [o for o in scene.objects if o.name.startswith(('BeamIn', 'BeamInside', 'Spectrum', 'FlareIn', 'FlareOut'))]
BASE_LENS = FOCAL / 1024 * 36

def show_light(on):
    for o in light_objs: o.hide_render = not on

def frame(fill, with_light):
    """Probe render, then zoom and shift the camera so the content is centred and fills `fill` of the frame."""
    show_light(with_light); set_theme('light')
    cd.lens = BASE_LENS * 0.42; cd.shift_x = cd.shift_y = 0.0
    scene.render.film_transparent = False
    scene.render.resolution_x = scene.render.resolution_y = 320; c.samples = 12; c.use_denoising = False
    s.color_mode = 'RGB'
    probe = os.path.join(outdir, '_probe.png'); scene.render.filepath = probe; bpy.ops.render.render(write_still=True)
    img = bpy.data.images.load(probe); w, h = img.size
    import numpy as np
    px = np.empty(w * h * 4, np.float32); img.pixels.foreach_get(px); px = px.reshape(h, w, 4)[::-1]   # top row first
    diff = (1 - px[..., :3]).max(-1)
    ys, xs = np.nonzero(diff > 0.05)
    x0, x1, y0, y1 = xs.min() / w, (xs.max() + 1) / w, ys.min() / h, (ys.max() + 1) / h
    bpy.data.images.remove(img)
    cu, cv, bw, bh = (x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0
    k = fill / max(bw, bh)
    cd.lens = BASE_LENS * 0.42 * k; cd.shift_x = (cu - 0.5) * k; cd.shift_y = (0.5 - cv) * k
    print('PRISM_FRAME', with_light, round(bw, 3), round(bh, 3), 'zoom', round(k, 3), flush=True)

def shoot(name, theme, with_light, transparent, res):
    show_light(with_light); set_theme(theme)
    scene.render.film_transparent = transparent; c.film_transparent_glass = transparent
    s.color_mode = 'RGBA' if transparent else 'RGB'
    scene.render.resolution_x = scene.render.resolution_y = res; c.samples = samples; c.use_denoising = True
    scene.render.filepath = os.path.join(outdir, name + '.png')
    bpy.ops.render.render(write_still=True); print('PRISM_LOGO3D', name, flush=True)

jobs = opt('--jobs', 'logo,icon').split(',')
if 'logo' in jobs:
    # centred on the pyramid itself, close in; the beam and the spectrum run out of the frame
    frame(opt('--fill', 0.60, float), False)
    for th in themes:
        shoot(f'prism-3d-{th}', th, True, False, size)
        if '--no-transparent' not in argv: shoot(f'prism-3d-{th}-transparent', th, True, True, size)
if 'icon' in jobs:
    frame(opt('--icon-fill', 0.80, float), False)
    for th in themes:
        shoot(f'prism-icon-{th}', th, False, False, opt('--icon-size', 1536, int))
        if '--no-transparent' not in argv: shoot(f'prism-icon-{th}-transparent', th, False, True, opt('--icon-size', 1536, int))
open(os.path.join(outdir, 'DONE'), 'w').write('ok\n')
