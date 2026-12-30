"""Foto de perfil de cada arma horneada, con fondo transparente, para el selector del menú.

blender -b --factory-startup -P tools/blender/iconos_armas.py -- <carpeta de pintar_armas.py>
Deja icono_<arma>.png de 1200×560; tools/armas-web.js los pasa a client/public/armas/*.webp.
"""
import math
import os
import sys

import bpy
from mathutils import Vector

CARPETA, *SOLO = sys.argv[sys.argv.index('--') + 1:]
REGISTRO = open(os.environ.get('DOMMO_LOG', os.path.join(CARPETA, 'iconos.log')), 'a', buffering=1)


def material(arma):
    m = bpy.data.materials.new('foto')
    m.use_nodes = True
    N, E = m.node_tree.nodes, m.node_tree.links
    p = next(n for n in N if n.type == 'BSDF_PRINCIPLED')

    def textura(t, color):
        n = N.new('ShaderNodeTexImage')
        n.image = bpy.data.images.load(os.path.join(CARPETA, f'{arma}_{t}.png'))
        n.image.colorspace_settings.name = 'sRGB' if color else 'Non-Color'
        return n
    E.new(textura('diff', True).outputs[0], p.inputs['Base Color'])
    sep, nor = N.new('ShaderNodeSeparateColor'), N.new('ShaderNodeNormalMap')
    E.new(textura('orm', False).outputs[0], sep.inputs[0])
    E.new(sep.outputs[1], p.inputs['Roughness'])
    E.new(sep.outputs[2], p.inputs['Metallic'])
    E.new(textura('nor', False).outputs[0], nor.inputs['Color'])
    E.new(nor.outputs[0], p.inputs['Normal'])
    return m


def luz(pos, fuerza, lado):
    d = bpy.data.lights.new('luz', 'AREA')
    d.energy, d.size = fuerza, lado
    o = bpy.data.objects.new('luz', d)
    o.location = pos
    o.rotation_euler = (-Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.collection.objects.link(o)


def foto(arma):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=os.path.join(CARPETA, arma + '.glb'))
    m, puntos = material(arma), []
    for o in [x for x in bpy.data.objects if x.type == 'MESH']:
        for i, s in enumerate(o.material_slots):
            if s.material and s.material.name.startswith('Arma'):
                o.material_slots[i].material = m
        puntos += [o.matrix_world @ v.co for v in o.data.vertices]
    e = bpy.context.scene
    mundo = e.world = bpy.data.worlds.new('estudio')
    mundo.use_nodes = True
    mundo.node_tree.nodes['Background'].inputs[0].default_value = (.75, .8, .88, 1)
    mundo.node_tree.nodes['Background'].inputs[1].default_value = .9
    luz((1.6, -.2, 1.5), 60, 1.2)
    luz((1.8, 1.2, .1), 26, .8)
    luz((-.6, .3, 1.6), 34, .8)
    # Cámara a la derecha del arma, apenas adelantada y en alto; la boca queda a la derecha de la foto.
    giro = math.radians(5)
    hacia = Vector((math.cos(giro), -math.sin(giro), .07)).normalized()
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    e.collection.objects.link(cam)
    e.camera = cam
    cam.data.type = 'ORTHO'
    cam.rotation_euler = hacia.to_track_quat('Z', 'Y').to_euler()
    r = cam.rotation_euler.to_matrix()
    x, y = [p @ r.col[0] for p in puntos], [p @ r.col[1] for p in puntos]
    cam.location = r.col[0] * (min(x) + max(x)) / 2 + r.col[1] * (min(y) + max(y)) / 2 + hacia * 3
    cam.data.ortho_scale = max(max(x) - min(x), (max(y) - min(y)) * 1200 / 560) * 1.05
    e.render.engine = 'CYCLES'
    e.cycles.samples, e.cycles.use_denoising = 48, False
    e.render.film_transparent = True
    e.render.resolution_x, e.render.resolution_y = 1200, 560
    e.view_settings.view_transform, e.view_settings.exposure = 'Standard', -.15
    e.render.image_settings.file_format, e.render.image_settings.color_mode = 'PNG', 'RGBA'
    e.render.filepath = os.path.join(CARPETA, f'icono_{arma}.png')
    bpy.ops.render.render(write_still=True)


try:
    for arma in SOLO or ('AK47', 'Pistola', 'Francotirador', 'Subfusil', 'Escopeta'):
        if os.path.exists(os.path.join(CARPETA, arma + '.glb')):
            foto(arma)
            print('icono', arma, file=REGISTRO)
    print('listo', file=REGISTRO)
except Exception:
    import traceback
    print(traceback.format_exc(), file=REGISTRO)
    sys.exit(1)
