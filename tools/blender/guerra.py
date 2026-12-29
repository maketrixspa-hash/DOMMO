"""Modelos de guerra y de Egipto, originales y sin marcas: autos quemados, tanque, sacos, escombros, esfinge y muros con
relieves. Ejecutar dentro de Blender.

blender -b --factory-startup -P tools/blender/guerra.py -- <salida> <modelo> [lado de la textura]
modelos: sedan, camioneta, tanque, sacos, escombros, esfinge, jeroglifos (este último solo textura repetible)

Deja <modelo>.glb (una malla, un juego de UV) y las texturas <modelo>[_variante]_diff.png, _nor.png y _orm.png.
La carrocería es un sólido lofteado al que se le restan el habitáculo y los pasos de rueda. La pintura quemada, el óxido,
las juntas de las puertas y el barro se calculan por punto 3D sobre la posición horneada: no se usa ninguna foto.
Frente del auto hacia +y (−z en el juego), ruedas en z = 0.
"""
import math
import os
import sys

import bpy
import bmesh
import numpy as np
from mathutils import Matrix, Vector

SALIDA, MODELO, *_resto = sys.argv[sys.argv.index('--') + 1:]
LADO = int(_resto[0]) if _resto else 2048
REGISTRO = open(os.environ.get('DOMMO_LOG', os.path.join(SALIDA, 'guerra.log')), 'a', buffering=1)
PINTURA, NEGRO, BAJOS, GOMA, ACERO, OPTICA, PLASTICO, SACO, HORMIGON, LADRILLO, PIEDRA = range(11)
azar = np.random.default_rng(sum(map(ord, MODELO)))


def decir(*a):
    print(*a, file=REGISTRO, flush=True)


# ------------------------------------------------------------------ mallas
piezas = []


def objeto(bm, mat, suave=True, nombre='pieza'):
    me = bpy.data.meshes.new(nombre)
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(nombre, me)
    bpy.context.collection.objects.link(o)
    capa = me.attributes.new('mat', 'FLOAT', 'FACE')
    capa.data.foreach_set('value', [float(mat)] * len(me.polygons))
    me.polygons.foreach_set('use_smooth', [suave] * len(me.polygons))
    piezas.append(o)
    return o


def modificar(o, tipo, **k):
    m = o.modifiers.new(tipo, tipo)
    for c, v in k.items():
        setattr(m, c, v)
    bpy.context.view_layer.objects.active = o
    for x in bpy.context.selected_objects:
        x.select_set(False)
    o.select_set(True)
    bpy.ops.object.modifier_apply(modifier=m.name)
    return o


def caja(w, l, h, x, y, z, mat, bisel=.015, giro=None, suave=False):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=(w, l, h), verts=bm.verts)
    if bisel:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(bisel, w * .3, l * .3, h * .3), segments=1, affect='EDGES')
    m = Matrix.Translation((x, y, z))
    if giro:
        m = m @ Matrix.Rotation(giro[0], 4, 'X') @ Matrix.Rotation(giro[1], 4, 'Y') @ Matrix.Rotation(giro[2], 4, 'Z')
    bm.transform(m)
    return objeto(bm, mat, suave)


def tubo(puntos, r, mat, lados=8):
    """Caño que pasa por una lista de puntos."""
    bm = bmesh.new()
    anillos = []
    P = [Vector(p) for p in puntos]
    for i, p in enumerate(P):
        t = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
        a = t.cross(Vector((0, 0, 1)) if abs(t.z) < .9 else Vector((1, 0, 0))).normalized()
        b = t.cross(a)
        anillos.append([bm.verts.new(p + (a * math.cos(k * 2 * math.pi / lados) + b * math.sin(k * 2 * math.pi / lados)) * r) for k in range(lados)])
    for A, B in zip(anillos, anillos[1:]):
        for k in range(lados):
            bm.faces.new((A[k], A[(k + 1) % lados], B[(k + 1) % lados], B[k]))
    bm.faces.new(anillos[0][::-1])
    bm.faces.new(anillos[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return objeto(bm, mat)


def torno(perfil, x, y, z, mat, lados=28, giro=0, suave=True, cerrar=False):
    """Revolución alrededor del eje x: perfil de (x, radio)."""
    bm = bmesh.new()
    an = [[bm.verts.new((px, math.cos(2 * math.pi * k / lados) * r, math.sin(2 * math.pi * k / lados) * r)) for k in range(lados)] for px, r in perfil]
    pares = list(zip(an, an[1:])) + ([(an[-1], an[0])] if cerrar else [])
    for A, B in pares:
        for k in range(lados):
            bm.faces.new((A[k], A[(k + 1) % lados], B[(k + 1) % lados], B[k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.transform(Matrix.Translation((x, y, z)) @ Matrix.Rotation(giro, 4, 'Z'))
    return objeto(bm, mat, suave)


def restar(o, corte):
    piezas.remove(corte)
    modificar(o, 'BOOLEAN', object=corte, operation='DIFFERENCE', solver='EXACT')
    bpy.data.objects.remove(corte)


def interp(x, tabla):
    xs, ys = zip(*tabla)
    # Hermite monótona simple: sin quiebres entre tramos.
    x = min(max(x, xs[0]), xs[-1])
    i = max(0, min(len(xs) - 2, next((k for k in range(len(xs) - 1) if x <= xs[k + 1]), len(xs) - 2)))
    pend = lambda k: 0 if k in (0, len(xs) - 1) else ((ys[k + 1] - ys[k - 1]) / (xs[k + 1] - xs[k - 1]))
    h = xs[i + 1] - xs[i]
    t = (x - xs[i]) / h
    a, b, m0, m1 = ys[i], ys[i + 1], pend(i) * h, pend(i + 1) * h
    return (2 * t**3 - 3 * t**2 + 1) * a + (t**3 - 2 * t**2 + t) * m0 + (-2 * t**3 + 3 * t**2) * b + (t**3 - t**2) * m1


def loft(secciones, mat, tapas=True):
    """Secciones de medio auto (x ≥ 0, del centro de abajo al centro de arriba): se reflejan y se cosen."""
    bm = bmesh.new()
    filas = []
    for y, sec in secciones:
        filas.append([bm.verts.new((x, y, z)) for x, z in sec] + [bm.verts.new((-x, y, z)) for x, z in sec[-2:0:-1]])
    n = len(filas[0])
    for A, B in zip(filas, filas[1:]):
        for k in range(n):
            bm.faces.new((A[k], A[(k + 1) % n], B[(k + 1) % n], B[k]))
    if tapas:
        for F in (filas[0][::-1], filas[-1]):
            bm.faces.new(F)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return objeto(bm, mat)


AUTOS = {
    'sedan': dict(L=4.5, W=.9, H=1.44, eje=1.33, r=.315, zb=.2, cintura=.9,
                  capo=[(-2.25, .8), (-2.1, .93), (-1.45, .97), (1.0, .93), (1.75, .82), (2.12, .7), (2.25, .58)],
                  techo=[(-1.5, .955), (-.82, 1.36), (-.4, 1.43), (.1, 1.435), (.38, 1.39), (1.06, .925)],
                  cabina=(-1.5, 1.06), pilares=[(-.98, -.86), (-.16, -.05)], lunas=(.4, -.84), puertas=[-1.02, -.1, .83], borde_techo=.6),
    'camioneta': dict(L=4.7, W=.95, H=1.74, eje=1.4, r=.375, zb=.3, cintura=1.06,
                      capo=[(-2.35, 1.0), (-2.2, 1.08), (-1.45, 1.1), (1.05, 1.09), (1.8, 1.02), (2.2, .9), (2.35, .72)],
                      techo=[(-2.25, 1.1), (-2.0, 1.62), (-1.5, 1.72), (-.3, 1.75), (.35, 1.69), (1.1, 1.09)],
                      cabina=(-2.25, 1.1), pilares=[(-1.95, -1.8), (-1.08, -.96), (-.13, -.02)], lunas=(.38, -2.02), puertas=[-1.02, -.07, .86], borde_techo=.68),
}


def auto(c):
    L, W, zb, cin = c['L'], c['W'], c['zb'], c['cintura']
    ancho = lambda y: W * (1 - .17 * abs(y / (L / 2)) ** 7 - .035 * (y / (L / 2)) ** 2)
    capo = lambda y: interp(y, c['capo'])

    def seccion(y):
        w, z = ancho(y), capo(y)
        punta = abs(y / (L / 2)) ** 10  # los extremos se cierran redondeados
        b = zb + .1 * punta
        s = min(z - .03, cin)
        return [(0, b), (w * .55, b), (w * .86, b + .01), (w * .955, b + .06), (w * .985, b + .14), (w * .97, b + .2), (w, b + (s - b) * .5), (w * 1.0, b + (s - b) * .62),
                (w * .985, b + (s - b) * .72), (w * .975, b + (s - b) * .9), (w * .95, s - .005), (w * .915, s + .012), (w * .8, z + .0 + (.012 if z > s else 0)), (w * .62, z + .018), (w * .56, z + .012), (w * .28, z + .03), (0, z + .034)]
    ys = sorted({*np.linspace(-L / 2, L / 2, 49).round(4), *[p for p in c['puertas']]})
    cuerpo = loft([(y, seccion(y)) for y in ys], PINTURA)
    # Habitáculo: se vacía por arriba; queda el espesor de puertas, tablero y maletero.
    a, b = c['cabina']
    hueco = loft([(y, [(0, zb + .1), (W * .8, zb + .1), (W * .86, zb + .25), (W * .875, 2.2), (0, 2.2)]) for y in np.linspace(a + .12, b - .1, 9)], NEGRO)
    restar(cuerpo, hueco)
    for s in (-1, 1):
        for k in (-1, 1):
            r = c['r'] * 1.2
            paso = torno([(-.17, 0.001), (-.17, r), (.17, r), (.17, .001)], s * (W - .1), k * c['eje'], c['r'], BAJOS, 36, suave=False)
            restar(cuerpo, paso)
            # Labio del guardabarros
            tubo([(s * (ancho(k * c['eje']) - .012), k * c['eje'] + math.cos(t) * r, c['r'] + math.sin(t) * r) for t in np.linspace(-.12, math.pi + .12, 19)], .014, PINTURA, 5)
    # Focos, faros traseros, parrilla y patente: cavidades poco profundas.
    f, t = L / 2, -L / 2
    zf = capo(f - .12) - .1
    for s in (-1, 1):
        restar(cuerpo, caja(.34, .26, .13, s * W * .62, f - .06, zf, OPTICA, .03))
        restar(cuerpo, caja(.32, .2, .15, s * W * .64, t + .04, capo(t + .1) - .13, OPTICA, .03))
        torno([(-.02, .001), (.0, .045), (.03, .055)], s * W * .7, f - .14, zf, ACERO, 14, math.pi / 2)
        torno([(-.02, .001), (.0, .045), (.03, .055)], s * W * .5, f - .14, zf, ACERO, 14, math.pi / 2)
        caja(.26, .02, .08, s * W * .64, t + .13, capo(t + .1) - .13, OPTICA, .006)
    restar(cuerpo, caja(W * .62, .2, .15, 0, f - .05, zf - .02, NEGRO, .02))
    for i in range(4):
        caja(W * .6, .02, .012, 0, f - .1, zf - .07 + i * .035, PLASTICO, .003)
    restar(cuerpo, caja(W * 1.1, .16, .1, 0, f - .04, zb + .2, NEGRO, .02))
    # Parachoques: bandas gruesas; el trasero cuelga de un lado.
    for y, s, giro in ((f, 1, 0), (t, -1, .06)):
        pts = [(x * W * .97, y + s * (.045 - .2 * abs(x) ** 5), zb + .3 + x * W * giro) for x in np.linspace(-1, 1, 15)]
        o = tubo(pts, .062, PLASTICO, 8)
        for v in o.data.vertices:
            v.co.z = zb + .3 + (v.co.z - zb - .3) * 1.25
    # Techo y parantes
    sup = lambda y: interp(y, c['techo'])
    za, zc = cin - .01, c['H'] - .05

    def arco(y):
        z = max(sup(y), za + .02)
        k = min(1, max(0, (z - za) / (zc - za)))
        w0, w1 = ancho(y) * .915, c['borde_techo'] + (ancho(y) * .915 - c['borde_techo']) * (1 - k)
        lado = [(w0 + (w1 - w0) * q + .025 * math.sin(math.pi * q) * k, za + (z - .05 * k - za) * q) for q in (0, .33, .66, 1)]
        return lado + [(w1 * .955, z - .015 * k), (w1 * .86, z + .004), (w1 * .5, z + .014 * k), (0, z + .018 * k)]
    yl = sorted({*np.linspace(a, b, 27).round(4), *[v for p in c['pilares'] for v in p], *c['lunas']})
    bm = bmesh.new()
    filas = []
    for y in yl:
        s = arco(y)
        filas.append([bm.verts.new((x, y, z)) for x, z in s] + [bm.verts.new((-x, y, z)) for x, z in s[-2::-1]])
    n = len(filas[0])
    nl = 3  # tramos del costado (ventanas)
    parab, luneta = c['lunas']
    for (y0, A), (y1, B) in zip(zip(yl, filas), list(zip(yl, filas))[1:]):
        ym = (y0 + y1) / 2
        for k in range(n - 1):
            lado = k < nl or k >= n - 1 - nl
            orilla = k in (nl, nl + 1, n - 2 - nl, n - 3 - nl)
            if lado:
                alto = sup(ym) - za
                if any(p <= ym <= q for p, q in c['pilares']) or alto < .1 or ym > parab + .28 or ym < luneta - .02:
                    pass
                else:
                    continue
            elif not orilla and (ym > parab or ym < luneta):
                continue
            bm.faces.new((A[k], A[k + 1], B[k + 1], B[k]))
    for v in [v for v in bm.verts if not v.link_faces]:
        bm.verts.remove(v)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    techo = objeto(bm, PINTURA)
    modificar(techo, 'SOLIDIFY', thickness=.035, offset=-1)
    # Riel bajo las ventanas y travesaño del parabrisas
    for s in (-1, 1):
        tubo([(s * ancho(y) * .9, y, za + .012) for y in np.linspace(a + .1, b - .05, 14)], .018, NEGRO, 5)
    tubo([(x * W * .86, b - .08 - .1 * x * x, za + .03) for x in np.linspace(-1, 1, 9)], .025, NEGRO, 5)
    # Interior quemado: tablero, volante, armazón de los asientos y piso
    caja(W * 1.62, .32, .2, 0, b - .32, za - .1, NEGRO, .04)
    vol = [(.36 + math.cos(t) * .17, b - .58 + math.sin(t) * .06, za + .02 + math.sin(t) * .15) for t in np.linspace(0, 2 * math.pi, 17)]
    tubo(vol, .014, NEGRO, 6)
    tubo([(.36, b - .58, za + .02), (.36, b - .35, za - .08)], .022, ACERO, 6)
    for y, xs in ((.05, (-.36, .36)), (-.92, (-.42, .0, .42))):
        for x in xs:
            anc = .23 if len(xs) == 2 else .2
            caja(anc * 1.9, .44, .1, x, y + .02, zb + .28, NEGRO, .03)
            for k in (-1, 1):
                tubo([(x + k * anc, y - .2, zb + .3), (x + k * anc * .95, y - .32, zb + .62), (x + k * anc * .7, y - .36, zb + .82)], .013, ACERO, 5)
            for j in range(6):
                z = zb + .36 + j * .085
                tubo([(x - anc, y - .2 - j * .024, z), (x, y - .235 - j * .024, z - .01), (x + anc, y - .2 - j * .024, z)], .007, ACERO, 4)
    # Bajos: se ven cuando el auto queda volcado
    zp = zb - .01
    tubo([(0, c['eje'] + .1, zp - .02), (.05, .5, zp - .02), (.05, -.5, zp - .03), (.24, -1.1, zp - .02), (.4, -1.5, zp), (.44, t + .02, zp + .03)], .032, BAJOS)
    torno([(-.32, .02), (-.3, .1), (.3, .1), (.32, .02)], .24, -.62, zp - .02, BAJOS, 14, math.pi / 2)
    torno([(-.24, .02), (-.22, .085), (.22, .085), (.24, .02)], .43, -1.86, zp + .02, BAJOS, 14, math.pi / 2)
    caja(.62, .5, .16, 0, c['eje'] + .05, zp + .0, BAJOS, .04)          # cárter
    caja(.3, .7, .13, 0, .62, zp + .02, BAJOS, .04)                      # caja de cambios
    tubo([(-.05, .3, zp), (-.05, -c['eje'], zp)], .035, ACERO)            # cardán
    torno([(-.14, .02), (-.1, .13), (.1, .13), (.14, .02)], -.05, -c['eje'], c['r'] - .06, BAJOS, 14)  # diferencial
    caja(.95, .5, .15, -.1, -.88, zp + .01, BAJOS, .05)                   # estanque
    for x in (-.5, .5):
        caja(.07, L * .62, .06, x, 0, zp - .0, BAJOS, .012)
        for y in np.linspace(-1, 1, 4):
            caja(.42, .05, .03, x * 1.25, y * .9, zp - .004, BAJOS, .008)
    for k in (-1, 1):
        tubo([(-W + .2, k * c['eje'], c['r']), (W - .2, k * c['eje'], c['r'])], .038, BAJOS)
        for s in (-1, 1):
            tubo([(s * .3, k * c['eje'] - .28, zp + .03), (s * (W - .24), k * c['eje'], c['r'] - .06)], .026, BAJOS, 6)
            tubo([(s * .3, k * c['eje'] + .2, zp + .03), (s * (W - .24), k * c['eje'], c['r'] - .06)], .026, BAJOS, 6)
            res = [(s * (W - .32) + math.cos(q) * .055, k * c['eje'] + math.sin(q) * .055, c['r'] - .02 + q * .012) for q in np.linspace(0, 5 * 2 * math.pi, 50)]
            tubo(res, .009, ACERO, 4)
    # Ruedas: dos con goma reventada y dos en la llanta
    for i, (s, k) in enumerate(((1, 1), (-1, -1), (1, -1), (-1, 1))):
        rueda(s * (W - .115), k * c['eje'], c['r'], c['r'], i < 2, s, .12 * (1 if i == 0 else 0))
    # Espejo colgando y manillas
    caja(.09, .15, .1, W + .04, b - .32, za + .04, PLASTICO, .03, (.5, .7, 0))
    tubo([(W - .06, b - .3, za), (W + .03, b - .32, za + .05)], .012, NEGRO, 5)
    for s in (-1, 1):
        for y in c['puertas'][:-1]:
            caja(.02, .14, .022, s * (ancho(y) * .985 + .008), y + .12, za - .13, PLASTICO, .005)


def rueda(x, y, z, r, goma, s, giro):
    bm_piezas = len(piezas)
    if goma:
        g = [(-.095, r * .66), (-.108, r * .8), (-.1, r * .93), (-.075, r), (-.03, r * .995), (.03, r * .995), (.075, r), (.1, r * .93), (.108, r * .8), (.095, r * .66)]
        o = torno(g, 0, 0, 0, GOMA, 36)
        for v in o.data.vertices:  # desinflada: se aplasta contra el suelo
            if v.co.z < -r * .8:
                v.co.x *= 1.22
                v.co.z = max(v.co.z, -r * .93)
        for q in range(24):  # tacos del dibujo
            a = q * 2 * math.pi / 24
            for d in (-.045, .045):
                caja(.07, .035, .018, d, math.cos(a + d) * r * .995, math.sin(a + d) * r * .995, GOMA, 0, (a + d - math.pi / 2, 0, 0))
    ll = r * .66
    torno([(-.085, ll * 1.03), (-.085, ll * .96), (-.05, ll * .86), (.05, ll * .86), (.085, ll * .96), (.085, ll * 1.03), (.07, ll * 1.0), (-.07, ll * 1.0)], 0, 0, 0, ACERO, 32, cerrar=True)
    torno([(s * .02, .001), (s * .035, .055), (s * .055, .07), (s * .045, ll * .5), (s * .02, ll * .9), (s * .008, ll * .9), (s * .03, ll * .5), (s * .03, .02)], 0, 0, 0, ACERO, 32)
    torno([(-s * .06, .001), (-s * .06, ll * .72), (-s * .035, ll * .72), (-s * .035, .001)], 0, 0, 0, ACERO, 24)  # tambor
    for q in range(5):
        a = q * 2 * math.pi / 5
        torno([(0, .012), (s * .025, .012), (s * .025, .001)], s * .05, math.cos(a) * ll * .3, math.sin(a) * ll * .3, ACERO, 6)
    m = Matrix.Translation((x, y, z)) @ Matrix.Rotation(giro, 4, 'Z')
    for o in piezas[bm_piezas:]:
        o.data.transform(m)


def tanque():
    """Tanque de guerra genérico, de diseño propio: casco en cuña, faldones, orugas y torre facetada con el cañón caído."""
    def prisma(perfil, w0, w1, mat, bisel=.03, y0=0, z0=0):
        # perfil (y, z); ancho w0 abajo y w1 arriba
        zs = [p[1] for p in perfil]
        a, b = min(zs), max(zs)
        bm = bmesh.new()
        lados = []
        for s in (-1, 1):
            lados.append([bm.verts.new((s * (w0 + (w1 - w0) * (z - a) / max(b - a, 1e-6)) / 2, y + y0, z + z0)) for y, z in perfil])
        n = len(perfil)
        bm.faces.new(lados[0])
        bm.faces.new(lados[1][::-1])
        for k in range(n):
            bm.faces.new((lados[0][k], lados[1][k], lados[1][(k + 1) % n], lados[0][(k + 1) % n]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        if bisel:
            bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bisel, segments=1, affect='EDGES')
        return objeto(bm, mat, False)
    prisma([(-3.1, .55), (-3.25, 1.15), (-3.0, 1.45), (1.7, 1.5), (3.35, .98), (2.8, .45)], 2.0, 2.05, PINTURA)
    for s in (-1, 1):
        prisma([(-3.2, 1.12), (-3.2, 1.42), (1.9, 1.46), (3.3, 1.16), (3.3, 1.08)], .72, .72, PINTURA, .02).data.transform(Matrix.Translation((s * 1.36, 0, 0)))
        for i in range(6):  # faldones: falta uno
            if (s, i) == (1, 3):
                continue
            caja(.03, .92, .42, s * 1.73, -2.62 + i * .97, 1.0, PINTURA, .008, (0, s * (.05 if i % 2 else .02), .02 * (i % 3 - 1)))
        # Oruga: eslabones siguiendo un recorrido cerrado
        cam = []
        for y in np.linspace(-2.55, 2.45, 34):
            cam.append((y, .07 + .015 * math.sin(y * 5)))
        for t in np.linspace(-math.pi / 2 + .25, math.pi / 2, 9):
            cam.append((2.75 + math.cos(t) * .36, .72 + math.sin(t) * .36))
        for y in np.linspace(2.5, -2.5, 34):
            cam.append((y, 1.06 - .05 * math.sin((y + 2.5) / 5 * math.pi * 3) ** 2))
        for t in np.linspace(math.pi / 2, 3 * math.pi / 2 - .25, 9):
            cam.append((-2.75 + math.cos(t) * .36, .7 + math.sin(t) * .36))
        largo = [0]
        for p, q in zip(cam, cam[1:] + cam[:1]):
            largo.append(largo[-1] + math.dist(p, q))
        n = int(largo[-1] / .165)
        for i in range(n):
            d = i * largo[-1] / n
            k = next(j for j in range(len(cam)) if largo[j + 1] >= d)
            f = (d - largo[k]) / max(1e-6, largo[k + 1] - largo[k])
            p, q = cam[k], cam[(k + 1) % len(cam)]
            y, z = p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f
            a = math.atan2(q[1] - p[1], q[0] - p[0])
            caja(.56, .145, .04, s * 1.36, y, z, ACERO, 0, (a, 0, 0))
            caja(.5, .035, .07, s * 1.36, y, z, ACERO, 0, (a, 0, 0))
        for i in range(6):
            y = -2.1 + i * .84
            for d in (-.13, .13):
                torno([(d - .07, .001), (d - .06, .2), (d - .075, .24), (d - .075, .33), (d + .075, .33), (d + .075, .24), (d + .06, .2), (d + .07, .001)], s * 1.36, y, .43, ACERO if d * s < 0 else GOMA, 20)
            torno([(s * .2, .09), (s * .26, .07), (s * .27, .001)], s * 1.36, y, .43, PINTURA, 10)
        for y, z in ((2.75, .72), (-2.75, .7)):
            torno([(-.2, .001), (-.2, .3), (-.12, .33), (.12, .33), (.2, .3), (.2, .001)], s * 1.36, y, z, ACERO, 16, suave=False)
    i0 = len(piezas)
    prisma([(-1.65, 0), (-1.75, .3), (-1.5, .66), (.55, .74), (1.35, .4), (1.25, 0)], 2.5, 1.75, PINTURA, .04)
    prisma([(-2.2, .12), (-2.2, .55), (-1.6, .55), (-1.6, .12)], 1.9, 1.9, PINTURA, .03)
    caja(.7, .55, .46, 0, 1.25, .3, PINTURA, .06)
    torno([(0, .16), (.5, .15), (.52, .1), (2.0, .092), (2.0, .125), (2.55, .125), (2.55, .088), (4.1, .08), (4.1, .1), (4.3, .1), (4.3, .06), (3.9, .058)], 0, 1.4, .32, PINTURA, 18, math.pi / 2 )
    canon = piezas[-1]
    canon.data.transform(Matrix.Translation((0, 1.4, .32)) @ Matrix.Rotation(-.1, 4, 'X') @ Matrix.Translation((0, -1.4, -.32)))
    torno([(0, .36), (.16, .36), (.2, .3), (.2, .001)], .5, -.35, 0, PINTURA, 18).data.transform(Matrix.Translation((.5, -.35, .7)) @ Matrix.Rotation(-math.pi / 2, 4, 'Y') @ Matrix.Translation((-.5, .35, 0)))
    caja(.6, .6, .04, .5, -.78, 1.05, PINTURA, .02, (1.25, 0, 0))  # escotilla abierta
    caja(.5, .5, .05, -.5, -.3, .74, PINTURA, .02)
    for x in np.linspace(-.8, .8, 5):
        tubo([(x, -2.24, .15), (x, -2.24, .52)], .012, ACERO, 5)
    for s in (-1, 1):
        for i in range(4):
            torno([(0, .045), (.16, .045)], s * (1.02 - i * .02), .75 - i * .13, .42, ACERO, 9, s * -.5 + math.pi / 2 * (1 if s > 0 else 1))
    tubo([(-.85, -1.3, .66), (-.87, -1.36, 1.5), (-.8, -1.6, 2.1)], .009, NEGRO, 5)
    for o in piezas[i0:]:
        o.data.transform(Matrix.Translation((0, -.1, 1.5)) @ Matrix.Rotation(-.42, 4, 'Z') @ Matrix.Rotation(.035, 4, 'Y'))
    for x in np.linspace(-.75, .75, 9):
        caja(.12, .9, .03, x, -2.35, 1.5, NEGRO, .006, (0, .4, 0))
    for s in (-1, 1):
        caja(.3, .16, .14, s * .8, 2.55, 1.3, PINTURA, .03)
        caja(.5, .9, .26, s * 1.36, -1.6, 1.58, PINTURA, .03)
    tubo([(-1.0, 1.0, 1.55), (.6, 1.4, 1.55)], .03, ACERO, 6)


def saco(x, y, z, giro, semilla, largo=.52, ancho=.32, alto=.17):
    """Saco de arena: superelipsoide aplastado, con la boca amarrada en una punta y panza irregular."""
    bm = bmesh.new()
    U, V = 14, 9
    g = np.random.default_rng(semilla)
    fase = g.random(4) * 6.28
    an = []
    for i in range(U + 1):
        u = -1 + 2 * i / U
        r = max(.001, (1 - abs(u) ** 3.2)) ** .42
        r *= 1 + .05 * math.sin(u * 4 + fase[0])
        fila = []
        for k in range(V * 2):
            a = math.pi * k / V
            ca, sa = math.cos(a), math.sin(a)
            px = math.copysign(abs(ca) ** .8, ca) * ancho / 2 * r * (1 + .05 * math.sin(3 * a + fase[1] + u * 2))
            pz = math.copysign(abs(sa) ** .75, sa) * alto / 2 * r * (1 + .06 * math.sin(2 * a + u * 5 + fase[2]))
            fila.append(bm.verts.new((u * largo / 2 * (1.04 if abs(u) > .95 else 1), px, pz + .012 * math.sin(u * 3 + fase[3]))))
        an.append(fila)
    for A, B in zip(an, an[1:]):
        for k in range(V * 2):
            bm.faces.new((A[k], A[(k + 1) % (V * 2)], B[(k + 1) % (V * 2)], B[k]))
    bm.faces.new(an[0][::-1])
    bm.faces.new(an[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.transform(Matrix.Translation((x, y, z)) @ Matrix.Rotation(giro, 4, 'Z') @ Matrix.Rotation(float(g.normal(0, .05)), 4, 'X') @ Matrix.Rotation(float(g.normal(0, .045)), 4, 'Y'))
    return objeto(bm, SACO)


def sacos():
    """Tramo de 2 m de barricada (0,55 de fondo y 0,95 de alto) que empalma consigo mismo por las puntas."""
    n = 0
    for fila in range(7):
        z = .075 + fila * .137
        prof = (-.13, .13) if fila < 6 else (0,)
        for j, y in enumerate(prof):
            corr = .25 * ((fila + j) % 2)
            if fila % 3 == 2:  # hilada de través
                if j:
                    continue
                for i in range(6):
                    saco(-1 + (i + .5) / 3, float(azar.normal(0, .015)), z, math.pi / 2 + float(azar.normal(0, .06)), 50 + n, .56, .35)
                    n += 1
                continue
            for i in range(4):
                x = -1 + .25 + i * .5 + corr
                if x > 1:
                    x -= 2
                saco(x, y + float(azar.normal(0, .014)), z + float(azar.normal(0, .006)), float(azar.normal(0, .07)), 50 + n)
                n += 1


def trozo(x, y, z, t, mat, semilla, forma=(1, 1, 1)):
    """Trozo de losa o piedra: casco convexo de puntos al azar, con caras planas."""
    g = np.random.default_rng(semilla)
    bm = bmesh.new()
    for p in g.uniform(-1, 1, (13, 3)):
        q = p / max(1e-3, np.max(np.abs(p))) * (.75 + .25 * g.random())
        bm.verts.new(Vector(q * np.array(forma) * t / 2))
    h = bmesh.ops.convex_hull(bm, input=bm.verts)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.transform(Matrix.Translation((x, y, z)) @ Matrix.Rotation(g.random() * 6.3, 4, 'Z') @ Matrix.Rotation(float(g.normal(0, .35)), 4, 'X') @ Matrix.Rotation(float(g.normal(0, .35)), 4, 'Y'))
    return objeto(bm, mat, False)


def escombros():
    """Montón bajo (2,6 × 2,2 × 0,5 m) de losas rotas, ladrillos, fierros y tablas quemadas."""
    alto = lambda x, y: .36 * max(0, 1 - ((x / 1.25) ** 2 + (y / 1.05) ** 2)) ** .8
    for i in range(150):
        a, r = azar.random() * 6.283, azar.random() ** .6
        x, y = math.cos(a) * r * 1.25, math.sin(a) * r * 1.05
        t = .1 + .34 * azar.random() ** 2.2 * (1.15 - r * .6)
        if i % 3 == 0:
            caja(.24, .115, .07, x, y, alto(x, y) + .03, LADRILLO, .006, tuple(azar.normal(0, (.4, .4, 3))))
        else:
            trozo(x, y, alto(x, y) * .85 + t * .1, t, HORMIGON if i % 5 else PIEDRA, 900 + i, (1, .75, .45))
    for k, (x, y, g) in enumerate(((-.35, .1, .5), (.45, -.3, 2.2))):
        caja(.95, .7, .13, x, y, .3, HORMIGON, .012, (.32 - k * .7, .28 * (1 - 2 * k), g))
    for i in range(9):
        x, y, a = azar.normal(0, .5), azar.normal(0, .4), azar.random() * 6.3
        L = .45 + .5 * azar.random()
        tubo([(x, y, .2), (x + math.cos(a) * L * .4, y + math.sin(a) * L * .4, .36 + .1 * azar.random()), (x + math.cos(a + .5) * L, y + math.sin(a + .5) * L, .3 + .25 * azar.random())], .009, ACERO, 5)
    for i in range(4):
        caja(1.3 - i * .2, .14, .035, azar.normal(0, .4), azar.normal(0, .35), .3 + .03 * i, NEGRO, .004, (azar.normal(0, .15), azar.normal(0, .2), azar.random() * 6))


def esfinge():
    """Guardián de piedra propio: cuerpo de león echado, tocado de tela y rostro gastado. 6,2 m de largo y 3,7 de alto."""
    def bola(x, y, z, a, b, c, giro=None, n=(20, 14)):
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=n[0], v_segments=n[1], radius=1)
        m = Matrix.Translation((x, y, z)) @ (Matrix.Rotation(giro[0], 4, 'X') @ Matrix.Rotation(giro[1], 4, 'Y') @ Matrix.Rotation(giro[2], 4, 'Z') if giro else Matrix()) @ Matrix.Diagonal((a, b, c, 1))
        bm.transform(m)
        return objeto(bm, PIEDRA)
    b0 = 0
    # Cuerpo: secciones redondeadas de la grupa al pecho
    cuerpo = [(-2.75, .35, .5, .45), (-2.5, .72, 1.15, .4), (-1.9, .95, 1.62, .35), (-1.0, .82, 1.5, .4), (0, .8, 1.55, .4), (.8, .86, 1.85, .4), (1.25, .74, 1.95, .5), (1.5, .4, 1.5, .8)]
    ys = [c[0] for c in cuerpo]
    sec = []
    for y in np.linspace(-2.75, 1.5, 26):
        w, h, z = (interp(y, [(c[0], c[k]) for c in cuerpo]) for k in (1, 2, 3))
        sec.append((y, [(math.sin(t) ** .75 * w if t not in (0, math.pi) else 0, max(0, h / 2 - math.cos(t) * h / 2)) for t in np.linspace(0, math.pi, 11)]))
    loft(sec, PIEDRA)
    for s in (-1, 1):
        bola(s * .78, -1.95, .62, .42, .85, .62)                         # muslo
        caja(.42, 1.5, .34, s * .86, -1.35, .17, PIEDRA, .12)             # pata de atrás
        bola(s * .86, -.65, .19, .24, .26, .19)
        bola(s * .62, .95, .75, .36, .5, .62)                            # hombro
        caja(.46, 2.3, .44, s * .6, 2.0, .22, PIEDRA, .13)                # brazo
        bola(s * .6, 3.12, .23, .27, .34, .23)
        for k in (-1, 0, 1):
            bola(s * .6 + k * .15, 3.33, .15, .075, .17, .13)
    tubo([(.5, -2.6, .3), (.95, -2.5, .22), (1.15, -1.9, .16), (1.12, -1.2, .16)], .1, PIEDRA, 8)
    # Cuello y tocado: cae recto a los lados del rostro y se abre sobre los hombros
    sec = []
    for z, w, y0, y1 in ((1.45, .62, .62, 1.32), (1.72, 1.0, .72, 1.3), (2.1, .97, .62, 1.27), (2.5, .87, .56, 1.24), (2.86, .75, .58, 1.3), (3.12, .6, .64, 1.42), (3.32, .42, .74, 1.36), (3.44, .12, .92, 1.14)):
        sec.append((z, w, y0, y1))
    bm = bmesh.new()
    filas = []
    for z, w, y0, y1 in sec:
        filas.append([bm.verts.new((math.copysign(abs(math.cos(t)) ** .7, math.cos(t)) * w, (y0 + y1) / 2 + math.copysign(abs(math.sin(t)) ** .8, math.sin(t)) * (y1 - y0) / 2, z)) for t in np.linspace(0, 2 * math.pi, 25)[:-1]])
    for A, B in zip(filas, filas[1:]):
        for k in range(24):
            bm.faces.new((A[k], A[(k + 1) % 24], B[(k + 1) % 24], B[k]))
    bm.faces.new(filas[0][::-1]); bm.faces.new(filas[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    objeto(bm, PIEDRA)
    cx, cy, cz, ra, rb, rc = 0, 1.4, 2.6, .42, .48, .55                   # rostro
    bola(cx, cy, cz, ra, rb, rc)
    frente = lambda x, z: cy + rb * math.sqrt(max(0, 1 - (x / ra) ** 2 - ((z - cz) / rc) ** 2))
    bola(0, frente(0, 2.24) - .02, 2.22, .17, .12, .1)                    # mentón
    caja(.13, .17, .3, 0, frente(0, 2.6) + .05, 2.62, PIEDRA, .04, (-.3, 0, 0))  # nariz
    caja(.2, .1, .08, 0, frente(0, 2.5) + .03, 2.5, PIEDRA, .03)
    for s in (-1, 1):
        bola(s * .17, frente(.17, 2.8) + .015, 2.8, .14, .06, .03, (0, s * -.12, 0))   # ceja
        bola(s * .17, frente(.17, 2.69) + .012, 2.69, .085, .04, .042)      # ojo
        bola(s * .23, frente(.23, 2.5) - .01, 2.5, .11, .08, .1)            # pómulo
        bola(s * .46, 1.42, 2.62, .06, .13, .17)                         # oreja
        tubo([(s * (.62 + .1 * k), 1.27 - .02 * k, 2.75 - .28 * k) for k in range(4)], .07, PIEDRA, 6)  # borde del tocado
    bola(0, frente(0, 2.39) + .015, 2.4, .14, .045, .026)                 # labios
    bola(0, frente(0, 2.34) + .012, 2.345, .12, .045, .026)
    tubo([(0, frente(0, 2.2) - .02, 2.18), (0, frente(0, 2.2) + .03, 1.86)], .085, PIEDRA, 8)  # barba, partida
    tubo([(x * .46, 1.4 + .47 * math.sqrt(1 - x * x * .92), 2.98 + .03 * (1 - x * x)) for x in np.linspace(-1, 1, 11)], .055, PIEDRA, 6)  # banda de la frente
    # Se funde todo en una sola piedra
    for o in bpy.context.selected_objects:
        o.select_set(False)
    for o in piezas:
        o.select_set(True)
    bpy.context.view_layer.objects.active = piezas[0]
    bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    piezas[:] = [o]
    modificar(o, 'REMESH', mode='VOXEL', voxel_size=.03)
    modificar(o, 'SMOOTH', factor=.5, iterations=3)
    n = len(o.data.vertices)
    co = np.empty(n * 3, np.float32); o.data.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    no = np.empty(n * 3, np.float32); o.data.vertices.foreach_get('normal', no); no = no.reshape(-1, 3)
    cara = np.exp(-((co[:, 2] - 2.6) / .5) ** 2) * (co[:, 1] > 1.35)
    estratos = np.sin(co[:, 2] * 17 + fbm(co, 1.1, 3, 2) * 5) * .5 + np.sin(co[:, 2] * 41 + fbm(co, .7, 4, 2) * 6) * .3
    d = (fbm(co, .5, 61, 3) - .5) * .13 + estratos * .008 * (1 - cara)
    d -= paso(.66, .8, fbm(co, .4, 71, 3)) * .09
    co += no * (d * .6 * (1 - cara * .8))[:, None]
    co[:, 2] = np.maximum(co[:, 2], 0)
    o.data.vertices.foreach_set('co', co.reshape(-1)); o.data.update()
    modificar(o, 'DECIMATE', ratio=min(1, 15000 / len(o.data.polygons) / 2))
    capa = o.data.attributes.get('mat') or o.data.attributes.new('mat', 'FLOAT', 'FACE')
    if capa.domain != 'FACE':
        o.data.attributes.remove(capa); capa = o.data.attributes.new('mat', 'FLOAT', 'FACE')
    capa.data.foreach_set('value', [float(PIEDRA)] * len(o.data.polygons))


# ------------------------------------------------------------------ relieves
# Signos inventados con trazos simples: segmentos (x1, y1, x2, y2, grosor) y discos (x, y, radio exterior, interior).
SIGNOS = [
    [(.5, .62, .17, .1), (.5, .62, .05, 0), (.5, .45, .5, .1, .035), (.3, .3, .7, .3, .035)],
    [(.15, .4, .35, .55, .035), (.35, .55, .5, .4, .035), (.5, .4, .65, .55, .035), (.65, .55, .85, .4, .035), (.15, .22, .35, .37, .03), (.35, .37, .5, .22, .03), (.5, .22, .65, .37, .03), (.65, .37, .85, .22, .03)],
    [(.1, .5, .3, .68, .03), (.3, .68, .65, .68, .03), (.65, .68, .9, .5, .03), (.1, .5, .35, .36, .03), (.35, .36, .7, .36, .03), (.7, .36, .9, .5, .03), (.5, .52, .11, 0), (.45, .36, .4, .16, .03)],
    [(.3, .2, .34, .62, .05), (.34, .62, .55, .78, .06), (.55, .78, .72, .72, .035), (.36, .5, .75, .3, .07), (.75, .3, .88, .2, .04), (.4, .3, .4, .1, .03), (.52, .28, .52, .1, .03), (.3, .1, .62, .1, .025)],
    [(.5, .12, .5, .7, .05), (.3, .75, .7, .75, .05), (.32, .62, .68, .62, .035), (.35, .5, .65, .5, .03)],
    [(.22, .15, .22, .8, .035), (.22, .8, .75, .8, .035), (.75, .8, .75, .55, .035), (.45, .15, .45, .55, .03), (.6, .15, .6, .4, .03)],
    [(.5, .82, .2, .2, .04), (.5, .82, .8, .2, .04), (.2, .2, .8, .2, .04), (.5, .42, .09, 0)],
    [(.5, .2, .5, .55, .04), (.5, .7, .15, .1), (.28, .5, .72, .5, .04)],
    [(.12, .3, .88, .3, .05), (.2, .3, .28, .55, .035), (.28, .55, .6, .6, .05), (.6, .6, .8, .72, .045), (.35, .3, .35, .12, .03), (.65, .3, .65, .12, .03)],
    [(.3, .6, .12, .07), (.7, .6, .12, .07), (.5, .3, .12, .07)],
    [(.15, .15, .15, .75, .035), (.15, .75, .5, .5, .035), (.5, .5, .85, .75, .035), (.85, .75, .85, .15, .035), (.15, .15, .85, .15, .035)],
    [(.5, .5, .32, .27), (.5, .5, .12, 0), (.5, .9, .5, .76, .025), (.5, .1, .5, .24, .025), (.9, .5, .76, .5, .025), (.1, .5, .24, .5, .025)],
]


def signo(i, u, v):
    d = np.full(u.shape, 9., np.float32)
    for t in SIGNOS[i % len(SIGNOS)]:
        if len(t) == 5:
            x1, y1, x2, y2, g = t
            dx, dy = x2 - x1, y2 - y1
            q = np.clip(((u - x1) * dx + (v - y1) * dy) / max(dx * dx + dy * dy, 1e-6), 0, 1)
            d = np.minimum(d, np.hypot(u - x1 - q * dx, v - y1 - q * dy) - g)
        else:
            x, y, ro, ri = t
            r = np.hypot(u - x, v - y)
            d = np.minimum(d, np.maximum(r - ro, ri - r))
    return d


def jeroglifos():
    """Textura repetible de 3 × 3 m: arenisca en hiladas con columnas de signos hundidos y una franja de figuras."""
    n = LADO
    y, x = np.mgrid[0:n, 0:n].astype(np.float32) / n
    c, s = lambda t: np.cos(2 * np.pi * t), lambda t: np.sin(2 * np.pi * t)
    # Ruido que se repite: se muestrea sobre un toro
    p = np.stack([c(x) * .48, s(x) * .48, c(y) * .48], -1) + np.stack([0 * x, s(y) * .48 * .6, s(y) * .48 * .8], -1)
    f1, f2, f3 = fbm(p, .3, 1, 5), fbm(p, .05, 2, 4), fbm(p, .012, 3, 3)
    col, fil = 8, 8
    u, v = (x * col) % 1, (y * fil) % 1
    ci, fi = (x * col).astype(int), (y * fil).astype(int)
    d = np.full(x.shape, 9., np.float32)
    for a in range(col):
        for b in range(fil):
            z = (ci == a) & (fi == b)
            if b in (3,):  # franja lisa con soles
                d[z] = signo(11 if a % 2 else 0, u[z], v[z])
            elif a % 2 == 1 or b < 3:
                d[z] = signo(int(a * 5 + b * 7 + a * b), u[z], v[z])
            else:
                d[z] = signo(int(a * 3 + b * 2 + 1), u[z], v[z])
    hondo = 1 - paso(-.012, .022, d)
    linea = np.minimum(np.minimum(u, 1 - u) / col, 9)
    surco = 1 - paso(.0012, .003, linea)
    for b in (3 / 8, 4 / 8):
        surco = np.maximum(surco, 1 - paso(.0015, .004, np.abs(y - b)))
    hil = 4
    jy = np.minimum((y * hil) % 1, 1 - (y * hil) % 1) / hil
    xs = (x * 2 + .5 * ((y * hil).astype(int) % 2)) % 1
    jx = np.minimum(xs, 1 - xs) / 2
    junta = 1 - paso(.0008, .0035, np.minimum(jx, jy) + (f2 - .5) * .003)
    gasto = paso(.56, .7, f1 * .7 + f2 * .3)
    alt = -.016 * hondo * (1 - gasto) - .007 * surco * (1 - gasto) - .014 * junta - .02 * gasto * f2 + (f2 - .5) * .006 + (f3 - .5) * .003
    bloque = np.array(np.random.default_rng(4).random(64), np.float32)[((y * hil).astype(int) * 7 + (x * 2 + .5 * ((y * hil).astype(int) % 2)).astype(int) % 2) % 64]
    base = hexa('b8935f') * (.8 + .3 * f2 + .14 * (bloque - .5) + .12 * (f3 - .5))[..., None]
    base = base * (1 - gasto[..., None] * .18) + hexa('d8bd8c') * gasto[..., None] * .18
    pig = hondo * (1 - gasto) * paso(.45, .6, f1 * .5 + f2 * .5)  # restos de pigmento
    tono = np.stack([hexa('2f6d78'), hexa('8a3a24'), hexa('c08a2c')])[(ci + fi) % 3]
    base = base * (1 - pig[..., None] * .5) + tono * pig[..., None] * .5
    osc = 1 - .5 * hondo * (1 - gasto) - .45 * surco * (1 - gasto) - .6 * junta
    guardar('jeroglifos_diff', np.clip(base * np.clip(osc, .2, 1)[..., None], 0, 1), True)
    esc = 3 / n
    dx = (np.roll(alt, -1, 1) - np.roll(alt, 1, 1)) / (2 * esc)
    dy = (np.roll(alt, -1, 0) - np.roll(alt, 1, 0)) / (2 * esc)
    v = np.stack([-dx, -dy, np.ones_like(dx)], -1)
    guardar('jeroglifos_nor_gl', v / np.linalg.norm(v, axis=-1, keepdims=True) * .5 + .5)


# ------------------------------------------------------------------ ruido 3D
def ruido(p, escala, semilla):
    g = np.random.default_rng(semilla)
    tabla = g.random(4096, dtype=np.float32)
    q = p / escala + g.random(3) * 50
    i = np.floor(q).astype(np.int64)
    f = (q - i).astype(np.float32)
    f = f * f * (3 - 2 * f)
    h = lambda a, b, c: tabla[((i[..., 0] + a) * 73856093 ^ (i[..., 1] + b) * 19349663 ^ (i[..., 2] + c) * 83492791) & 4095]
    x, y, z = f[..., 0], f[..., 1], f[..., 2]
    m = lambda a, b, t: a + (b - a) * t
    return m(m(m(h(0, 0, 0), h(1, 0, 0), x), m(h(0, 1, 0), h(1, 1, 0), x), y), m(m(h(0, 0, 1), h(1, 0, 1), x), m(h(0, 1, 1), h(1, 1, 1), x), y), z)


def fbm(p, escala, semilla, octavas=4, caida=.55):
    s, a, t = 0, 1, 0
    for k in range(octavas):
        s = s + a * ruido(p, escala / 2**k, semilla + k * 7)
        t += a
        a *= caida
    return s / t


paso = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


def abollar(o):
    """Golpes grandes, chapa ondulada por el calor y pellizcos chicos."""
    me = o.data
    n = len(me.vertices)
    co = np.empty(n * 3, np.float32)
    me.vertices.foreach_get('co', co)
    co = co.reshape(-1, 3)
    no = np.empty(n * 3, np.float32)
    me.vertices.foreach_get('normal', no)
    no = no.reshape(-1, 3)
    alto = co[:, 2].max()
    if MODELO not in AUTOS and MODELO != 'tanque':
        return
    if MODELO == 'tanque':
        d = (fbm(co, .7, 5, 2) - .5) * .03
        co += no * d[:, None]
    else:
        v = np.stack([fbm(co, .55, s, 2) - .5 for s in (11, 23, 37)], 1)
        peso = paso(.25, .6, co[:, 2])[:, None]
        co += v * .07 * peso
        co += no * ((fbm(co, .16, 41, 2) - .5) * .02 * peso[:, 0])[:, None]
        golpes = [((.85, 1.9, .6), .45, (-.16, -.2, -.02)), ((-.9, -.5, .7), .5, (.13, 0, 0)), ((.2, 1.3, .95), .5, (0, 0, .07)), ((-.3, -.3, 1.45), .6, (.02, 0, -.13)), ((-.6, -2.2, .7), .4, (.05, .16, 0)), ((.9, -.4, .6), .4, (-.08, 0, 0))]
        for c, r, d in golpes:
            q = np.linalg.norm(co - np.array(c), axis=1)
            co += np.exp(-(q / r) ** 2 * 1.6)[:, None] * np.array(d)
        co[:, 2] = np.minimum(co[:, 2], alto)
    co[:, 2] = np.maximum(co[:, 2], 0)
    me.vertices.foreach_set('co', co.reshape(-1))
    me.update()


# ------------------------------------------------------------------ horneado
def hornear(o):
    esc = bpy.context.scene
    esc.render.engine = 'CYCLES'
    esc.cycles.device = 'CPU'
    esc.render.bake.margin = 6
    esc.render.bake.use_selected_to_active = False
    mat = bpy.data.materials.new('horno')
    mat.use_nodes = True
    N, E = mat.node_tree.nodes, mat.node_tree.links
    N.clear()
    sal, emi, img = N.new('ShaderNodeOutputMaterial'), N.new('ShaderNodeEmission'), N.new('ShaderNodeTexImage')
    E.new(emi.outputs[0], sal.inputs[0])
    o.data.materials.clear()
    o.data.materials.append(mat)
    o.data.polygons.foreach_set('material_index', [0] * len(o.data.polygons))
    geo, atr, junta, ao = N.new('ShaderNodeNewGeometry'), N.new('ShaderNodeAttribute'), N.new('ShaderNodeCombineXYZ'), N.new('ShaderNodeAmbientOcclusion')
    atr.attribute_name = 'mat'
    ao.inputs['Distance'].default_value = .5
    ao.samples = 12
    E.new(atr.outputs['Fac'], junta.inputs[0])
    E.new(geo.outputs['Pointiness'], junta.inputs[1])
    E.new(ao.outputs['AO'], junta.inputs[2])
    r = {}
    for nombre, zocalo, muestras in (('pos', geo.outputs['Position'], 1), ('nor', geo.outputs['Normal'], 1), ('dat', junta.outputs[0], 10)):
        im = bpy.data.images.new(nombre, LADO, LADO, float_buffer=True, alpha=True, is_data=True)
        img.image = im
        N.active = img
        E.new(zocalo, emi.inputs[0])
        esc.cycles.samples = muestras
        bpy.ops.object.bake(type='EMIT')
        a = np.empty(LADO * LADO * 4, np.float32)
        im.pixels.foreach_get(a)
        r[nombre] = a.reshape(LADO, LADO, 4)
        decir('horneado', nombre)
    return r


hexa = lambda h: np.array([((int(h[i:i + 2], 16) / 255) ** 2.2) for i in (0, 2, 4)], np.float32)


def pintar(r, c, pintura, quemado, barro):
    """Color lineal, altura (m), rugosidad y metal de cada punto de la textura."""
    p, n = r['pos'][..., :3], r['nor'][..., :3]
    m, filo, ao = np.round(r['dat'][..., 0]), r['dat'][..., 1], np.clip(r['dat'][..., 2], 0, 1)
    alto = p[..., 2]
    f1, f2, f3 = fbm(p, .5, 100, 5), fbm(p, .11, 200, 4), fbm(p, .018, 300, 3)
    vetas = fbm(p * np.array([1, 1, .16], np.float32), .05, 400, 4)
    mez = lambda a, b, t: a * (1 - t[..., None]) + b * t[..., None]
    lleno = lambda h: np.broadcast_to(hexa(h), p.shape).copy()
    # Óxido: de café oscuro a naranjo, con grano
    oxido = mez(lleno('3a1f14'), lleno('8a4a22'), paso(.3, .7, f2 * .6 + f3 * .4))
    oxido = mez(oxido, lleno('b06a35'), paso(.58, .8, f3 * .55 + f1 * .45) * .75)
    oxido = mez(oxido, lleno('9a8f86'), paso(.62, .78, f2) * paso(.45, .7, f1) * .55)  # ceniza blanquecina
    hollin = mez(lleno('0e0d0c'), lleno('2a2623'), f2)
    pin = lleno(pintura) * (.82 + .3 * f1)[..., None]
    pin = mez(pin, pin * .55 + .03, paso(.5, .75, vetas) * .6)
    # Cuánta pintura queda: se salta en los filos, abajo y donde ardió
    resta = f1 * .62 + f2 * .28 + f3 * .1 + paso(.5, .56, filo) * .22 + (1 - paso(.15, .5, alto)) * .16 + quemado
    ox = paso(.5, .56, resta)
    borde = np.exp(-((resta - .5) / .022) ** 2)
    chapa = mez(pin, oxido, ox)
    chapa = mez(chapa, lleno('a39a8c') * .4, borde * .45 * (1 - ox))
    ventanas = np.zeros_like(alto)
    altura = -.0012 * ox + .0009 * (f3 - .5) * ox + .0004 * (f2 - .5)
    if c:
        for y in c['puertas']:  # juntas de puertas, capó y maletero
            ventanas = np.maximum(ventanas, np.exp(-((p[..., 1] - y) / .006) ** 2) * (np.abs(n[..., 0]) > .5) * (alto > c['zb'] + .12) * (alto < c['cintura'] + .02))
        ventanas = np.maximum(ventanas, np.exp(-((alto - c['zb'] - .13) / .006) ** 2) * (np.abs(n[..., 0]) > .5) * (p[..., 1] > c['puertas'][0]) * (p[..., 1] < c['puertas'][-1]))
        for y in (c['cabina'][1] + .03, c['cabina'][0] - .06):
            ventanas = np.maximum(ventanas, np.exp(-((p[..., 1] - y) / .006) ** 2) * (n[..., 2] > .5))
        ventanas = np.maximum(ventanas, np.exp(-((np.abs(p[..., 0]) - c['W'] * .79) / .006) ** 2) * (n[..., 2] > .4) * (np.abs(p[..., 1]) > .9) * (alto < c['cintura'] + .12))
        # El fuego salió por las ventanas: hollín hacia arriba
        fuego = np.exp(-((alto - c['cintura']) / .28) ** 2) * paso(.3, .62, f1 * .7 + f2 * .3)
        fuego = np.maximum(fuego, paso(c['H'] - .25, c['H'] - .05, alto) * paso(.35, .6, f1))
        chapa = mez(chapa, hollin, np.clip(fuego * .8, 0, .85) * (1 - .45 * paso(.55, .75, f2)))
    elif MODELO == 'tanque':
        s = lambda a, w: np.exp(-(a / w) ** 2)
        soldadura = (s((p[..., 1] + 1.1) % 1.3 - .65, .008) * (n[..., 2] > .6)) + s(alto - 1.12, .006) * (np.abs(n[..., 0]) > .6)
        ventanas = np.clip(soldadura, 0, 1) * .5
        chapa = mez(chapa, hollin, np.clip(paso(.42, .68, f1) * paso(1.2, 1.9, alto) + .0, 0, .8))
    altura -= .004 * ventanas
    chapa = mez(chapa, lleno('080706'), ventanas * .9)
    # Impactos de bala: hoyo oscuro con borde de metal
    balas = np.zeros_like(alto)
    aro = np.zeros_like(alto)
    g = np.random.default_rng(9)
    vis = np.argwhere((m == PINTURA) & (r['pos'][..., 3] > .5) & (ao > .35))
    for i in (g.integers(0, len(vis), 46 if c else 26) if len(vis) else ()):
        q = p[tuple(vis[i])]
        d = np.linalg.norm(p - q, axis=-1)
        balas = np.maximum(balas, 1 - paso(.004, .0065, d))
        aro = np.maximum(aro, np.exp(-((d - .0105) / .005) ** 2))
    chapa = mez(chapa, lleno('b9b4aa'), aro * .75)
    chapa = mez(chapa, lleno('040404'), balas)
    altura -= .006 * balas - .0015 * aro
    col = chapa
    rug = np.where(ox > .5, .93, .52 + .3 * f2) + 0
    met = np.where(ox > .5, .08, .12) + aro * .5
    zonas = {
        NEGRO: (mez(hollin, oxido * .55, paso(.52, .7, f1)), .95, 0),
        BAJOS: (mez(oxido * .62, lleno('4b4036'), paso(.45, .65, f1)), .94, .1),
        GOMA: (mez(lleno('15151a') * .9, lleno('4a4540'), paso(.5, .8, f2) * .5), .96, 0),
        ACERO: (mez(oxido * .8, lleno('77726c') * .75, paso(.55, .7, f1 * .5 + f2 * .5)), .72, .45),
        OPTICA: (mez(lleno('3b3a38'), hollin, paso(.35, .6, f1)), .35, .2),
        PLASTICO: (mez(lleno('1b1b1c'), lleno('3c3834'), f2), .88, 0),
    }
    if MODELO in ('sacos', 'escombros', 'esfinge'):
        rec = fbm(p, .9, 510, 3)
        tejido = np.sin(p[..., 0] * 420 + p[..., 1] * 90) * np.sin(alto * 520 + p[..., 1] * 260)
        arp = mez(lleno('8d7a57'), lleno('b39f77'), f2) * (.8 + .4 * rec)[..., None] * (1 + .07 * tejido)[..., None]
        arp = mez(arp, lleno('4d3f2c'), paso(.55, .75, f1) * .6)
        hor = mez(lleno('8f8b84'), lleno('6d6a65'), f2) * (.8 + .4 * f3)[..., None]
        hor = mez(hor, lleno('2b2927'), paso(.56, .74, f1) * .75)
        lad = mez(lleno('7f3a27'), lleno('9c5338'), rec) * (.75 + .5 * f3)[..., None]
        lad = mez(lad, lleno('a59b8d'), paso(.55, .7, f2) * .55)
        capas = .5 + .5 * np.sin(alto * 30 + fbm(p, 1.1, 3, 2) * 9)
        pie = mez(lleno('a98454'), lleno('d0ad78'), f1 * .75 + capas * .25) * (.78 + .44 * f2)[..., None]
        pie = mez(pie, lleno('6b4e31'), paso(.52, .75, fbm(p * np.array([1, 1, .22], np.float32), .3, 530, 4)) * .55)
        zonas |= {SACO: (arp, .97, 0), HORMIGON: (hor, .95, 0), LADRILLO: (lad, .95, 0), PIEDRA: (pie if MODELO == 'esfinge' else hor * .8, .96, 0)}
    for k, (cz, rz, mz) in zonas.items():
        z = m == k
        col[z] = cz[z]
        rug[z] = rz
        met[z] = mz
        altura[z] = ((f3 - .5) * (.0016 if k < SACO else .006) + (f2 - .5) * (.001 if k < SACO else .014 if MODELO == 'esfinge' else .004))[z]
    # Barro y polvo: abajo y en las caras que miran arriba
    polvo = np.clip((1 - paso(.05, .55, alto)) * .75 + paso(.4, .95, n[..., 2]) * .5, 0, 1) * paso(.32, .68, f1 * .5 + f2 * .5) * barro
    col = mez(col, lleno('7d6a52') * (.75 + .5 * f3)[..., None], polvo)
    rug = rug * (1 - polvo) + .97 * polvo
    met = met * (1 - polvo)
    col = col * (.32 + .68 * ao ** .9)[..., None]
    return np.clip(col, 0, 1), altura, np.clip(rug, .05, 1), np.clip(met, 0, 1), ao


def guardar(nombre, a, srgb=False):
    if srgb:
        a = np.where(a <= .0031308, a * 12.92, 1.055 * np.maximum(a, 1e-8) ** (1 / 2.4) - .055)
    h, w = a.shape[:2]
    im = bpy.data.images.new(nombre, w, h, alpha=False, is_data=True)
    q = np.ones((h, w, 4), np.float32)
    q[..., :3] = np.clip(a, 0, 1)
    im.pixels.foreach_set(q.reshape(-1))
    im.filepath_raw = os.path.join(SALIDA, nombre + '.png')
    im.file_format = 'PNG'
    im.save()


def normales(altura, p):
    """Normales tangentes desde la altura: el tamaño real de cada punto sale de la posición horneada."""
    paso_m = np.linalg.norm(np.roll(p, -1, 1) - p, axis=-1)
    esc = np.median(paso_m[(paso_m > 1e-5) & (paso_m < .05)])
    dx = (np.roll(altura, -1, 1) - np.roll(altura, 1, 1)) / (2 * esc)
    dy = (np.roll(altura, -1, 0) - np.roll(altura, 1, 0)) / (2 * esc)
    v = np.stack([-dx, -dy, np.ones_like(dx)], -1)
    v[np.abs(v[..., 0]) > 2.5] = (0, 0, 1)
    v[np.abs(v[..., 1]) > 2.5] = (0, 0, 1)
    decir('milímetros por punto', round(esc * 1000, 2))
    return v / np.linalg.norm(v, axis=-1, keepdims=True) * .5 + .5


VARIANTES = {
    'sedan': {'': ('6d1f1a', .03, 1), '_blanco': ('b9b7ae', -.04, 1)},
    'camioneta': {'': ('2f4a5c', -.01, 1), '_arena': ('a08a62', -.03, 1)},
    'sacos': {'': ('000000', 0, .5)}, 'escombros': {'': ('000000', 0, .7)}, 'esfinge': {'': ('000000', 0, .25)},
    'tanque': {'': ('4c5138', -.07, 1), '_arena': ('a58c60', -.08, 1)},
}


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    if MODELO == 'jeroglifos':
        jeroglifos()
        return decir('listo', MODELO)
    c = AUTOS.get(MODELO)
    auto(c) if c else globals()[MODELO]()
    decir(MODELO, 'piezas', len(piezas))
    for o in bpy.context.selected_objects:
        o.select_set(False)
    for o in piezas:
        o.select_set(True)
    bpy.context.view_layer.objects.active = piezas[0]
    bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    o.name = MODELO
    abollar(o)
    for ca in list(o.data.color_attributes):
        o.data.color_attributes.remove(ca)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=.0016, area_weight=.2)
    bpy.ops.object.mode_set(mode='OBJECT')
    # Suavizado por ángulo: las chapas curvan, los cantos quedan marcados.
    bpy.ops.object.shade_smooth_by_angle(angle=1.3 if MODELO in ('sacos', 'esfinge') else .7)
    tri = sum(len(p.vertices) - 2 for p in o.data.polygons)
    lo = [min(v.co[i] for v in o.data.vertices) for i in range(3)]
    hi = [max(v.co[i] for v in o.data.vertices) for i in range(3)]
    decir('triángulos', tri, 'min', [round(v, 3) for v in lo], 'max', [round(v, 3) for v in hi])
    r = hornear(o)
    for sufijo, (color, quemado, barro) in VARIANTES[MODELO].items():
        col, alt, rug, met, ao = pintar(r, c, color, quemado, barro)
        guardar(MODELO + sufijo + '_diff', col, True)
        if not sufijo:
            guardar(MODELO + '_nor', normales(alt, r['pos'][..., :3]))
            guardar(MODELO + '_orm', np.stack([ao, rug, met], -1))
        decir('textura', MODELO + sufijo)
    o.data.materials.clear()
    for a in [a.name for a in o.data.attributes if a.name == 'mat']:
        o.data.attributes.remove(o.data.attributes[a])
    # El detallado va a PC; el liviano, a celulares. La reducción conserva las UV de la textura horneada.
    base = min(1, {'sedan': 12500, 'camioneta': 12500, 'tanque': 12000, 'sacos': 4200, 'escombros': 5200, 'esfinge': 9000}[MODELO] / tri)
    for sufijo, razon in (('', base), ('_ligero', base * .36)):
        copia = o.copy()
        copia.data = o.data.copy()
        bpy.context.collection.objects.link(copia)
        if razon < .98:
            modificar(copia, 'DECIMATE', ratio=razon)
        for x in bpy.context.selected_objects:
            x.select_set(False)
        copia.select_set(True)
        bpy.context.view_layer.objects.active = copia
        bpy.ops.export_scene.gltf(filepath=os.path.join(SALIDA, MODELO + sufijo + '.glb'), export_format='GLB', use_selection=True, export_apply=True, export_yup=True, export_materials='NONE', export_animations=False)
        decir('modelo', MODELO + sufijo, sum(len(p.vertices) - 2 for p in copia.data.polygons))
    decir('listo', MODELO)


try:
    main()
except Exception:
    import traceback
    decir(traceback.format_exc())
    sys.exit(1)
