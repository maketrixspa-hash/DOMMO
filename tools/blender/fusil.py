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
        p.use_smooth = mat != 'Hendiduras'
    if hasattr(me, 'use_auto_smooth'):
        me.use_auto_smooth = True
    o = bpy.data.objects.new(nombre, me)
    bpy.context.scene.collection.objects.link(o)
    me.materials.append(material(mat))
    if bisel > 0 and mat != 'Hendiduras':  # las hendiduras son planas y oscuras: no necesitan bisel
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

def tubo(nombre, centro, rext, rint, largo, mat, parte, segs=40, bisel=0.0008):
    # Tubo abierto a lo largo de z.
    bm = bmesh.new()
    anillos = []
    for r, dz in ((rext, -largo / 2), (rext, largo / 2), (rint, largo / 2), (rint, -largo / 2)):
        anillos.append([bm.verts.new(V(centro[0] + r * math.cos(k / segs * 2 * math.pi), centro[1] + r * math.sin(k / segs * 2 * math.pi), centro[2] + dz)) for k in range(segs)])
    for i in range(4):
        r0, r1 = anillos[i], anillos[(i + 1) % 4]
        for k in range(segs):
            j = (k + 1) % segs
            bm.faces.new((r0[k], r0[j], r1[j], r1[k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return objeto(nombre, bm, mat, parte, bisel, angulo=50)

def superelipse(cx, cy, cz, ancho, fondo, inclinar=0.0, n=20, e=2.6):
    # Sección horizontal de la empuñadura: x a lo ancho, z a lo largo.
    puntos = []
    for k in range(n):
        a = k / n * 2 * math.pi
        c, s = math.cos(a), math.sin(a)
        x = ancho * math.copysign(abs(c) ** (2 / e), c)
        z = fondo * math.copysign(abs(s) ** (2 / e), s)
        puntos.append((cx + x, cy - z * inclinar, cz + z))
    return puntos

def dientes(nombre, z0, z1, parte, y=0.0835, x=0.0, lado='arriba', paso=0.01):
    z = z0
    while z > z1:
        centro, tam = ((x, y, z), (0.0212, 0.0072, 0.0052)) if lado == 'arriba' else ((x, y, z), (0.0062, 0.0205, 0.0052))
        objeto_ = caja(f'{nombre}_{z:.3f}', centro, tam, 'Acero pavonado', parte, bisel=0.0009)
        objeto_.modifiers['bisel'].segments = 1
        z -= paso

# ------------------------------------------------------------------ piezas
def cajon_superior():
    P = 'Cajón superior'
    perfil('cajon_sup', [(0.088, 0.021), (0.09, 0.03), (0.09, 0.058), (0.083, 0.069), (-0.184, 0.069), (-0.19, 0.064), (-0.19, 0.021)], 0.0325, 'Anodizado gris oscuro', P, bisel=0.0032, angulo=30)
    # Lomo redondeado por donde corre el cierre.
    cilindro('lomo', (0, EJE_Y + 0.001, -0.05), 0.0188, 0.272, 'Anodizado gris oscuro', P, segs=32)
    # Ventana de expulsión, tapa abierta y deflector a la derecha; asistente de cierre.
    caja('ventana', (0.0186, 0.047, -0.052), (0.0022, 0.0165, 0.066), 'Hendiduras', P, bisel=0.0006)
    caja('cierre', (0.0193, 0.049, -0.05), (0.0014, 0.011, 0.058), 'Bordes con roce', P, bisel=0.0005)
    caja('tapa_ventana', (0.0205, 0.0325, -0.052), (0.0022, 0.0085, 0.07), 'Acero pavonado', P, bisel=0.0007)
    cilindro('bisagra', (0.0205, 0.0375, -0.052), 0.0016, 0.076, 'Acero pavonado', P, segs=10, bisel=0.0003)
    perfil('deflector', [(-0.016, 0.036), (0.006, 0.036), (0.012, 0.05), (0.004, 0.062), (-0.016, 0.062)], 0.0125, 'Anodizado gris oscuro', P, x=0.0195, bisel=0.0035)
    cilindro('asistente', (0.0225, 0.0515, 0.038), 0.0078, 0.036, 'Anodizado gris oscuro', P)
    cilindro('asistente_boton', (0.0225, 0.0515, 0.06), 0.0062, 0.01, 'Acero pavonado', P)
    cilindro('asistente_cabeza', (0.0225, 0.0515, 0.0665), 0.0072, 0.004, 'Acero pavonado', P)
    # Manija de carga en T con sus dos alas estriadas.
    caja('manija', (0, 0.0655, 0.092), (0.013, 0.0075, 0.02), 'Acero pavonado', P, bisel=0.0015)
    for s in (-1, 1):
        perfil(f'manija_ala_{s}', [(0.095, 0.061), (0.107, 0.061), (0.107, 0.07), (0.095, 0.07)], 0.0165, 'Acero pavonado', P, x=s * 0.0125, bisel=0.0022)
        for k in range(4):
            caja(f'manija_estria_{s}_{k}', (s * (0.008 + k * 0.0036), 0.0655, 0.1074), (0.0012, 0.008, 0.0012), 'Hendiduras', P, bisel=0.0002)
    caja('manija_seguro', (-0.0205, 0.0655, 0.095), (0.006, 0.0055, 0.018), 'Bordes con roce', P, bisel=0.0014)
    # Riel superior con dientes.
    R = 'Riel superior'
    caja('riel_base', (0, 0.0752, -0.05), (0.0165, 0.0115, 0.268), 'Anodizado gris oscuro', R, bisel=0.001)
    dientes('riel_diente', 0.078, -0.18, R)

def cajon_inferior():
    P = 'Cajón inferior'
    # Torre de la culata, cuerpo y brocal inclinado del cargador, con la silueta de una carabina de verdad.
    perfil('cajon_inf', [(0.103, 0.06), (0.104, 0.024), (0.1, 0.012), (0.088, 0.0), (0.066, -0.0095), (0.04, -0.0135), (-0.092, -0.0135), (-0.1, -0.018),
                         (-0.106, -0.044), (-0.113, -0.051), (-0.196, -0.059), (-0.203, -0.053), (-0.2, -0.012), (-0.205, 0.0), (-0.205, 0.012), (-0.198, 0.0195),
                         (-0.09, 0.0215), (0.066, 0.0215), (0.076, 0.03), (0.079, 0.06)], 0.0305, 'Anodizado gris oscuro', P, bisel=0.0026, angulo=28)
    perfil('brocal', [(-0.103, -0.03), (-0.1105, -0.0535), (-0.1975, -0.0615), (-0.206, -0.056), (-0.2025, -0.03), (-0.198, -0.012), (-0.112, -0.012)], 0.0345, 'Anodizado gris oscuro', P, bisel=0.0026, angulo=28)
    for k in range(5):  # estrías al frente del brocal
        caja(f'brocal_estria_{k}', (0, -0.018 - k * 0.0075, -0.2012 - k * 0.0004), (0.022, 0.0022, 0.0026), 'Hendiduras', P, bisel=0.0004)
    caja('ceja_union', (0, 0.0212, -0.055), (0.0338, 0.0014, 0.27), 'Hendiduras', P, bisel=0.0003)
    for z, y in ((-0.199, 0.006), (0.07, 0.006)):
        cilindro(f'pasador_{z}', (0, y, z), 0.0042, 0.0345, 'Acero pavonado', P, eje='x', segs=18)
        cilindro(f'pasador_cabeza_{z}', (0.0172, y, z), 0.0052, 0.0022, 'Bordes con roce', P, eje='x', segs=18)
    for z, y in ((-0.028, -0.0015), (0.012, 0.003)):  # pasadores del gatillo y del martillo
        cilindro(f'pasador_chico_{z}', (0, y, z), 0.0026, 0.0322, 'Bordes con roce', P, eje='x', segs=14, bisel=0.0004)
    # Selector a la izquierda con sus marcas; retenida del cierre; botón del cargador con su cerco.
    cilindro('selector_eje', (0, 0.004, 0.04), 0.0062, 0.035, 'Acero pavonado', P, eje='x', segs=20)
    perfil('selector', [(0.044, 0.0075), (0.044, 0.0005), (0.016, 0.0018), (0.016, 0.0062)], 0.0032, 'Acero pavonado', P, x=-0.0185, bisel=0.001)
    perfil('retenida', [(-0.084, 0.018), (-0.108, 0.018), (-0.108, 0.006), (-0.099, 0.002), (-0.099, -0.011), (-0.089, -0.011), (-0.089, 0.004), (-0.084, 0.007)], 0.0036, 'Acero pavonado', P, x=-0.0172, bisel=0.001)
    for k in range(4):
        caja(f'retenida_estria_{k}', (-0.0192, 0.0155 - k * 0.0026, -0.096), (0.0008, 0.0009, 0.016), 'Hendiduras', P, bisel=0.0002)
    cilindro('reten_cargador', (0.0172, -0.003, -0.094), 0.0058, 0.005, 'Bordes con roce', P, eje='x', segs=20)
    perfil('cerco_reten', [(-0.078, 0.006), (-0.08, 0.008), (-0.108, 0.008), (-0.108, 0.0045), (-0.083, 0.0045), (-0.083, -0.0115), (-0.106, -0.0115), (-0.106, -0.015), (-0.08, -0.015), (-0.078, -0.013)],
           0.0042, 'Anodizado gris oscuro', P, x=0.0165, bisel=0.0011)

def guardamonte():
    P = 'Guardamonte y gatillo'
    perfil('guardamonte', [(-0.1, -0.012), (-0.1, -0.04), (-0.094, -0.0455), (-0.014, -0.0455), (-0.006, -0.039), (-0.004, -0.012),
                           (-0.0095, -0.012), (-0.011, -0.036), (-0.0165, -0.0405), (-0.0905, -0.0405), (-0.0945, -0.037), (-0.0945, -0.012)],
           0.0115, 'Anodizado gris oscuro', P, bisel=0.0014)
    perfil('gatillo', [(-0.05, -0.012), (-0.0545, -0.02), (-0.056, -0.027), (-0.0545, -0.034), (-0.051, -0.0385), (-0.0475, -0.0375), (-0.0495, -0.032), (-0.0498, -0.027), (-0.047, -0.02), (-0.041, -0.012)],
           0.0068, 'Acero pavonado', P, bisel=0.0011)

def empunadura():
    P = 'Empuñadura'
    # Empuñadura ergonómica: secciones redondeadas que siguen la inclinación, con lomo y descanso de los dedos.
    datos = [(-0.012, 0.0115, 0.0135, 0.0255), (-0.02, 0.0118, 0.0142, 0.0245), (-0.032, 0.0145, 0.0148, 0.0225), (-0.046, 0.0185, 0.0152, 0.0222), (-0.06, 0.0225, 0.0156, 0.0236),
             (-0.074, 0.0268, 0.0155, 0.0228), (-0.09, 0.0315, 0.0154, 0.0232), (-0.106, 0.0365, 0.0154, 0.0242), (-0.12, 0.0412, 0.0155, 0.0254), (-0.132, 0.0452, 0.0153, 0.0262), (-0.137, 0.0468, 0.0142, 0.025)]
    loft('empuñadura', [superelipse(0, y, zc, w, d, inclinar=-0.2) for y, zc, w, d in datos], 'Polímero negro mate', P, bisel=0.0)
    perfil('cola_castor', [(0.03, -0.012), (0.058, -0.008), (0.053, -0.019), (0.044, -0.03), (0.03, -0.03)], 0.021, 'Polímero negro mate', P, bisel=0.005)

def culata():
    P = 'Culata y cantonera'
    cilindro('tubo', (0, EJE_Y - 0.004, 0.165), 0.0146, 0.13, 'Acero pavonado', P, segs=32)
    cilindro('tuerca', (0, EJE_Y - 0.004, 0.1105), 0.0182, 0.011, 'Acero pavonado', P, segs=32, bisel=0.001)
    for k in range(8):  # muescas de la tuerca almenada
        a = k * math.pi / 4
        caja(f'muesca_{k}', (math.cos(a) * 0.0178, EJE_Y - 0.004 + math.sin(a) * 0.0178, 0.1128), (0.004, 0.004, 0.0052), 'Hendiduras', P, bisel=0.0003)
    caja('placa_trasera', (0, 0.033, 0.1045), (0.029, 0.052, 0.0032), 'Acero pavonado', P, bisel=0.0012)
    # Cuerpo plegado sobre el tubo: cilindro arriba y alma triangular abajo.
    cilindro('funda', (0, EJE_Y - 0.002, 0.222), 0.0212, 0.166, 'Polímero negro mate', P, segs=36, bisel=0.002)
    perfil('alma', [(0.142, 0.05), (0.142, 0.014), (0.15, 0.008), (0.186, 0.006), (0.2, 0.001), (0.272, -0.058), (0.284, -0.066), (0.306, -0.066), (0.306, 0.05)], 0.029, 'Polímero negro mate', P, bisel=0.0045, angulo=25)
    for s in (-1, 1):
        # Tubos laterales y ventana rehundida.
        perfil(f'refuerzo_{s}', [(0.15, 0.038), (0.302, 0.038), (0.302, 0.018), (0.2, 0.018), (0.186, 0.012), (0.15, 0.014)], 0.007, 'Polímero negro mate', P, x=s * 0.0165, bisel=0.0028)
        perfil(f'aligeramiento_{s}', [(0.224, 0.006), (0.288, 0.006), (0.288, -0.044), (0.28, -0.046)], 0.0016, 'Hendiduras', P, x=s * 0.0142, bisel=0.0003)
        for k in range(5):
            caja(f'costilla_{s}_{k}', (s * 0.0202, 0.028, 0.212 + k * 0.016), (0.0012, 0.012, 0.0028), 'Hendiduras', P, bisel=0.0003)
    perfil('cantonera', [(0.304, 0.066), (0.316, 0.067), (0.321, 0.058), (0.322, 0.0), (0.32, -0.062), (0.314, -0.07), (0.304, -0.07)],
           0.036, 'Cantonera mate', P, bisel=0.0036)
    for i in range(9):
        caja(f'estría_{i}', (0, -0.056 + i * 0.0138, 0.3215), (0.03, 0.0026, 0.002), 'Hendiduras', P, bisel=0.0004)
    perfil('palanca_culata', [(0.16, 0.009), (0.2, 0.004), (0.2, -0.001), (0.186, -0.002), (0.16, 0.003)], 0.013, 'Acero pavonado', P, bisel=0.0013)
    cilindro('anilla', (0, -0.052, 0.296), 0.0052, 0.034, 'Hendiduras', P, eje='x', segs=16)

def guardamanos():
    P = 'Guardamanos'
    ap = 0.0245
    octagono('guardamanos', -0.206, -0.424, ap / math.cos(math.pi / 8), 'Anodizado gris oscuro', P)
    cilindro('anillo_delta', (0, EJE_Y, -0.1985), 0.0262, 0.015, 'Acero pavonado', P, segs=36, bisel=0.0018)
    cilindro('anillo_delta2', (0, EJE_Y, -0.1905), 0.0225, 0.006, 'Acero pavonado', P, segs=36, bisel=0.0012)
    cilindro('tapa_frontal', (0, EJE_Y, -0.426), 0.0235, 0.005, 'Acero pavonado', P, segs=8, girar=math.pi / 8)
    R = 'Riel superior'
    caja('riel_gm_base', (0, EJE_Y + ap + 0.0055, -0.315), (0.0165, 0.013, 0.214), 'Anodizado gris oscuro', R, bisel=0.001)
    dientes('riel_gm_diente', -0.213, -0.42, R)
    # Rieles laterales e inferior, y las ventanas de ventilación en las caras diagonales.
    for s in (-1, 1):
        caja(f'riel_lado_{s}', (s * (ap + 0.0012), EJE_Y, -0.315), (0.004, 0.0165, 0.214), 'Anodizado gris oscuro', P, bisel=0.0008)
        dientes(f'riel_lado_d_{s}', -0.213, -0.42, P, y=EJE_Y, x=s * (ap + 0.0034), lado='costado')
    caja('riel_bajo', (0, EJE_Y - ap - 0.0012, -0.315), (0.0165, 0.004, 0.214), 'Anodizado gris oscuro', P, bisel=0.0008)
    dientes('riel_bajo_d', -0.213, -0.42, P, y=EJE_Y - ap - 0.0026)
    for i in range(6):
        z = -0.23 - i * 0.034
        for arriba in (-1, 1):
            for s in (-1, 1):
                a = math.atan2(arriba, s)
                o = caja(f'ventila_{i}_{s}_{arriba}', (0, 0, 0), (0.0014, 0.0088, 0.021), 'Hendiduras', P, bisel=0.0003)
                for v in o.data.vertices:
                    gx, gy, gz = v.co.x * ESCALA, v.co.z * ESCALA + ORIGEN[1], -v.co.y * ESCALA + ORIGEN[2]
                    r = ap + 0.0002 + gx
                    v.co = V(math.cos(a) * r - math.sin(a) * gy, EJE_Y + math.sin(a) * r + math.cos(a) * gy, z + gz)

def canon():
    P = 'Cañón y bocacha'
    cilindro('cañón_base', (0, EJE_Y, -0.45), 0.0092, 0.06, 'Acero pavonado', P, segs=28)
    cilindro('cañón_rebaje', (0, EJE_Y, -0.496), 0.0074, 0.04, 'Acero pavonado', P, segs=28)
    cilindro('cañón', (0, EJE_Y, -0.532), 0.0089, 0.044, 'Acero pavonado', P, segs=28)
    cilindro('arandela', (0, EJE_Y, -0.5535), 0.0104, 0.003, 'Bordes con roce', P, segs=24, bisel=0.0004)
    cilindro('bocacha', (0, EJE_Y, -0.5755), 0.0112, 0.041, 'Acero pavonado', P, segs=30, bisel=0.0016)
    for k in range(5):
        a = math.pi / 2 + (k - 2) * math.pi / 3.2
        o = caja(f'ranura_bocacha_{k}', (0, 0, 0), (0.0034, 0.0016, 0.024), 'Hendiduras', P, bisel=0.0003)
        for v in o.data.vertices:
            gx, gy, gz = v.co.x * ESCALA, v.co.z * ESCALA + ORIGEN[1], -v.co.y * ESCALA + ORIGEN[2]
            r = 0.0108 + gy
            v.co = V(math.cos(a) * r - math.sin(a) * gx, EJE_Y + math.sin(a) * r + math.cos(a) * gx, -0.579 + gz)
    cilindro('ánima', (0, EJE_Y, -0.5962), 0.0056, 0.002, 'Hendiduras', P, segs=18, bisel=0)
    cilindro('borde_bocacha', (0, EJE_Y, -0.5955), 0.0106, 0.002, 'Bordes con roce', P, segs=30, bisel=0.0004)
    # Bloque de gases con punto de mira triangular: queda bajo la ventana de la mira redonda.
    M_ = 'Miras plegables'
    for z in (-0.4395, -0.4685):
        cilindro(f'abrazadera_{z}', (0, EJE_Y, z), 0.0142, 0.0085, 'Acero pavonado', M_, segs=28, bisel=0.0012)
    perfil('punto_marco', [(-0.4345, 0.05), (-0.4735, 0.05), (-0.4625, 0.1), (-0.4615, 0.1075), (-0.4475, 0.1075), (-0.4465, 0.1)], 0.0088, 'Acero pavonado', M_, bisel=0.0014)
    for s in (-1, 1):
        perfil(f'punto_hueco_{s}', [(-0.4435, 0.066), (-0.4645, 0.066), (-0.4575, 0.094), (-0.4505, 0.094)], 0.0008, 'Hendiduras', M_, x=s * 0.0045, bisel=0.0001)
    cilindro('punto_mira', (0, 0.1085, -0.4545), 0.0011, 0.009, 'Bordes con roce', M_, eje='y', segs=10, bisel=0.0002)
    cilindro('anilla_correa', (0, 0.0275, -0.454), 0.0032, 0.012, 'Acero pavonado', M_, eje='x', segs=12)
    caja('baston', (0, 0.0335, -0.454), (0.006, 0.013, 0.012), 'Acero pavonado', M_, bisel=0.0014)

def miras():
    P = 'Miras plegables'
    # Alza plegada sobre el riel, detrás de la mira redonda.
    caja('mira_trasera_base', (0, 0.0925, 0.058), (0.023, 0.009, 0.034), 'Acero pavonado', P, bisel=0.0016)
    caja('mira_trasera_hoja', (0, 0.0985, 0.055), (0.017, 0.0045, 0.028), 'Acero pavonado', P, bisel=0.0014)
    cilindro('mira_trasera_perilla', (0.0135, 0.0945, 0.066), 0.0052, 0.005, 'Bordes con roce', P, eje='x', segs=16)

# Mira de punto rojo redonda: tubo sobre un soporte alto. El centro del tubo es la línea de mira del juego (y = 0,15).
MIRA_Y, MIRA_Z = 0.15, -0.086
def mira_redonda():
    P = 'Mira redonda'
    y, z = MIRA_Y, MIRA_Z
    tubo('tubo_mira', (0, y, z), 0.0292, 0.0262, 0.062, 'Anodizado gris oscuro', P, segs=48)
    tubo('aro_ocular', (0, y, z + 0.0285), 0.0314, 0.0262, 0.012, 'Acero pavonado', P, segs=48, bisel=0.0014)
    tubo('aro_objetivo', (0, y, z - 0.0285), 0.0314, 0.0262, 0.012, 'Acero pavonado', P, segs=48, bisel=0.0014)
    for k in range(24):  # moleteado del aro ocular
        a = k * math.pi / 12
        caja(f'moleta_{k}', (math.cos(a) * 0.0314, y + math.sin(a) * 0.0314, z + 0.0275), (0.0016, 0.0016, 0.0075), 'Hendiduras', P, bisel=0.0003)
    # Torretas de ajuste arriba y a la derecha; tapa de la pila a la izquierda.
    cilindro('torreta_alta_base', (0, y + 0.0305, z), 0.0108, 0.006, 'Anodizado gris oscuro', P, eje='y', segs=28)
    cilindro('torreta_alta', (0, y + 0.0362, z), 0.0092, 0.0075, 'Acero pavonado', P, eje='y', segs=14, bisel=0.0012)
    cilindro('torreta_der_base', (0.0305, y, z), 0.0108, 0.006, 'Anodizado gris oscuro', P, eje='x', segs=28)
    cilindro('torreta_der', (0.0362, y, z), 0.0092, 0.0075, 'Acero pavonado', P, eje='x', segs=14, bisel=0.0012)
    # Soporte: abrazadera del tubo, columna y base que muerde el riel con su palanca.
    tubo('abrazadera_mira', (0, y, z), 0.0312, 0.0288, 0.02, 'Acero pavonado', P, segs=40, bisel=0.001)
    perfil('columna_mira', [(z + 0.021, 0.098), (z + 0.013, 0.127), (z - 0.013, 0.127), (z - 0.021, 0.098)], 0.0215, 'Anodizado gris oscuro', P, bisel=0.003)
    for s in (-1, 1):
        perfil(f'columna_hueco_{s}', [(z + 0.0125, 0.103), (z + 0.008, 0.119), (z - 0.008, 0.119), (z - 0.0125, 0.103)], 0.001, 'Hendiduras', P, x=s * 0.0108, bisel=0.0002)
    caja('base_mira', (0, 0.0935, z), (0.0305, 0.0125, 0.05), 'Anodizado gris oscuro', P, bisel=0.0022)
    caja('palanca_mira', (-0.0175, 0.093, z + 0.004), (0.004, 0.009, 0.038), 'Bordes con roce', P, bisel=0.0012)
    for dz in (-0.014, 0.014):
        cilindro(f'tornillo_mira_{dz}', (0.0162, 0.0935, z + dz), 0.0046, 0.004, 'Bordes con roce', P, eje='x', segs=6)

def cargador():
    P = 'Cargador curvo'
    # Curva hacia adelante: arriba dentro del brocal, abajo más adelantado.
    n = 12
    secciones = []
    for i in range(n + 1):
        t = i / n
        y = -0.032 - 0.178 * t
        zc = -0.157 - 0.04 * t * t
        w, d = 0.0116, 0.0305
        secciones.append([(-w, y, zc - d), (w, y, zc - d), (w, y, zc + d), (-w, y, zc + d)])
    loft('cargador', secciones, 'Anodizado gris oscuro', P, bisel=0.003)
    for s in (-1, 1):
        for desplaz in (-0.018, -0.002, 0.014):
            sec = []
            for i in range(1, n):
                t = i / n
                y = -0.032 - 0.178 * t
                zc = -0.157 - 0.04 * t * t + desplaz
                x0 = s * 0.0118
                sec.append([(x0, y, zc - 0.002), (x0 + s * 0.0012, y, zc - 0.002), (x0 + s * 0.0012, y, zc + 0.002), (x0, y, zc + 0.002)])
            loft(f'nervio_{s}_{desplaz}', sec[2:], 'Hendiduras', P, bisel=0.0004)
    yb, zb = -0.21, -0.157 - 0.04
    caja('base_cargador', (0, yb - 0.004, zb - 0.002), (0.0275, 0.007, 0.067), 'Acero pavonado', P, bisel=0.002)
    caja('base_borde', (0, yb - 0.0085, zb - 0.002), (0.024, 0.0015, 0.061), 'Bordes con roce', P, bisel=0.0005)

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
    cajon_superior(); cajon_inferior(); guardamonte(); empunadura(); culata(); guardamanos(); canon(); miras(); mira_redonda(); cargador()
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
