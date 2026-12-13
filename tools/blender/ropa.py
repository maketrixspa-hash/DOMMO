"""Esculpe los detalles de las prendas y exporta un GLB por personaje.

blender -b --factory-startup -P tools/blender/ropa.py -- client/public/modelos

Las coordenadas de autoría están en metros, relativas al hueso «columna».
En glTF, +Y apunta arriba y -Z hacia delante, como en el cliente.
"""

from argparse import ArgumentParser
from math import cos, pi, sin
from pathlib import Path
import sys

import bpy


def a_blender(punto):
    x, y, z = punto
    return x, -z, y


def lineal(srgb):
    return srgb / 12.92 if srgb <= 0.04045 else ((srgb + 0.055) / 1.055) ** 2.4


def material(nombre, color, rugosidad, metal=0):
    mat = bpy.data.materials.new(nombre)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get("Principled BSDF")
    rgb = [lineal(int(color[i:i + 2], 16) / 255) for i in (0, 2, 4)]
    mat.diffuse_color = (*rgb, 1)
    shader.inputs["Base Color"].default_value = mat.diffuse_color
    shader.inputs["Roughness"].default_value = rugosidad
    shader.inputs["Metallic"].default_value = metal
    return mat


def objeto(nombre, puntos, caras, acabado, suaves=False):
    malla = bpy.data.meshes.new(nombre)
    malla.from_pydata([a_blender(p) for p in puntos], [], caras)
    malla.update()
    pieza = bpy.data.objects.new(nombre, malla)
    bpy.context.collection.objects.link(pieza)
    malla.materials.append(acabado)
    for cara in malla.polygons:
        cara.use_smooth = suaves
    return pieza


def panel(nombre, superficie, acabado, nx=16, ny=12, grosor=0.002):
    """Genera las dos caras de una pieza de tela y cierra el canto."""
    avance = nx + 1
    frente = [superficie(i / nx, j / ny) for j in range(ny + 1) for i in range(nx + 1)]
    fondo = [(x, y, z + grosor) for x, y, z in frente]
    caras = []
    for j in range(ny):
        for i in range(nx):
            p = j * avance + i
            caras.append((p, p + avance, p + avance + 1, p + 1))
    # Acepta superficies zurdas (lapel reflejado) o con filas de arriba abajo.
    x0, y0, _ = frente[0]
    x1, y1, _ = frente[1]
    x2, y2, _ = frente[avance]
    invertir = (x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0) < 0
    if invertir:
        caras = [cara[::-1] for cara in caras]
    n = len(frente)
    caras += [tuple(p + n for p in cara[::-1]) for cara in caras]
    borde = (
        list(range(nx))
        + [j * avance + nx for j in range(ny)]
        + [ny * avance + i for i in range(nx, 0, -1)]
        + [j * avance for j in range(ny, 0, -1)]
    )
    if invertir:
        borde.reverse()
    for a, b in zip(borde, borde[1:] + borde[:1]):
        caras.append((a, b, b + n, a + n))
    return objeto(nombre, frente + fondo, caras, acabado, suaves=True)


def pespunte(nombre, superficie, lineas, acabado, largo=0.003):
    """Pequeños trazos separados que siguen la superficie de la tela."""
    puntos, caras = [], []
    for (ua, va), (ub, vb), cantidad in lineas:
        for i in range(cantidad):
            extremos = []
            for t in ((i + 0.2) / cantidad, (i + 0.74) / cantidad):
                extremos.append(superficie(ua + (ub - ua) * t, va + (vb - va) * t))
            (xa, ya, za), (xb, yb, zb) = extremos
            dist = ((xb - xa) ** 2 + (yb - ya) ** 2) ** 0.5
            ancho = largo * 0.22 / max(dist, 0.0001)
            dx, dy = (yb - ya) * ancho, (xa - xb) * ancho
            k = len(puntos)
            puntos.extend(((xa - dx, ya - dy, za - 0.0005), (xb - dx, yb - dy, zb - 0.0005),
                           (xb + dx, yb + dy, zb - 0.0005), (xa + dx, ya + dy, za - 0.0005)))
            caras.append((k, k + 1, k + 2, k + 3))
    objeto(nombre, puntos, caras, acabado)


def bolsillo(nombre, centro, medidas, volumen, tela, solapa, hilo, sesgo=0):
    x, y, z = centro
    ancho, alto = medidas

    def frente(u, v):
        # Las esquinas vuelven hacia la prenda y el centro conserva una caída blanda.
        borde = min(u, 1 - u, v, 1 - v)
        curva = min(1, borde * 8) ** 0.5
        esquinas = 1 - 0.14 * abs(2 * v - 1) ** 8
        pliegue = sin(16 * u + 9 * v + sesgo) * cos(9 * v) * 0.0016 * curva
        return x + ancho * (u - 0.5) * esquinas, y + alto * (v - 0.5), z - volumen * curva - pliegue

    panel(nombre, frente, tela, grosor=0.008)
    pespunte(nombre + " | costura", frente, [
        ((.08, .10), (.92, .10), 11),
        ((.09, .09), (.09, .78), 14),
        ((.91, .09), (.91, .78), 14),
    ], hilo)

    def tapa(u, v):
        arco = sin(pi * u)
        return (
            x + ancho * 1.02 * (u - 0.5) + sesgo * 0.001 * (1 - v),
            y + alto * (0.23 + 0.29 * v) - (1 - v) * arco * 0.006,
            z - volumen - 0.002 - arco * 0.004 * (1 - v) + v ** 4 * volumen * 0.6,
        )

    panel(nombre + " | solapa", tapa, solapa, ny=8, grosor=0.0025)
    pespunte(nombre + " | pespunte de la solapa", tapa, [((.07, .18), (.93, .18), 11)], hilo)


def molde(id_):
    """Superficie del cuerpo de Blender (tools/blender/cuerpos.py) para apoyar el equipo sobre la ropa.

    Devuelve tocar(punto, direccion): lanza un rayo hacia el cuerpo y entrega el punto de la tela y su normal,
    en coordenadas relativas al hueso columna.
    """
    import importlib
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    import cuerpos
    importlib.reload(cuerpos)
    pieza = cuerpos.construir(id_, '_molde', coleccion=bpy.context.collection)
    arbol = BVHTree.FromObject(pieza, bpy.context.evaluated_depsgraph_get())
    malla = pieza.data
    bpy.data.objects.remove(pieza, do_unlink=True)
    bpy.data.meshes.remove(malla)

    def tocar(punto, direccion):
        d = Vector(a_blender(direccion)).normalized()
        o = Vector(a_blender((punto[0], punto[1] + COLUMNA, punto[2]))) - d * 0.5
        lugar, normal, _, _ = arbol.ray_cast(o, d)
        if lugar is None:
            raise RuntimeError(f'el rayo no tocó el cuerpo en {punto}')
        return (lugar.x, lugar.z - COLUMNA, -lugar.y), (normal.x, normal.z, -normal.y)
    return tocar


COLUMNA = 1.02  # altura del hueso columna en pose de enlace


def _norm(v):
    n = sum(c * c for c in v) ** 0.5 or 1
    return tuple(c / n for c in v)


def _cruz(a, b):
    return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])


def cinta(nombre, centros, normales, ancho, acabado, separacion=0.003, grosor=0.0035):
    """Correa de lona que sigue la superficie: dos caras y cantos, con el ancho perpendicular al recorrido."""
    puntos, caras = [], []
    n = len(centros)
    for k in range(n):
        a, b = centros[max(k - 1, 0)], centros[min(k + 1, n - 1)]
        t = _norm(tuple(b[i] - a[i] for i in range(3)))
        nr = normales[k]
        lado = _norm(_cruz(t, nr))
        for capa in (separacion + grosor, separacion):
            for s in (-0.5, 0.5):
                puntos.append(tuple(centros[k][i] + nr[i] * capa + lado[i] * ancho * s for i in range(3)))
    for k in range(n - 1):
        p, q = 4 * k, 4 * (k + 1)
        caras += [(p, p + 1, q + 1, q), (p + 3, p + 2, q + 2, q + 3), (p + 1, p + 3, q + 3, q + 1), (p + 2, p, q, q + 2)]
    caras += [(0, 2, 3, 1), (4 * (n - 1), 4 * (n - 1) + 1, 4 * (n - 1) + 3, 4 * (n - 1) + 2)]
    return normales_afuera(objeto(nombre, puntos, caras, acabado))


def normales_afuera(pieza):
    import bmesh
    bm = bmesh.new(); bm.from_mesh(pieza.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(pieza.data); bm.free()
    for cara in pieza.data.polygons:
        cara.use_smooth = True
    return pieza


def girar_creados(antes, angulo):
    """Gira (alrededor del eje vertical del cuerpo) las piezas creadas desde 'antes'."""
    from mathutils import Matrix
    for o in set(bpy.context.collection.objects) - antes:
        o.data.transform(Matrix.Rotation(angulo, 4, 'Z'))


def bolsillo_sobre(tocar, nombre, x, y, medidas, volumen, tela, solapa, hilo, sesgo, base=0.0):
    """Bolsillo apoyado en la superficie del cuerpo en (x, y), orientado según la normal de la tela."""
    from math import atan2
    (hx, hy, hz), (nx, _ny, nz) = tocar((x, y, 0.0), (0, 0, 1))
    fi = atan2(-nx, -nz)
    c, s_ = cos(fi), sin(fi)
    x0, z0 = hx * c - hz * s_, hx * s_ + hz * c
    antes = set(bpy.context.collection.objects)
    bolsillo(nombre, (x0, y, z0 - base), medidas, volumen, tela, solapa, hilo, sesgo)
    girar_creados(antes, fi)


def cuerpo_local(id_, nombre='_cuerpo'):
    """Cuerpo de Blender (tools/blender/cuerpos.py) en coordenadas de la ropa (relativas al hueso columna)."""
    import importlib
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    import cuerpos
    importlib.reload(cuerpos)
    pieza = cuerpos.construir(id_, nombre, coleccion=bpy.context.collection)
    pieza.data.transform(__import__('mathutils').Matrix.Translation((0, 0, -COLUMNA)))
    return pieza


def tocar_en(pieza):
    """Rayo hacia una pieza (coordenadas de la ropa): devuelve el punto y la normal en el sistema del juego."""
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    arbol = BVHTree.FromObject(pieza, bpy.context.evaluated_depsgraph_get())

    def tocar(punto, direccion):
        d = Vector(a_blender(direccion)).normalized()
        o = Vector(a_blender(punto)) - d * 0.5
        lugar, normal, _, _ = arbol.ray_cast(o, d)
        if lugar is None:
            raise RuntimeError(f'el rayo no tocó la pieza en {punto}')
        return (lugar.x, lugar.z, -lugar.y), (normal.x, normal.z, -normal.y)
    return tocar


def suavizar_bordes(bm, vueltas=12):
    """Alisa el canto dentado que deja el recorte sobre la malla remallada."""
    borde = [v for v in bm.verts if v.is_boundary]
    for _ in range(vueltas):
        nuevos = {}
        for v in borde:
            vecinos = [e.other_vert(v) for e in v.link_edges if e.is_boundary]
            if len(vecinos) == 2:
                nuevos[v] = v.co * 0.5 + (vecinos[0].co + vecinos[1].co) * 0.25
        for v, co in nuevos.items():
            v.co = co


def cascaron(nombre, cuerpo, conservar, separacion, grosor, acabado):
    """Prenda que sigue el cuerpo: copia las caras elegidas, las separa de la tela y les da grosor."""
    import bmesh
    bm = bmesh.new(); bm.from_mesh(cuerpo.data)
    # Caras estiradas entre el torso y el brazo (el brazo vuelve a su lugar después del remallado) quedan fuera.
    fuera = [f for f in bm.faces if not conservar(f.calc_center_median(), f.material_index)
             or any(abs(v.co.x) > 0.2 or not (-0.07 < v.co.z < 0.46) for v in f.verts)]
    bmesh.ops.delete(bm, geom=fuera, context='FACES')
    sueltos = [v for v in bm.verts if not v.link_faces]
    bmesh.ops.delete(bm, geom=sueltos, context='VERTS')
    # Islas pequeñas (restos del recorte) fuera.
    vistos, islas = set(), []
    for f in bm.faces:
        if f in vistos:
            continue
        pila, isla = [f], []
        vistos.add(f)
        while pila:
            c = pila.pop(); isla.append(c)
            for e in c.edges:
                for o in e.link_faces:
                    if o not in vistos:
                        vistos.add(o); pila.append(o)
        islas.append(isla)
    islas.sort(key=len, reverse=True)
    for isla in islas[1:]:
        if len(isla) < 200:
            bmesh.ops.delete(bm, geom=isla, context='FACES')
    # Vértices en «moño» (dos bordes que se tocan) dan picos al dar grosor: fuera, hasta que el canto sea limpio.
    for _ in range(4):
        malos = [v for v in bm.verts if sum(1 for e in v.link_edges if e.is_boundary) > 2 or (v.is_boundary and len(v.link_faces) < 2)]
        if not malos:
            break
        bmesh.ops.delete(bm, geom=malos, context='VERTS')
    bm.normal_update()
    for v in bm.verts:
        v.co += v.normal * separacion
    suavizar_bordes(bm)
    bmesh.ops.smooth_vert(bm, verts=bm.verts, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bm.normal_update()
    caras = list(bm.faces)
    lim = [(min(v.co[i] for v in bm.verts) - 0.02, max(v.co[i] for v in bm.verts) + 0.02) for i in range(3)]
    bmesh.ops.solidify(bm, geom=caras, thickness=grosor)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    # Seguro: ningún vértice puede escaparse lejos del cuerpo.
    fuera = [v for v in bm.verts if any(not (lim[i][0] < v.co[i] < lim[i][1]) for i in range(3))]
    if fuera:
        bmesh.ops.delete(bm, geom=fuera, context='VERTS')
    me = bpy.data.meshes.new(nombre)
    bm.to_mesh(me); bm.free()
    pieza = bpy.data.objects.new(nombre, me)
    bpy.context.collection.objects.link(pieza)
    me.materials.append(acabado)
    for cara in me.polygons:
        cara.use_smooth = True
    return pieza


def caja(nombre, centro, medidas, acabado):
    x, y, z = centro
    a, b, c = (m / 2 for m in medidas)
    puntos = [(x + i * a, y + j * b, z + k * c) for i in (-1, 1) for j in (-1, 1) for k in (-1, 1)]
    caras = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    return normales_afuera(objeto(nombre, puntos, caras, acabado))


def recorrer(tocar, lado, recorrido, pasos=3):
    centros, normales = [], []
    for k in range(len(recorrido) - 1):
        (xa, ya, da), (xb, yb, db) = recorrido[k], recorrido[k + 1]
        for i in range(pasos):
            t = i / pasos
            d = _norm(tuple(da[j] + (db[j] - da[j]) * t for j in range(3)))
            p, nr = tocar((lado * (xa + (xb - xa) * t), ya + (yb - ya) * t, 0.0), d)
            centros.append(p); normales.append(nr)
    x, y, d = recorrido[-1]
    p, nr = tocar((lado * x, y, 0.0), d)
    centros.append(p); normales.append(nr)
    return centros, normales


def vega():
    # Chaleco táctico cerrado (como en la referencia 3D): cuerpo de lona que sigue el torso, sisas amplias, cuello en U,
    # cierre al frente, cintas horizontales, portacargadores, bolsillos de pecho, radio y bolsillo administrativo.
    lona = material("Vega | lona oliva", "464a31", 0.93)
    solapa = material("Vega | lona reforzada", "5d5e42", 0.88)
    hilo = material("Vega | hilo de algodón", "7c785a", 0.97)
    cinta_mat = material("Vega | cinta de nailon", "3e4030", 0.8)
    plastico = material("Vega | hebillas", "1e1f1a", 0.55)
    cuerpo = cuerpo_local('vega')
    y0 = -COLUMNA

    def conservar(c, mat):
        x, h, z = c.x, c.z - y0, -c.y  # altura absoluta del juego, z del juego (frente negativo)
        if mat != 0 or not (0.985 < h < 1.452):
            return False
        ax = abs(x)
        # Sisa: el costado sube hasta bajo la axila; arriba solo queda el hombro junto al cuello.
        if h > 1.245 and ax > 0.128 - max(0.0, h - 1.40) * 0.6:
            return False
        if h > 1.30 and ax > 0.126:
            return False
        frente = z < 0
        # Cuello en U al frente y redondo atrás.
        if frente and h > 1.335 and ax < 0.058 + (h - 1.335) * 0.2:
            return False
        if not frente and h > 1.425 and ax < 0.072:
            return False
        return True

    chaleco = cascaron("Chaleco", cuerpo, conservar, 0.015, 0.008, lona)
    tocar = tocar_en(chaleco)
    tocar_cuerpo = tocar_en(cuerpo)

    # Cierre al frente: tapeta vertical.
    centros, normales = recorrer(tocar, 1, [(0.0, -0.02, (0, 0, 1)), (0.0, 0.08, (0, 0, 1)), (0.0, 0.2, (0, 0, 1)), (0.0, 0.31, (0, 0, 1))])
    cinta("Tapeta del cierre", centros, normales, 0.022, solapa, separacion=0.0, grosor=0.003)
    # Cintas horizontales (MOLLE) en el abdomen, a los costados.
    for k, y in enumerate((0.0, 0.035, 0.07)):
        for lado in (-1, 1):
            pts = []
            for a in [lado * (0.55 + 0.75 * i / 10) for i in range(11)]:
                pts.append(tocar((0, y, 0), (-sin(a), 0, cos(a))))
            cinta(f"Cinta {k} {lado}", [p for p, _ in pts], [n for _, n in pts], 0.022, cinta_mat, separacion=0.0, grosor=0.0025)
    # Fila de tres portacargadores dobles sobre el abdomen.
    for i, x in enumerate((-0.072, 0.0, 0.072), 1):
        bolsillo_sobre(tocar, f"Portacargador {i}", x, 0.055, (0.064, 0.112), 0.042, lona, solapa, hilo, i * 0.7, base=0.0)
        (hx, hy, hz), _ = tocar((x, 0.098, 0), (0, 0, 1))
        caja(f"Hebilla {i}", (hx, hy + 0.012, hz - 0.044), (0.02, 0.016, 0.006), plastico)
    # Bolsillos de pecho con solapa.
    for lado in (-1, 1):
        bolsillo_sobre(tocar, f"Bolsillo de pecho {lado}", lado * 0.072, 0.205, (0.07, 0.082), 0.028, lona, solapa, hilo, lado, base=0.0)
    # Radio al pecho izquierdo con antena corta, y bolsillo administrativo a la derecha (costado).
    bolsillo_sobre(tocar, "Bolsillo lateral izquierdo", -0.118, 0.06, (0.06, 0.09), 0.035, lona, solapa, hilo, 2.0, base=0.0)
    bolsillo_sobre(tocar, "Bolsillo lateral derecho", 0.118, 0.06, (0.06, 0.09), 0.035, lona, solapa, hilo, -2.0, base=0.0)
    # Hombros: almohadillas con hebilla de ajuste.
    for lado in (-1, 1):
        centros, normales = recorrer(tocar_cuerpo, lado, [
            (0.085, 0.36, (0, -0.3, 0.95)), (0.09, 0.405, (0, -0.8, 0.6)), (0.093, 0.43, (0, -1, 0)),
            (0.09, 0.405, (0, -0.8, -0.6)), (0.085, 0.36, (0, -0.3, -0.95))])
        cinta(f"Hombro {lado}", centros, normales, 0.05, solapa, separacion=0.016, grosor=0.004)
    bpy.data.objects.remove(cuerpo, do_unlink=True)


def risco():
    sarga = material("Risco | sarga marrón", "654631", 0.94)
    orilla = material("Risco | canto de sarga", "73513a", 0.9)
    hilo = material("Risco | hilo tostado", "9a7154", 0.96)
    cuerpo = cuerpo_local('risco')
    tocar = tocar_en(cuerpo)
    y0 = -COLUMNA

    # Cuello de la chaqueta: banda doblada que rodea la nuca y los costados del cuello y se abre al frente.
    def cuello(c, mat):
        h, z = c.z - y0, -c.y
        if not (1.415 < h < 1.49):
            return False
        return not (z < 0 and abs(c.x) < 0.045 + (1.49 - h) * 0.4)
    cascaron("Cuello de la chaqueta", cuerpo, cuello, 0.012, 0.006, orilla)
    # Hombros: costura de canesú que marca el hombro de la chaqueta.
    for lado in (-1, 1):
        centros, normales = recorrer(tocar, lado, [
            (0.07, 0.41, (0, -0.6, 0.8)), (0.12, 0.40, (0, -0.85, 0.5)), (0.17, 0.375, (0.3, -0.9, 0.3))])
        cinta(f"Canesú {lado}", centros, normales, 0.012, orilla, separacion=0.001, grosor=0.002)
    for lado in (-1, 1):
        # Cada bolsillo nace en la superficie de la chaqueta (rayo hacia el cuerpo), con fuelle y solapa.
        bolsillo_sobre(tocar, f"Bolsillo de pecho {lado}", lado * 0.1, 0.232, (0.072, 0.078), 0.024, sarga, orilla, hilo, lado, base=0.0)
        bolsillo_sobre(tocar, f"Bolsillo bajo {lado}", lado * 0.112, 0.0, (0.08, 0.092), 0.026, sarga, orilla, hilo, lado, base=0.0)

        def lapel(u, v):
            ancho = sin(pi * (0.08 + 0.87 * v)) * .043
            return (
                lado * (.035 + v * .018 + u * ancho),
                .19 + .202 * v - u * .012 * v,
                -.124 - sin(pi * u) * sin(pi * v) * .015 + u * .021,
            )

        panel(f"Solapa del cuello {lado}", lapel, orilla, grosor=.003)
        pespunte(f"Costura de solapa {lado}", lapel, [((.83, .08), (.83, .91), 26)], hilo)
    bpy.data.objects.remove(cuerpo, do_unlink=True)


def exportar(nombre, generar, carpeta):
    ventana = bpy.context.window
    escena_previa, capa_previa = ventana.scene, ventana.view_layer
    mallas_previas, materiales_previos = set(bpy.data.meshes), set(bpy.data.materials)
    escena = bpy.data.scenes.new(f"Ropa de {nombre}")
    ventana.scene = escena
    try:
        with bpy.context.temp_override(scene=escena, view_layer=escena.view_layers[0], collection=escena.collection):
            generar()
            # Agrupar por material conserva pocas primitivas en el modelo de juego.
            partes = {}
            for obj in escena.objects:
                partes.setdefault(obj.data.materials[0].name, []).append(obj)
            for grupo in partes.values():
                bpy.ops.object.select_all(action="DESELECT")
                for obj in grupo:
                    obj.select_set(True)
                bpy.context.view_layer.objects.active = grupo[0]
                if len(grupo) > 1:
                    bpy.ops.object.join()
                grupo[0].name = grupo[0].data.materials[0].name
            bpy.ops.export_scene.gltf(
                filepath=str(carpeta / f"ropa-{nombre}.glb"),
                export_format="GLB",
                use_active_scene=True,
                export_animations=False,
            )
    finally:
        ventana.scene = escena_previa
        ventana.view_layer = capa_previa
        for objeto_temporal in list(escena.objects):
            bpy.data.objects.remove(objeto_temporal, do_unlink=True)
        bpy.data.scenes.remove(escena)
        for malla in set(bpy.data.meshes) - mallas_previas:
            bpy.data.meshes.remove(malla)
        for acabado in set(bpy.data.materials) - materiales_previos:
            bpy.data.materials.remove(acabado)


def exportar_prendas(salida):
    carpeta = Path(salida).resolve()
    carpeta.mkdir(parents=True, exist_ok=True)
    exportar("vega", vega, carpeta)
    exportar("risco", risco, carpeta)


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("salida", nargs="?", default="client/public/modelos", type=Path)
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])
    exportar_prendas(args.salida)


if __name__ == "__main__":
    main()
