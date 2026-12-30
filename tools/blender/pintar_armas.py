"""Hornea las texturas de las armas de armas.py: color con desgaste, relieve y rugosidad/metal. Sin fotos ni marcas.

blender -b --factory-startup -P tools/blender/pintar_armas.py -- <salida> <AK47|Pistola|Francotirador|Subfusil|Escopeta> [lado]

Deja <arma>.glb (objetos «Cuerpo», «Cargador» y, en el francotirador, «Palanca», todos con el mismo juego de UV) y las
texturas <arma>_diff.png, _nor.png y _orm.png. El desgaste sale en los cantos reales de la pieza, la veta de la madera
corre a lo largo del arma y el grano del polímero es relieve. Después: node tools/armas-web.js <salida>
"""
import math
import os
import sys

import bpy
import bmesh
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import armas
from armas import fusil

SALIDA, ARMA, *_resto = sys.argv[sys.argv.index('--') + 1:]
LADO = int(_resto[0]) if _resto else 2048
REGISTRO = open(os.environ.get('DOMMO_LOG', os.path.join(SALIDA, 'armas.log')), 'a', buffering=1)
sys.stdout = sys.stderr = REGISTRO
APARTE = ('Lente', 'Puntos de mira')  # conservan su material del juego (cristal y puntos que brillan)
decir = lambda *a: print(*a, file=REGISTRO, flush=True)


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
hexa = lambda h: np.array([((int(h[i:i + 2], 16) / 255) ** 2.2) for i in (0, 2, 4)], np.float32)


# ------------------------------------------------------------------ horneado
def hornear(o):
    esc = bpy.context.scene
    esc.render.engine = 'CYCLES'
    esc.cycles.device = 'CPU'
    esc.render.bake.margin = 8
    esc.render.bake.use_selected_to_active = False
    mat = bpy.data.materials.new('horno')
    mat.use_nodes = True
    N, E = mat.node_tree.nodes, mat.node_tree.links
    N.clear()
    nodo = lambda t: N.new('ShaderNode' + t)
    sal, emi, img, geo, atr, dat = nodo('OutputMaterial'), nodo('Emission'), nodo('TexImage'), nodo('NewGeometry'), nodo('Attribute'), nodo('CombineXYZ')
    E.new(emi.outputs[0], sal.inputs[0])
    atr.attribute_name = 'mat'
    # Cantos: cuánto cambia la normal si el canto fuera más redondo. Oclusión: amplia (sombra) y de cerca (rincones).
    bis, dif = nodo('Bevel'), nodo('VectorMath')
    bis.samples = 8
    bis.inputs['Radius'].default_value = .0016
    dif.operation = 'DISTANCE'
    E.new(bis.outputs[0], dif.inputs[0])
    E.new(geo.outputs['Normal'], dif.inputs[1])
    ao, cerca = nodo('AmbientOcclusion'), nodo('AmbientOcclusion')
    ao.inputs['Distance'].default_value, cerca.inputs['Distance'].default_value = .035, .004
    ao.samples = cerca.samples = 12
    E.new(dif.outputs['Value'], dat.inputs[0])
    E.new(ao.outputs['AO'], dat.inputs[1])
    E.new(cerca.outputs['AO'], dat.inputs[2])
    o.data.materials.clear()
    o.data.materials.append(mat)
    o.data.polygons.foreach_set('material_index', [0] * len(o.data.polygons))
    r = {}
    for nombre, zocalo, muestras in (('pos', geo.outputs['Position'], 1), ('nor', geo.outputs['Normal'], 1), ('mat', atr.outputs['Fac'], 1), ('dat', dat.outputs[0], 10)):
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


def pintar(r, ids):
    p, n = r['pos'][..., :3], r['nor'][..., :3]
    m, canto, ao, rincon = np.round(r['mat'][..., 0]).astype(int), r['dat'][..., 0], np.clip(r['dat'][..., 1], 0, 1), np.clip(r['dat'][..., 2], 0, 1)
    forma = p.shape
    lleno = lambda h: np.broadcast_to(hexa(h), forma).copy()
    mez = lambda a, b, t: a * (1 - t[..., None]) + b * t[..., None]
    est = lambda *k: p * np.array(k, np.float32)
    f1, f2, f3, f4 = fbm(p, .09, 100, 4), fbm(p, .022, 200, 4), fbm(p, .005, 300, 3), ruido(p, .0011, 350)
    # Rayas finas y rectas, casi a lo largo del arma, sueltas y con las puntas desvanecidas.
    rayas = np.zeros(forma[:2], np.float32)
    for angulo, largo, s in ((.1, .035, 410), (-.22, .02, 420), (.7, .012, 430)):
        a, b = math.sin(angulo), math.cos(angulo)
        u, w = p[..., 2] * b - p[..., 1] * a + p[..., 0] * .35, p[..., 1] * b + p[..., 2] * a
        fila = np.floor(u / .0035)
        tramo = w / largo + fila * .37
        azar = np.modf(np.abs(np.sin(fila * 12.9898 + np.floor(tramo) * 78.233 + s) * 43758.5453))[0]
        centro = .2 + .6 * np.modf(azar * 91.7)[0]
        linea = 1 - paso(.0001, .00032, np.abs(u / .0035 - fila - centro) * .0035)
        d = tramo - np.floor(tramo)
        rayas = np.maximum(rayas, linea * (azar > .9) * paso(0, .3, d) * paso(0, .5, 1 - d))
    # Canto gastado: convexo (el rincón cercano está despejado), irregular y más fuerte donde se roza.
    filo = paso(.1, .42, canto) * paso(.62, .85, rincon)
    gasto = filo * paso(.3, .62, f2 * .55 + f1 * .45 + f3 * .12)
    halo = paso(.03, .3, canto) * paso(.6, .85, rincon) * paso(.45, .7, f2)
    mugre = (1 - paso(.35, .9, rincon)) * .85

    col, alt = np.zeros(forma, np.float32), np.zeros(forma[:2], np.float32)
    rug, met = np.full(forma[:2], .6, np.float32), np.zeros(forma[:2], np.float32)

    def poner(nombres, c, a, ru, me):
        for nombre in nombres:
            if nombre in ids:
                z = m == ids[nombre]
                col[z] = c[z]
                alt[z] = np.broadcast_to(a, forma[:2])[z]
                rug[z] = np.broadcast_to(ru, forma[:2])[z]
                met[z] = np.broadcast_to(me, forma[:2])[z]

    def metal(base, claro, desnudo, brillo, fuerza=1.0, metalico=.8):
        c = mez(lleno(base), lleno(claro), paso(.3, .75, f1 * .6 + f2 * .4))
        c = c * (.9 + .2 * f3)[..., None]
        g = np.clip(gasto * fuerza + halo * .22 * fuerza + rayas * .3 * fuerza, 0, 1)
        c = mez(c, lleno(desnudo), g * .85)
        return c, -.00005 * rayas + .00002 * (f4 - .5), np.clip(brillo + .2 * (f2 - .5) + .1 * (f1 - .5) - .16 * g, .2, .95), np.clip(metalico * .82 + .18 * g, 0, 1)

    poner(['Acero pavonado'], *metal('2b2e33', '3a3d43', 'a9a8a4', .43))
    poner(['Anodizado gris oscuro'], *metal('34363a', '414347', '9b9b98', .56, .8, .6))
    poner(['Bordes con roce'], *metal('77787a', '93938f', 'c4c2bc', .36, .8, .95))
    poner(['Latón'], *metal('9a7331', 'c39a4c', 'e3c27c', .34, .8, .95))
    poner(['Hendiduras'], lleno('0c0c0d'), 0, .85, 0)

    def polimero(base, claro, roce, grano, brillo=.78):
        # Grano de molde: puntitos en relieve; los cantos y las caras altas quedan más lisos y claros.
        puntos = ruido(p, .00075, 610) * .6 + ruido(p, .0004, 620) * .4
        c = mez(lleno(base), lleno(claro), paso(.3, .75, f1 * .5 + f2 * .5)) * (.92 + .16 * f3)[..., None]
        c = c * (1 + grano * .5 * (puntos - .5))[..., None]
        g = np.clip(gasto * .6 + halo * .35 + rayas * .22, 0, 1)
        return mez(c, lleno(roce), g * .7), .00016 * grano * paso(.35, .75, puntos) - .00003 * rayas, np.clip(brillo + .12 * (f2 - .5) - .14 * g, .3, .97), 0

    def graneado(base, claro, roce):
        # Panel antideslizante: pirámides chicas en rombo.
        u, v = p[..., 1] + p[..., 2], p[..., 1] - p[..., 2]
        w = p[..., 0]
        lado = np.abs(n[..., 0]) > .6
        u, v = np.where(lado, u, w + p[..., 2]), np.where(lado, v, w - p[..., 2])
        t = .0021
        pir = np.minimum(1 - np.abs((u / t) % 1 * 2 - 1), 1 - np.abs((v / t) % 1 * 2 - 1))
        c = mez(lleno(base), lleno(claro), paso(.35, .95, pir) * .8 + .2 * f2)
        return mez(c, lleno(roce), paso(.6, 1, pir) * paso(.45, .7, f2) * .4), .00055 * np.minimum(pir, .8), np.clip(.9 - .12 * pir, 0, 1), 0

    poner(['Polímero negro mate'], *polimero('232426', '2e2f31', '5a5b5c', 1))
    poner(['Polímero oliva'], *polimero('484b34', '585b40', '8a8c6e', 1))
    poner(['Polímero arena'], *polimero('8a7454', '9c8562', 'c4b08c', .9))
    poner(['Polímero graneado'], *graneado('191a1b', '313234', '606162'))
    poner(['Polímero oliva graneado'], *graneado('34371f', '565940', '868868'))
    poner(['Polímero arena graneado'], *graneado('665339', '937c5a', 'b9a47f'))
    poner(['Cantonera mate'], *polimero('19191a', '242425', '3c3c3c', 1.4, .93))
    poner(['Puntos de mira mate'], *polimero('b9b3a2', 'cfc9b8', 'e4dfd0', .2, .6))
    c, a, ru, me = polimero('7d1712', '962019', 'c25a4c', .15, .42)
    if 'Cartucho rojo' in ids:  # estrías del tubo de plástico
        estria = .5 + .5 * np.sin(np.arctan2(n[..., 0], n[..., 1]) * 26)
        a = a + .00012 * estria
        c = c * (.85 + .15 * estria)[..., None]
    poner(['Cartucho rojo'], c, a, ru, me)

    def madera(oscuro, medio, claro, brillo, cuadros=False):
        # Anillos cortados a lo largo (y de Blender = largo del arma), poros finos y barniz saltado en los cantos.
        curva = fbm(est(1, .1, 1), .03, 700, 3) * .05 + fbm(est(1, .22, 1), .012, 710, 3) * .008
        q = np.hypot(p[..., 0] + .035, p[..., 2] + .11 + .06 * p[..., 1]) + curva
        anillo = .5 + .5 * np.sin(q / .0052 * 2 * math.pi)
        veta = fbm(est(1, .025, 1), .0032, 720, 3)
        poro = paso(.66, .8, ruido(est(1, .05, 1), .0009, 730))
        c = mez(lleno(medio), lleno(claro), paso(.35, .8, anillo * .55 + veta * .45))
        c = mez(c, lleno(oscuro), np.clip(paso(.55, .95, anillo) * .5 * veta * 1.6 + poro * .5 + paso(.6, .8, f1) * .3, 0, .9))
        alto = -.00006 * poro + .00003 * veta
        g = np.clip(gasto * .8 + halo * .25, 0, 1)
        c = mez(c, lleno(claro) * 1.35, g * .5)
        golpe = paso(.72, .78, ruido(p, .013, 740)) * paso(.6, .75, ruido(p, .003, 745))
        c = mez(c, lleno(oscuro) * .7, golpe * .7)
        alto = alto - .0002 * golpe - .00004 * rayas
        ru = np.clip(brillo + .12 * (f2 - .5) + .3 * g + .15 * poro + .2 * golpe, .2, .95)
        if cuadros:
            u, v = p[..., 1] + p[..., 2] * .7, p[..., 1] - p[..., 2] * .7
            d = np.minimum(np.abs((u / .0024) % 1 * 2 - 1), np.abs((v / .0024) % 1 * 2 - 1))
            c = c * (.45 + .55 * paso(0, .5, d))[..., None]
            alto, ru = alto + .0006 * np.minimum(d, .7), np.full_like(ru, .72)
        return c, alto, ru, 0

    poner(['Madera barnizada'], *madera('3a1509', '7d3a19', 'a85a2c', .4))
    poner(['Nogal'], *madera('1e0f08', '4e2c17', '774a29', .44))
    poner(['Nogal cuadrillé'], *madera('1e0f08', '4e2c17', '6f4526', .5, True))
    c, a, ru, me = polimero('4a1710', '6d2617', '9a4a33', .12, .36)
    c = mez(c, lleno('2a0c08'), paso(.5, .72, fbm(p, .012, 760, 3)) * .55)  # baquelita moteada
    poner(['Baquelita rojiza'], c, a, ru, me)

    # Polvo en los rincones y sombra propia.
    col = mez(col, lleno('1a1815'), mugre * .5)
    rug = np.clip(rug + .2 * mugre, .05, 1)
    met = met * (1 - mugre * .5)
    col = col * (.38 + .62 * ao)[..., None]
    return np.clip(col, 0, 1), alt, rug, np.clip(met, 0, 1), ao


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
    paso_m = np.linalg.norm(np.roll(p, -1, 1) - p, axis=-1)
    esc = np.median(paso_m[(paso_m > 1e-6) & (paso_m < .01)])
    dx = (np.roll(altura, -1, 1) - np.roll(altura, 1, 1)) / (2 * esc)
    dy = (np.roll(altura, -1, 0) - np.roll(altura, 1, 0)) / (2 * esc)
    v = np.stack([-dx, -dy, np.ones_like(dx)], -1)
    v[(np.abs(dx) > 2) | (np.abs(dy) > 2)] = (0, 0, 1)  # bordes entre islas
    decir('milímetros por punto', round(float(esc) * 1000, 3))
    return v / np.linalg.norm(v, axis=-1, keepdims=True) * .5 + .5


def activar(objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]


def atributo(o, nombre, valores):
    a = o.data.attributes.new(nombre, 'FLOAT', 'FACE')
    a.data.foreach_set('value', np.asarray(valores, np.float32))


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    fusil.PIEZAS.clear()
    armas.ARMAS[ARMA][0]()
    raiz, partes = fusil.unir(ARMA)
    ids = {}
    for o in partes:  # material y parte de cada cara, antes de fundir todo en una malla
        o.parent = None
        nombres = [s.material.name.split('.')[0] for s in o.material_slots]
        for nombre in nombres:
            ids.setdefault(nombre, len(ids))
        quien = {'Cargador': 1, 'Palanca': 2}.get(o.name, 0)
        atributo(o, 'mat', [ids[nombres[c.material_index]] for c in o.data.polygons])
        atributo(o, 'parte', [quien] * len(o.data.polygons))
    activar(partes)
    bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    tris = sum(len(c.vertices) - 2 for c in o.data.polygons)
    decir(ARMA, 'triángulos', tris, 'materiales', len(ids))
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=.0014, area_weight=.2)
    bpy.ops.object.mode_set(mode='OBJECT')
    r = hornear(o)
    col, alt, rug, met, ao = pintar(r, ids)
    guardar(ARMA + '_diff', col, True)
    guardar(ARMA + '_nor', normales(alt, r['pos'][..., :3]))
    guardar(ARMA + '_orm', np.stack([ao, rug, met], -1))

    # Un material para todo lo horneado y los que van aparte; un objeto por pieza móvil.
    o.data.materials.clear()
    nombres = ['Arma', *APARTE]
    for nombre in nombres:
        o.data.materials.append(bpy.data.materials.get(nombre) or bpy.data.materials.new(nombre))
    mat = np.empty(len(o.data.polygons), np.float32)
    o.data.attributes['mat'].data.foreach_get('value', mat)
    de = {ids[k]: i + 1 for i, k in enumerate(APARTE) if k in ids}
    o.data.polygons.foreach_set('material_index', [de.get(int(round(v)), 0) for v in mat])
    o.name = 'horneado'
    for otro in [x for x in bpy.data.objects if x not in (o, raiz)]:
        bpy.data.objects.remove(otro)  # deja libres los nombres de las piezas
    finales = []
    for quien, nombre in ((0, 'Cuerpo'), (1, 'Cargador'), (2, 'Palanca')):
        c = o.copy()
        c.data = o.data.copy()
        c.name = c.data.name = nombre
        bpy.context.scene.collection.objects.link(c)
        bm = bmesh.new()
        bm.from_mesh(c.data)
        capa = bm.faces.layers.float['parte']
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if round(f[capa]) != quien], context='FACES')
        bm.to_mesh(c.data)
        queda = len(bm.faces)
        bm.free()
        for a in ('mat', 'parte'):
            c.data.attributes.remove(c.data.attributes[a])
        if queda:
            finales.append(c)
    raiz.name = ARMA
    for c in finales:
        c.parent = raiz
    activar([raiz, *finales])
    bpy.ops.export_scene.gltf(filepath=os.path.join(SALIDA, ARMA + '.glb'), export_format='GLB', use_selection=True, export_materials='EXPORT',
                              export_normals=True, export_yup=True, export_apply=True, export_animations=False)
    decir('listo', ARMA)


try:
    main()
except Exception:
    import traceback
    decir(traceback.format_exc())
    sys.exit(1)
