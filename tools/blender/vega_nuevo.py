"""Modelo original de Vega a partir del concepto de cuerpo completo de DOMO.

    blender -b --factory-startup -P tools/blender/vega_nuevo.py -- docs/modelos --referencia concepto.png
"""

import math
import sys
import traceback
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree


HERE = Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
arguments = sys.argv[sys.argv.index('--') + 1:]
DEST = Path(arguments[0]).resolve()
DEST.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)


def verify_glb(path, bone_count):
    try:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.gltf(filepath=str(path))
        imported = list(bpy.context.scene.objects)
        rigs = [obj for obj in imported if obj.type == 'ARMATURE']
        assert len(rigs) == 1 and len(rigs[0].data.bones) >= bone_count
        controls = {bone.custom_shape for bone in rigs[0].pose.bones if bone.custom_shape}
        meshes = [obj for obj in imported if obj.type == 'MESH' and obj not in controls]
        assert any('pómulo' in obj.name for obj in meshes)
        loose = [obj.name for obj in meshes if not (
            any(mod.type == 'ARMATURE' for mod in obj.modifiers)
            or (obj.parent in rigs and obj.parent_type == 'BONE'))]
        assert not loose, loose

        arm = next(obj for obj in meshes if 'brazo y palma L' in obj.name)
        graph = bpy.context.evaluated_depsgraph_get()
        evaluated = arm.evaluated_get(graph)
        before = [evaluated.matrix_world @ v.co for v in evaluated.data.vertices]
        elbow = rigs[0].pose.bones['Antebrazo.L']
        before_pose = elbow.matrix.copy()
        elbow.rotation_mode = 'XYZ'
        elbow.rotation_euler.x = .60
        bpy.context.view_layer.update()
        graph = bpy.context.evaluated_depsgraph_get()
        evaluated = arm.evaluated_get(graph)
        after = [evaluated.matrix_world @ v.co for v in evaluated.data.vertices]
        displacement = max((end - start).length for start, end in zip(before, after))
        assert displacement > .02, (displacement, arm.name, arm.parent_type,
                                    [group.name for group in arm.vertex_groups], elbow.matrix != before_pose)

        head_mesh = next(obj for obj in meshes if 'Rostro y cuello' in obj.name)
        ears = [obj for obj in meshes if obj.name.startswith('Oreja ')]
        assert len(ears) == 2 and all(len(obj.data.polygons) > 2000 for obj in ears)
        evaluated = head_mesh.evaluated_get(graph)
        before = [evaluated.matrix_world @ v.co for v in evaluated.data.vertices]
        before_ears = [ear.evaluated_get(graph).matrix_world @ ear.evaluated_get(graph).data.vertices[200].co
                       for ear in ears]
        head_bone = rigs[0].pose.bones['Cabeza']
        head_bone.rotation_mode = 'XYZ'
        head_bone.rotation_euler.y = .38
        bpy.context.view_layer.update()
        graph = bpy.context.evaluated_depsgraph_get()
        evaluated = head_mesh.evaluated_get(graph)
        after = [evaluated.matrix_world @ v.co for v in evaluated.data.vertices]
        head_motion = [(end-start).length for start,end in zip(before,after) if start.z > 1.76]
        collar_motion = [(end-start).length for start,end in zip(before,after) if start.z < 1.62]
        assert max(head_motion) > .02 and max(collar_motion) < .001
        after_ears = [ear.evaluated_get(graph).matrix_world @ ear.evaluated_get(graph).data.vertices[200].co
                      for ear in ears]
        assert all((end-start).length > .015 for start,end in zip(before_ears,after_ears))
        result = f'VEGA_OK: {len(meshes)} mallas, {bone_count} huesos, {path.stat().st_size} bytes'
    except Exception:
        result = traceback.format_exc()
        (DEST / '.vega-verificacion.txt').write_text(result, encoding='utf-8')
        raise
    (DEST / '.vega-verificacion.txt').write_text(result, encoding='utf-8')
    print(result, flush=True)


if '--verificar' in arguments:
    verify_glb(DEST / 'Vega-nuevo.glb', bone_count=39)
    sys.exit(0)

scene = bpy.context.scene
pi = math.pi
sin, cos, exp = math.sin, math.cos, math.exp
rng = np.random.default_rng(91)
model = bpy.data.collections.new('Vega · personaje')
scene.collection.children.link(model)
pieces = []


def smooth(a, b, x):
    t = max(0, min(1, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def gauss(x, width):
    return exp(-(x / width) ** 2)


def material(name, color, roughness, grain=0, canvas=False):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    pbr = nodes.get('Principled BSDF')
    pbr.inputs['Base Color'].default_value = (*color, 1)
    pbr.inputs['Roughness'].default_value = roughness
    if grain:
        size = 512
        u, v = np.meshgrid(np.linspace(0, 2 * pi, size), np.linspace(0, 2 * pi, size))
        mottling = .18 * np.sin(11 * u + .6 * np.sin(9 * v)) * np.cos(8 * v + u)
        mottling += .23 * np.cos(5 * u - 4 * v) * np.sin(7 * u + 6 * v)
        mottling += rng.normal(0, .26, (size, size))
        if canvas:
            mottling += .28 * np.sin(103 * u) * np.cos(121 * v) + .13 * np.cos(103 * u + 121 * v)
        rgba = np.ones((size, size, 4), np.float32)
        rgba[:, :, :3] = np.clip(np.array(color) * (1 + grain * mottling[:, :, None]), 0, 1)
        image = bpy.data.images.new(f'{name} · color', width=size, height=size, alpha=False)
        image.colorspace_settings.name = 'Non-Color'
        image.pixels.foreach_set(rgba.ravel())
        image.update()
        image.pack()
        image.colorspace_settings.name = 'sRGB'
        tex = nodes.new('ShaderNodeTexImage')
        tex.image = image
        mat.node_tree.links.new(tex.outputs['Color'], pbr.inputs['Base Color'])
    return mat


skin = material('01 · Piel bronceada', (.46, .260, .164), .66, .24)
scar = material('03 · Cicatriz curada', (.485, .242, .167), .72)
shirt = material('05 · Camiseta de carbón', (.067, .061, .056), .91, .65, True)
vest = material('06 · Lona marrón', (.197, .136, .091), .83, .67, True)
vest_edge = material('07 · Lona desgastada', (.258, .181, .115), .85, .62, True)
trousers = material('08 · Sarga verde oliva', (.123, .112, .073), .92, .73, True)
trouser_edge = material('09 · Sarga del bolsillo', (.155, .138, .087), .88, .60, True)
boot = material('10 · Cuero gastado', (.123, .076, .047), .76, .78)
sole = material('11 · Goma de la suela', (.045, .038, .032), .95, .52)
lace = material('12 · Hilo y cordones', (.221, .167, .109), .92)
stitch = material('12b · Hilo marrón de costura', (.132, .103, .072), .94)
metal = material('13 · Metal oscuro', (.121, .102, .082), .42)
metal.node_tree.nodes.get('Principled BSDF').inputs['Metallic'].default_value = .66


def mesh(name, verts, faces, mat, weights, uv=None):
    data = bpy.data.meshes.new(name)
    data.from_pydata(verts, [], faces)
    data.update()
    obj = bpy.data.objects.new(name, data)
    model.objects.link(obj)
    obj.data.materials.append(mat)
    if uv:
        layer = data.uv_layers.new(name='UVMap')
        for poly in data.polygons:
            coords = [uv[data.loops[li].vertex_index] for li in poly.loop_indices]
            split = max(u for u, v in coords) - min(u for u, v in coords) > .75
            for li, (u, v) in zip(poly.loop_indices, coords):
                layer.data[li].uv = (u + 1 if split and u < .25 else u, v)
    for polygon in data.polygons:
        polygon.use_smooth = True
    pieces.append((obj, weights))
    return obj


def primary(bone):
    return lambda point: ((bone, 1),)


def blend_weights(low, high, low_z, high_z):
    def weights(point):
        high_weight = smooth(low_z, high_z, point.z)
        return ((low, 1 - high_weight), (high, high_weight))
    return weights


def interpolate(profiles, z):
    if z <= profiles[0][0]:
        return profiles[0][1:]
    if z >= profiles[-1][0]:
        return profiles[-1][1:]
    for i, (a, *left) in enumerate(profiles[:-1]):
        b, *right = profiles[i+1]
        if a <= z <= b:
            t = (z - a) / (b - a)
            prev, nex = profiles[max(0, i-1)], profiles[min(len(profiles)-1, i+2)]
            return tuple((2*t**3-3*t*t+1)*x + (t**3-2*t*t+t)*(b-a)*(y-p)/(b-prev[0])
                         + (-2*t**3+3*t*t)*y + (t**3-t*t)*(b-a)*(n-x)/(nex[0]-a)
                         for x, y, p, n in zip(left, right, prev[1:], nex[1:]))


def shell(name, at, mat, weights, rows=40, cols=56, u0=0, u1=2*pi, wrap=True, cap=True):
    width = cols if wrap else cols + 1
    verts, faces, uv = [], [], []
    for j in range(rows + 1):
        t = j / rows
        for i in range(width):
            u = i / cols
            verts.append(at(t, u0 + (u1-u0) * u))
            uv.append((u, t))
    for j in range(rows):
        for i in range(cols):
            a, b = j*width+i, j*width+(i+1)%width
            faces.append((a, b, b+width, a+width))
    if wrap and cap:
        faces.extend((tuple(reversed(range(width))), tuple(rows*width+i for i in range(width))))
    return mesh(name, verts, faces, mat, weights, uv)


def section(profile, z, angle, ripple=None):
    x, y, radius, front, back = interpolate(profile, z)
    fold = ripple(z, angle) if ripple else 0
    sx = sin(angle)
    cy = cos(angle)
    return (x + (radius + fold)*sx, y - ((front if cy >= 0 else back) + fold)*cy, z)


def loft(name, profile, mat, weights, ripple=None, rows=44, cols=50):
    return shell(name, lambda t, a: section(profile, profile[0][0] + t*(profile[-1][0]-profile[0][0]), a,
                                              ripple), mat, weights, rows, cols)


def ellipsoid(name, center, scale, mat, weights, cols=32, rows=18, lean=0):
    def surface(t, a):
        angle = pi*(t-.5)
        return (center[0] + sin(a)*cos(angle)*scale[0] + lean*sin(angle),
                center[1] - cos(a)*cos(angle)*scale[1], center[2]+sin(angle)*scale[2])
    return shell(name, surface, mat, weights, rows, cols)


def pipe(name, path, radius, mat, weights, sides=8):
    coords = [Vector(p) for p in path]
    verts, uv, faces = [], [], []
    for i, point in enumerate(coords):
        axis = (coords[min(i+1,len(coords)-1)] - coords[max(i-1,0)]).normalized()
        ref = Vector((0, 1, 0)) if abs(axis.y) < .9 else Vector((1, 0, 0))
        side = axis.cross(ref).normalized()
        up = axis.cross(side).normalized()
        size = radius(i/(len(coords)-1)) if callable(radius) else radius
        for j in range(sides):
            angle = 2*pi*j/sides
            verts.append(point + size*(side*cos(angle) + up*sin(angle)))
            uv.append((j/sides,i/(len(coords)-1)))
    for i in range(len(coords)-1):
        for j in range(sides):
            a,b = i*sides+j,i*sides+(j+1)%sides
            faces.append((a,b,b+sides,a+sides))
    faces += [tuple(reversed(range(sides))), tuple((len(coords)-1)*sides+j for j in range(sides))]
    return mesh(name, verts, faces, mat, weights, uv)


def patch(name, support, z0, z1, a0, a1, depth, mat, weights, flap=False):
    def point(t, a):
        u = (a-a0)/(a1-a0)
        retain = max(0, sin(pi*u)*sin(pi*t))
        z = z0 + t*(z1-z0) + (.011*sin(pi*u) if flap else .007*sin(pi*u)*(1-t))
        p = Vector(support(z, a))
        return p + Vector((sin(a),-cos(a),0))*(.0024 + depth*retain**.45)
    obj = shell(name, point, mat, weights, 10, 15, a0, a1, False, False)
    mod = obj.modifiers.new('Grosor de la prenda', 'SOLIDIFY')
    mod.thickness = .002
    for t, label in ((.13,'inferior'), (.90,'superior')):
        edge = [Vector(point(t,a0+(a1-a0)*i/20)) + Vector((0,-.0015,0)) for i in range(21)]
        pipe(name + ' · costura ' + label, edge, .00115, stitch, weights, 5)
    return obj


def wave_fold(z, a, heights, amount, frequency=4):
    acc = 0
    for i, height in enumerate(heights):
        bend = z-height-.015*sin(a*2+i*.77)-.008*cos(3*a+i)
        acc += (.9 + .1*cos(frequency*a+i))*gauss(bend,.032)*sin(148*bend+i*.9)
    return amount*acc + amount*.29*(sin(5*a+4*z)+.62*cos(11*a-17*z))


chest_w = blend_weights('Abdomen', 'Pecho', 1.11, 1.43)
pelvis_w = primary('Cadera')
head_w = primary('Cabeza')
upper = [(.945,0,.007,.126,.089,.099), (1.017,0,.005,.166,.112,.108),
         (1.135,0,.004,.160,.113,.115), (1.264,0,.006,.184,.132,.126),
         (1.395,0,.010,.223,.156,.142), (1.496,0,.018,.238,.158,.140),
         (1.566,0,.017,.216,.127,.128), (1.615,0,.014,.124,.085,.091),
         (1.637,0,.008,.087,.072,.081)]


def shirt_fold(z, a):
    pecs = gauss(z-1.477,.068)*(gauss(a-.51,.35)+gauss(a+.51,.35)+gauss(a-2*pi+.51,.35))
    sternum = gauss(z-1.464,.077)*max(0,cos(a))**29
    return .022*pecs-.004*sternum + wave_fold(z,a,[1.03,1.079,1.13,1.246,1.351],.0028)


def shirt_surface(t,a):
    z = upper[0][0] + t*(upper[-1][0]-upper[0][0])
    x,y,z = section(upper,z,a,shirt_fold)
    dip = .017*max(0,cos(a))**3*smooth(1.533,1.637,z)
    return (x,y,z-dip)


shell('Camiseta sin mangas',shirt_surface,shirt,chest_w,70,64)
neckline = [Vector(shirt_surface(.998,a)) for a in (2*pi*i/64 for i in range(65))]
pipe('Camiseta · ribete del cuello',neckline,.0021,shirt,chest_w,7)


def vest_at(z, a):
    p = Vector(section(upper,z,a,shirt_fold))
    hem = .014*gauss(z-1.053,.033)
    drape = .008*gauss(z-1.29,.2)*cos(4*a) + .007*sin(13*z+6*a)*gauss(z-1.14,.18)
    return p + Vector((sin(a),-cos(a),0))*(.013 + hem + drape)


def panel_point(t, a):
    shoulder = .028*(1-cos(a))
    edge_lower = .018*gauss(a-pi,.9)
    return vest_at(1.031+edge_lower+t*(.555+shoulder-edge_lower),a)


# Abertura frontal y sisas modeladas, con bordes visibles en el GLB.
width = 91
vest_angles = [.53 + (2*pi-1.06)*i/width for i in range(width+1)]
verts = [panel_point(j/58,a) for j in range(59) for a in vest_angles]
faces = []
for j in range(58):
    for i, a in enumerate(vest_angles[:-1]):
        side = min(abs(a-pi/2),abs(a-3*pi/2))
        armhole = (side/.77)**2+((j/58-.93)/.22)**2
        if armhole > 1:
            n = j*(width+1)+i
            faces.append((n,n+1,n+width+2,n+width+1))
vest_obj = mesh('Chaleco abierto de lona · cuerpo', verts, faces, vest, chest_w,
                [(i/width,j/58) for j in range(59) for i in range(width+1)])
thick = vest_obj.modifiers.new('Espesor de lona', 'SOLIDIFY')
thick.thickness = .0045
for side in (1,-1):
    edge = [panel_point(i/48,side*.532) for i in range(49)]
    pipe(f'Chaleco · ribete de cremallera {side}',edge,.0046,vest_edge,chest_w)
    for i in range(30):
        p = Vector(panel_point(.055+i*.029,side*.514))
        p.y -= .004
        ellipsoid(f'Diente de cremallera {side}.{i:02}',p,(.0031,.0018,.0014),metal,chest_w,8,5)
    if side == 1:
        p = Vector(panel_point(.068,.46)) + Vector((0,-.012,0))
        pipe('Tirador de cremallera', [p, p+Vector((.003,-.002,-.024))],.0039,metal,chest_w)
    for bottom,top,a0,a1 in [(1.345,1.457,.64,1.22),(1.09,1.243,.66,1.32)]:
        amin,amax = sorted([a0*side,a1*side])
        patch('Chaleco · bolsillo',vest_at,bottom,top,amin,amax,.015,vest_edge,chest_w)
        patch('Chaleco · tapeta',lambda z,a: Vector(vest_at(z,a))+Vector((0,-.011,0)),
              top-.031,top+.013,amin-.02,amax+.02,.009,vest,chest_w,True)
    collar = [vest_at(1.572+sin(pi*i/21)*.059,side*(.47+i*.094)) for i in range(22)]
    pipe('Cuello del chaleco · canto',collar,.007,vest_edge,chest_w)
    a0,a1 = sorted([side*.48,side*1.23])
    patch('Cuello del chaleco · solapa',vest_at,1.477,1.577,a0,a1,.017,vest_edge,chest_w,True)

pipe('Chaleco · bastilla', [panel_point(.009,a) for a in vest_angles],.0052,vest_edge,chest_w)


hips = [(.819,0,.015,.110,.067,.063),(.865,0,.018,.153,.083,.094),
        (.943,0,.018,.159,.095,.104),(.997,0,.012,.153,.093,.093),
        (1.019,0,.009,.150,.088,.091)]
loft('Pantalón · cadera',hips,trousers,pelvis_w,
     lambda z,a:wave_fold(z,a,[.91,.976],.004),32)
belt = [(.976,0,.01,.161,.106,.106),(.982,0,.01,.162,.107,.107),
        (1.013,0,.008,.161,.103,.105),(1.018,0,.008,.159,.102,.103)]
loft('Cinturón de lona',belt,vest,pelvis_w,rows=10,cols=68)
pipe('Hebilla cuadrada', [(-.044,-.109,.985),(-.044,-.114,1.014),(.024,-.114,1.014),
                        (.024,-.114,.985),(-.044,-.109,.985)],.0047,metal,pelvis_w)
pipe('Lengüeta de hebilla',[(-.031,-.118,.999),(.020,-.118,.999)],.003,metal,pelvis_w)
for a in (-2.55,-1.50,-.70,.65,1.35,2.47,3.12):
    pipe('Presilla de cinturón',[section(belt,z,a,lambda z,a:.006) for z in (.975,.986,1.004,1.023)],.0055,
         trouser_edge,pelvis_w)


bone_data = [
    ('Cadera',(0,.015,.924),(0,.015,1.061),None),
    ('Abdomen',(0,.015,1.061),(0,.016,1.30),'Cadera'),
    ('Pecho',(0,.016,1.30),(0,.018,1.584),'Abdomen'),
    ('Cuello',(0,.018,1.584),(0,.020,1.663),'Pecho'),
    ('Cabeza',(0,.020,1.663),(0,.022,1.853),'Cuello'),
]


for side, label in ((1,'L'),(-1,'R')):
    def n(bone):
        return f'{bone}.{label}'

    thigh,shin,foot = n('Muslo'),n('Pantorrilla'),n('Pie')
    hip, knee, ankle, toe = ((side*.095,.014,.926),(side*.116,-.010,.546),
                             (side*.135,.018,.116),(side*.151,-.165,.069))
    bone_data.extend([(thigh,hip,knee,'Cadera'),(shin,knee,ankle,thigh),(foot,ankle,toe,shin)])
    leg_w = blend_weights(shin,thigh,.471,.625)
    foot_w = blend_weights(foot,shin,.146,.249)
    leg = [(.175,side*.133,.020,.048,.046,.047),(.221,side*.133,.018,.062,.053,.057),
           (.289,side*.132,.021,.064,.057,.071),(.382,side*.125,.014,.070,.061,.082),
           (.474,side*.120,.000,.075,.069,.078),(.550,side*.117,-.011,.065,.073,.070),
           (.643,side*.105,.008,.080,.075,.087),(.745,side*.099,.019,.087,.090,.098),
           (.833,side*.093,.018,.091,.096,.096),(.914,side*.086,.021,.088,.087,.088),
           (.961,side*.074,.023,.067,.068,.078)]
    def trouser_fold(z,a):
        flex = .54+.39*cos(2*a+z*18)
        return wave_fold(z,a,[.23,.272,.32,.477,.531,.595,.627,.823,.886],.006,5)*flex
    loft('Pantalón · pernera '+label,leg,trousers,leg_w,trouser_fold,80,62)
    leg_surface = lambda z,a: section(leg,z,a,trouser_fold)
    t0,t1 = sorted((side*.76,side*2.1))
    patch('Bolsillo cargo '+label,leg_surface,.616,.802,t0,t1,.025,trouser_edge,leg_w)
    patch('Tapeta bolsillo cargo '+label,lambda z,a:Vector(leg_surface(z,a))+Vector((side*.012,0,0)),
          .773,.817,t0-.07,t1+.07,.018,trousers,leg_w,True)
    seam = [Vector(leg_surface(.222+.714*i/50,side*2.0))+Vector((side*.0008,0,0)) for i in range(51)]
    pipe('Pespunte exterior '+label,seam,.00165,trouser_edge,leg_w,6)
    patch('Refuerzo cosido de rodilla '+label,leg_surface,.444,.565,-.84,.84,.004,trousers,leg_w)

    boot_top = [(.064,side*.137,.012,.068,.080,.068),(.112,side*.137,.015,.060,.070,.064),
                (.153,side*.137,.018,.055,.051,.061),(.198,side*.135,.018,.052,.049,.058),
                (.248,side*.134,.015,.054,.050,.055)]
    loft('Bota · caña '+label,boot_top,boot,foot_w,
         lambda z,a:wave_fold(z,a,[.14,.178,.205],.0036),40,42)
    foot_shape = [(.026,side*.145,-.049,.068,.127,.126),(.042,side*.145,-.048,.074,.132,.126),
                  (.073,side*.146,-.052,.072,.127,.125),(.087,side*.145,-.041,.066,.118,.118),
                  (.11,side*.137,-.035,.055,.078,.109),(.135,side*.135,-.013,.052,.052,.091),
                  (.16,side*.135,.016,.036,.039,.044)]
    loft('Bota · puntera '+label,foot_shape,boot,primary(foot),rows=37,cols=54)
    bottom = [(.008,side*.145,-.049,.075,.132,.130),(.022,side*.145,-.049,.077,.135,.133),
              (.043,side*.145,-.049,.077,.134,.128),(.047,side*.145,-.049,.071,.127,.123)]
    loft('Bota · suela '+label,bottom,sole,primary(foot),rows=13,cols=64)
    for i in range(25):
        a = 2*pi*i/25
        x,y,z = section(bottom,.022,a)
        ellipsoid('Taco de suela '+label,(x,y,.018),(.008,.011,.013),sole,primary(foot),8,5)
    for i in range(6):
        z = .105+.022*i
        y = -.107+.012*i
        x = side*.136
        for direction in (-1,1):
            ellipsoid('Ojete de cordón '+label,(x+direction*.025,y,z),(.0046,.0029,.0047),metal,foot_w,12,6)
            pipe('Cordón cruzado '+label,[(x+direction*.025,y-.004,z),
                   (x,y-.008,z+.006),(x-direction*.024,y+.006,z+.014)],.0024,lace,foot_w,6)

    clav,U,F,H = n('Clavícula'),n('Brazo'),n('Antebrazo'),n('Mano')
    shoulder,elbow,wrist,palm = ((side*.226,.013,1.570),(side*.309,.000,1.282),
                                 (side*.342,-.026,1.072),(side*.358,-.036,.981))
    bone_data.extend([(clav,(side*.055,.018,1.566),shoulder,'Pecho'),(U,shoulder,elbow,clav),
                      (F,elbow,wrist,U),(H,wrist,palm,F)])
    arm_w = blend_weights(F,U,1.212,1.338)
    wrist_w = blend_weights(H,F,1.048,1.105)
    arm = [(.974,side*.360,-.040,.033,.022,.021),(.995,side*.356,-.038,.041,.029,.024),
           (1.025,side*.351,-.034,.038,.030,.028),(1.067,side*.343,-.028,.034,.030,.032),
           (1.115,side*.338,-.024,.039,.036,.040),(1.170,side*.329,-.018,.049,.051,.049),
           (1.221,side*.320,-.012,.058,.066,.057),(1.265,side*.312,-.003,.056,.056,.054),
           (1.307,side*.301,.001,.063,.069,.064),(1.376,side*.287,.006,.080,.083,.081),
           (1.440,side*.269,.013,.084,.084,.080),(1.511,side*.246,.015,.083,.077,.078),
           (1.554,side*.227,.017,.076,.069,.067),(1.586,side*.204,.019,.056,.053,.050),
           (1.604,side*.177,.020,.030,.034,.030),(1.612,side*.155,.023,.002,.002,.002)]
    def arm_ripple(z,a):
        biceps = .015*gauss(z-1.387,.083)*max(0,cos(a+.28*side))**4
        delt = .020*gauss(z-1.526,.067)*(.62+.38*sin(a)*side)
        triceps = .013*gauss(z-1.428,.091)*max(0,-cos(a+.22*side))**2
        separation = -.005*gauss(z-1.454+.016*sin(a),.019)*max(0,side*sin(a))**2
        elbow = -.0042*gauss(z-1.281,.017)*max(0,cos(a+.48*side))**2
        forearm = .0041*gauss(z-1.185,.093)*cos(3*a-side*8*z)
        return (biceps+delt+triceps+separation+elbow+forearm)*smooth(1.05,1.13,z)*(1-smooth(1.58,1.61,z))
    def skin_weights(point, wrist_weights=wrist_w, arm_weights=arm_w, clavicle=clav, upper_arm=U):
        if point.z > 1.55:
            shoulder_weight = smooth(1.55,1.611,point.z)
            return ((clavicle,shoulder_weight),(upper_arm,1-shoulder_weight))
        return wrist_weights(point) if point.z < 1.18 else arm_weights(point)
    loft('Piel · brazo y palma '+label,arm,skin,skin_weights,arm_ripple,92,64)
    for i, (off,z, length) in enumerate([(-.022,.996,.058),(-.005,.986,.067),
                                         (.012,.988,.062),(.027,.998,.046)]):
        x = side*(.360+off*1.12)
        start = (x,-.041,z)
        joint = (x+side*.007,-.045,z-length*.54)
        end = (x+side*.003,-.063,z-length)
        digit = n(f'Dedo_{i+1}')
        tip = n(f'Dedo_{i+1}_punta')
        bone_data.extend([(digit,start,joint,H),(tip,joint,end,digit)])
        digit_w = blend_weights(tip,digit,joint[2]-.012,joint[2]+.014)
        pipe('Mano · dedo articulado '+label,[start,joint,end],
             lambda t:(.0110-i*.00069)*(1-.37*t),skin,digit_w,12)
        ellipsoid('Yema '+label,end,(.006,.007,.006),skin,primary(tip),12,8)
    thumb0 = (side*.327,-.043,1.041)
    thumb1 = (side*.304,-.059,1.011)
    thumb2 = (side*.306,-.069,.989)
    bone_data.extend([(n('Pulgar'),thumb0,thumb1,H),(n('Pulgar_punta'),thumb1,thumb2,n('Pulgar'))])
    pipe('Pulgar '+label,[thumb0,thumb1,thumb2],lambda t:.0118-.004*t,skin,
         blend_weights(n('Pulgar_punta'),n('Pulgar'),.999,1.022),12)
    ellipsoid('Yema del pulgar '+label,thumb2,(.0077,.008,.008),skin,primary(n('Pulgar_punta')),12,8)
    if side == -1:
        path = [section(arm,1.462-.099*t,-1.43+.82*t+.065*sin(13*t),arm_ripple)
                for t in (i/48 for i in range(49))]
        path = [Vector(p)+Vector((-.00044,-.00032,0)) for p in path]
        pipe('Cicatriz diagonal del bíceps',path,lambda t:.00032+.00105*sin(pi*t)**.64,scar,arm_w,8)


# Ajusta malla, relieve y albedo en el mismo espacio de proyección de la referencia.
from vega_rostro import Face

reference = '--referencia'
if reference not in arguments:
    raise SystemExit('Indica la imagen aprobada con --referencia <archivo>.')
portrait = Face(Path(arguments[arguments.index(reference)+1]),interpolate,smooth)
face_material = skin.copy()
face_material.name = 'Rostro de Vega · piel y cicatrices'
portrait.paint(face_material)

to_neck = blend_weights('Pecho','Cuello',1.577,1.633)
to_head = blend_weights('Cuello','Cabeza',1.634,1.697)


def head_weights(point):
    return to_neck(point) if point.z < 1.6335 else to_head(point)


head = shell('Rostro y cuello · sien y pómulo',portrait.surface,face_material,head_weights,144,166)
head['Cicatrices'] = 'Relieve de las cicatrices de la sien y el pómulo integrado en la malla'

ear_material = skin.copy()
ear_material.name = 'Piel de la oreja'
portrait.paint_ears(ear_material)
skin_surface = BVHTree.FromPolygons([v.co.copy() for v in head.data.vertices],
                                    [tuple(face.vertices) for face in head.data.polygons])


def skull_attachment(side,y,z):
    origin = Vector((side*.25,y,z))
    surface,_,_,_ = skin_surface.ray_cast(origin,Vector((-side,0,0)))
    if surface is None:
        raise ValueError('La posición de la oreja está fuera del contorno del cráneo.')
    return abs(surface.x)


for side, name in ((-1,'derecha'),(1,'izquierda')):
    verts,polygons,uv,outward_faces = portrait.ear(side,skull_attachment)
    ear = mesh('Oreja '+name+' · cartílago modelado',verts,polygons,ear_material,head_w)
    mapping = ear.data.uv_layers.new(name='UVMap')
    edge_use = {}
    for face in ear.data.polygons:
        offset = .5 if face.index >= outward_faces else 0
        for loop in face.loop_indices:
            u,v = uv[ear.data.loops[loop].vertex_index]
            mapping.data[loop].uv = (offset+.008+.484*u,.008+.984*v)
        for edge in face.edge_keys:
            edge_use[edge] = edge_use.get(edge,0)+1
    assert all(count == 2 for count in edge_use.values()), name


armature = bpy.data.armatures.new('Vega · esqueleto')
rig = bpy.data.objects.new('Vega · esqueleto',armature)
model.objects.link(rig)
rig.show_in_front = True
bpy.context.view_layer.objects.active = rig
rig.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
for name,head,tail,parent in bone_data:
    bone = armature.edit_bones.new(name)
    bone.head,bone.tail = head,tail
    if parent:
        bone.parent = armature.edit_bones[parent]
bpy.ops.object.mode_set(mode='OBJECT')

for obj, weights in pieces:
    obj.parent = rig
    groups = {}
    for vertex in obj.data.vertices:
        for name, weight in weights(vertex.co):
            if weight > 1e-5:
                if name not in groups:
                    groups[name] = obj.vertex_groups.new(name=name)
                groups[name].add([vertex.index],weight,'REPLACE')
    deform = obj.modifiers.new('Esqueleto de Vega','ARMATURE')
    deform.object = rig
    obj.select_set(True)

# Mantiene las piezas iguales en el GLB y en el render al hornear el grosor antes de exportar.
for obj, _ in pieces:
    bpy.context.view_layer.objects.active = obj
    for modifier in tuple(obj.modifiers):
        if modifier.type == 'SOLIDIFY':
            bpy.ops.object.modifier_apply(modifier=modifier.name)

rig['Personaje'] = 'Vega'
rig['Origen'] = 'Modelado original de DOMO a partir de su imagen de referencia'
bpy.context.view_layer.objects.active = rig
glb = DEST / 'Vega-nuevo.glb'
bpy.ops.export_scene.gltf(filepath=str(glb),export_format='GLB',use_selection=True,
                          export_animations=False,export_extras=True)


def point_at(obj, target):
    obj.rotation_euler=(Vector(target)-obj.location).to_track_quat('-Z','Y').to_euler()


def light(name, position, target, energy, size, color):
    bpy.ops.object.light_add(type='AREA', location=position)
    obj=bpy.context.object
    obj.name=name
    obj.data.energy,obj.data.shape,obj.data.size,obj.data.color=energy,'DISK',size,color
    point_at(obj,target)


bpy.ops.mesh.primitive_plane_add(size=200)
bpy.context.object.data.materials.append(material('Suelo',(.120,.094,.079),.92))
bpy.ops.object.camera_add(location=(-3.73,-5.33,1.10))
scene.camera=bpy.context.object
point_at(scene.camera,(0,0,.956))
scene.camera.data.type='ORTHO'
scene.camera.data.ortho_scale=2.22
light('Luz principal',(-3,-4,5),(0,0,1),570,4.0,(1,.84,.69))
light('Rebote',(2,-3,2.8),(0,0,1.1),160,3.2,(.78,.86,1))
light('Contraluz',(1.5,2.3,3.1),(0,0,1.2),400,3.0,(1,.78,.60))
scene.world=bpy.data.worlds.new('Estudio')
scene.world.use_nodes=True
scene.world.node_tree.nodes['Background'].inputs[0].default_value=(.18,.15,.13,1)
scene.world.node_tree.nodes['Background'].inputs[1].default_value=.47
scene.render.engine='CYCLES'
review = '--revisar-cuello' in arguments or '--revisar-cabeza' in arguments
scene.cycles.samples=16 if review else 24
scene.cycles.use_denoising=True
scene.render.resolution_x=704
scene.render.resolution_y=1024
scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'
scene.render.filepath=str(DEST/'Vega-nuevo-3D.png')
bpy.ops.render.render(write_still=True)

scene.camera.location=(-3.73,-5.33,1.762)
point_at(scene.camera,(0,0,1.752))
scene.camera.data.ortho_scale=.375
scene.render.resolution_x=680
scene.render.resolution_y=760
scene.render.filepath=str(DEST/'Vega-nuevo-rostro.png')
bpy.ops.render.render(write_still=True)

if review:
    scene.cycles.samples=10
    scene.render.resolution_percentage=82
    scene.camera.location=(-6.45,-.12,1.76)
    point_at(scene.camera,(0,0,1.743))
    scene.render.filepath=str(DEST/'.vega-cuello-perfil.png')
    bpy.ops.render.render(write_still=True)
    scene.camera.location=(-2.9,5.78,1.76)
    point_at(scene.camera,(0,0,1.743))
    scene.render.filepath=str(DEST/'.vega-cuello-nuca.png')
    bpy.ops.render.render(write_still=True)
    if '--revisar-cabeza' in arguments:
        scene.camera.location=(6.45,-.12,1.76)
        point_at(scene.camera,(0,0,1.743))
        scene.render.filepath=str(DEST/'.vega-cabeza-perfil-opuesto.png')
        bpy.ops.render.render(write_still=True)

verify_glb(glb, bone_count=len(bone_data))
