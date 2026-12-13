# AK-47, pistola y francotirador de DOMO (modelos originales de estilo genérico) para primera y tercera persona.
#   powershell -ExecutionPolicy Bypass -File tools/blender/ejecutar.ps1 tools/blender/armas.py docs/modelos [carpeta_vistas]
#
# Usa las herramientas de fusil.py (cajas, cilindros, perfiles y lofts con bisel), pero aquí las medidas del juego
# van directo al GLB: escala 1 y sin desplazamiento. Ejes del arma en el juego: x derecha, y arriba, -z hacia la boca.
# client/src/render/arma.js corre cada modelo en z para que la empuñadura quede donde la esperan las manos.
# El cargador de cada arma es un objeto propio («Cargador») para la animación de recarga.
import bpy, bmesh, math, os, sys
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fusil
from fusil import caja, cilindro, perfil, loft

fusil.ESCALA = 1.0
fusil.ORIGEN = (0.0, 0.0, 0.0)
V = fusil.V
fusil.MATERIALES.update({
    'Madera barnizada': (0.16, 0.062, 0.026, 0.0, 0.5),
    'Baquelita rojiza': (0.11, 0.032, 0.02, 0.0, 0.45),
    'Polímero oliva': (0.085, 0.085, 0.055, 0.0, 0.8),
    'Lente': (0.02, 0.04, 0.07, 0.0, 0.06),
    'Puntos de mira': (0.8, 0.8, 0.7, 0.0, 0.5),
})

# ------------------------------------------------------------------ herramientas
def anillo(c, ex, ey, rx, ry_pos, ry_neg, n=16, e=2.5):
    # Superelipse en el plano (ex, ey) alrededor de c; ry_pos hacia +ey y ry_neg hacia -ey.
    c, ex, ey = Vector(c), Vector(ex), Vector(ey)
    pts = []
    for i in range(n):
        t = 2 * math.pi * i / n
        co, si = math.cos(t), math.sin(t)
        a = rx * math.copysign(abs(co) ** (2 / e), co)
        b = (ry_pos if si >= 0 else ry_neg) * math.copysign(abs(si) ** (2 / e), si)
        p = c + ex * a + ey * b
        pts.append((p.x, p.y, p.z))
    return pts

def tubo_z(nombre, secciones, mat, parte, n=20, e=2.5, bisel=0.0015):
    # secciones: (z, y centro, radio x, alto hacia arriba, alto hacia abajo), de atrás hacia adelante o al revés.
    return loft(nombre, [anillo((0, y, z), (1, 0, 0), (0, 1, 0), rx, ra, rb, n, e) for z, y, rx, ra, rb in secciones], mat, parte, bisel)

def marco_camino(p0, p1, t):
    # Punto y ejes de una recta (z, y) → (z, y): ey apunta hacia adelante, perpendicular al eje.
    z = p0[0] + (p1[0] - p0[0]) * t
    y = p0[1] + (p1[1] - p0[1]) * t
    tz, ty = p1[0] - p0[0], p1[1] - p0[1]
    l = math.hypot(tz, ty)
    tz, ty = tz / l, ty / l
    return (0, y, z), (0, -tz, ty)

def tubo_recto(nombre, p0, p1, secciones, mat, parte, n=20, e=2.8, bisel=0.0015):
    # Empuñaduras: secciones (t, medio ancho, hacia adelante, hacia atrás) a lo largo de p0 → p1.
    anillos = []
    for t, w, fr, at in secciones:
        c, ey = marco_camino(p0, p1, t)
        anillos.append(anillo(c, (1, 0, 0), ey, w, fr, at, n, e))
    return loft(nombre, anillos, mat, parte, bisel)

def tubo_curvo(nombre, centro, secciones, mat, parte, n=16, e=4.0, bisel=0.002):
    # centro(t) → (z, y); secciones (t, medio ancho, adelante, atrás) perpendiculares a la curva.
    anillos = []
    for t, w, fr, at in secciones:
        d = 1e-3
        a, b = centro(max(0, t - d)), centro(min(1.2, t + d))
        z, y = centro(t)
        tz, ty = b[0] - a[0], b[1] - a[1]
        l = math.hypot(tz, ty)
        anillos.append(anillo((0, y, z), (1, 0, 0), (0, -tz / l, ty / l), w, fr, at, n, e))
    return loft(nombre, anillos, mat, parte, bisel)

def franja_curva(nombre, centro, t0, t1, desplaz, x, ancho, mat, parte, pasos=12, grosor=0.0012):
    # Nervio delgado que sigue la curva del cargador en la cara lateral x.
    secs = []
    for i in range(pasos + 1):
        t = t0 + (t1 - t0) * i / pasos
        d = 1e-3
        a, b = centro(max(0, t - d)), centro(t + d)
        z, y = centro(t)
        tz, ty = b[0] - a[0], b[1] - a[1]
        l = math.hypot(tz, ty)
        ny, nz = -tz / l, ty / l
        cy, cz = y + ny * desplaz, z + nz * desplaz
        s = math.copysign(1, x)
        x0, x1 = x, x + s * grosor
        h = ancho / 2
        secs.append([(x0, cy - ny * h, cz - nz * h), (x1, cy - ny * h, cz - nz * h), (x1, cy + ny * h, cz + nz * h), (x0, cy + ny * h, cz + nz * h)])
    return loft(nombre, secs, mat, parte, 0.0003)

def extruir_z(nombre, puntos, z0, z1, mat, parte, bisel=0.0012, angulo=35):
    # Sección [(x, y)] extruida de z0 a z1 (corredera, armazón).
    bm = bmesh.new()
    a = [bm.verts.new(V(x, y, z0)) for x, y in puntos]
    b = [bm.verts.new(V(x, y, z1)) for x, y in puntos]
    n = len(puntos)
    bm.faces.new(a[::-1])
    bm.faces.new(b)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((a[i], a[j], b[j], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return fusil.objeto(nombre, bm, mat, parte, bisel, angulo=angulo)

def esfera(nombre, c, r, mat, parte, escala=(1, 1, 1)):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=16, v_segments=10, radius=r)
    for v in bm.verts:
        v.co = V(c[0] + v.co.x * escala[0], c[1] + v.co.z * escala[1], c[2] - v.co.y * escala[2])
    return fusil.objeto(nombre, bm, mat, parte, 0)

def varilla(nombre, p0, p1, r, mat, parte, n=14):
    p0, p1 = Vector(p0), Vector(p1)
    d = (p1 - p0).normalized()
    ex = d.cross(Vector((0, 1, 0)))
    if ex.length < 1e-4:
        ex = d.cross(Vector((1, 0, 0)))
    ex.normalize()
    ey = d.cross(ex).normalized()
    return loft(nombre, [anillo(p0, ex, ey, r, r, r, n, 2), anillo(p1, ex, ey, r, r, r, n, 2)], mat, parte, 0.0006)

def parche_cilindro(nombre, y_eje, r0, r1, a0, a1, z0, z1, mat, parte, grosor=0.0008, pasos=6):
    # Lámina curva sobre un cilindro a lo largo de z (ventanas, estrías del cañón, puertos del freno).
    def arco(z, r, dr):
        return [((r + dr) * math.cos(a0 + (a1 - a0) * i / pasos), y_eje + (r + dr) * math.sin(a0 + (a1 - a0) * i / pasos), z) for i in range(pasos + 1)]
    secs = []
    for z, r in ((z0, r0), (z1, r1)):
        secs.append(arco(z, r, -0.0002) + arco(z, r, grosor)[::-1])
    return loft(nombre, secs, mat, parte, 0)

def caja_eje(nombre, p0, p1, t, desplaz, x, tam, mat, parte, bisel=0.0004):
    # Caja alineada con una empuñadura inclinada: t a lo largo de p0 → p1, desplazada en la normal.
    c, ey = marco_camino(p0, p1, t)
    ang = math.atan2(p1[0] - p0[0], -(p1[1] - p0[1]))  # inclinación respecto de la vertical
    return caja(nombre, (x, c[1] + ey[1] * desplaz, c[2] + ey[2] * desplaz), tam, mat, parte, bisel, rot_x=-ang)

# ------------------------------------------------------------------ AK-47 (fusil de cerrojo rotativo, estilo genérico)
def ak47():
    EJE = 0.025  # altura del ánima; línea de miras a 0,07
    P = 'Cajón'
    perfil('cajon', [(0.078, 0.03), (0.078, -0.006), (0.07, -0.013), (-0.088, -0.013), (-0.092, -0.02), (-0.168, -0.02),
                     (-0.176, -0.012), (-0.176, 0.03)], 0.032, 'Acero pavonado', P, bisel=0.0015)
    tubo_z('tapa', [(0.073, 0.03, 0.0163, 0.005, 0.0012), (0.068, 0.03, 0.0163, 0.02, 0.0012), (-0.146, 0.03, 0.0163, 0.021, 0.0012),
                    (-0.151, 0.03, 0.0163, 0.008, 0.0012)], 'Acero pavonado', P, e=2.2)
    for i, z in enumerate((0.04, 0.008, -0.024, -0.056, -0.088, -0.12)):
        tubo_z(f'nervio_tapa_{i}', [(z + 0.003, 0.03, 0.0171, 0.0218, 0.0012), (z - 0.003, 0.03, 0.0171, 0.0218, 0.0012)], 'Acero pavonado', P, e=2.2, bisel=0.0006)
    cilindro('boton_resorte', (0, 0.044, 0.077), 0.0045, 0.008, 'Bordes con roce', P, segs=16)
    for z, y in ((0.062, 0.0), (0.047, 0.0), (-0.02, -0.006), (-0.152, 0.0), (-0.162, 0.014), (-0.142, 0.02)):
        for s in (-1, 1):
            cilindro(f'remache_{z}_{y}_{s}', (s * 0.0162, y, z), 0.0022, 0.0016, 'Bordes con roce', P, eje='x', segs=10)
    for s in (-1, 1):
        caja(f'hoyuelo_{s}', (s * 0.0161, 0.004, -0.131), (0.0012, 0.008, 0.026), 'Hendiduras', P, bisel=0.0003)
    caja('ventana', (0.0161, 0.021, -0.066), (0.0012, 0.011, 0.056), 'Hendiduras', P, bisel=0.0003)
    caja('portacierre', (0.0169, 0.0305, -0.06), (0.0024, 0.0055, 0.14), 'Bordes con roce', P, bisel=0.0006)
    cilindro('manija_carga', (0.025, 0.031, -0.122), 0.0034, 0.018, 'Acero pavonado', P, eje='x', segs=12)
    cilindro('manija_pomo', (0.035, 0.031, -0.122), 0.0056, 0.008, 'Acero pavonado', P, eje='x', segs=14)
    caja('selector', (0.0174, 0.019, 0.012), (0.0025, 0.011, 0.1), 'Acero pavonado', P, bisel=0.0008)
    caja('selector_uña', (0.019, 0.011, -0.034), (0.004, 0.012, 0.011), 'Acero pavonado', P, bisel=0.001)
    cilindro('selector_eje', (0.0178, 0.018, 0.058), 0.005, 0.003, 'Bordes con roce', P, eje='x', segs=14)

    R = 'Alza y guion'
    perfil('alza_base', [(-0.147, 0.03), (-0.147, 0.05), (-0.158, 0.056), (-0.2, 0.06), (-0.205, 0.03)], 0.026, 'Acero pavonado', R, bisel=0.0015)
    caja('alza_hoja', (0, 0.0605, -0.172), (0.018, 0.003, 0.05), 'Acero pavonado', R, bisel=0.0006)
    caja('alza_corredera', (0, 0.0625, -0.18), (0.022, 0.006, 0.01), 'Bordes con roce', R, bisel=0.0008)
    for s in (-1, 1):
        caja(f'alza_oreja_{s}', (s * 0.0056, 0.066, -0.149), (0.006, 0.008, 0.004), 'Acero pavonado', R, bisel=0.0006)
    perfil('guion_base', [(-0.498, 0.012), (-0.498, 0.04), (-0.505, 0.05), (-0.527, 0.05), (-0.532, 0.04), (-0.532, 0.012)], 0.022, 'Acero pavonado', R, bisel=0.0015)
    for s in (-1, 1):
        caja(f'guion_oreja_{s}', (s * 0.0095, 0.063, -0.516), (0.003, 0.026, 0.018), 'Acero pavonado', R, bisel=0.001)
    cilindro('guion', (0, 0.06, -0.516), 0.0016, 0.02, 'Acero pavonado', R, eje='y', segs=10, bisel=0.0003)
    caja('tetón_bayoneta', (0, 0.007, -0.52), (0.008, 0.01, 0.02), 'Acero pavonado', R, bisel=0.001)

    C = 'Cañón y gases'
    cilindro('cañón', (0, EJE, -0.355), 0.0095, 0.36, 'Acero pavonado', C, segs=24)
    r = 0.0118
    corte = lambda y: -0.566 - 0.9 * (y - EJE)
    ring0 = [(r * math.cos(a), EJE + r * math.sin(a), -0.534) for a in (2 * math.pi * i / 24 for i in range(24))]
    ring1 = [(x, y, corte(y)) for x, y, _ in ring0]
    loft('compensador', [ring0, ring1], 'Acero pavonado', C, bisel=0.0008)
    ra = 0.0052
    dentro = [(ra * math.cos(a), EJE + ra * math.sin(a)) for a in (2 * math.pi * i / 16 for i in range(16))]
    loft('ánima', [[(x, y, corte(y) - 0.0002) for x, y in dentro], [(x, y, corte(y) - 0.0005) for x, y in dentro]], 'Hendiduras', C, bisel=0)
    perfil('bloque_gases', [(-0.405, 0.012), (-0.405, 0.064), (-0.425, 0.064), (-0.438, 0.048), (-0.438, 0.012)], 0.022, 'Acero pavonado', C, bisel=0.0015)
    cilindro('tubo_gases', (0, 0.054, -0.388), 0.0085, 0.034, 'Acero pavonado', C, segs=20)
    cilindro('baqueta', (0, EJE - 0.0165, -0.46), 0.0028, 0.15, 'Bordes con roce', C, segs=12)
    cilindro('anilla_delantera', (-0.0125, 0.03, -0.43), 0.0062, 0.003, 'Bordes con roce', C, eje='x', segs=14)

    M = 'Guardamanos de madera'
    inf = [(-0.188, 0.016, 0.0225, 0.016, 0.026), (-0.197, 0.016, 0.026, 0.018, 0.031), (-0.212, 0.016, 0.0265, 0.018, 0.032),
           (-0.345, 0.016, 0.0265, 0.018, 0.032), (-0.364, 0.016, 0.0245, 0.017, 0.028), (-0.371, 0.016, 0.021, 0.013, 0.022)]
    tubo_z('guardamanos_inf', inf, 'Madera barnizada', M, e=2.4, n=24)
    for s in (-1, 1):
        for b in (0.009, -0.006):
            ry = 0.018 if b > 0 else 0.032
            xs = 0.0265 * (1 - abs(b / ry) ** 2.4) ** (1 / 2.4)
            caja(f'canal_{s}_{b}', (s * (xs - 0.0002), 0.016 + b, -0.279), (0.0014, 0.0032, 0.125), 'Hendiduras', M, bisel=0.0003)
    for z0, z1 in ((-0.184, -0.193), (-0.366, -0.378)):
        tubo_z(f'abrazadera_{z0}', [(z0, 0.016, 0.0258, 0.0185, 0.03), (z1, 0.016, 0.0258, 0.0185, 0.03)], 'Acero pavonado', M, e=2.4, n=24, bisel=0.0008)
    tubo_z('guardamanos_sup', [(-0.205, 0.053, 0.012, 0.011, 0.007), (-0.211, 0.053, 0.0155, 0.0145, 0.009),
                               (-0.36, 0.053, 0.0155, 0.0145, 0.009), (-0.369, 0.053, 0.012, 0.011, 0.007)], 'Madera barnizada', M, e=2.3)

    G = 'Guardamonte y gatillo'
    perfil('guardamonte', [(-0.004, -0.013), (-0.004, -0.04), (-0.011, -0.047), (-0.083, -0.047), (-0.088, -0.04), (-0.088, -0.013),
                           (-0.083, -0.013), (-0.083, -0.037), (-0.079, -0.041), (-0.015, -0.041), (-0.01, -0.036), (-0.01, -0.013)],
           0.01, 'Acero pavonado', G, bisel=0.001)
    perfil('gatillo', [(-0.036, -0.013), (-0.042, -0.025), (-0.041, -0.036), (-0.035, -0.034), (-0.033, -0.024), (-0.031, -0.013)], 0.006, 'Bordes con roce', G, bisel=0.0007)
    perfil('retén_cargador', [(-0.088, -0.013), (-0.088, -0.03), (-0.092, -0.038), (-0.096, -0.036), (-0.094, -0.013)], 0.014, 'Acero pavonado', G, bisel=0.0008)

    E = 'Empuñadura'
    p0, p1 = (0.016, -0.008), (0.062, -0.118)
    tubo_recto('empuñadura', p0, p1, [(0.0, 0.0135, 0.017, 0.016), (0.1, 0.014, 0.018, 0.017), (0.5, 0.0148, 0.0185, 0.018),
                                       (0.9, 0.0142, 0.0175, 0.017), (0.97, 0.013, 0.016, 0.0155), (1.0, 0.009, 0.011, 0.01)],
               'Baquelita rojiza', E, n=24, e=2.8)
    for s in (-1, 1):
        for k in (-0.008, 0.0, 0.008):
            caja_eje(f'estría_emp_{s}_{k}', p0, p1, 0.52, k, s * 0.0148, (0.0012, 0.07, 0.0022), 'Hendiduras', E)
    cilindro('tornillo_emp', (0, -0.119, 0.062), 0.004, 0.003, 'Bordes con roce', E, eje='y', segs=12)

    K = 'Culata'
    tubo_z('culata', [(0.074, 0.009, 0.0155, 0.02, 0.02), (0.085, 0.006, 0.017, 0.022, 0.02), (0.15, -0.012, 0.019, 0.036, 0.03),
                      (0.24, -0.035, 0.021, 0.051, 0.044), (0.322, -0.054, 0.022, 0.062, 0.058), (0.329, -0.054, 0.0222, 0.0625, 0.0585)],
           'Madera barnizada', K, e=3.2, n=24)
    tubo_z('cantonera', [(0.329, -0.054, 0.0226, 0.063, 0.059), (0.337, -0.054, 0.0226, 0.063, 0.059), (0.339, -0.054, 0.02, 0.06, 0.056)],
           'Acero pavonado', K, e=3.2, n=24, bisel=0.001)
    caja('tapa_compartimento', (0, -0.045, 0.3395), (0.022, 0.04, 0.0012), 'Hendiduras', K, bisel=0.0003)
    cilindro('anilla_trasera', (-0.0208, -0.022, 0.13), 0.0062, 0.003, 'Bordes con roce', K, eje='x', segs=14)

    # Cargador curvo de acero con nervios estampados.
    centro = lambda t: (-0.131 - 0.088 * t ** 1.7, -0.004 - 0.19 * t)
    secs = [(i / 14, 0.0135, 0.034 - 0.004 * i / 14, 0.034 - 0.004 * i / 14) for i in range(15)]
    tubo_curvo('cargador', centro, secs, 'Acero pavonado', 'Cargador', n=20, e=5)
    tubo_curvo('base_cargador', centro, [(1.0, 0.0148, 0.033, 0.033), (1.035, 0.0148, 0.033, 0.033), (1.045, 0.013, 0.03, 0.03)],
               'Acero pavonado', 'Cargador', n=20, e=5, bisel=0.001)
    for s in (-1, 1):
        for d in (-0.012, 0.012):
            franja_curva(f'nervio_cargador_{s}_{d}', centro, 0.12, 0.95, d, s * 0.0135, 0.004, 'Acero pavonado', 'Cargador')
        franja_curva(f'nervio_medio_{s}', centro, 0.2, 0.9, 0.0, s * 0.0135, 0.0015, 'Bordes con roce', 'Cargador', grosor=0.0007)

# ------------------------------------------------------------------ pistola (polímero, percutor lanzado, estilo genérico)
def pistola():
    EJE = 0.02  # línea de miras a 0,047
    P = 'Corredera'
    extruir_z('corredera', [(-0.0118, 0.006), (0.0118, 0.006), (0.0118, 0.03), (0.0085, 0.0368), (-0.0085, 0.0368), (-0.0118, 0.03)],
              0.022, -0.166, 'Acero pavonado', P, bisel=0.0012)
    for i in range(7):
        for s in (-1, 1):
            caja(f'estria_t_{i}_{s}', (s * 0.0119, 0.0185, 0.003 + i * 0.0027), (0.0012, 0.02, 0.0011), 'Hendiduras', P, bisel=0.0002)
    for i in range(5):
        for s in (-1, 1):
            caja(f'estria_d_{i}_{s}', (s * 0.0119, 0.0185, -0.12 - i * 0.0027), (0.0012, 0.018, 0.0011), 'Hendiduras', P, bisel=0.0002)
    caja('ventana', (0.0119, 0.026, -0.047), (0.0012, 0.008, 0.04), 'Hendiduras', P, bisel=0.0002)
    caja('recámara', (0.0035, 0.0371, -0.047), (0.011, 0.0012, 0.036), 'Bordes con roce', P, bisel=0.0003)
    cilindro('boca_cañón', (0, EJE, -0.1665), 0.0062, 0.002, 'Bordes con roce', P, segs=20, bisel=0.0003)
    cilindro('ánima', (0, EJE, -0.1673), 0.0045, 0.0012, 'Hendiduras', P, segs=16, bisel=0)

    M = 'Miras'
    caja('alza', (0, 0.0395, 0.012), (0.02, 0.006, 0.008), 'Acero pavonado', M, bisel=0.001)
    for s in (-1, 1):
        caja(f'alza_oreja_{s}', (s * 0.0063, 0.0447, 0.012), (0.0074, 0.0046, 0.008), 'Acero pavonado', M, bisel=0.0006)
        cilindro(f'punto_alza_{s}', (s * 0.0063, 0.0438, 0.0162), 0.0011, 0.0008, 'Puntos de mira', M, segs=10, bisel=0)
    caja('guion', (0, 0.0418, -0.157), (0.0036, 0.0104, 0.006), 'Acero pavonado', M, bisel=0.0006)
    cilindro('punto_guion', (0, 0.0437, -0.1538), 0.0011, 0.0008, 'Puntos de mira', M, segs=10, bisel=0)

    F = 'Armazón'
    extruir_z('armazón', [(-0.0112, -0.011), (0.0112, -0.011), (0.0112, 0.0062), (-0.0112, 0.0062)], 0.02, -0.158, 'Polímero negro mate', F, bisel=0.0015)
    caja('riel', (0, -0.0135, -0.121), (0.019, 0.005, 0.062), 'Polímero negro mate', F, bisel=0.0008)
    for i in range(3):
        caja(f'ranura_riel_{i}', (0, -0.0162, -0.102 - i * 0.016), (0.0195, 0.0016, 0.004), 'Hendiduras', F, bisel=0.0002)
    perfil('guardamonte', [(-0.004, -0.011), (-0.008, -0.036), (-0.016, -0.0445), (-0.076, -0.0445), (-0.082, -0.039), (-0.084, -0.011),
                           (-0.078, -0.011), (-0.077, -0.0365), (-0.0735, -0.039), (-0.019, -0.039), (-0.0135, -0.0335), (-0.0105, -0.011)],
           0.011, 'Polímero negro mate', F, bisel=0.001)
    perfil('gatillo', [(-0.03, -0.011), (-0.037, -0.022), (-0.0355, -0.034), (-0.0305, -0.032), (-0.028, -0.022), (-0.025, -0.011)], 0.0065, 'Polímero negro mate', F, bisel=0.0008)
    perfil('seguro_gatillo', [(-0.0335, -0.02), (-0.035, -0.03), (-0.032, -0.03), (-0.031, -0.02)], 0.0075, 'Acero pavonado', F, bisel=0.0003)
    caja('retén_corredera', (-0.0124, 0.003, -0.045), (0.0018, 0.004, 0.02), 'Acero pavonado', F, bisel=0.0005)
    caja('palanca_desarme', (-0.0119, 0.001, -0.072), (0.0014, 0.006, 0.006), 'Acero pavonado', F, bisel=0.0004)
    caja('botón_cargador', (-0.0128, -0.017, -0.006), (0.002, 0.007, 0.007), 'Polímero negro mate', F, bisel=0.0008)

    E = 'Empuñadura'
    p0, p1 = (0.012, -0.006), (0.04, -0.104)
    tubo_recto('empuñadura', p0, p1, [(0.0, 0.0112, 0.021, 0.023), (0.08, 0.0145, 0.023, 0.024), (0.5, 0.0152, 0.0235, 0.024),
                                       (0.97, 0.0148, 0.023, 0.0235), (1.0, 0.0148, 0.023, 0.0235)], 'Polímero negro mate', E, n=24, e=3.2)
    for s in (-1, 1):
        caja_eje(f'textura_{s}', p0, p1, 0.56, 0.0, s * 0.0151, (0.0008, 0.058, 0.03), 'Cantonera mate', E, bisel=0.0003)
    caja_eje('dorso', p0, p1, 0.55, -0.0237, 0, (0.02, 0.06, 0.0008), 'Cantonera mate', E, bisel=0.0003)

    # Cargador: cuerpo dentro de la empuñadura y base a la vista.
    tubo_recto('cargador', p0, p1, [(0.15, 0.0104, 0.016, 0.017), (1.0, 0.0104, 0.016, 0.017)], 'Acero pavonado', 'Cargador', n=16, e=4)
    tubo_recto('base_cargador', p0, p1, [(1.0, 0.015, 0.0235, 0.024), (1.055, 0.0156, 0.025, 0.0245), (1.075, 0.0135, 0.022, 0.022)],
               'Polímero negro mate', 'Cargador', n=20, e=3.2, bisel=0.001)

# ------------------------------------------------------------------ francotirador (cerrojo, culata de polímero, estilo genérico)
def francotirador():
    EJE, SC = 0.043, 0.115  # ánima y centro del visor
    K = 'Culata'
    tubo_z('guardamanos', [(-0.446, 0.014, 0.017, 0.011, 0.014), (-0.44, 0.012, 0.024, 0.024, 0.024), (-0.3, 0.01, 0.026, 0.026, 0.026),
                           (-0.16, 0.008, 0.028, 0.028, 0.035), (-0.13, 0.0, 0.028, 0.036, 0.036), (0.06, 0.0, 0.028, 0.036, 0.036),
                           (0.074, 0.0, 0.026, 0.036, 0.036)], 'Polímero oliva', K, e=3.0, n=24)
    tubo_z('culata', [(0.06, 0.0, 0.025, 0.036, 0.036), (0.13, -0.004, 0.023, 0.038, 0.044), (0.2, -0.016, 0.0235, 0.05, 0.05),
                      (0.3, -0.032, 0.024, 0.066, 0.066), (0.342, -0.036, 0.024, 0.07, 0.07), (0.347, -0.036, 0.022, 0.068, 0.068)],
           'Polímero oliva', K, e=3.0, n=24)
    tubo_z('carrillera', [(0.13, 0.04, 0.012, 0.004, 0.006), (0.14, 0.04, 0.017, 0.03, 0.008), (0.29, 0.04, 0.017, 0.03, 0.008),
                          (0.3, 0.04, 0.012, 0.004, 0.006)], 'Polímero negro mate', K, e=3.0)
    tubo_z('cantonera', [(0.345, -0.036, 0.0238, 0.0705, 0.0705), (0.366, -0.036, 0.0238, 0.0705, 0.0705), (0.37, -0.036, 0.021, 0.067, 0.067)],
           'Cantonera mate', K, e=3.0, n=24, bisel=0.001)
    for i in range(5):
        caja(f'estría_cantonera_{i}', (0, -0.09 + i * 0.026, 0.3702), (0.036, 0.0025, 0.0012), 'Hendiduras', K, bisel=0.0003)
    cilindro('anilla_correa', (0, -0.016, -0.4), 0.005, 0.008, 'Bordes con roce', K, eje='y', segs=12)
    cilindro('anilla_culata', (0, -0.094, 0.29), 0.005, 0.008, 'Bordes con roce', K, eje='y', segs=12)
    E = 'Empuñadura'
    p0, p1 = (0.08, -0.03), (0.096, -0.13)
    tubo_recto('empuñadura', p0, p1, [(0.0, 0.014, 0.019, 0.02), (0.1, 0.0155, 0.02, 0.021), (0.5, 0.016, 0.0205, 0.021),
                                       (0.92, 0.016, 0.02, 0.021), (0.985, 0.0178, 0.0245, 0.0245), (1.0, 0.016, 0.022, 0.022)],
               'Polímero oliva', E, n=24, e=2.8)
    for s in (-1, 1):
        caja_eje(f'textura_{s}', p0, p1, 0.5, 0.0, s * 0.0162, (0.0008, 0.06, 0.026), 'Cantonera mate', E, bisel=0.0003)

    G = 'Guardamonte y gatillo'
    perfil('guardamonte', [(0.058, -0.034), (0.056, -0.058), (0.048, -0.066), (0.0, -0.066), (-0.006, -0.06), (-0.008, -0.034),
                           (-0.002, -0.034), (-0.001, -0.056), (0.003, -0.06), (0.045, -0.06), (0.05, -0.055), (0.052, -0.034)],
           0.012, 'Anodizado gris oscuro', G, bisel=0.001)
    perfil('gatillo', [(0.032, -0.034), (0.026, -0.046), (0.027, -0.057), (0.033, -0.055), (0.035, -0.046), (0.037, -0.034)], 0.006, 'Bordes con roce', G, bisel=0.0007)
    caja('palanca_cargador', (0, -0.04, -0.111), (0.012, 0.01, 0.006), 'Bordes con roce', G, bisel=0.001)

    A = 'Cajón y cerrojo'
    cilindro('cajón', (0, EJE, -0.04), 0.0175, 0.2, 'Acero pavonado', A, segs=32)
    cilindro('anillo_frontal', (0, EJE, -0.145), 0.0182, 0.012, 'Acero pavonado', A, segs=32, bisel=0.001)
    parche_cilindro('ventana', EJE, 0.0175, 0.0175, 0.15, 0.95, 0.03, -0.035, 'Bordes con roce', A)
    cilindro('cierre_trasero', (0, EJE, 0.072), 0.0145, 0.024, 'Acero pavonado', A, segs=28, bisel=0.001)
    cilindro('indicador', (0, EJE, 0.0855), 0.005, 0.003, 'Bordes con roce', A, segs=14)
    varilla('palanca_cerrojo', (0.012, EJE, 0.045), (0.047, EJE - 0.017, 0.053), 0.0042, 'Bordes con roce', A)
    esfera('pomo_cerrojo', (0.05, EJE - 0.019, 0.054), 0.0095, 'Polímero negro mate', A)
    R = 'Riel superior'
    caja('riel_base', (0, 0.063, -0.04), (0.021, 0.006, 0.2), 'Anodizado gris oscuro', R, bisel=0.001)
    z = 0.052
    while z > -0.136:
        caja(f'riel_diente_{z:.3f}', (0, 0.068, z), (0.0215, 0.006, 0.005), 'Acero pavonado', R, bisel=0.0008)
        z -= 0.01

    B = 'Cañón y freno'
    cilindro('cañón', (0, EJE, -0.5175), 0.0138, 0.735, 'Acero pavonado', B, segs=28, radio2=0.0105)
    rz = lambda z: 0.0138 - 0.0033 * ((-0.15 - z) / 0.735)
    for k in range(6):
        a = math.pi / 6 + k * math.pi / 3
        parche_cilindro(f'estría_cañón_{k}', EJE, rz(-0.25), rz(-0.66), a - 0.13, a + 0.13, -0.25, -0.66, 'Hendiduras', B, grosor=0.0005, pasos=3)
    cilindro('freno', (0, EJE, -0.915), 0.0158, 0.06, 'Acero pavonado', B, segs=28, bisel=0.001)
    for k in range(3):
        for a in (0.0, math.pi):
            parche_cilindro(f'puerto_{k}_{a:.1f}', EJE, 0.0158, 0.0158, a - 0.45, a + 0.45, -0.894 - k * 0.016, -0.904 - k * 0.016, 'Hendiduras', B, grosor=0.0005, pasos=4)
    cilindro('ánima', (0, EJE, -0.9455), 0.0055, 0.0015, 'Hendiduras', B, segs=16, bisel=0)

    T = 'Visor telescópico'
    cilindro('ocular', (0, SC, 0.06), 0.0185, 0.04, 'Anodizado gris oscuro', T, radio2=0.0152, segs=32)
    cilindro('ocular_goma', (0, SC, 0.085), 0.019, 0.01, 'Cantonera mate', T, segs=32, bisel=0.001)
    cilindro('anillo_dioptrías', (0, SC, 0.068), 0.0193, 0.006, 'Acero pavonado', T, segs=32, bisel=0.0006)
    cilindro('tubo', (0, SC, -0.085), 0.015, 0.25, 'Anodizado gris oscuro', T, segs=32)
    caja('silla_torretas', (0, SC, -0.065), (0.036, 0.036, 0.05), 'Anodizado gris oscuro', T, bisel=0.008)
    cilindro('torreta_alt', (0, 0.141, -0.065), 0.012, 0.016, 'Anodizado gris oscuro', T, eje='y', segs=28)
    cilindro('torreta_alt_tapa', (0, 0.152, -0.065), 0.0125, 0.006, 'Bordes con roce', T, eje='y', segs=28)
    cilindro('torreta_der', (0.026, SC, -0.065), 0.011, 0.016, 'Anodizado gris oscuro', T, eje='x', segs=28)
    cilindro('torreta_der_tapa', (0.037, SC, -0.065), 0.0115, 0.006, 'Bordes con roce', T, eje='x', segs=28)
    cilindro('torreta_izq', (-0.026, SC, -0.065), 0.011, 0.016, 'Anodizado gris oscuro', T, eje='x', segs=28)
    for k in range(12):
        a = 2 * math.pi * k / 12
        caja(f'estría_torreta_{k}', (0.0125 * math.cos(a), 0.1415, -0.065 + 0.0125 * math.sin(a)), (0.0015, 0.014, 0.0015), 'Hendiduras', T, bisel=0.0002)
    cilindro('cono_objetivo', (0, SC, -0.235), 0.015, 0.05, 'Anodizado gris oscuro', T, radio2=0.0235, segs=32)
    cilindro('objetivo', (0, SC, -0.285), 0.0235, 0.05, 'Anodizado gris oscuro', T, segs=32)
    cilindro('parasol_borde', (0, SC, -0.311), 0.0245, 0.004, 'Acero pavonado', T, segs=32, bisel=0.0006)
    cilindro('lente_ocular', (0, SC, 0.0903), 0.0152, 0.001, 'Lente', T, segs=28, bisel=0)
    cilindro('lente_objetivo', (0, SC, -0.3133), 0.0215, 0.001, 'Lente', T, segs=28, bisel=0)
    for z in (0.02, -0.125):
        cilindro(f'anilla_{z}', (0, SC, z), 0.0172, 0.016, 'Acero pavonado', T, segs=32, bisel=0.001)
        caja(f'montura_{z}', (0, 0.0855, z), (0.022, 0.033, 0.016), 'Acero pavonado', T, bisel=0.002)
        for s in (-1, 1):
            cilindro(f'tornillo_anilla_{z}_{s}', (s * 0.0172, SC + 0.009, z), 0.0026, 0.004, 'Bordes con roce', T, eje='x', segs=10)

    caja('cargador', (0, -0.052, -0.075), (0.026, 0.05, 0.062), 'Anodizado gris oscuro', 'Cargador', bisel=0.002)
    caja('base_cargador', (0, -0.079, -0.075), (0.029, 0.006, 0.066), 'Polímero negro mate', 'Cargador', bisel=0.0015)
    for s in (-1, 1):
        caja(f'ventana_cargador_{s}', (s * 0.0131, -0.05, -0.075), (0.0008, 0.03, 0.006), 'Hendiduras', 'Cargador', bisel=0.0002)

# ------------------------------------------------------------------ armado
ARMAS = {
    'AK47': (ak47, (0.0, -0.07, -0.12), 1.05),
    'Pistola': (pistola, (0.0, -0.035, -0.07), 0.36),
    'Francotirador': (francotirador, (0.0, -0.01, -0.29), 1.4),
}

def vista_previa(ruta, centro, ancho):
    esc = bpy.context.scene
    esc.render.engine = 'BLENDER_WORKBENCH'
    esc.display.shading.light = 'STUDIO'
    esc.display.shading.color_type = 'MATERIAL'
    esc.display.shading.show_cavity = True
    esc.render.resolution_x, esc.render.resolution_y = 1600, 700
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    esc.collection.objects.link(cam)
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = ancho
    cam.location = V(*centro) + Vector((1.2, 0, 0))
    cam.rotation_euler = (math.pi / 2, 0, math.pi / 2)
    esc.camera = cam
    esc.render.filepath = ruta
    bpy.ops.render.render(write_still=True)

def construir(salida, vistas=None):
    for nombre, (crear, centro, ancho) in ARMAS.items():
        bpy.ops.wm.read_factory_settings(use_empty=True)
        fusil.PIEZAS.clear()
        crear()
        raiz, partes = fusil.unir(nombre)
        tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in partes)
        print(nombre, 'piezas', len(partes), 'triángulos', tris)
        bpy.ops.object.select_all(action='DESELECT')
        raiz.select_set(True)
        for o in partes:
            o.select_set(True)
        ruta = os.path.join(salida, f'{nombre}.glb')
        bpy.ops.export_scene.gltf(filepath=ruta, export_format='GLB', use_selection=True, export_materials='EXPORT',
                                  export_texcoords=False, export_normals=True, export_yup=True, export_apply=True)
        print('exportado', ruta)
        if vistas:
            os.makedirs(vistas, exist_ok=True)
            vista_previa(os.path.join(vistas, f'{nombre}.png'), centro, ancho)

if __name__ == '__main__':
    log = os.environ.get('DOMMO_LOG')
    if log:
        sys.stdout = sys.stderr = open(log, 'w', encoding='utf-8')
    try:
        args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
        salida = os.path.abspath(args[0]) if args else os.path.join(fusil.RAIZ, 'docs', 'modelos')
        os.makedirs(salida, exist_ok=True)
        construir(salida, os.path.abspath(args[1]) if len(args) > 1 else None)
        print('OK')
    except Exception:
        import traceback
        traceback.print_exc()
        print('FALLO')
        sys.exit(1)
