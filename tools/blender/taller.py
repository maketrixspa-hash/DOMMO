# Taller de personajes en Blender con interfaz.
#   blender --python tools/blender/taller.py
#
# Prepara la escena de modelado de Vega y Risco:
#  - la hoja de referencia (Personajes.png) recortada en dos y puesta de fondo, a escala real (pies en 0, cabeza a 1,78 m);
#  - el esqueleto del juego (tools/blender/esqueleto.json) para cada personaje;
#  - una "bandeja" (tools/blender/bandeja/): cada script .py que aparece ahí se ejecuta en vivo dentro de esta sesión
#    de Blender; su salida queda en <nombre>.log y una captura de la vista 3D en <nombre>.png.
#
# Sistema de coordenadas: el del juego pasa a Blender con B(x, y, z) = (x, -z, y). El frente de los personajes mira a +Y
# de Blender, así que la vista de trabajo es la "trasera" de Blender (desde +Y), que muestra a los personajes de frente.
import bpy, json, os, sys, math, traceback, glob, io, contextlib
import numpy as np
from mathutils import Vector

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
BANDEJA = os.path.join(RAIZ, 'tools', 'blender', 'bandeja')
os.makedirs(BANDEJA, exist_ok=True)

# Posición de cada personaje en la escena de trabajo (x de Blender) y su recorte de la hoja de referencia.
# Píxeles medidos en Personajes.png (1774 × 887): centro del cuerpo, coronilla y planta de las botas.
PERSONAJES = {
    'vega': dict(x=0.65, mitad=0, centro=430, arriba=8, pies=842, alto=1.79),
    'risco': dict(x=-0.65, mitad=1, centro=1325 - 887, arriba=12, pies=860, alto=1.78),
}

def B(p):
    return Vector((p[0], -p[2], p[1]))

def coleccion(nombre):
    c = bpy.data.collections.get(nombre) or bpy.data.collections.new(nombre)
    if c.name not in bpy.context.scene.collection.children:
        bpy.context.scene.collection.children.link(c)
    return c

def limpiar_escena():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)

def recortes_referencia():
    ruta = os.path.join(RAIZ, 'Personajes.png')
    hoja = bpy.data.images.load(ruta, check_existing=True)
    w, h = hoja.size
    px = np.array(hoja.pixels[:], dtype=np.float32).reshape(h, w, 4)
    mitades = {}
    for id_, d in PERSONAJES.items():
        nombre = f'referencia_{id_}'
        im = bpy.data.images.get(nombre) or bpy.data.images.new(nombre, w // 2, h, alpha=True)
        corte = px[:, d['mitad'] * (w // 2):(d['mitad'] + 1) * (w // 2), :].copy()
        im.pixels.foreach_set(corte.reshape(-1))
        im.pack()
        mitades[id_] = im
    return mitades

def poner_referencia(id_, im):
    d = PERSONAJES[id_]
    w, h = im.size
    s = d['alto'] / (d['pies'] - d['arriba'])  # metros por píxel
    e = bpy.data.objects.new(f'Referencia · {id_}', None)
    e.empty_display_type = 'IMAGE'
    e.data = im
    e.empty_display_size = w * s
    e.use_empty_image_alpha = True
    e.color[3] = 0.55
    e.show_empty_image_perspective = True
    e.show_empty_image_orthographic = True
    e.empty_image_side = 'FRONT'
    # El plano mira hacia +Y (hacia la vista de trabajo); el eje x de la imagen queda hacia -X de Blender.
    e.rotation_euler = (math.radians(90), 0, math.radians(180))
    # Píxel (centro, pies) -> (x del personaje, 0). La imagen se dibuja centrada en el objeto.
    cx_img = d['x'] + (d['centro'] - w / 2) * s
    cz_img = (d['pies'] - h / 2) * s
    e.location = (cx_img, -0.35, cz_img)
    e.hide_select = True
    coleccion('Referencias').objects.link(e)
    return e

def crear_esqueleto(id_):
    datos = json.load(open(os.path.join(RAIZ, 'tools', 'blender', 'esqueleto.json'), encoding='utf-8'))
    huesos = datos['huesos']
    hijos = {}
    for b in huesos:
        hijos.setdefault(b['padre'], []).append(b)
    arm = bpy.data.armatures.new(f'esqueleto_{id_}')
    ob = bpy.data.objects.new(f'Esqueleto · {id_}', arm)
    ob.location = (PERSONAJES[id_]['x'], 0, 0)
    ob.show_in_front = True
    arm.display_type = 'STICK'
    coleccion(f'Personaje · {id_}').objects.link(ob)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.mode_set(mode='EDIT')
    por_nombre = {}
    for b in huesos:
        eb = arm.edit_bones.new(b['n'])
        eb.head = B(b['p'])
        hs = hijos.get(b['n'], [])
        if hs:
            eb.tail = B(hs[0]['p']) if b['n'] not in ('columna',) else B(next(x for x in hs if x['n'] == 'cuello')['p'])
        else:
            # Huesos finales: mano hacia abajo, cabeza hacia arriba, tobillo hacia adelante (pie).
            extra = {'cabeza': (0, 0.2, 0), 'mano_izq': (0, -0.08, 0), 'mano_der': (0, -0.08, 0),
                     'tobillo_izq': (0, -0.12, -0.12), 'tobillo_der': (0, -0.12, -0.12),
                     'clavicula_izq': (-0.07, 0.02, 0), 'clavicula_der': (0.07, 0.02, 0)}[b['n']]
            eb.tail = B([b['p'][i] + extra[i] for i in range(3)])
        if (eb.tail - eb.head).length < 1e-3:
            eb.tail = eb.head + Vector((0, 0, 0.05))
        por_nombre[b['n']] = eb
    for b in huesos:
        if b['padre']:
            por_nombre[b['n']].parent = por_nombre[b['padre']]
    bpy.ops.object.mode_set(mode='OBJECT')
    return ob

# ---------------------------------------------------------------- vista de trabajo
def area_3d():
    for ventana in bpy.context.window_manager.windows:
        for area in ventana.screen.areas:
            if area.type == 'VIEW_3D':
                return ventana, area
    return None, None

def preparar_vista():
    ventana, area = area_3d()
    if not area:
        return
    esp = area.spaces.active
    esp.shading.type = 'SOLID'
    esp.shading.color_type = 'MATERIAL'
    esp.shading.light = 'STUDIO'
    esp.overlay.show_floor = True
    r3d = esp.region_3d
    r3d.view_perspective = 'ORTHO'
    # Mirando desde +Y hacia -Y (frente de los personajes), centrado en el cuerpo.
    from mathutils import Quaternion
    r3d.view_rotation = Quaternion((0, 0, math.sqrt(0.5), math.sqrt(0.5)))
    r3d.view_location = (0, 0, 0.9)
    r3d.view_distance = 2.6

def capturar_vista(ruta):
    ventana, area = area_3d()
    if not area:
        return False
    with bpy.context.temp_override(window=ventana, area=area, region=[r for r in area.regions if r.type == 'WINDOW'][0]):
        bpy.ops.screen.screenshot_area(filepath=ruta)
    return True

# ---------------------------------------------------------------- bandeja: ejecución en vivo
ESTADO = {'contexto': {}}

def revisar_bandeja():
    for ruta in sorted(glob.glob(os.path.join(BANDEJA, '*.py'))):
        base = ruta[:-3]
        salida = io.StringIO()
        with contextlib.redirect_stdout(salida), contextlib.redirect_stderr(salida):
            try:
                codigo = open(ruta, encoding='utf-8').read()
                g = ESTADO['contexto']
                g.update(dict(bpy=bpy, np=np, Vector=Vector, math=math, B=B, RAIZ=RAIZ, PERSONAJES=PERSONAJES,
                              capturar_vista=capturar_vista, preparar_vista=preparar_vista, __name__='bandeja'))
                exec(compile(codigo, ruta, 'exec'), g)
                print('OK')
            except Exception:
                traceback.print_exc()
                print('FALLO')
        os.replace(ruta, base + '.hecho')
        open(base + '.log', 'w', encoding='utf-8').write(salida.getvalue())
        # La captura se toma en el siguiente ciclo, cuando la vista ya se redibujó.
        ESTADO['captura'] = base + '.png'
        return 0.3
    if ESTADO.get('captura'):
        try:
            capturar_vista(ESTADO.pop('captura'))
        except Exception:
            traceback.print_exc()
    return 0.5

def iniciar():
    limpiar_escena()
    bpy.context.scene.unit_settings.system = 'METRIC'
    mitades = recortes_referencia()
    for id_ in PERSONAJES:
        poner_referencia(id_, mitades[id_])
        crear_esqueleto(id_)
    bpy.app.timers.register(lambda: (preparar_vista(), None)[1], first_interval=1.0)
    bpy.app.timers.register(revisar_bandeja, first_interval=2.0, persistent=True)
    print('Taller listo. Bandeja:', BANDEJA)

if __name__ == '__main__':
    iniciar()
