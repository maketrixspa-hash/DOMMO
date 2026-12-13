# Carabina M4A1 de DOMO (modelo original, estilo carabina AR de uso militar genérico) para primera y tercera persona.
#   powershell -ExecutionPolicy Bypass -File tools/blender/ejecutar.ps1 tools/blender/fusil.py docs/modelos [vista.png]
#
# Las medidas se escriben en metros del grupo del arma en el juego (x derecha, y arriba, -z hacia la boca) y se
# convierten al espacio del GLB que espera client/src/render/arma.js (escala 0,35 y desplazamiento 0, 0,025, -0,059),
# así la boca, los agarres, el riel del visor y el pivote del cargador quedan donde ya los usa el juego.
# Materiales con los mismos nombres que reemplaza acabadosFusil() en arma.js. El cargador es un objeto propio
# («Cargador curvo») para la animación de recarga.
import bpy, bmesh, math, os, sys
from mathutils import Vector

ESCALA = 0.35
ORIGEN = (0.0, 0.025, -0.059)
RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
EJE_Y = 0.045  # altura del ánima (boca en el juego: 0, 0,045, -0,592)

def V(x, y, z):
    # metros del juego → unidades del GLB → ejes de Blender (Z arriba; glTF Y arriba)
    gx, gy, gz = (x - ORIGEN[0]) / ESCALA, (y - ORIGEN[1]) / ESCALA, (z - ORIGEN[2]) / ESCALA
    return Vector((gx, -gz, gy))

def S(m):
    return m / ESCALA

MATERIALES = {
    'Anodizado gris oscuro': (0.03, 0.032, 0.037, 0.72, 0.48),
    'Hendiduras': (0.007, 0.0075, 0.0086, 0.2, 0.83),
    'Acero pavonado': (0.018, 0.019, 0.022, 0.79, 0.43),
    'Bordes con roce': (0.072, 0.074, 0.078, 0.77, 0.44),
    'Polímero negro mate': (0.017, 0.018, 0.019, 0.04, 0.77),
    'Cantonera mate': (0.014, 0.015, 0.017, 0.0, 0.91),
}

def material(nombre):
    m = bpy.data.materials.get(nombre)
    if m:
        return m
    r, g, b, met, rug = MATERIALES[nombre]
    m = bpy.data.materials.new(nombre)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (r, g, b, 1)
    bsdf.inputs['Metallic'].default_value = met
    bsdf.inputs['Roughness'].default_value = rug
    return m

PIEZAS = {}  # parte → lista de objetos

def objeto(nombre, bm, mat, parte, bisel=0.0012, segmentos=2, angulo=35):
    me = bpy.data.meshes.new(nombre)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    if hasattr(me, 'use_auto_smooth'):
        me.use_auto_smooth = True
    o = bpy.data.objects.new(nombre, me)
    bpy.context.scene.collection.objects.link(o)
    me.materials.append(material(mat))
    if bisel > 0:
        b = o.modifiers.new('bisel', 'BEVEL')
        b.width = S(bisel)
        b.segments = segmentos
        b.limit_method = 'ANGLE'
        b.angle_limit = math.radians(angulo)
        b.harden_normals = True
        b.miter_outer = 'MITER_ARC'
    PIEZAS.setdefault(parte, []).append(o)
    return o

def caja(nombre, centro, tam, mat, parte, bisel=0.0012, rot_x=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    w, h, l = tam
    for v in bm.verts:
        x, y, z = v.co.x * w, v.co.z * h, -v.co.y * l  # cubo en ejes del juego
        if rot_x:
            c, s = math.cos(rot_x), math.sin(rot_x)
            y, z = y * c - z * s, y * s + z * c
        v.co = V(centro[0] + x, centro[1] + y, centro[2] + z)
    return objeto(nombre, bm, mat, parte, min(bisel, min(tam) * 0.3))

def cilindro(nombre, centro, radio, largo, mat, parte, eje='z', segs=24, bisel=0.0008, radio2=None, girar=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=radio, radius2=radio2 if radio2 is not None else radio, depth=largo)
    for v in bm.verts:
        a, b, c = v.co.x, v.co.y, v.co.z  # el cono crece a lo largo de su c
        if girar:
            cg, sg = math.cos(girar), math.sin(girar)
            a, b = a * cg - b * sg, a * sg + b * cg
        if eje == 'z':
            x, y, z = a, b, -c
        elif eje == 'x':
            x, y, z = c, b, a
        else:
            x, y, z = a, c, b
        v.co = V(centro[0] + x, centro[1] + y, centro[2] + z)
    return objeto(nombre, bm, mat, parte, min(bisel, radio * 0.3))

def perfil(nombre, puntos, ancho, mat, parte, x=0.0, bisel=0.0015, angulo=35):
    # puntos: [(z, y)] del perfil lateral en metros del juego; se extruye en x, centrado en x.
    bm = bmesh.new()
    a = [bm.verts.new(V(x - ancho / 2, y, z)) for z, y in puntos]
    b = [bm.verts.new(V(x + ancho / 2, y, z)) for z, y in puntos]
    n = len(puntos)
    bm.faces.new(a[::-1])
    bm.faces.new(b)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((a[i], a[j], b[j], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return objeto(nombre, bm, mat, parte, bisel, angulo=angulo)

def loft(nombre, secciones, mat, parte, bisel=0.0015):
    # secciones: listas de puntos (x, y, z) del juego con la misma cantidad; se cierran con tapas.
    bm = bmesh.new()
    anillos = [[bm.verts.new(V(*p)) for p in s] for s in secciones]
    k = len(secciones[0])
    for r0, r1 in zip(anillos, anillos[1:]):
        for i in range(k):
            j = (i + 1) % k
            bm.faces.new((r0[i], r0[j], r1[j], r1[i]))
    bm.faces.new(anillos[0][::-1])
    bm.faces.new(anillos[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return objeto(nombre, bm, mat, parte, bisel)

def octagono(nombre, z0, z1, radio, mat, parte, y=EJE_Y):
    return cilindro(nombre, (0, y, (z0 + z1) / 2), radio, abs(z1 - z0), mat, parte, segs=8, bisel=0.0018, girar=math.pi / 8)

# ------------------------------------------------------------------ piezas
def cajon_superior():
    P = 'Cajón superior'
    perfil('cajon_sup', [(0.088, 0.018), (0.088, 0.062), (0.08, 0.071), (-0.186, 0.071), (-0.192, 0.064), (-0.192, 0.018)], 0.034, 'Anodizado gris oscuro', P)
    # Ventana de expulsión, tapa y deflector a la derecha; asistente de cierre.
    caja('ventana', (0.0172, 0.046, -0.05), (0.0016, 0.018, 0.064), 'Hendiduras', P, bisel=0.0004)
    caja('tapa_ventana', (0.0178, 0.033, -0.05), (0.0014, 0.007, 0.068), 'Acero pavonado', P, bisel=0.0004)
    caja('deflector', (0.0205, 0.058, -0.008), (0.007, 0.016, 0.014), 'Anodizado gris oscuro', P, bisel=0.002)
    cilindro('asistente', (0.0215, 0.054, 0.03), 0.0072, 0.03, 'Anodizado gris oscuro', P)
    cilindro('asistente_boton', (0.0215, 0.054, 0.048), 0.0058, 0.008, 'Bordes con roce', P)
    # Manija de carga en T.
    caja('manija', (0, 0.066, 0.092), (0.012, 0.008, 0.014), 'Acero pavonado', P, bisel=0.0015)
    caja('manija_t', (0, 0.066, 0.101), (0.036, 0.009, 0.009), 'Acero pavonado', P, bisel=0.002)
    caja('manija_seguro', (-0.012, 0.067, 0.098), (0.012, 0.005, 0.008), 'Bordes con roce', P, bisel=0.0012)
    # Riel superior con dientes.
    R = 'Riel superior'
    caja('riel_base', (0, 0.0755, -0.052), (0.022, 0.009, 0.272), 'Anodizado gris oscuro', R, bisel=0.001)
    z = 0.078
    while z > -0.185:
        caja(f'riel_diente_{z:.3f}', (0, 0.0835, z), (0.0215, 0.0075, 0.0052), 'Acero pavonado', R, bisel=0.0009)
        z -= 0.01

def cajon_inferior():
    P = 'Cajón inferior'
    perfil('cajon_inf', [(0.1, 0.064), (0.1, 0.0), (0.09, -0.012), (0.07, -0.018), (-0.1, -0.018), (-0.106, -0.062), (-0.114, -0.072),
                         (-0.2, -0.072), (-0.206, -0.062), (-0.206, 0.006), (-0.2, 0.018), (0.088, 0.018), (0.088, 0.064)], 0.033, 'Anodizado gris oscuro', P)
    # Boca del brocal más ancha y abierta.
    caja('brocal', (0, -0.068, -0.157), (0.037, 0.01, 0.094), 'Anodizado gris oscuro', P, bisel=0.002)
    caja('brocal_hueco', (0, -0.0732, -0.157), (0.026, 0.002, 0.068), 'Hendiduras', P, bisel=0.0005)
    for z, y in ((-0.195, 0.005), (0.062, 0.004)):
        cilindro(f'pasador_{z}', (0, y, z), 0.0036, 0.038, 'Acero pavonado', P, eje='x', segs=16)
        for s in (-1, 1):
            cilindro(f'pasador_cabeza_{z}_{s}', (s * 0.0172, y, z), 0.0048, 0.0015, 'Bordes con roce', P, eje='x', segs=16)
    caja('selector', (-0.0185, 0.0, 0.035), (0.003, 0.006, 0.024), 'Acero pavonado', P, bisel=0.001)
    cilindro('selector_eje', (-0.0175, 0.0, 0.042), 0.005, 0.003, 'Acero pavonado', P, eje='x', segs=16)
    caja('retenida', (-0.018, 0.0, -0.095), (0.003, 0.018, 0.01), 'Acero pavonado', P, bisel=0.001)
    cilindro('retén_cargador', (0.0178, -0.008, -0.095), 0.0055, 0.004, 'Bordes con roce', P, eje='x', segs=16)
    caja('protector_retén', (0.0185, -0.016, -0.095), (0.003, 0.006, 0.02), 'Anodizado gris oscuro', P, bisel=0.001)

def guardamonte():
    P = 'Guardamonte y gatillo'
    perfil('guardamonte', [(-0.1, -0.018), (-0.1, -0.043), (-0.092, -0.048), (-0.01, -0.048), (-0.004, -0.04), (-0.004, -0.018),
                           (-0.011, -0.018), (-0.011, -0.036), (-0.016, -0.041), (-0.088, -0.041), (-0.093, -0.036), (-0.093, -0.018)],
           0.012, 'Acero pavonado', P, bisel=0.0012)
    perfil('gatillo', [(-0.046, -0.018), (-0.051, -0.028), (-0.05, -0.038), (-0.043, -0.036), (-0.042, -0.028), (-0.04, -0.018)],
           0.006, 'Bordes con roce', P, bisel=0.0008)

def empunadura():
    P = 'Empuñadura'
    pts = [(-0.018, -0.018), (0.032, -0.018), (0.07, -0.125), (0.066, -0.137), (0.024, -0.138), (0.019, -0.128),
           (0.012, -0.112), (0.008, -0.102), (0.006, -0.094), (0.0, -0.086), (-0.002, -0.076), (-0.006, -0.066),
           (-0.008, -0.058), (-0.012, -0.05)]
    perfil('empuñadura', pts, 0.03, 'Polímero negro mate', P, bisel=0.004, angulo=25)
    # Paneles con textura de agarre (rebajados) a cada lado.
    for s in (-1, 1):
        perfil(f'panel_{s}', [(0.016, -0.05), (0.034, -0.05), (0.06, -0.118), (0.03, -0.122), (0.02, -0.1)],
               0.0012, 'Hendiduras', P, x=s * 0.0152, bisel=0.0003)

def culata():
    P = 'Culata y cantonera'
    cilindro('tubo', (0, EJE_Y - 0.004, 0.18), 0.0145, 0.16, 'Acero pavonado', P, segs=28)
    cilindro('tuerca', (0, EJE_Y - 0.004, 0.106), 0.0172, 0.012, 'Acero pavonado', P, segs=12, bisel=0.001)
    caja('placa_trasera', (0, 0.034, 0.1015), (0.03, 0.05, 0.003), 'Acero pavonado', P, bisel=0.0012)
    pts = [(0.15, 0.062), (0.3, 0.067), (0.305, 0.06), (0.305, -0.062), (0.296, -0.07), (0.272, -0.07),
           (0.2, 0.016), (0.17, 0.024), (0.15, 0.024)]
    perfil('culata', pts, 0.044, 'Polímero negro mate', P, bisel=0.004, angulo=25)
    # Aligeramientos y apoyo de mejilla.
    for s in (-1, 1):
        perfil(f'aligeramiento_{s}', [(0.2, 0.044), (0.262, 0.047), (0.27, 0.018), (0.226, 0.018)], 0.0014, 'Hendiduras', P, x=s * 0.0222, bisel=0.0003)
        perfil(f'aligeramiento_bajo_{s}', [(0.24, -0.002), (0.285, -0.004), (0.285, -0.05)], 0.0014, 'Hendiduras', P, x=s * 0.0222, bisel=0.0003)
    perfil('mejilla', [(0.17, 0.06), (0.296, 0.067), (0.296, 0.078), (0.2, 0.074)], 0.036, 'Polímero negro mate', P, bisel=0.003)
    perfil('cantonera', [(0.304, 0.07), (0.32, 0.07), (0.322, 0.06), (0.322, -0.066), (0.318, -0.073), (0.304, -0.073)],
           0.047, 'Cantonera mate', P, bisel=0.003)
    for i in range(6):
        caja(f'estría_{i}', (0, -0.055 + i * 0.022, 0.3225), (0.04, 0.0025, 0.0015), 'Hendiduras', P, bisel=0.0004)
    caja('palanca_culata', (0, 0.022, 0.2), (0.012, 0.005, 0.04), 'Acero pavonado', P, bisel=0.0015)
    cilindro('anilla', (-0.023, 0.02, 0.285), 0.006, 0.004, 'Bordes con roce', P, eje='x', segs=16)

def guardamanos():
    P = 'Guardamanos'
    octagono('guardamanos', -0.188, -0.425, 0.0285, 'Anodizado gris oscuro', P)
    cilindro('tuerca_cañón', (0, EJE_Y, -0.196), 0.0255, 0.016, 'Acero pavonado', P, segs=12, bisel=0.001)
    cilindro('tapa_frontal', (0, EJE_Y, -0.426), 0.024, 0.006, 'Acero pavonado', P, segs=8, girar=math.pi / 8)
    # Ranuras laterales e inferiores para accesorios.
    ap = 0.0285 * math.cos(math.pi / 8)
    for i in range(5):
        z = -0.222 - i * 0.042
        for s in (-1, 1):
            caja(f'ranura_{i}_{s}', (s * (ap + 0.0002), EJE_Y, z), (0.0012, 0.0075, 0.03), 'Hendiduras', P, bisel=0.0003)
        caja(f'ranura_baja_{i}', (0, EJE_Y - ap - 0.0002, z), (0.0075, 0.0012, 0.03), 'Hendiduras', P, bisel=0.0003)
        # Ranuras en las caras diagonales (giradas 45°).
        for s in (-1, 1):
            o = caja(f'ranura_diag_{i}_{s}', (0, 0, 0), (0.0012, 0.0075, 0.026), 'Hendiduras', P, bisel=0.0003)
            ang = -s * math.pi / 4
            cx, cy = s * (ap + 0.0002) * math.cos(math.pi / 4), EJE_Y - (ap + 0.0002) * math.sin(math.pi / 4)
            me = o.data
            for v in me.vertices:
                gx, gy, gz = v.co.x * ESCALA, v.co.z * ESCALA + ORIGEN[1], -v.co.y * ESCALA + ORIGEN[2]
                lx, ly = gx, gy
                rx = lx * math.cos(ang) - ly * math.sin(ang)
                ry = lx * math.sin(ang) + ly * math.cos(ang)
                v.co = V(cx + rx, cy + ry, z + (gz - 0.0))
    R = 'Riel superior'
    caja('riel_gm_base', (0, EJE_Y + ap + 0.003, -0.306), (0.022, 0.007, 0.232), 'Anodizado gris oscuro', R, bisel=0.001)
    z = -0.194
    while z > -0.42:
        caja(f'riel_gm_diente_{z:.3f}', (0, 0.0835, z), (0.0215, 0.0075, 0.0052), 'Acero pavonado', R, bisel=0.0009)
        z -= 0.01
    cilindro('anilla_qd', (-0.0275, EJE_Y - 0.008, -0.41), 0.0055, 0.004, 'Bordes con roce', P, eje='x', segs=16)

def canon():
    P = 'Cañón y bocacha'
    cilindro('cañón', (0, EJE_Y, -0.49), 0.0088, 0.13, 'Acero pavonado', P, segs=24)
    cilindro('bocacha', (0, EJE_Y, -0.5755), 0.0112, 0.041, 'Acero pavonado', P, segs=24, bisel=0.001)
    cilindro('bocacha_base', (0, EJE_Y, -0.553), 0.0098, 0.006, 'Acero pavonado', P, segs=6, bisel=0.0006)
    for k in range(4):
        a = math.pi / 4 + k * math.pi / 2
        o = caja(f'ranura_bocacha_{k}', (0, 0, 0), (0.0035, 0.0016, 0.026), 'Hendiduras', P, bisel=0.0003)
        for v in o.data.vertices:
            gx, gy, gz = v.co.x * ESCALA, v.co.z * ESCALA + ORIGEN[1], -v.co.y * ESCALA + ORIGEN[2]
            r = 0.0104 + gy
            v.co = V(math.cos(a) * r - math.sin(a) * gx, EJE_Y + math.sin(a) * r + math.cos(a) * gx, -0.578 + gz)
    cilindro('ánima', (0, EJE_Y, -0.5962), 0.0052, 0.002, 'Hendiduras', P, segs=16, bisel=0)
    cilindro('borde_bocacha', (0, EJE_Y, -0.5955), 0.0113, 0.002, 'Bordes con roce', P, segs=24, bisel=0.0004)

def miras():
    P = 'Miras plegables'
    # Plegadas sobre el riel: no tapan el visor réflex.
    caja('mira_frontal_base', (0, 0.0935, -0.4), (0.022, 0.009, 0.026), 'Acero pavonado', P, bisel=0.0015)
    caja('mira_frontal_hoja', (0, 0.1, -0.396), (0.016, 0.005, 0.03), 'Acero pavonado', P, bisel=0.0015)
    caja('mira_trasera_base', (0, 0.0935, 0.062), (0.022, 0.009, 0.03), 'Acero pavonado', P, bisel=0.0015)
    caja('mira_trasera_hoja', (0, 0.1, 0.058), (0.02, 0.005, 0.026), 'Acero pavonado', P, bisel=0.0015)

def cargador():
    P = 'Cargador curvo'
    # Curva hacia adelante: arriba dentro del brocal, abajo más adelantado.
    n = 12
    secciones = []
    for i in range(n + 1):
        t = i / n
        y = -0.032 - 0.19 * t
        zc = -0.157 - 0.04 * t * t
        w, d = 0.0118, 0.031
        secciones.append([(-w, y, zc - d), (w, y, zc - d), (w, y, zc + d), (-w, y, zc + d)])
    loft('cargador', secciones, 'Anodizado gris oscuro', P, bisel=0.003)
    for s in (-1, 1):
        for desplaz in (-0.013, 0.004):
            sec = []
            for i in range(1, n):
                t = i / n
                y = -0.032 - 0.19 * t
                zc = -0.157 - 0.04 * t * t + desplaz
                x0 = s * 0.0118
                sec.append([(x0, y, zc - 0.002), (x0 + s * 0.0012, y, zc - 0.002), (x0 + s * 0.0012, y, zc + 0.002), (x0, y, zc + 0.002)])
            loft(f'nervio_{s}_{desplaz}', sec[2:], 'Hendiduras', P, bisel=0.0004)
    yb, zb = -0.222, -0.157 - 0.04
    caja('base_cargador', (0, yb - 0.004, zb - 0.002), (0.029, 0.008, 0.072), 'Acero pavonado', P, bisel=0.002)
    caja('base_borde', (0, yb - 0.0085, zb - 0.002), (0.025, 0.0015, 0.066), 'Bordes con roce', P, bisel=0.0005)

# ------------------------------------------------------------------ armado y exportación
def unir(nombre='M4A1'):
    raiz = bpy.data.objects.new(nombre, None)
    bpy.context.scene.collection.objects.link(raiz)
    partes = []
    for parte, objs in PIEZAS.items():
        bpy.ops.object.select_all(action='DESELECT')
        for o in objs:
            o.select_set(True)
        bpy.context.view_layer.objects.active = objs[0]
        bpy.ops.object.convert(target='MESH')  # aplica el bisel
        if len(objs) > 1:
            bpy.ops.object.join()
        o = bpy.context.view_layer.objects.active
        o.name = parte
        o.data.name = parte
        o.parent = raiz
        partes.append(o)
    return raiz, partes

def vista_previa(ruta):
    esc = bpy.context.scene
    esc.render.engine = 'BLENDER_WORKBENCH'
    esc.display.shading.light = 'STUDIO'
    esc.display.shading.color_type = 'MATERIAL'
    esc.display.shading.show_cavity = True
    esc.render.resolution_x, esc.render.resolution_y = 1600, 700
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    esc.collection.objects.link(cam)
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = S(0.98)
    centro = V(0, -0.04, -0.135)
    cam.location = centro + Vector((S(1.2), 0, 0))
    cam.rotation_euler = (math.pi / 2, 0, math.pi / 2)
    esc.camera = cam
    esc.render.filepath = ruta
    bpy.ops.render.render(write_still=True)

def construir(salida, previa=None):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    cajon_superior(); cajon_inferior(); guardamonte(); empunadura(); culata(); guardamanos(); canon(); miras(); cargador()
    raiz, partes = unir()
    tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in partes)
    print('piezas', len(partes), 'triángulos', tris)
    bpy.ops.object.select_all(action='DESELECT')
    raiz.select_set(True)
    for o in partes:
        o.select_set(True)
    os.makedirs(salida, exist_ok=True)
    ruta = os.path.join(salida, 'M4A1.glb')
    bpy.ops.export_scene.gltf(filepath=ruta, export_format='GLB', use_selection=True, export_materials='EXPORT',
                              export_texcoords=False, export_normals=True, export_yup=True, export_apply=True)
    print('exportado', ruta)
    if previa:
        vista_previa(previa)
        print('vista previa', previa)

if __name__ == '__main__':
    log = os.environ.get('DOMMO_LOG')
    if log:
        sys.stdout = sys.stderr = open(log, 'w', encoding='utf-8')
    try:
        args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
        salida = os.path.abspath(args[0]) if args else os.path.join(RAIZ, 'docs', 'modelos')
        construir(salida, os.path.abspath(args[1]) if len(args) > 1 else None)
        print('OK')
    except Exception:
        import traceback
        traceback.print_exc()
        print('FALLO')
        sys.exit(1)
