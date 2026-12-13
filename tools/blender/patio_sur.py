"""Piezas originales de la bodega ferroviaria. Ejecutar dentro de Blender.

blender -b --factory-startup --python-exit-code 1 -P tools/blender/patio_sur.py -- client/public/modelos

El origen de cada GLB está al centro de la bodega, a la altura de los aleros.
La cumbrera va por el eje X. En Three.js, montar en (0, alturaDelMuro, 0).
"""

import math
from pathlib import Path
import random
import sys

import bpy
import numpy as np


ALERO = 0.45
PENDIENTE = 0.25


def color_lineal(rgb):
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb)


def material(nombre, rgb, metalico, rugosidad):
    mat = bpy.data.materials.new(nombre)
    mat.diffuse_color = (*color_lineal(rgb), 1)
    mat.use_nodes = True
    principal = mat.node_tree.nodes.get('Principled BSDF')
    principal.inputs['Base Color'].default_value = mat.diffuse_color
    principal.inputs['Metallic'].default_value = metalico
    principal.inputs['Roughness'].default_value = rugosidad
    return mat, principal


def ruido(periodo_x, periodo_y, n, aleatorio):
    """Ruido periódico suave, con manchas alargadas en la dirección del agua."""
    tabla = aleatorio.random((periodo_y, periodo_x))
    def eje(periodo):
        p = np.arange(n, dtype=np.float32) * (periodo / n)
        indice = p.astype(np.int32)
        f = p - indice
        return indice, f * f * (3 - 2 * f)
    x, u = eje(periodo_x)
    y, v = eje(periodo_y)
    x1 = (x + 1) % periodo_x
    y1 = (y + 1) % periodo_y
    a = tabla[y[:, None], x] * (1 - u) + tabla[y[:, None], x1] * u
    b = tabla[y1[:, None], x] * (1 - u) + tabla[y1[:, None], x1] * u
    return a * (1 - v[:, None]) + b * v[:, None]


def textura(nombre, pixeles, espacio='sRGB'):
    resolucion = pixeles.shape[0]
    imagen = bpy.data.images.new(nombre, width=resolucion, height=resolucion, alpha=False)
    imagen.colorspace_settings.name = espacio
    rgba = np.ones((resolucion, resolucion, 4), dtype=np.float32)
    rgba[:, :, :3] = pixeles
    imagen.pixels.foreach_set(rgba.ravel())
    imagen.pack()
    return imagen


def material_chapa():
    n = 512
    rnd = np.random.default_rng(1842)
    manchas = 0.68 * ruido(9, 5, n, rnd) + 0.20 * ruido(28, 14, n, rnd) + 0.12 * ruido(55, 7, n, rnd)
    rayas = ruido(120, 8, n, rnd)
    grano = rnd.random((n, n)) - 0.5
    niveles = np.clip((manchas - 0.43 + 0.12 * (rayas - 0.5) + 0.06 * grano) * 5.4, 0, 1)
    base = np.array(color_lineal((0.365, 0.405, 0.427)))
    oxido = np.array(color_lineal((0.415, 0.251, 0.173)))
    color = base + (oxido - base) * niveles[:, :, None]
    brillo = 0.79 + 0.29 * rayas + 0.14 * np.abs(grano)
    color *= brillo[:, :, None]
    chapa, principal = material('Chapa · galvanizado oxidado', (1, 1, 1), 1, 1)
    albedo = chapa.node_tree.nodes.new('ShaderNodeTexImage')
    albedo.image = textura('Chapa · color', color)
    chapa.node_tree.links.new(albedo.outputs['Color'], principal.inputs['Base Color'])
    datos_pbr = np.zeros((n, n, 3), dtype=np.float32)
    datos_pbr[:, :, 1] = 0.48 + niveles * 0.38
    datos_pbr[:, :, 2] = 0.66 - niveles * 0.61
    pbr = chapa.node_tree.nodes.new('ShaderNodeTexImage')
    pbr.image = textura('Chapa · rugosidad y metalicidad', datos_pbr, 'Non-Color')
    canales = chapa.node_tree.nodes.new('ShaderNodeSeparateColor')
    chapa.node_tree.links.new(pbr.outputs['Color'], canales.inputs['Color'])
    chapa.node_tree.links.new(canales.outputs['Green'], principal.inputs['Roughness'])
    chapa.node_tree.links.new(canales.outputs['Blue'], principal.inputs['Metallic'])
    return chapa


class Superficie:
    """Acumula paneles en una malla con UVs independientes para cada solape."""

    def __init__(self):
        self.vertices = []
        self.caras = []
        self.uvs = []
        self.suaves = []

    def tira(self, perfiles, uvs, invertir=False, suave=False):
        # Cada perfil es una sección transversal con el mismo número de vértices.
        inicio = len(self.vertices)
        ancho = len(perfiles[0])
        self.vertices.extend(punto for perfil in perfiles for punto in perfil)
        self.uvs.extend(uv for fila in uvs for uv in fila)
        for fila in range(len(perfiles) - 1):
            for columna in range(ancho - 1):
                a = inicio + fila * ancho + columna
                cara = (a, a + 1, a + ancho + 1, a + ancho)
                self.caras.append(cara[::-1] if invertir else cara)
                self.suaves.append(suave)

    def objeto(self, nombre, mat):
        malla = bpy.data.meshes.new(nombre)
        malla.from_pydata(self.vertices, [], self.caras)
        malla.update()
        atlas = malla.uv_layers.new(name='UVMap')
        for poligono, suave in zip(malla.polygons, self.suaves):
            poligono.use_smooth = suave
            for indice in poligono.loop_indices:
                atlas.data[indice].uv = self.uvs[malla.loops[indice].vertex_index]
        objeto = bpy.data.objects.new(nombre, malla)
        bpy.context.collection.objects.link(objeto)
        malla.materials.append(mat)
        return objeto


def ondulacion(x):
    return 0.015 * math.cos(x * math.tau / 0.23) + 0.004 * math.cos(x * math.tau / 0.115)


def panel(superficie, x0, x1, z0, z1, s, corrida, capa, rnd):
    segmentos = math.ceil((x1 - x0) / 0.038)
    xs = [x0 + (x1 - x0) * (i / segmentos) for i in range(segmentos + 1)]
    u0, v0 = rnd.random(), rnd.random()
    elevacion = rnd.uniform(-0.006, 0.006)
    bordes = (z0, z1)
    perfiles = [
        [(x, s * z, (corrida - z) * PENDIENTE + ondulacion(x) + elevacion + capa) for x in xs]
        for z in bordes
    ]
    uvs = [[(u0 + x / 2.7, v0 + z / 3.2) for x in xs] for z in bordes]
    superficie.tira(perfiles, uvs, invertir=s < 0, suave=True)
    for indice, perfil in enumerate(perfiles):
        inferior = [(x, y, z - 0.021) for x, y, z in perfil]
        uv = uvs[indice]
        superficie.tira([perfil, inferior], [uv, uv], invertir=(s > 0) == (indice == 0))


def lamina_plegada(superficie, largo, perfil, invertir=False):
    puntos = [[(x, y, z) for x in (-largo / 2, largo / 2)] for y, z in perfil]
    uvs = [[(u, i / max(1, len(perfil) - 1)) for u in (0, largo / 2.7)] for i in range(len(perfil))]
    superficie.tira(puntos, uvs, invertir=invertir)


def techo(ancho, fondo, nombre, chapa, perfileria, salida):
    largo = ancho + ALERO * 2
    corrida = fondo / 2 + ALERO
    cima = corrida * PENDIENTE
    rnd = random.Random(7751)
    superficie = Superficie()
    columnas = math.ceil(largo / 0.95)
    filas = math.ceil(corrida / 1.7)
    for s in (-1, 1):
        for fila in range(filas):
            z0 = max(0, (fila / filas) * corrida - 0.07)
            z1 = (fila + 1) / filas * corrida
            for columna in range(columnas):
                x0 = -largo / 2 + (columna / columnas) * largo
                x1 = min(largo / 2, x0 + largo / columnas + 0.027)
                capa = (filas - fila - 1) * 0.016 + 0.008 * (columna % 2)
                panel(superficie, x0, x1, z0, z1, s, corrida, capa, rnd)
    objetos = [superficie.objeto('Faldones · chapas solapadas', chapa)]
    remates = Superficie()
    lamina_plegada(remates, largo + 0.04, [(-0.245, cima - 0.03), (-0.21, cima + 0.015),
        (-0.04, cima + 0.081), (0, cima + 0.092), (0.04, cima + 0.081),
        (0.21, cima + 0.015), (0.245, cima - 0.03)])
    for s in (-1, 1):
        lamina_plegada(remates, largo, [(s * (corrida - 0.035), 0.015),
            (s * (corrida + 0.018), -0.015), (s * (corrida + 0.018), -0.15),
            (s * (corrida - 0.028), -0.15), (s * (corrida - 0.028), -0.053)], invertir=s < 0)
    objetos.append(remates.objeto('Cumbrera y canaletas plegadas', perfileria))
    bpy.ops.object.select_all(action='DESELECT')
    for objeto in objetos:
        objeto.select_set(True)
    bpy.context.view_layer.objects.active = objetos[0]
    bpy.ops.export_scene.gltf(filepath=str(salida / f'{nombre}.glb'), export_format='GLB',
        use_selection=True, export_yup=True, export_materials='EXPORT')
    print(f'{nombre}: {sum(len(o.data.polygons) for o in objetos)} caras')


def exportar_patio(salida):
    salida = Path(salida).resolve()
    salida.mkdir(parents=True, exist_ok=True)
    ventana = bpy.context.window
    previa, capa_previa = ventana.scene, ventana.view_layer
    recursos = (bpy.data.meshes, bpy.data.materials, bpy.data.images)
    previos = [set(tipo) for tipo in recursos]
    escena = bpy.data.scenes.new('DOMO · exportación de cubiertas')
    ventana.scene = escena
    try:
        chapa = material_chapa()
        perfileria, _ = material('Remates · acero marrón', (0.31, 0.231, 0.184), 0.27, 0.72)
        techo(10.5, 8, 'techo_bodega_105x80', chapa, perfileria, salida)
        techo(7, 3, 'techo_bodega_70x30', chapa, perfileria, salida)
    finally:
        ventana.scene = previa
        ventana.view_layer = capa_previa
        for objeto in list(escena.objects):
            bpy.data.objects.remove(objeto, do_unlink=True)
        bpy.data.scenes.remove(escena)
        for tipo, antes in zip(recursos, previos):
            for recurso in set(tipo) - antes:
                tipo.remove(recurso)


if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    exportar_patio(args[0] if args else 'client/public/modelos')
