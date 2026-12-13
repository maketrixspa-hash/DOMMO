# Cabezas de Vega y Risco hechas en Blender (se ejecuta sin interfaz):
#   blender -b --factory-startup -P tools/blender/cabezas.py -- <carpeta de salida>
#
# Para cada personaje:
#  - Cabeza de juego (~11 000 triángulos) con el mapa UV del juego (frente / nuca),
#    para conservar la alineación de los rasgos pintados.
#  - Cabeza de alta resolución (~77 000 vértices) con piel en relieve (poros y ondulación); su relieve y su
#    oclusión ambiental se hornean en la cabeza de juego (mapas de normales y de oclusión).
#  - Pelo, cejas y barba con hebras: cada mechón crece sobre el cuero cabelludo siguiendo un peinado y se
#    convierte en una tira con textura de hebras transparente (la técnica habitual en juegos).
# Todo se exporta a glTF en el sistema del juego: x a la derecha del personaje, y arriba, frente hacia -z.
import bpy, bmesh, math, random, sys, os
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

# ---------------------------------------------------------------- utilidades
def ss(a, b, x):
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)

def g2(x, y, sx, sy):
    return math.exp(-((x * x) / (sx * sx) + (y * y) / (sy * sy)))

def lerp(a, b, t):
    return a + (b - a) * t

# Juego (x, y, z) -> Blender (x, -z, y); el exportador glTF hace la conversión inversa.
def B(p):
    return Vector((p[0], -p[2], p[1]))

def J(v):
    return (v.x, v.z, -v.y)

# ---------------------------------------------------------------- escultura de rostro
RASGOS = {
    'vega': dict(ancho=0.95, mandibula=1.4, barba=0.0, nariz=0.85, menton=0.8),
    'risco': dict(ancho=1.04, mandibula=1.3, barba=0.9, nariz=1.1, menton=1.1),
}
LINEA_PELO = {
    'vega': dict(frente=0.058, lado=0.028, nuca=-0.08, patilla=0.0),
    'risco': dict(frente=0.071, lado=0.0, nuca=-0.055, patilla=-0.03),
}

def punto_cabeza(vx, vy, vz, r):
    ancho, mandibula, barba, nariz, menton = r['ancho'], r['mandibula'], r['barba'], r['nariz'], r['menton']
    yn = vy
    y = max(yn, -0.9 + 0.25 * abs(vx)) * 0.117
    rx, rzF, rzB = 0.075 * ancho, 0.094, 0.104
    if yn < -0.05:
        t = min(1.0, (-0.05 - yn) / 0.95)
        ts = t * t / (t + 0.12) * 1.12  # arranque suave (pendiente cero en yn = -0.05)
        rx *= 1 - 0.3 * t ** 1.6 * (2 - mandibula)
        rzB *= 1 - 0.55 * ts ** 1.1
        rzF *= 1 - 0.18 * ts
    if yn > 0.55:
        rx *= 1 - 0.1 * (yn - 0.55)
    x = vx * rx
    z = vz * (rzF if vz < 0 else rzB)
    if vz < 0:
        ax = abs(vx)
        z *= 1 - 0.08 * ax * ax
        mx = abs(x)
        d = 0.0
        d += 0.015 * g2(x, y + 0.066, 0.036, 0.034)
        d -= 0.011 * ss(0.03, 0.115, y)
        d -= 0.004 * g2(x, y - 0.011, 0.012, 0.006)
        P, W = 0.0, 0.006
        if -0.036 < y <= 0.012:
            t = (0.012 - y) / 0.048
            P = 0.002 + (0.024 * nariz - 0.002) * t ** 1.25
            W = 0.0055 + 0.0045 * t
        elif -0.046 < y <= -0.036:
            t = (-0.036 - y) / 0.01
            P = 0.024 * nariz * (1 - 0.55 * t * t)
            W = 0.01 + 0.002 * t
        elif -0.055 < y <= -0.046:
            t = (-0.046 - y) / 0.009
            P = 0.0108 * nariz * (1 - t)
            W = 0.012
        d += P * math.exp(-((mx / W) ** 2.4))
        d += 0.0075 * nariz * g2(mx - 0.0125, y + 0.045, 0.0065, 0.0055)
        d += 0.0045 * g2(mx - 0.029, y - 0.02, 0.022, 0.007)
        d -= 0.012 * g2(mx - 0.031, y - 0.002, 0.0135, 0.0095)
        d += 0.0065 * g2(mx - 0.031, y, 0.0095, 0.0055)
        d -= 0.002 * g2(mx - 0.031, y + 0.011, 0.012, 0.003)
        d += (0.0075 if not barba else 0.0085) * g2(mx - 0.047, y + 0.023, 0.016, 0.018)
        d -= 0.0025 * g2(mx - 0.046, y + 0.058, 0.014, 0.016)
        d += 0.006 * g2(x, y + 0.06, 0.02, 0.007) + 0.0025 * g2(x, y + 0.053, 0.004, 0.004)
        d += 0.0055 * g2(x, y + 0.0705, 0.019, 0.005)
        d -= 0.0028 * g2(x, y + 0.0645, 0.023, 0.0015)
        d -= 0.003 * g2(mx - 0.025, y + 0.064, 0.004, 0.004)
        d -= 0.0035 * g2(x, y + 0.08, 0.018, 0.0045)
        d += 0.009 * menton * g2(x, y + 0.095, 0.022, 0.013)
        d -= 0.0018 * g2(x - 0.008, y + 0.077, 0.016, 0.007)
        d += barba * 0.004 * g2(x, y + 0.085, 0.05, 0.035)
        z -= d * (1 - 0.6 * ax)
    if barba:  # volumen de la barba que crece gradualmente bajo el pómulo (sin escalón)
        x *= 1 + barba * 0.05 * ss(-0.1, -0.35, yn)
    return (x, y, z)

def malla_cabeza(nombre, rasgos, segs_w, segs_h):
    """Esfera UV como la de three.js (fi alrededor, theta desde arriba) esculpida con punto_cabeza."""
    verts, caras = [], []
    for j in range(segs_h + 1):
        th = j / segs_h * math.pi
        for i in range(segs_w + 1):
            fi = i / segs_w * 2 * math.pi
            vx, vy, vz = -math.cos(fi) * math.sin(th), math.cos(th), math.sin(fi) * math.sin(th)
            verts.append(B(punto_cabeza(vx, vy, vz, rasgos)))
    for j in range(segs_h):
        for i in range(segs_w):
            a = j * (segs_w + 1) + i
            b = a + segs_w + 1
            caras.append((a, b, b + 1, a + 1))
    me = bpy.data.meshes.new(nombre)
    me.from_pydata(verts, [], caras)
    me.validate()
    ob = bpy.data.objects.new(nombre, me)
    bpy.context.scene.collection.objects.link(ob)
    # Une la costura y los polos.
    bm = bmesh.new(); bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    return ob

AREA = dict(x=0.11, arriba=0.13, abajo=-0.14)

def uv_cabeza(ob):
    """Mismo UV que uvCabeza() del juego: mitad izquierda = proyección frontal, derecha = nuca (x espejado)."""
    me = ob.data
    uvl = me.uv_layers.new(name='UVMap')
    alto = AREA['arriba'] - AREA['abajo']
    for p in me.polygons:
        nz = -p.normal.y  # z del juego
        atras = nz > 0.08
        for li in p.loop_indices:
            v = me.vertices[me.loops[li].vertex_index].co
            x, y = v.x, v.z
            u = min(1, max(0, ((-x if atras else x) + AREA['x']) / (2 * AREA['x']))) * 0.5 + (0.5 if atras else 0)
            uvl.data[li].uv = (u, min(1, max(0, (y - AREA['abajo']) / alto)))

# ---------------------------------------------------------------- densidades (idénticas a anatomia.js)
def densidad_pelo(L):
    def lim(z):
        if z > 0.055: return L['nuca']
        if z > 0.03: return lerp(L['lado'], L['nuca'], (z - 0.03) / 0.025)
        if z > -0.03: return L['lado']
        return lerp(L['lado'], L['frente'], min(1, max(0, (-z - 0.03) / 0.05)))
    def d(x, y, z):
        v = ss(-0.006, 0.01, y - lim(z))
        # Patilla: franja delante de la oreja que baja hasta L['patilla'], con bordes graduales.
        franja = ss(-0.052, -0.04, z) * ss(0.006, -0.012, z) * ss(0.056, 0.066, abs(x))
        v = max(v, franja * ss(L['patilla'] - 0.01, L['patilla'] + 0.01, y))
        # Despeje elíptico alrededor de la oreja: el pelo la rodea a ~1 cm por arriba y por detrás.
        e = math.hypot((y + 0.004) / 0.034, (z - 0.016) / 0.021)
        oreja = ss(0.05, 0.062, abs(x)) * ss(1.15, 0.9, e)
        return v * (1 - oreja)
    return d

def densidad_barba(x, y, z):
    if z > 0.015: return 0.0
    ax = abs(x)
    linea = -0.058 + min(1, max(0, (ax - 0.032) / 0.04)) * 0.062
    d = ss(-0.007, 0.012, linea - y)
    d = max(d, ss(0.03, 0.012, y) * ss(0.058, 0.068, ax) * ss(-0.05, -0.04, z) * ss(0.012, 0.0, z))
    bigote = ss(0.0045, 0.0015, abs(y + 0.0545)) * ss(0.03, 0.024, ax)
    d = max(d, bigote)
    labios = ss(0.0085, 0.006, abs(y + 0.0655)) * ss(0.026, 0.021, ax)
    d *= 1 - labios
    d *= ss(0.012, -0.012, z)
    return d

# ---------------------------------------------------------------- hebras
class Superficie:
    def __init__(self, ob):
        me = ob.data
        self.bvh = BVHTree.FromPolygons([v.co.copy() for v in me.vertices], [tuple(p.vertices) for p in me.polygons])
        tris = []
        me.calc_loop_triangles()
        for t in me.loop_triangles:
            a, b, c = (me.vertices[i].co.copy() for i in t.vertices)
            tris.append((a, b, c, t.area))
        self.tris = tris
        areas = np.array([t[3] for t in tris])
        self.acum = np.cumsum(areas) / areas.sum()

    def muestra(self, rnd):
        k = int(np.searchsorted(self.acum, rnd.random()))
        a, b, c, _ = self.tris[min(k, len(self.tris) - 1)]
        r1, r2 = rnd.random(), rnd.random()
        if r1 + r2 > 1: r1, r2 = 1 - r1, 1 - r2
        return a + (b - a) * r1 + (c - a) * r2

    def cerca(self, p):
        loc, nor, _, _ = self.bvh.find_nearest(p)
        return loc, nor

def crecer(sup, raiz, direccion_en, largo, pasos, despegue, rnd, gravedad=0.0, ondulacion=0.0):
    """Hebra que avanza pegada a la superficie: en cada paso sigue el peinado y se mantiene a 'despegue(t)' del cuero."""
    pts, nors = [], []
    p = raiz.copy()
    fase = rnd.random() * 6.28
    for k in range(pasos + 1):
        t = k / pasos
        loc, nor = sup.cerca(p)
        nor = nor.normalized()
        pos = loc + nor * despegue(t)
        if gravedad and k > 0:
            pos.z -= gravedad * t * t * largo
        pts.append(pos); nors.append(nor)
        d = direccion_en(loc, nor)
        d = (d - nor * d.dot(nor)).normalized()
        lado = d.cross(nor).normalized()
        d = (d + lado * math.sin(fase + t * 5) * ondulacion).normalized()
        p = loc + d * (largo / pasos)
    return pts, nors

def tira(bm, uvl, col, pts, nors, ancho, columna, columnas=4, oscuro=0.55, afinar=0.65, giro=0.0):
    """Tira (cara plana sobre el cuero) a lo largo de la hebra. u = columna del atlas, v = raíz (0) a punta (1)."""
    n = len(pts)
    filas = []
    for k in range(n):
        t = k / (n - 1)
        tan = (pts[min(k + 1, n - 1)] - pts[max(k - 1, 0)]).normalized()
        lado = tan.cross(nors[k]).normalized()
        if giro:
            lado = (lado * math.cos(giro) + nors[k] * math.sin(giro)).normalized()
        w = ancho * (1 - afinar * t) * 0.5
        filas.append((bm.verts.new(pts[k] - lado * w), bm.verts.new(pts[k] + lado * w), t))
    u0, u1 = columna / columnas, (columna + 1) / columnas
    for k in range(n - 1):
        a, b, ta = filas[k]
        c, d, tb = filas[k + 1]
        f = bm.faces.new((a, b, d, c))
        f.smooth = True
        for loop, (u, v) in zip(f.loops, ((u0, ta), (u1, ta), (u1, tb), (u0, tb))):
            loop[uvl].uv = (u, v)
            g = lerp(oscuro, 1.0, min(1, v * 1.4))
            loop[col] = (g, g, g, 1.0)

def objeto_hebras(nombre):
    me = bpy.data.meshes.new(nombre)
    ob = bpy.data.objects.new(nombre, me)
    bpy.context.scene.collection.objects.link(ob)
    bm = bmesh.new()
    uvl = bm.loops.layers.uv.new('UVMap')
    col = bm.loops.layers.color.new('Col')
    return ob, bm, uvl, col

def cerrar(ob, bm):
    bm.normal_update()
    bm.to_mesh(ob.data)
    bm.free()
    return ob

def pelo_risco(sup, rnd):
    ob, bm, uvl, col = objeto_hebras('pelo')
    dens = densidad_pelo(LINEA_PELO['risco'])
    def peinado(loc, nor):
        x, y, z = J(loc)
        return B((x * 0.15, -0.45 * (1 - max(0, J(nor)[1])), 1.0))  # hacia la nuca; en los costados, hacia atrás y abajo
    hechos, intentos = 0, 0
    while hechos < 3200 and intentos < 60000:
        intentos += 1
        p = sup.muestra(rnd)
        x, y, z = J(p)
        if rnd.random() > dens(x, y, z): continue
        capa = hechos % 3
        largo = lerp(0.013, 0.05, ss(-0.01, 0.1, y)) * (0.8 + 0.4 * rnd.random())
        volumen = 0.002 + 0.004 * ss(0.03, 0.11, y)
        despegue = lambda t, c=capa, v=volumen: 0.0008 + c * 0.0012 + v * math.sin(math.pi * min(1, t * 1.2)) * (0.6 + 0.4 * c / 2)
        pts, nors = crecer(sup, p, peinado, largo, 6, despegue, rnd, ondulacion=0.12)
        tira(bm, uvl, col, pts, nors, ancho=lerp(0.0045, 0.008, ss(0, 0.1, y)), columna=rnd.randrange(4), oscuro=0.62 + 0.12 * capa)
        hechos += 1
    return cerrar(ob, bm)

def pelo_vega(sup, rnd):
    ob, bm, uvl, col = objeto_hebras('pelo')
    dens = densidad_pelo(LINEA_PELO['vega'])
    nudo = B((0.0, -0.035, 0.095))
    def peinado(loc, nor):
        return (nudo - loc).normalized()
    hechos, intentos = 0, 0
    while hechos < 2600 and intentos < 60000:
        intentos += 1
        p = sup.muestra(rnd)
        x, y, z = J(p)
        if rnd.random() > dens(x, y, z): continue
        dist = (nudo - p).length
        capa = hechos % 3
        largo = min(dist * 0.95, 0.12) * (0.85 + 0.15 * rnd.random())
        despegue = lambda t, c=capa: 0.0007 + c * 0.0009 + 0.0012 * math.sin(math.pi * t)
        pts, nors = crecer(sup, p, peinado, largo, 7, despegue, rnd, ondulacion=0.05)
        tira(bm, uvl, col, pts, nors, ancho=0.006, columna=rnd.randrange(4), oscuro=0.62 + 0.1 * capa, afinar=0.3)
        hechos += 1
    # Coleta: mechones que salen del elástico, caen hacia atrás y abajo con algo de volumen.
    raiz = Vector((0.0, -0.035, 0.1))
    for k in range(420):
        a = rnd.random() * 6.283
        r0 = 0.011 * math.sqrt(rnd.random())
        largo = 0.13 + 0.06 * rnd.random()
        pts, nors = [], []
        for i in range(9):
            t = i / 8
            ensanche = r0 * (1 + 1.6 * math.sin(min(1, t * 1.3) * math.pi * 0.8)) * (1 - 0.5 * t)
            px = math.cos(a) * ensanche + (rnd.random() - 0.5) * 0.002 * t
            pz = raiz[2] + 0.03 * math.sin(t * 1.4) + math.sin(a) * ensanche * 0.6
            py = raiz[1] - largo * t * (0.4 + 0.6 * t)
            pts.append(B((px, py, pz)))
            nors.append(B((math.cos(a), 0.0, math.sin(a))).normalized())
        tira(bm, uvl, col, pts, nors, ancho=0.007, columna=rnd.randrange(4), oscuro=0.5, afinar=0.55, giro=0.5)
    return cerrar(ob, bm)

def barba_risco(sup, rnd):
    ob, bm, uvl, col = objeto_hebras('barba')
    def peinado(loc, nor):
        x, y, z = J(loc)
        bigote = -0.06 < y < -0.049 and abs(x) < 0.03
        if bigote:
            return B((math.copysign(0.7, x), -1.0, 0.0))
        return B((x * 2.0, -1.0, -0.25))
    hechos, intentos = 0, 0
    while hechos < 3600 and intentos < 90000:
        intentos += 1
        p = sup.muestra(rnd)
        x, y, z = J(p)
        d = densidad_barba(x, y, z)
        if d <= 0 or rnd.random() > d: continue
        capa = hechos % 2
        menton = ss(-0.07, -0.1, y)
        largo = (0.006 + 0.008 * menton) * (0.7 + 0.6 * rnd.random()) * (0.6 + 0.4 * d)
        despegue = lambda t, c=capa: 0.0004 + c * 0.0008 + 0.0018 * t
        pts, nors = crecer(sup, p, peinado, largo, 3, despegue, rnd, ondulacion=0.35)
        tira(bm, uvl, col, pts, nors, ancho=0.0036, columna=rnd.randrange(4), oscuro=0.6, afinar=0.5)
        hechos += 1
    return cerrar(ob, bm)

def cejas(sup, rnd, densidad=1.0):
    ob, bm, uvl, col = objeto_hebras('cejas')
    for s in (-1, 1):
        for k in range(int(150 * densidad)):
            t = rnd.random()
            x = s * (0.012 + t * 0.04)
            y = 0.019 + math.sin(t * math.pi * 0.9) * 0.006 - t * 0.002 + (rnd.random() - 0.5) * 0.0045 * (1.2 - t)
            loc, nor = sup.cerca(B((x, y, -0.2)))
            loc, nor = sup.cerca(B((x, y, -0.09)))
            dirc = lambda l, n, s=s, t=t: B((s * 1.0, 0.35 - 0.5 * t, 0.0))
            largo = 0.006 + 0.004 * rnd.random()
            pts, nors = crecer(sup, loc, dirc, largo, 2, lambda tt: 0.0005 + 0.0006 * tt, rnd)
            tira(bm, uvl, col, pts, nors, ancho=0.0022, columna=rnd.randrange(4), oscuro=0.6, afinar=0.6)
    return cerrar(ob, bm)

# ---------------------------------------------------------------- textura de hebras (atlas 4 columnas)
def textura_hebras(ruta, n=1024, semilla=7):
    rnd = np.random.default_rng(semilla)
    col = n // 4
    img = np.zeros((n, n, 4), dtype=np.float32)
    v = (np.arange(n) + 0.5) / n  # 0 = raíz (abajo), 1 = punta (arriba)
    for c in range(4):
        u = (np.arange(col) + 0.5) / col
        cuerpo = np.clip(1 - np.abs(u - 0.5) * 2, 0, 1) ** 0.6           # mechón más denso al centro
        alfa = np.zeros((n, col), np.float32)
        gris = np.zeros((n, col), np.float32)
        for _ in range(int(col * 0.9)):
            x0 = rnd.uniform(0, col)
            fin = rnd.uniform(0.62, 1.0)                                   # cada hebra termina a distinta altura
            curva = rnd.uniform(-0.05, 0.05) * col
            ancho = rnd.uniform(0.7, 1.6)
            g = rnd.uniform(0.55, 1.0)
            x = x0 + curva * v * v
            w = np.clip(1 - np.abs(np.arange(col)[None, :] + 0.5 - x[:, None]) / ancho, 0, 1)
            w *= (v < fin)[:, None] * np.clip((fin - v) / 0.12, 0, 1)[:, None]
            nuevo = w > alfa
            gris = np.where(nuevo, g * (0.85 + 0.15 * np.cos(v * 40 + x0)[:, None]), gris)
            alfa = np.maximum(alfa, w)
        # Relleno de fondo del mechón (oscuro, entre hebras) para que la tira cubra el cuero cabelludo.
        fondo = (cuerpo[None, :] * np.clip(1 - v / 0.85, 0, 1)[:, None] ** 0.7) * 0.85
        gris = np.where(alfa > fondo, 0.72 + 0.28 * gris, 0.66)   # poco contraste: sin motas claras
        alfa = np.maximum(alfa, fondo)
        alfa *= np.clip(v / 0.07, 0, 1)[:, None] ** 0.8            # raíz que se desvanece: sin cortes cuadrados
        bloque = img[:, c * col:(c + 1) * col]
        bloque[..., 0] = bloque[..., 1] = bloque[..., 2] = gris
        bloque[..., 3] = alfa
    im = bpy.data.images.new('hebras', n, n, alpha=True)
    im.pixels.foreach_set(img.reshape(-1))  # fila 0 = abajo (v = 0)
    im.filepath_raw = ruta
    im.file_format = 'PNG'
    im.save()

# ---------------------------------------------------------------- horneado
def _nodos(m):
    try:
        m.use_nodes = True  # en Blender 5 los materiales siempre usan nodos
    except Exception:
        pass

def preparar_cycles():
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = 12
    sc.cycles.use_denoising = False
    sc.render.bake.margin = 8

def material_piel_alta():
    m = bpy.data.materials.new('piel_alta')
    _nodos(m)
    nt = m.node_tree
    bsdf = nt.nodes['Principled BSDF']
    coord = nt.nodes.new('ShaderNodeTexCoord')
    poros = nt.nodes.new('ShaderNodeTexVoronoi'); poros.inputs['Scale'].default_value = 1400
    onda = nt.nodes.new('ShaderNodeTexNoise'); onda.inputs['Scale'].default_value = 160; onda.inputs['Detail'].default_value = 6
    mezcla = nt.nodes.new('ShaderNodeMath'); mezcla.operation = 'MULTIPLY_ADD'; mezcla.inputs[1].default_value = 0.35
    bump = nt.nodes.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.35; bump.inputs['Distance'].default_value = 0.0004
    nt.links.new(coord.outputs['Object'], poros.inputs['Vector'])
    nt.links.new(coord.outputs['Object'], onda.inputs['Vector'])
    nt.links.new(onda.outputs['Fac'], mezcla.inputs[0])
    nt.links.new(poros.outputs['Distance'], mezcla.inputs[2])
    nt.links.new(mezcla.outputs[0], bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    return m

def hornear(baja, alta, tipo, ruta, tam=512, color=False):
    img = bpy.data.images.new(os.path.basename(ruta), tam, tam, alpha=False, float_buffer=False)
    if not color:
        img.colorspace_settings.name = 'Non-Color'
    m = baja.active_material
    nodo = m.node_tree.nodes.new('ShaderNodeTexImage')
    nodo.image = img
    m.node_tree.nodes.active = nodo
    bpy.ops.object.select_all(action='DESELECT')
    alta.select_set(True); baja.select_set(True)
    bpy.context.view_layer.objects.active = baja
    bpy.ops.object.bake(type=tipo, use_selected_to_active=True, cage_extrusion=0.003, max_ray_distance=0.012, margin=8)
    img.filepath_raw = ruta
    img.file_format = 'PNG'
    img.save()
    m.node_tree.nodes.remove(nodo)

def exportar(objetos, ruta):
    # Selección explícita: sin interfaz, el cubo de la escena de fábrica puede seguir seleccionado.
    nombres = {o.name for o in objetos}
    bpy.context.view_layer.update()
    for o in bpy.data.objects:
        try:
            o.select_set(o.name in nombres)
        except RuntimeError:
            pass  # objeto fuera de esta capa de vista
    bpy.context.view_layer.objects.active = objetos[0]
    print('exportando', ruta, sorted(o.name for o in bpy.context.selected_objects))
    opciones = dict(filepath=ruta, export_format='GLB', use_selection=True, export_yup=True, export_apply=True, use_active_scene=True,
                    export_normals=True, export_tangents=True, export_texcoords=True, export_materials='NONE')
    for extra in (dict(export_vertex_color='ACTIVE'), dict(export_colors=True), {}):
        try:
            bpy.ops.export_scene.gltf(**opciones, **extra)
            return
        except TypeError:
            continue

# ---------------------------------------------------------------- principal
def limpiar():
    for nombre in [o.name for o in bpy.context.scene.objects]:
        bpy.data.objects.remove(bpy.data.objects[nombre], do_unlink=True)

def personaje(id_, salida):
    limpiar()
    rnd = random.Random(11 if id_ == 'vega' else 23)
    r = RASGOS[id_]
    baja = malla_cabeza('cabeza', r, 88, 64)
    uv_cabeza(baja)
    mb = bpy.data.materials.new('baja'); _nodos(mb)
    baja.data.materials.append(mb)
    alta = malla_cabeza('alta', r, 320, 240)
    alta.data.materials.append(material_piel_alta())
    preparar_cycles()
    hornear(baja, alta, 'NORMAL', os.path.join(salida, f'cabeza_{id_}_normal.png'))
    hornear(baja, alta, 'AO', os.path.join(salida, f'cabeza_{id_}_ao.png'))
    sup = Superficie(alta)
    pelo = pelo_risco(sup, rnd) if id_ == 'risco' else pelo_vega(sup, rnd)
    objs = [baja, pelo, cejas(sup, rnd, 1.0 if id_ == 'risco' else 0.7)]
    if id_ == 'risco':
        objs.append(barba_risco(sup, rnd))
    bpy.data.objects.remove(alta, do_unlink=True)
    exportar(objs, os.path.join(salida, f'cabeza_{id_}.glb'))
    info = {o.name: len(o.data.polygons) for o in objs}
    print('LISTO', id_, info)

def exportar_cabezas(salida, solo=None):
    salida = os.path.abspath(salida)
    os.makedirs(salida, exist_ok=True)
    ventana = bpy.context.window
    previa, capa_previa = (ventana.scene, ventana.view_layer) if ventana else (None, None)
    recursos = (bpy.data.meshes, bpy.data.materials, bpy.data.images)
    previos = [set(tipo) for tipo in recursos]
    # Con interfaz se trabaja en una escena aparte; sin interfaz (blender -b) se usa la escena vacía de fábrica.
    escena = bpy.data.scenes.new("DOMO · exportación de cabezas") if ventana else None
    if ventana:
        ventana.scene = escena
    else:
        # Sin interfaz no hay escena del usuario: se quitan el cubo, la cámara y la luz de fábrica.
        for nombre in [o.name for o in bpy.data.objects]:
            bpy.data.objects.remove(bpy.data.objects[nombre], do_unlink=True)
    try:
        for id_ in ([solo] if solo else ['vega', 'risco']):
            personaje(id_, salida)
        textura_hebras(os.path.join(salida, 'hebras.png'))
        print('TERMINADO')
    finally:
        limpiar()
        if ventana:
            ventana.scene = previa
            ventana.view_layer = capa_previa
            bpy.data.scenes.remove(escena)
        for tipo, antes in zip(recursos, previos):
            for recurso in set(tipo) - antes:
                tipo.remove(recurso)

if __name__ == '__main__':
    # El alias de la Microsoft Store no entrega la consola: el registro va a un archivo si se pide.
    if os.environ.get('DOMMO_LOG'):
        sys.stdout = sys.stderr = open(os.environ['DOMMO_LOG'], 'w', buffering=1, encoding='utf-8')
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    try:
        exportar_cabezas(argv[0] if argv else 'client/public/modelos', argv[1] if len(argv) > 1 else None)
    except Exception:
        import traceback
        traceback.print_exc()
        print('FALLO')
