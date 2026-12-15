"""Curvas editables y transferencia de movimiento para los cuatro avatares de DOMMO.

blender -b --factory-startup -P tools/blender/locomocion.py -- generar <carpeta_fbx>
No se exportan modelos ni FBX.
"""
import bpy
import json
import math
import os
import sys
import traceback
from pathlib import Path
from mathutils import Vector

RAIZ = Path(__file__).resolve().parents[2]
LOG = Path(os.environ.get("DOMMO_LOG", str(RAIZ / ".qa-marcha.log")))
LOG.write_text("Blender " + bpy.app.version_string + "\n", encoding="utf8")

def log(txt):
    with LOG.open("a", encoding="utf8") as f:
        print(txt, file=f)

# Fotogramas a escala de fase. En carrera y arrastre, un ciclo completo son
# dos apoyos. El motor determina la duración a partir de la distancia recorrida.
POSES = {
    # fase, avance/longitud de ciclo, elevación de la suela, cabeceo del pie,
    # altura relativa de pelvis, flexión del pecho, rotación escapular
    "correr": [
        (0, .123, 0, .115, -.069, .19, .116),
        (4, .057, 0, 0, -.098, .221, .068),
        (8, -.010, 0, -.015, -.105, .239, .012),
        (12, -.077, 0, -.16, -.077, .224, -.026),
        (17, -.160, 0, -.74, -.034, .182, -.091),
        (21, -.192, .071, -1.04, -.015, .16, -.128),
        (26, -.17, .178, -1.23, -.039, .169, -.142),
        (30, -.126, .243, -1.16, -.069, .19, -.116),
        (34, -.072, .264, -.92, -.098, .221, -.068),
        (38, -.008, .235, -.684, -.105, .239, -.012),
        (42, .063, .183, -.418, -.077, .224, .026),
        (47, .137, .117, -.091, -.034, .182, .091),
        (51, .177, .075, .106, -.015, .16, .128),
        (55, .183, .042, .216, -.039, .169, .142),
        (58, .155, .009, .157, -.059, .182, .128),
        (60, .123, 0, .115, -.069, .19, .116),
    ],
    # recogida, apertura, pie, alcance del antebrazo opuesto, alza, rotación
    "arrastre": [
        (0, .98, .92, -1.28, .76, .012, .088),
        (5, .89, 1, -1.38, 1, 0, .138),
        (12, .63, .82, -1.32, .74, 0, .098),
        (20, .31, .46, -1.24, .38, 0, .018),
        (29, .04, .09, -1.16, .045, 0, -.089),
        (34, 0, 0, -1.09, 0, .005, -.138),
        (41, .07, .24, -1.14, .12, .047, -.098),
        (50, .56, .77, -1.19, .44, .078, -.018),
        (56, .86, .958, -1.24, .63, .038, .035),
        (60, .98, .92, -1.28, .76, .012, .088),
    ],
    # peso, altura de pelvis, inclinación del tronco, extensión del talón,
    # recogida de la pierna posterior y rotación de pelvis
    "barrida": [
        (0, 0, .77, -.19, .34, .305, 0),
        (4, .23, .588, -.14, .51, .339, .072),
        (9, .9, .508, .123, .654, .331, .164),
        (13, 1, .482, .257, .69, .323, .208),
        (18, 1, .486, .278, .686, .314, .227),
        (29, 1, .493, .209, .672, .323, .193),
        (39, 1, .498, .121, .652, .319, .166),
        (45, 1, .502, .035, .62, .312, .132),
        (49, .923, .524, -.083, .555, .294, .116),
        (54, .517, .612, -.236, .436, .203, .081),
        (59, .032, .742, -.212, .312, .112, .022),
        (60, 0, .775, -.188, .292, .11, 0),
    ],
}
TOMAS = {
    'arranque': 'Idle To Running', 'freno': 'Prone Forward Stop',
    'atras': 'Running Backward', 'izquierda': 'Run Left', 'derecha': 'Run Right',
    'ligera': 'Running', 'corta': 'Pistol Run',
    'correr': 'Rifle Run', 'barrida': 'Running Slide', 'arrastre': 'Prone Forward',
}
def importar(path):
    bpy.ops.object.select_all(action='DESELECT')
    bpy.ops.import_scene.fbx(filepath=str(path),use_anim=True)
    obj=next(o for o in bpy.context.selected_objects if o.type=='ARMATURE')
    huesos = {b.name.split(':')[-1]: b for b in obj.pose.bones}
    inicio, fin = map(round, obj.animation_data.action.frame_range)
    log(f'{Path(path).name}: {inicio}..{fin} / {bpy.context.scene.render.fps} fps')
    nombres = ['Hips','Head','LeftFoot','RightFoot','LeftToeBase','RightToeBase','LeftUpLeg','RightUpLeg',
               'LeftLeg','RightLeg','LeftArm','RightArm','LeftForeArm','RightForeArm','LeftHand','RightHand']
    poses = []
    for t in range(inicio,fin+1):
        bpy.context.scene.frame_set(t)
        poses.append({k: obj.matrix_world @ huesos[k].head for k in nombres})
    log(f"pelvis {min(p['Hips'].z for p in poses):.2f} a {max(p['Hips'].z for p in poses):.2f}, cabeza {max(p['Head'].z for p in poses):.2f}, mano {min(p['LeftHand'].z for p in poses):.2f} a {max(p['LeftHand'].z for p in poses):.2f}")
    return poses

def limitar(x, a=0., b=1.):
    return min(b,max(a,x))

def mezclar(a, b, t):
    return a+t*(b-a)

def pose(poses, u):
    t = limitar(u)*(len(poses)-1)
    i = min(len(poses)-2, int(t))
    return {k: a.lerp(poses[i+1][k],t-i) for k,a in poses[i].items()}

def normalizar(x, valores):
    return limitar((x-min(valores))/max(.0001,max(valores)-min(valores)))

def transferir(nombre, archivo, base):
    # Blender entrega Z arriba. Se elimina el desplazamiento global de la
    # captura, el servidor es el único que puede desplazar al personaje.
    poses = importar(archivo)
    ref = poses[0]
    pierna = (ref['LeftUpLeg']-ref['LeftLeg']).length + (ref['LeftLeg']-ref['LeftFoot']).length
    escala = .768/pierna
    eje = (poses[-1]['Hips']-ref['Hips']).to_2d()
    if eje.length < .25:
        eje = Vector((0,1 if nombre=='atras' else -1))
    eje.normalize()
    def avance(p,k):
        return (p[k]-p['Hips']).to_2d().dot(eje)*escala
    def flexion(p):
        pecho = (p['LeftArm']+p['RightArm'])*.5-p['Hips']
        return math.atan2(-pecho.y, max(.01,pecho.z))
    # Ángulo relativo para evitar saltos entre -pi y pi al cruzar el eje.
    origen = (ref['LeftArm']-ref['RightArm']).to_2d()
    def giro(p):
        hombros = (p['LeftArm']-p['RightArm']).to_2d()
        return math.atan2(origen.cross(hombros), origen.dot(hombros))
    altura = [p['Hips'].z for p in poses]
    if nombre in ('arranque','freno'):
        # Gestos únicos con entrada y salida neutras. El apoyo de la mano
        # vuelve a la pose de reposo cuando termina el arrastre.
        datos = []
        for i in range(61):
            u = i/60
            p = pose(poses,u)
            peso = math.sin(math.pi*u)**2
            if nombre == 'arranque':
                canales = [limitar((p['Hips'].z-altura[0])*escala,-.16,0)*.32,
                           limitar(flexion(p)-flexion(ref),-.2,.42)*.39]
            else:
                canales = [limitar((p['LeftHand'].z-ref['LeftHand'].z)*escala,-.02,.12),
                           limitar(giro(p)-giro(ref),-.16,.16)]
            datos.append([round(x*peso,5) for x in canales])
        return datos
    avance_pie = [avance(p,'LeftFoot') for p in poses]
    techo = max(altura)
    suelo = min(p['LeftFoot'].z for p in poses)
    toe = min(p['LeftToeBase'].z for p in poses)
    giro_medio = sum(map(giro,poses))/len(poses)
    contacto = max(range(len(poses)-1),key=lambda i: avance_pie[i]-3*max(0,poses[i]['LeftFoot'].z-suelo-.052))
    offset = contacto/(len(poses)-1)
    if nombre=='arrastre':
        # La rodilla derecha avanza a la vez que el antebrazo izquierdo.
        alcance = [avance(p,'LeftHand') for p in poses]
        rodilla = [avance(p,'RightLeg') for p in poses]
        ancho = [abs((p['RightLeg']-p['Hips']).x) for p in poses]
        offset = alcance.index(max(alcance))/(len(poses)-1)-.08
        apoyo = min(p['LeftHand'].z for p in poses)
    if nombre=='barrida':
        bajo = [i for i,v in enumerate(altura) if v < min(altura)+.39*(techo-min(altura))]
        inicio = max(0,(bajo[0]-5)/(len(poses)-1))
        fin = min(1,(bajo[-1]+8)/(len(poses)-1))
        talon = max(('LeftFoot','RightFoot'),key=lambda k:sum(avance(poses[i],k) for i in bajo))
        log('Barrida: apoyo '+talon+'; tramo '+str((inicio,fin)))
    salida=[]
    for i, original in enumerate(base):
        c = original.copy()
        t = i/60
        if nombre=='barrida':
            # Ajustar la toma a la ventana física. Reservar el principio y
            # el final para enganchar la zancada que entra y la que sale.
            f = t*.2/.22 if t<.22 else .2+(t-.22)*.52/.53 if t<.75 else .72+(t-.75)*1.12
            p = pose(poses,mezclar(inicio,fin,f))
            carga = 1-normalizar(p['Hips'].z,altura)
            c[1] += limitar((.86-carga)*.056,-.006,.028)
            c[2] = mezclar(c[2],limitar(-flexion(p),-.43,.36),.58)
            c[3] = mezclar(c[3],limitar(avance(p,talon),.29,.686),.44)
            c[5] = mezclar(c[5],limitar(abs(p['Head'].x-p['Hips'].x)*escala,.01,.4),.72)
            c.append(limitar(abs(p['Head'].x-p['Hips'].x)*escala*.83,0,.32))
        elif nombre=='arrastre':
            p = pose(poses,(offset+t)%1.)
            c[0]=mezclar(c[0],normalizar(avance(p,'RightLeg'),rodilla),.72)
            c[1]=mezclar(c[1],normalizar(abs((p['RightLeg']-p['Hips']).x),ancho),.7)
            c[3]=mezclar(c[3],normalizar(avance(p,'LeftHand'),alcance),.86)
            c[4]=mezclar(c[4],limitar((p['LeftHand'].z-apoyo)*escala,0,.1),.75)
            c[5]=mezclar(c[5],limitar(giro(p)-giro_medio,-.16,.16),.55)
        else:
            p = pose(poses,(offset+t)%1.)
            pie=p['LeftFoot']
            # Conservar la tracción en apoyo y tomar la recuperación, el
            # impulso y el reparto de peso de la captura. El IK limita alcance.
            vuelo=limitar((t-.27)*9)*limitar((1-t)*10)
            avance_local = avance(p,'LeftFoot')
            talon = (pie.z-suelo)*escala
            punta = (p['LeftToeBase'].z-toe)*escala
            elevacion = limitar(min(talon,punta),0,.37)
            inclinacion = (p['LeftToeBase']-pie)
            angulo = math.atan2(inclinacion.z, -inclinacion.y)+.69
            if angulo > 1.5: angulo -= 2*math.pi
            if nombre not in ['izquierda','derecha','atras']:
                c[0]=mezclar(c[0],limitar(avance_local/2.85,-.202,.162),.68*vuelo)
                c[2]=mezclar(c[2],limitar(angulo,-1.3,.25),.72*vuelo)
            c[1]=mezclar(c[1],elevacion,.72*vuelo)
            c[3]=mezclar(c[3],-.028+(p['Hips'].z-techo)*escala,.62)
            c[4]=mezclar(c[4],limitar(flexion(p),-.26,.43),.64)
            c[5]=mezclar(c[5],limitar(giro(p)-giro_medio,-.18,.18),.76)
        salida.append([round(x,5) for x in c])
    return salida

def crear_controles(nombre, claves):
    # Dos controles por movimiento. Cada acción se guarda en el .blend para
    # retocar sus curvas en el editor gráfico sin depender del visor web.
    objetos = []
    for i, parte in enumerate(["Apoyo", "Peso"]):
        obj = bpy.data.objects.new(nombre + "." + parte, None)
        bpy.context.scene.collection.objects.link(obj)
        obj.empty_display_type = 'ARROWS'
        obj.empty_display_size = .12
        objetos.append(obj)
        periodo = claves[-1][0]
        for ciclo in ([0] if nombre == "barrida" else [-1, 0, 1]):
            for clave in claves:
                obj.location = clave[1+3*i:4+3*i]
                obj.keyframe_insert(data_path="location", frame=clave[0]+ciclo*periodo)
        obj.animation_data.action.name = obj.name
    return objetos

def generar(archivos):
    if len(archivos) != 1:
        raise ValueError("Falta la carpeta con los archivos FBX de Mixamo")
    escena = bpy.context.scene
    escena.render.fps = 60
    escena.frame_start, escena.frame_end = 0, 60
    curvas = {}
    for nombre, claves in POSES.items():
        base = crear_controles(nombre, claves)
        datos = []
        for frame in range(61):
            escena.frame_set(frame)
            datos.append([round(v,5) for c in base for v in c.location])
        if nombre != "barrida":
            datos[-1] = datos[0].copy()
        if not all(math.isfinite(v) for f in datos for v in f):
            raise ValueError("Curva no válida: "+nombre)
        curvas[nombre] = datos
        log(f"{nombre}: {len(datos)} muestras")
    carpeta = Path(archivos[0])
    for nombre, toma in TOMAS.items():
        path = carpeta / (toma+'.fbx')
        if not path.is_file():
            raise FileNotFoundError(path)
        datos = transferir(nombre, path, curvas[nombre if nombre in POSES else 'correr'])
        if nombre not in ('barrida','arranque','freno'):
            datos[-1] = datos[0].copy()
        curvas[nombre] = datos
    destino = RAIZ/"client/src/render/movimientos.json"
    destino.write_text(json.dumps(curvas, ensure_ascii=False, separators=(',',':'))+"\n", encoding="utf8")
    escena.frame_set(0)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(RAIZ/".qa-movimientos.blend"), compress=True)
    log("OK: "+str(destino))

try:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    args=sys.argv[sys.argv.index("--")+1:]
    generar(args[1:])
except Exception:
    log(traceback.format_exc())
    raise

