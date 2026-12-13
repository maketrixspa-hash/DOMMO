# Cuerpos vestidos de Vega y Risco (torso, brazos y piernas con la ropa puesta), modelados en Blender.
#
#   Con interfaz, dentro del taller (tools/blender/taller.py): se construyen a la vista sobre la referencia.
#   Sin interfaz, para exportar:  blender -b --factory-startup -P tools/blender/cuerpos.py -- client/public/modelos
#
# Método:
#  1. Las secciones base son las mismas del juego (anillosTorso / anillosBrazo / anillosPierna de personaje.js),
#     así el chaleco, el cinturón, el cuello de la camisa, el pañuelo y el equipo exportado siguen calzando.
#  2. Sobre esas secciones se modela la anatomía bajo la tela (deltoides, trapecio, omóplatos, surco de la columna,
#     pecho, glúteos, rótulas, cuádriceps, pantorrillas, codos) y la ropa (bolsillos de pierna, tapeta de la camisa,
#     blusón sobre el cinturón, arrugas en codo, corva y bastilla sobre la bota).
#  3. Las piezas se funden en una sola superficie con remallado por vóxeles: axilas, hombros y entrepierna continuos.
#     Antes del remallado brazos y piernas se separan un poco para que no se suelden a la cadera ni entre sí; después
#     vuelven a su lugar.
#  4. Se reduce al presupuesto del juego y se calculan pesos de piel (mismo reparto por altura que el juego),
#     materiales por zona (torso / manga / pierna) y UV cilíndricas iguales a las de los tubos del juego, para que
#     las texturas pintadas de la ropa se apliquen igual.
#
# Sistema del juego -> Blender: B(x, y, z) = (x, -z, y). Frente del personaje hacia +Y de Blender.
import bpy, bmesh, math, os, sys, json
import numpy as np
from mathutils import Vector

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))

def B(p):
    return Vector((p[0], -p[2], p[1]))

def ss(a, b, x):
    t = np.clip((np.asarray(x, dtype=float) - a) / (b - a), 0.0, 1.0)
    return t * t * (3 - 2 * t)

def g(x, c, s):
    return np.exp(-((np.asarray(x, dtype=float) - c) / s) ** 2)

def dang(a, b):
    """Diferencia angular en (-π, π]."""
    return (np.asarray(a) - b + np.pi) % (2 * np.pi) - np.pi

# Proporciones: copia de CUERPO en client/src/render/personaje.js.
CUERPO = {
    'vega': dict(hombroX=0.185, cadera=1.04, cintura=0.92, pecho=0.98, hombros=1.0, fondo=1.0, busto=0.014, brazo=0.93, pierna=1.0),
    'risco': dict(hombroX=0.2, cadera=1.06, cintura=1.1, pecho=1.14, hombros=1.15, fondo=1.12, busto=0.0, brazo=1.06, pierna=1.06),
}

# ---------------------------------------------------------------- secciones (copia de personaje.js)
# Anillo: (y, cx, cz, rx, rzF, rzB, exp)
def anillos_torso(C, chaqueta):
    base = [[0.83, 0.091 * C['cadera'], 0.044, 0.052]]
    base += ([[0.862, 0.165 * C['cadera'], 0.09, 0.102], [0.872, 0.186 * C['cadera'], 0.113, 0.127]] if chaqueta
             else [[0.88, 0.178 * C['cadera'], 0.098, 0.112]])
    base += [
        [0.93, 0.176 * C['cadera'], 0.101, 0.115],
        [0.97, 0.167 * C['cadera'], 0.1, 0.11],
        [1.03, 0.152 * C['cintura'], 0.095, 0.1],
        [1.1, 0.146 * C['cintura'], 0.093, 0.098],
        [1.18, 0.155 * C['pecho'], 0.102 + C['busto'] * 0.3, 0.1],
        [1.26, 0.168 * C['pecho'], 0.112 + C['busto'], 0.104],
        [1.33, 0.178 * C['pecho'], 0.11 + C['busto'] * 0.6, 0.104],
        # Hombros: más angostos arriba que en el juego, para que el deltoides redondee la silueta (sin hombreras).
        [1.39, 0.165 * C['hombros'], 0.097, 0.1],
        [1.425, 0.146 * C['hombros'], 0.083, 0.088],
        [1.45, 0.116 * C['hombros'], 0.07, 0.078],
        [1.475, 0.085, 0.058, 0.066],
        [1.5, 0.047, 0.047, 0.051],
        [1.6, 0.043, 0.043, 0.046],
    ]
    return [(y, 0.0, 0.0, rx, rf * C['fondo'], rb * C['fondo'], 2.0 if y > 1.45 else 2.3) for y, rx, rf, rb in base]

def anillos_brazo(C, sx):
    # Manga holgada de camisa o chaqueta (como en la hoja de personajes): cae recta y se recoge en el puño.
    # La cabeza del húmero queda más baja que en el juego: el hombro cae redondo desde el trapecio.
    R = [[1.452, 0.02], [1.443, 0.041], [1.428, 0.052], [1.405, 0.057], [1.36, 0.056], [1.29, 0.054, 0.056], [1.22, 0.052],
         [1.17, 0.051], [1.14, 0.054], [1.11, 0.055], [1.06, 0.055], [1.0, 0.052], [0.965, 0.049], [0.955, 0.043], [0.905, 0.042]]
    b = C['brazo']
    return [(r[0], sx * C['hombroX'], 0.0, r[1] * b, (r[2] if len(r) > 2 else r[1]) * b, r[1] * b, 2.0) for r in R]

# Pantalón cargo holgado, como en la hoja de personajes: Vega lo lleva recogido dentro de botas altas (blusón sobre la
# caña); Risco lo lleva suelto, con la basta cayendo sobre botines.
PANTALON = {
    'vega': [[0.99, 0.076, 0.085, 0.1], [0.93, 0.088, 0.092, 0.104], [0.86, 0.094, 0.096, 0.104], [0.78, 0.094, 0.094, 0.098],
             [0.7, 0.09, 0.09, 0.092], [0.62, 0.086], [0.55, 0.083, 0.085, 0.083], [0.48, 0.082], [0.42, 0.082], [0.375, 0.084],
             [0.35, 0.079], [0.335, 0.06], [0.31, 0.046], [0.175, 0.042]],
    'risco': [[0.99, 0.076, 0.085, 0.1], [0.93, 0.088, 0.092, 0.104], [0.86, 0.094, 0.096, 0.104], [0.78, 0.093], [0.7, 0.089],
              [0.62, 0.085], [0.55, 0.082], [0.47, 0.08], [0.38, 0.079], [0.3, 0.079], [0.24, 0.08], [0.2, 0.079], [0.175, 0.073]],
}

def anillos_pierna(C, sx, id_):
    p = C['pierna']
    out = []
    for r in PANTALON[id_]:
        rx = r[1]; rf = r[2] if len(r) > 2 else rx; rb = r[3] if len(r) > 3 else rx
        out.append((r[0], sx * 0.1, 0.0, rx * p, rf * p, rb * p, 2.0))
    return out

def catmull(a, b, c, d, t):
    return 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t ** 3)

def densificar(anillos, paso=0.006):
    """Anillos ordenados de abajo hacia arriba, interpolados con Catmull-Rom (perfil sin quiebres)."""
    A = [np.array(a, dtype=float) for a in sorted(anillos, key=lambda a: a[0])]
    n = len(A)
    out = []
    for i in range(n - 1):
        a, b, c, d = A[max(i - 1, 0)], A[i], A[i + 1], A[min(i + 2, n - 1)]
        pasos = max(1, int(math.ceil((c[0] - b[0]) / paso)))
        for k in range(pasos):
            r = catmull(a, b, c, d, k / pasos)
            r[0] = b[0] + (c[0] - b[0]) * k / pasos  # la altura avanza lineal
            out.append(r)
    out.append(A[-1])
    return np.array(out)

def seccion(tabla, y):
    """Interpola la tabla densa a las alturas y. Devuelve cx, cz, rx, rzF, rzB, exp."""
    ys = tabla[:, 0]
    return [np.interp(y, ys, tabla[:, k]) for k in range(1, 7)]

def radio_seccion(tabla, y, th):
    cx, cz, rx, rf, rb, e = seccion(tabla, y)
    s, c = np.sin(th), np.cos(th)
    ex = 2 / e
    rz = np.where(c > 0, rb, rf)
    px = np.sign(s) * np.abs(s) ** ex * rx
    pz = np.sign(c) * np.abs(c) ** ex * rz
    return cx, cz, np.hypot(px, pz)

# ---------------------------------------------------------------- anatomía y ropa sobre las secciones
# Factor radial (1 = sin cambio) según altura y y ángulo th: th = 0 espalda (+z), π frente (-z), +π/2 hacia +x.
def forma_torso(id_, y, th):
    f = np.ones_like(y)
    for s in (-1, 1):
        f += 0.03 * g(dang(th, s * 0.62), 0, 0.42) * g(y, 1.335, 0.055)                      # omóplatos
        f += 0.05 * g(dang(th, s * np.pi / 2), 0, 0.6) * g(y, 1.445, 0.02)                    # trapecio
        f += (0.05 if id_ == 'vega' else 0.035) * g(dang(th, s * 0.5), 0, 0.42) * g(y, 0.9, 0.045)  # glúteos
        f += 0.025 * g(dang(th, s * 1.35), 0, 0.35) * g(y, 1.24, 0.07)                        # dorsales
    f -= 0.032 * g(dang(th, 0), 0, 0.16) * ss(0.98, 1.06, y) * ss(1.46, 1.38, y)              # surco de la columna
    if id_ == 'vega':
        for s in (-1, 1):
            f += 0.06 * g(dang(th, np.pi + s * 0.45), 0, 0.38) * g(y, 1.255, 0.045)           # busto
    else:
        for s in (-1, 1):
            f += 0.04 * g(dang(th, np.pi + s * 0.5), 0, 0.45) * g(y, 1.3, 0.05) * (1 - 0.6 * ss(1.24, 1.21, y))  # pectorales
    f += (0.028 if id_ == 'vega' else 0.02) * g(y, 1.02, 0.022)                               # blusón sobre el cinturón
    f += 0.012 * g(dang(th, np.pi), 0, 0.05) * ss(1.0, 1.06, y) * ss(1.46, 1.4, y)            # tapeta de botones
    f += 0.01 * g(y, 1.08, 0.04) * np.sin(y * 210 + th * 2) * (1 - g(dang(th, np.pi), 0, 0.6))  # arrugas de cintura
    return f

def forma_brazo(y, th, sx):
    fuera = sx * np.pi / 2
    f = np.ones_like(y)
    f += 0.025 * g(dang(th, fuera), 0, 1.0) * g(y, 1.37, 0.05)                         # deltoides
    f += 0.015 * g(dang(th, fuera - sx * 0.9), 0, 0.6) * g(y, 1.4, 0.04)                # deltoides anterior
    f += 0.035 * g(dang(th, np.pi), 0, 0.7) * g(y, 1.26, 0.05)                           # bíceps
    f += 0.03 * g(dang(th, 0), 0, 0.7) * g(y, 1.29, 0.06)                                # tríceps
    f += 0.04 * g(dang(th, 0), 0, 0.35) * g(y, 1.14, 0.018)                              # punta del codo
    f += 0.04 * g(dang(th, fuera + sx * 0.6), 0, 0.7) * g(y, 1.065, 0.04)                # braquiorradial
    f += 0.035 * g(y, 1.14, 0.035) * g(dang(th, np.pi), 0, 1.1) * np.sin(y * 240 + th * 2 + sx)  # arrugas del codo
    f += 0.02 * g(y, 0.98, 0.025) * np.sin(y * 200 + th * 3)                             # manga recogida en el puño
    return f

def forma_pierna(id_, y, th, sx):
    fuera = sx * np.pi / 2
    dentro = -fuera
    f = np.ones_like(y)
    f += (0.07 if id_ == 'vega' else 0.05) * g(dang(th, sx * 0.35), 0, 0.6) * g(y, 0.9, 0.04)  # glúteo
    f -= 0.025 * g(dang(th, sx * 0.3), 0, 0.6) * g(y, 0.845, 0.014)                     # pliegue glúteo
    f += 0.015 * g(dang(th, np.pi), 0, 0.5) * g(y, 0.548, 0.025)                         # rodilla bajo la tela
    # Tela holgada: caídas verticales suaves desde el muslo hasta la basta.
    f += 0.03 * np.sin(th * 4 + sx + y * 6) * ss(0.8, 0.6, y)
    # Bolsillo cargo grande al costado del muslo, con tapa y fuelle (alturas medidas en la hoja).
    bolsillo = ss(0.585, 0.61, y) * ss(0.835, 0.81, y) * ss(0.7, 0.52, np.abs(dang(th, fuera + sx * 0.25)))
    lado_b = np.abs(dang(th, fuera + sx * 0.25))
    f += 0.14 * bolsillo + 0.05 * g(y, 0.8, 0.008) * ss(0.8, 0.56, lado_b)            # fuelle y canto de la tapa
    f -= 0.035 * g(y, 0.6, 0.008) * ss(0.72, 0.5, lado_b)                              # costura inferior
    f -= 0.025 * g(y, 0.783, 0.004) * ss(0.78, 0.55, lado_b)                           # sombra bajo la tapa
    for borde in (-0.66, 0.66):                                                         # costuras laterales del fuelle
        f -= 0.02 * g(dang(th, fuera + sx * 0.25), borde * sx, 0.05) * ss(0.585, 0.61, y) * ss(0.8, 0.78, y)
    f += 0.03 * g(y, 0.52, 0.035) * g(dang(th, 0), 0, 0.9) * np.sin(y * 230 + th)       # arrugas de la corva
    f += 0.02 * g(y, 0.86, 0.03) * g(dang(th, np.pi + dentro * 0.5), 0, 0.6) * np.sin(y * 180 + th * 2)  # ingle
    if id_ == 'vega':
        f += 0.08 * g(y, 0.365, 0.03) * np.sin(th * 6 + sx * 1.3) * ss(0.33, 0.35, y)    # blusón sobre la bota alta
    else:
        f += 0.05 * g(y, 0.23, 0.05) * np.sin(y * 140 + th * 3 + sx * 1.3)              # basta apilada sobre el botín
    return f

# ---------------------------------------------------------------- construcción
def tablas(id_):
    C = CUERPO[id_]
    T = {'torso': densificar(anillos_torso(C, id_ == 'risco'))}
    for sx, l in ((-1, 'izq'), (1, 'der')):
        T['brazo_' + l] = densificar(anillos_brazo(C, sx))
        T['pierna_' + l] = densificar(anillos_pierna(C, sx, id_))
    return T

def forma(id_, parte, y, th):
    if parte == 'torso':
        return forma_torso(id_, y, th)
    sx = -1 if parte.endswith('izq') else 1
    return forma_brazo(y, th, sx) if parte.startswith('brazo') else forma_pierna(id_, y, th, sx)

def separacion(parte, y):
    """Desplazamiento en x durante el remallado: brazos lejos de la cadera, piernas lejos entre sí."""
    y = np.asarray(y, dtype=float)
    if parte == 'torso':
        return np.zeros_like(y)
    sx = -1 if parte.endswith('izq') else 1
    if parte.startswith('brazo'):
        return sx * 0.09 * ss(1.3, 1.16, y)  # brazo colgando junto a la cadera: si no se separa bien, muñeca y cadera se funden
    return sx * 0.014 * ss(0.84, 0.74, y)

def tubo(bm, id_, parte, tabla, segs):
    ys = tabla[:, 0]
    th = np.arange(segs) / segs * 2 * np.pi
    Y, TH = np.meshgrid(ys, th, indexing='ij')
    cx, cz, r = radio_seccion(tabla, Y, TH)
    r = r * forma(id_, parte, Y, TH)
    X = cx + np.sin(TH) * r + separacion(parte, Y)
    Z = cz + np.cos(TH) * r
    filas = [[bm.verts.new(B((X[i, j], Y[i, j], Z[i, j]))) for j in range(segs)] for i in range(len(ys))]
    for f0, f1 in zip(filas, filas[1:]):
        for j in range(segs):
            bm.faces.new((f0[j], f0[(j + 1) % segs], f1[(j + 1) % segs], f1[j]))
    bm.faces.new(filas[0][::-1])
    bm.faces.new(filas[-1])

def pertenencia(T, P):
    """Distancia radial normalizada de cada vértice (sistema del juego) a cada parte; menor = más adentro."""
    x, y, z = P[:, 0], P[:, 1], P[:, 2]
    D = {}
    for parte, tabla in T.items():
        y0, y1 = tabla[0, 0], tabla[-1, 0]
        cx, cz, _ = radio_seccion(tabla, y, 0 * y)
        th = np.arctan2(x - cx, z - cz)
        cx, cz, r = radio_seccion(tabla, y, th)
        d = np.hypot(x - cx, z - cz) / np.maximum(r, 1e-4)
        fuera = np.maximum(y0 - y, 0) + np.maximum(y - y1, 0)
        D[parte] = d + fuera * 40
    return D

def suave(D, k=14.0):
    nombres = list(D)
    M = np.stack([D[n] for n in nombres], 1)
    W = np.exp(-k * (M - M.min(1, keepdims=True)))
    W /= W.sum(1, keepdims=True)
    return {n: W[:, i] for i, n in enumerate(nombres)}

# Reparto de pesos por altura: el mismo de personaje.js.
def mezcla(y, yA, yB, a, b):
    t = ss(yA, yB, y)
    return {a: 1 - t, b: t}

def pesos_parte(parte, y, x=None):
    W = {}
    def suma(d, m):
        for k, v in d.items():
            W[k] = W.get(k, 0) + v * m
    if parte == 'torso':
        suma({'cadera': 1.0}, (y < 0.98).astype(float))
        suma(mezcla(y, 0.98, 1.12, 'cadera', 'columna'), ((y >= 0.98) & (y < 1.12)).astype(float))
        # Costados altos del torso (axila y borde del hombro): parte a la clavícula de su lado.
        lat = 0.55 * ss(0.11, 0.18, np.abs(x)) * ss(1.2, 1.36, y) if x is not None else 0 * y
        izq = (x < 0) if x is not None else (y < -1)
        suma({'columna': 1.0 - lat, 'clavicula_izq': lat * izq, 'clavicula_der': lat * (~izq)}, ((y >= 1.12) & (y < 1.44)).astype(float))
        suma(mezcla(y, 1.44, 1.5, 'columna', 'cuello'), (y >= 1.44).astype(float))
    elif parte.startswith('brazo'):
        l = parte[-3:]
        # La parte alta del hombro sigue a la clavícula (hueso de apoyo que se desliza como el omóplato): al levantar
        # el brazo el deltoides se estira en dos tramos en vez de que la cabeza del brazo asome como una tapa.
        alto = 0.8 * ss(1.28, 1.45, y)
        suma({'hombro_' + l: 1.0 - alto, 'clavicula_' + l: alto}, (y > 1.17).astype(float))
        suma(mezcla(y, 1.11, 1.17, 'codo_' + l, 'hombro_' + l), ((y > 1.11) & (y <= 1.17)).astype(float))
        suma({'codo_' + l: 1.0}, (y <= 1.11).astype(float))
    else:
        l = parte[-3:]
        m, r = 'muslo_' + l, 'rodilla_' + l
        suma(mezcla(y, 0.86, 1.12, m, 'cadera'), (y > 0.86).astype(float))
        suma({m: 1.0}, ((y > 0.58) & (y <= 0.86)).astype(float))
        suma(mezcla(y, 0.515, 0.58, r, m), ((y > 0.515) & (y <= 0.58)).astype(float))
        suma({r: 1.0}, (y <= 0.515).astype(float))
    return W

# UV de los tubos del juego: u = θ/2π (θ = 0 en la espalda), v = (y - yAbajo) / (yArriba - yAbajo).
RANGO_V = {'torso': (0.83, 1.6), 'brazo': (0.905, 1.468), 'pierna': (0.175, 0.99)}
CENTRO = {'torso': 0.0, 'brazo_izq': -0.23, 'brazo_der': 0.23, 'pierna_izq': -0.1, 'pierna_der': 0.1}
MATERIAL = {'torso': 0, 'brazo_izq': 1, 'brazo_der': 1, 'pierna_izq': 2, 'pierna_der': 2}
NOMBRES_MAT = ('torso', 'manga', 'pierna')

def construir(id_, nombre, x=0.0, voxel=0.0035, triangulos=18000, coleccion=None):
    T = tablas(id_)
    bm = bmesh.new()
    for parte, tabla in T.items():
        tubo(bm, id_, parte, tabla, 72 if parte == 'torso' else 48)
    me = bpy.data.meshes.new(nombre)
    bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(nombre, me)
    (coleccion or bpy.context.scene.collection).objects.link(ob)
    # 1. Fundir, suavizar uniones y reducir.
    rm = ob.modifiers.new('Fundir', 'REMESH'); rm.mode = 'VOXEL'; rm.voxel_size = voxel
    sm = ob.modifiers.new('Uniones', 'CORRECTIVE_SMOOTH'); sm.factor = 0.5; sm.iterations = 4
    sm.smooth_type = 'SIMPLE'; sm.use_only_smooth = True
    dc = ob.modifiers.new('Reducir', 'DECIMATE')
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    n = sum(len(p.vertices) - 2 for p in ob.evaluated_get(dg).data.polygons)
    dc.ratio = min(1.0, triangulos / max(1, n))
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    nueva = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    ob.modifiers.clear()
    vieja = ob.data
    ob.data = nueva
    bpy.data.meshes.remove(vieja)
    me = ob.data
    me.name = nombre
    # Limpieza: triángulos degenerados y normales coherentes hacia afuera.
    bm = bmesh.new(); bm.from_mesh(me)
    bmesh.ops.dissolve_degenerate(bm, dist=1e-5, edges=bm.edges)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free()
    # 2. Devolver brazos y piernas a su lugar.
    nv = len(me.vertices)
    co = np.empty(nv * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    P = np.stack([co[:, 0], co[:, 2], -co[:, 1]], 1)  # Blender -> juego
    Tsep = {}
    for k, v in T.items():
        Tsep[k] = v.copy(); Tsep[k][:, 1] += separacion(k, v[:, 0])
    # La pertenencia se mide con brazos y piernas aún separados: en reposo el tubo del antebrazo se mete en la
    # cadera, y medida en el lugar final la cadera quedaba pegada al codo (membrana de tela al apuntar).
    Dsep = pertenencia(Tsep, P)
    Wp = suave(Dsep, k=30.0)
    P[:, 0] -= sum(Wp[k] * separacion(k, P[:, 1]) for k in Wp)
    me.vertices.foreach_set('co', np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1).reshape(-1))
    me.update()
    # 3. Pesos de piel.
    Wp = suave(Dsep, k=14.0)
    total = {}
    for parte, m in Wp.items():
        for hueso, w in pesos_parte(parte, P[:, 1], P[:, 0]).items():
            total[hueso] = total.get(hueso, 0) + m * w
    nombres = list(total)
    M = np.stack([total[h] for h in nombres], 1)
    orden = np.argsort(-M, 1)[:, :4]
    filas = np.arange(nv)[:, None]
    top = np.zeros_like(M); top[filas, orden] = M[filas, orden]
    top[top < 0.01] = 0
    top /= top.sum(1, keepdims=True)
    for i, h in enumerate(nombres):
        vg = ob.vertex_groups.new(name=h)
        for v in np.nonzero(top[:, i])[0]:
            vg.add([int(v)], float(top[v, i]), 'REPLACE')
    # 4. Zona (material) y UV por cara.
    Dfin = Dsep
    partes = list(Dfin)
    zona_v = np.argmin(np.stack([Dfin[p] for p in partes], 1), 1)
    for nm in NOMBRES_MAT:
        mat = bpy.data.materials.get(nm) or bpy.data.materials.new(nm)
        me.materials.append(mat)
    uvl = me.uv_layers.new(name='UVMap')
    nl = len(me.loops)
    lv = np.empty(nl, dtype=np.int64); me.loops.foreach_get('vertex_index', lv)
    uv = np.zeros((nl, 2))
    mats = np.zeros(len(me.polygons), dtype=np.int64)
    for p in me.polygons:
        zonas = zona_v[list(p.vertices)]
        parte = partes[np.bincount(zonas).argmax()]
        idx = np.arange(p.loop_start, p.loop_start + p.loop_total)
        vs = lv[idx]
        ym = P[vs, 1].mean()
        # Entrepierna con la tela del pantalón; tapa del hombro con la tela del torso (sin remolino de la proyección
        # cilíndrica del brazo en su extremo).
        if parte == 'torso' and ym < 0.875:
            parte = 'pierna_der' if P[vs, 0].mean() > 0 else 'pierna_izq'
        elif parte.startswith('pierna') and ym > (0.875 if id_ == 'risco' else 0.96):
            parte = 'torso'  # la chaqueta (Risco) o la camisa con cinturón (Vega) cubren la parte alta de la cadera
        elif parte.startswith('brazo') and ym > 1.405:
            parte = 'torso'
        mats[p.index] = MATERIAL[parte]
        cx = CENTRO[parte] if not parte.startswith('brazo') else np.sign(CENTRO[parte]) * CUERPO[id_]['hombroX']
        y0, y1 = RANGO_V[parte.split('_')[0]]
        u = (np.arctan2(P[vs, 0] - cx, P[vs, 2]) / (2 * np.pi)) % 1.0
        if parte == 'pierna_izq':
            u = 1.0 - u  # reflejada: el bolsillo cargo pintado queda por fuera en ambas piernas
        if u.max() - u.min() > 0.5:
            u = np.where(u < 0.5, u + 1.0, u)
        uv[idx, 0] = u
        uv[idx, 1] = (P[vs, 1] - y0) / (y1 - y0)
    uvl.data.foreach_set('uv', uv.reshape(-1))
    me.polygons.foreach_set('material_index', mats)
    me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), dtype=bool))
    me.update()
    ob.location.x = x
    return ob

# ---------------------------------------------------------------- esqueleto y exportación
def esqueleto(nombre, coleccion=None, x=0.0, id_=None):
    datos = json.load(open(os.path.join(RAIZ, 'tools', 'blender', 'esqueleto.json'), encoding='utf-8'))['huesos']
    if id_:
        # Ancho de hombros propio de cada personaje (mismo valor que hombroX en personaje.js).
        for b in datos:
            if b['n'].split('_')[0] in ('hombro', 'codo', 'mano', 'clavicula'):
                b['p'][0] = math.copysign(CUERPO[id_]['hombroX'], b['p'][0])
    hijos = {}
    for b in datos:
        hijos.setdefault(b['padre'], []).append(b)
    arm = bpy.data.armatures.new(nombre)
    ob = bpy.data.objects.new(nombre, arm)
    (coleccion or bpy.context.scene.collection).objects.link(ob)
    ob.location.x = x
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.mode_set(mode='EDIT')
    eb = {}
    for b in datos:
        e = arm.edit_bones.new(b['n'])
        e.head = B(b['p'])
        hs = hijos.get(b['n'], [])
        destino = next((h for h in hs if h['n'] == 'cuello'), hs[0] if hs else None)
        if destino:
            e.tail = B(destino['p'])
        else:
            extra = {'cabeza': (0, 0.2, 0), 'mano_izq': (0, -0.08, 0), 'mano_der': (0, -0.08, 0),
                     'tobillo_izq': (0, -0.12, -0.12), 'tobillo_der': (0, -0.12, -0.12),
                     'clavicula_izq': (-0.07, 0.02, 0), 'clavicula_der': (0.07, 0.02, 0)}[b['n']]
            e.tail = B([b['p'][i] + extra[i] for i in range(3)])
        eb[b['n']] = e
    for b in datos:
        if b['padre']:
            eb[b['n']].parent = eb[b['padre']]
    bpy.ops.object.mode_set(mode='OBJECT')
    return ob

def enlazar(cuerpo, arm):
    cuerpo.location.x = 0
    cuerpo.parent = arm
    md = cuerpo.modifiers.new('Esqueleto', 'ARMATURE')
    md.object = arm

def exportar(salida, ids=None):
    os.makedirs(salida, exist_ok=True)
    escena_original = bpy.context.window.scene
    for id_ in ids or CUERPO:
        esc = bpy.data.scenes.new(f'exportar_{id_}')
        bpy.context.window.scene = esc
        arm = esqueleto(f'esqueleto_{id_}', esc.collection, id_=id_)
        cuerpo = construir(id_, 'cuerpo', coleccion=esc.collection)
        enlazar(cuerpo, arm)
        bpy.context.view_layer.update()
        for o in esc.objects:
            o.select_set(True)
        ruta = os.path.join(salida, f'cuerpo_{id_}.glb')
        bpy.ops.export_scene.gltf(filepath=ruta, export_format='GLB', use_selection=True, use_active_scene=True,
                                  export_skins=True, export_animations=False, export_morph=False,
                                  export_materials='EXPORT', export_texcoords=True, export_normals=True,
                                  export_yup=True)
        print('exportado', ruta, sum(len(p.vertices) - 2 for p in cuerpo.data.polygons), 'triángulos')
        bpy.context.window.scene = escena_original
        for o in list(esc.objects):
            bpy.data.objects.remove(o, do_unlink=True)
        bpy.data.scenes.remove(esc)

if __name__ == '__main__':
    log = os.environ.get('DOMMO_LOG')
    if log:
        sys.stdout = sys.stderr = open(log, 'w', encoding='utf-8')
    try:
        args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
        salida = os.path.abspath(args[0]) if args else os.path.join(RAIZ, 'client', 'public', 'modelos')
        exportar(salida)
        print('OK')
    except Exception:
        import traceback
        traceback.print_exc()
        print('FALLO')
        sys.exit(1)
