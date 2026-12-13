"""Escultura del rostro de Vega a partir de la vista de tres cuartos aprobada."""

import math

import bpy
import numpy as np
from mathutils import Vector


# Coordenadas de la imagen aprobada de 1024 × 1536, medidas sobre sus contornos.
# Cada fila define altura, bordes del rostro, profundidad y centro anteroposterior.
PROFILE = (
    (15, 520, 520, .001, .011),
    (19, 497, 544, .038, .011),
    (28, 479, 554, .066, .010),
    (39, 472, 564, .080, .007),
    (55, 462, 573, .094, .004),
    (72, 457, 578, .099, .001),
    (86, 456, 580, .093, -.001),
    (103, 458, 581, .095, -.003),
    (120, 457, 580, .091, -.004),
    (135, 458, 578, .084, -.004),
    (149, 461, 574, .080, -.004),
    (164, 463, 566, .073, -.003),
    (175, 468, 556, .069, -.002),
    (189, 465, 550, .067, .002),
    (207, 454, 552, .069, .009),
    (223, 452, 553, .070, .015),
    (232, 454, 553, .067, .017),
    (239, 456, 551, .060, .020),
    (251, 468, 548, .044, .022),
    (263, 476, 544, .031, .023),
)

SIEN = ((483, 47), (493, 49), (498, 55), (503, 63), (502, 68), (494, 76), (486, 84))
POMULO = ((522, 98), (513, 102), (504, 108), (497, 116), (491, 124), (484, 132))
RIGHT = Vector((.8192, -.5735, 0))
DEPTH = Vector((.5735, .8192, 0))
METRES_PER_PIXEL = .00131

ANTIHELIX = ((.17,-.59),(.31,-.36),(.37,-.10),(.34,.17),(.24,.40),(.17,.59))
ANTIHELIX_FORK = ((.34,.17),(.13,.29),(-.01,.41),(-.14,.50))

# Cráneo y cuello en los ejes anatómicos de Blender. La parte posterior se
# modela en volumen desde la coronilla, sin extender el contorno de la foto.
ANATOMY = (
    (15, 0, .014, .001, .001, .001),
    (20, 0, .014, .031, .036, .042),
    (34, 0, .013, .057, .059, .072),
    (54, 0, .011, .074, .071, .089),
    (74, 0, .008, .081, .078, .100),
    (94, 0, .006, .083, .079, .105),
    (113, 0, .007, .081, .076, .103),
    (133, 0, .010, .076, .073, .093),
    (153, 0, .012, .070, .070, .080),
    (174, 0, .015, .065, .066, .070),
    (193, 0, .016, .064, .061, .066),
    (213, 0, .016, .068, .063, .070),
    (232, 0, .018, .077, .069, .079),
    (250, 0, .021, .082, .071, .083),
    (263, 0, .023, .075, .066, .074),
)


def curve_distance(x, y, points):
    distance = math.inf
    for (x1, y1), (x2, y2) in zip(points, points[1:]):
        dx, dy = x2 - x1, y2 - y1
        fraction = ((x - x1) * dx + (y - y1) * dy) / (dx*dx + dy*dy)
        fraction = max(0, min(1, fraction))
        distance = min(distance, (x - x1 - fraction*dx)**2 + (y - y1 - fraction*dy)**2)
    return distance


def bump(x, y, u, v, w, h):
    return math.exp(-(((x-u)/w)**2 + ((y-v)/h)**2))


class Face:
    def __init__(self, reference, interpolate, smooth):
        source = bpy.data.images.load(str(reference))
        self.width, self.height = source.size
        pixels = np.empty(self.width*self.height*4, dtype=np.float32)
        source.pixels.foreach_get(pixels)
        self.pixels = pixels.reshape((self.height,self.width,4))[::-1,:,:3].copy()
        bpy.data.images.remove(source)
        if (self.width, self.height) != (1024,1536):
            raise ValueError('El atlas de Vega requiere la referencia original de 1024 × 1536.')
        self.interpolate = interpolate
        self.smooth = smooth

    def profile(self, row):
        left,right,radius,centre = self.interpolate(PROFILE,row)
        cap = math.sqrt(max(0,(row-15)*(120-row)))
        edge = 519.5-.043*(row-15)
        crown = 1-self.smooth(31,57,row)
        return (left*(1-crown)+(edge-1.058*cap)*crown,
                right*(1-crown)+(edge+1.058*cap)*crown,
                radius*(1-crown)+(.001+.00180*cap)*crown,centre)

    def surface(self, t, angle):
        row = 263 - (263-15)*t
        left,right,radius,centre = self.profile(row)
        half = (right-left)*.5
        cos = math.cos(angle)
        sin = math.sin(angle)
        x = (left+right)*.5 + max(.02,half)*sin
        depth = centre-radius*cos
        front = self.smooth(.04,.74,cos)
        relief = (
            .014*bump(x,row,545,100,12,25) + .028*bump(x,row,552,112,10,12)
            + .014*bump(x,row,537,112,7,7) + .007*bump(x,row,561,116,6,7)
            + .010*bump(x,row,513,73,25,8) + .008*bump(x,row,568,78,16,8)
            - .010*bump(x,row,516,85,17,6) - .009*bump(x,row,562,91,13,5)
            + .011*bump(x,row,504,108,18,12) + .006*bump(x,row,573,112,12,12)
            + .012*bump(x,row,539,133,23,11) - .003*bump(x,row,541,138,19,2)
            + .017*bump(x,row,540,159,22,12) - .012*bump(x,row,532,178,29,9)
            - .009*bump(x,row,484,124,18,14) + .005*bump(x,row,474,149,11,19)
            + .006*bump(x,row,523,202,9,18) + .0028*bump(x,row,486,197,11,22)
        )
        distances = [curve_distance(x,row,path) for path in (SIEN,POMULO)]
        scar = sum(.0011*math.exp(-d/2.8)-.0020*math.exp(-d/.49) for d in distances)
        projected = self.world(x,row,depth-front*(relief+scar))
        x_mid,y_mid,radius,front_radius,back_radius = self.interpolate(ANATOMY,row)
        anatomical_angle = angle-math.radians(35)
        lateral = math.sin(anatomical_angle)
        forward = math.cos(anatomical_angle)
        back = max(0,-forward)
        throat_radius = front_radius if forward >= 0 else back_radius
        stripe = abs(lateral) - (.48+.13*self.smooth(195,229,row))
        tendon = .0062*math.exp(-(stripe/.13)**2)*max(0,forward)
        tendon *= self.smooth(178,197,row)*(1-self.smooth(223,244,row))
        larynx = .0042*bump(lateral,row,0,202,.26,10)*max(0,forward)
        mastoid = .0049*bump(abs(lateral),row,.76,125,.17,18)*back
        occiput = .0031*bump(lateral,row,0,104,.45,24)*back
        nuchal_hollow = -.0030*bump(lateral,row,0,172,.37,31)*back
        trapezius = .0060*self.smooth(208,245,row)*back**2
        collar_clearance = .013*self.smooth(230,253,row)*back**2
        physical = Vector((x_mid+(radius+tendon+mastoid)*lateral,
                           y_mid-(throat_radius+tendon+larynx+occiput+nuchal_hollow+trapezius-collar_clearance)*forward,
                           projected.z))
        facing = .5+.5*forward
        neck = self.smooth(116+52*facing,184+23*facing,row)
        cranium = self.smooth(.06,.74,back)
        temple = .21*self.smooth(.59,.96,abs(lateral))*self.smooth(34,76,row)
        temple *= 1-self.smooth(128,151,row)
        temple *= self.smooth(12,98,min(distances))
        weight = 1-(1-neck)*(1-cranium)*(1-temple)
        return projected.lerp(physical,weight)

    @staticmethod
    def world(x, row, depth):
        # La cabeza baja 27 mm y el cuello recupera gradualmente la altura del torso.
        transition = max(0,min(1,(row-165)/94))
        neck_offset = .027*(1-transition*transition*(3-2*transition))
        height = 1.929 - (row-15)*METRES_PER_PIXEL - neck_offset
        return RIGHT*((x-521)*METRES_PER_PIXEL) + DEPTH*depth + Vector((0,0,height))

    def sample(self, u, v):
        ix = np.clip(u.astype(int),0,self.width-2)
        iy = np.clip(v.astype(int),0,self.height-2)
        fu, fv = (u-ix)[:,:,None], (v-iy)[:,:,None]
        top = (1-fu)*self.pixels[iy,ix]+fu*self.pixels[iy,ix+1]
        bottom = (1-fu)*self.pixels[iy+1,ix]+fu*self.pixels[iy+1,ix+1]
        return (1-fv)*top+fv*bottom

    @staticmethod
    def feather(t):
        t = np.clip(t,0,1)
        return t*t*(3-2*t)

    @staticmethod
    def texture(name, image, srgb=True):
        h,w,_ = image.shape
        rgba = np.ones((h,w,4),dtype=np.float32)
        rgba[:,:,:3] = np.clip(image,0,1)
        atlas = bpy.data.images.new(name,width=w,height=h,alpha=False)
        atlas.colorspace_settings.name = 'Non-Color'
        atlas.pixels.foreach_set(rgba.ravel())
        atlas.update()
        atlas.pack()
        if srgb:
            atlas.colorspace_settings.name = 'sRGB'
        return atlas

    def bake(self, name, material, image):
        atlas = self.texture(name,image)
        tex = next(node for node in material.node_tree.nodes if node.type=='TEX_IMAGE')
        tex.image = atlas
        material.node_tree.nodes.get('Principled BSDF').inputs['Roughness'].default_value = .69

    def paint(self, material):
        width,height = 1280,896
        angles = np.arange(width)/width*(2*math.pi)
        rows = np.linspace(263,15,height)
        profile = np.asarray([self.profile(row) for row in rows])
        left,right = profile[:,0,None],profile[:,1,None]
        u = (left+right)*.5 + (right-left)*.5*np.sin(angles)[None,:]
        v = np.broadcast_to(rows[:,None],(height,width))
        cos = np.cos(angles)[None,:]
        sample = self.sample(u,v)
        # La transición usa el tono de la piel junto al borde, dentro de la silueta.
        along = np.clip((u-left)/np.maximum(1,right-left),0,1)
        left_u = np.minimum(right,left+12+(right-left)*.055)
        right_u = np.maximum(left,right-8-(right-left)*.044)
        side_mix = self.feather((along-.22)/.56)[:,:,None]
        edge_rows = np.clip(v,38,155)
        edge_sample = self.sample(np.broadcast_to(left_u,v.shape),edge_rows)*(1-side_mix)
        edge_sample += self.sample(np.broadcast_to(right_u,v.shape),edge_rows)*side_mix
        base = np.array((.493,.302,.212))[None,None,:]
        around = self.feather((cos+.02)/.55)[:,:,None]
        # Si un borde incluye el fondo, el color de respaldo evita arrastrarlo a la nuca.
        edge_skin = self.feather((edge_sample[:,:,0]-.25)/.16)[:,:,None]
        around_color = base*(1-around*.48) + (.74*edge_sample+.26*base)*around*.48
        around_color = base*(1-edge_skin)+around_color*edge_skin
        alpha = self.feather((cos-.05)/.39)
        alpha = alpha*self.feather((u-left-2)/8)*self.feather((right-u-2)/8)
        alpha = alpha*self.feather((v-19)/13)*self.feather((188-v)/22)
        ear_area = self.feather((v-80)/12)*self.feather((138-v)/13)
        alpha *= 1-ear_area*(1-self.feather((u-469)/9))
        # Conserva ojos, cejas, labios, barba y cicatrices en sus posiciones medidas.
        tone = np.clip(.91*sample + .09*base,0,1)
        far_cheek = .22*self.feather((np.sin(angles)[None,:]-.53)/.41)
        far_cheek = far_cheek*self.feather((v-83)/16)*self.feather((156-v)/18)
        tone = tone*(1-far_cheek[:,:,None])+base*far_cheek[:,:,None]
        skin = tone*alpha[:,:,None]+around_color*(1-alpha[:,:,None])
        facing = .5+.5*np.cos(angles-math.radians(35))[None,:]
        neck_mix = self.feather((v-133-36*facing)/40)[:,:,None]
        neck_base = np.array((.505,.310,.218))[None,None,:]
        around_angle = angles[None,:]-math.radians(35)
        scalp = (1-self.feather((v-111)/43))*self.feather((.35-np.cos(around_angle))/.91)
        pores = np.random.default_rng(84).normal(0,1,(height,width))
        blotches = np.sin(13*around_angle+v*.16)*np.cos(9*around_angle-v*.13)
        freckling = np.clip(.75*pores + .32*blotches - .60,0,2)
        variation = .014*pores + .013*blotches + .024*np.cos(around_angle)
        nape_skin = neck_base*(1+variation[:,:,None])
        stubble = scalp*(.071 + .030*freckling)
        nape_skin -= stubble[:,:,None]*np.array((.45,.32,.18))[None,None,:]
        skin = skin*(1-neck_mix) + nape_skin*neck_mix
        photo_weight = alpha*(1-neck_mix[:,:,0])
        rear_detail = self.feather((.42-np.cos(around_angle))/.92)*(1-photo_weight)
        skin = skin*(1-rear_detail[:,:,None]) + nape_skin*rear_detail[:,:,None]
        self.bake('Vega · albedo de rostro, cuero cabelludo y nuca',material,skin)

        # Relieve fino de poros independiente del color y de las sombras de la foto.
        relief = (pores*.34+np.roll(pores,1,axis=0)*.18+blotches*.22)*(.25+rear_detail*.75)
        nx = .26*(np.roll(relief,1,axis=1)-np.roll(relief,-1,axis=1))
        ny = .26*(np.roll(relief,1,axis=0)-np.roll(relief,-1,axis=0))
        normal = np.stack((nx,ny,np.ones_like(nx)),axis=2)
        normal /= np.linalg.norm(normal,axis=2,keepdims=True)
        normal_image = self.texture('Vega · poros de la piel',normal*.5+.5,srgb=False)
        nodes = material.node_tree.nodes
        image = nodes.new('ShaderNodeTexImage')
        image.image = normal_image
        normals = nodes.new('ShaderNodeNormalMap')
        normals.inputs['Strength'].default_value = .34
        links = material.node_tree.links
        links.new(image.outputs['Color'],normals.inputs['Color'])
        links.new(normals.outputs['Normal'],nodes.get('Principled BSDF').inputs['Normal'])

    def ear(self, side, attachment):
        """Closed pinna, with an external face and posterior skin over the same rim."""
        sections,points = 30,92
        length = .0289
        width = .0169 if side < 0 else .0161
        centre_y = .026 if side < 0 else .028
        centre_z = self.world(521,111 if side < 0 else 109,0).z
        base = attachment(side,centre_y-.007,centre_z-.004)
        verts,uv,faces = [],[],[]

        def point(radius,angle,outside):
            u,v = radius*math.cos(angle),radius*math.sin(angle)
            outline = u*(.91+.19*v-.085*v*v)+.11*v
            outline += .08*bump(u,v,-.59,-.71,.25,.23)
            y = centre_y + width*outline + .21*length*v
            z = centre_z + length*v
            root_weight = (1-self.smooth(-.48,.46,u))*(1-self.smooth(.38,.91,v))
            x_at_root = attachment(side,y,z)*root_weight+base*(1-root_weight)
            rim_plane = .0016+.0072*self.smooth(-.76,.81,u)+.0028*self.smooth(-.65,.77,v)
            rim_plane -= .0044*root_weight
            envelope = math.sqrt(max(0,1-radius*radius))
            if outside:
                curved_rim = .0068*math.exp(-((radius-.83)/.121)**2)
                curved_rim *= self.smooth(-.93,-.50,v) * (1-.85*bump(u,v,-.86,-.17,.26,.45))
                fold = .0049*math.exp(-curve_distance(u,v,ANTIHELIX)/.017)
                fold += .0029*math.exp(-curve_distance(u,v,ANTIHELIX_FORK)/.013)
                concha = -.0046*bump(u,v,-.19,-.16,.32,.31)
                tragus = .0061*bump(u,v,-.57,-.12,.16,.17)
                antitragus = .0038*bump(u,v,-.12,-.43,.16,.13)
                lobe = .0061*bump(u,v,-.18,-.75,.39,.27)
                depth = rim_plane+(.0050+curved_rim+fold+concha+tragus+antitragus+lobe)*envelope
            else:
                depth = rim_plane-(.0090+.0035*bump(u,v,-.22,-.50,.53,.65))*envelope

            verts.append((side*(x_at_root+depth),y,z))
            uv.append(((u+1)*.5,(v+1)*.5))
            return len(verts)-1

        def skin(outside,rim=None):
            hub = point(0,0,outside)
            loops = [
                [point(i/sections,2*math.pi*j/points,outside) for j in range(points)]
                for i in range(1,sections)
            ]
            if rim is None:
                rim = [point(1,2*math.pi*j/points,outside) for j in range(points)]
            loops.append(rim)
            outward_order = (side > 0) == outside

            def face(indices):
                faces.append(indices if outward_order else tuple(reversed(indices)))

            for i,vertex in enumerate(loops[0]):
                face((hub,vertex,loops[0][(i+1)%points]))
            for inside,outside_loop in zip(loops,loops[1:]):
                for i in range(points):
                    j = (i+1)%points
                    face((inside[i],outside_loop[i],outside_loop[j],inside[j]))
            return rim

        outline = skin(True)
        outward_faces = len(faces)
        skin(False,outline)
        return verts,faces,uv,outward_faces

    def paint_ears(self, material):
        horizontal,vertical = np.meshgrid(np.linspace(-1,1,320),np.linspace(-1,1,320))
        base = np.array((.518,.316,.223))[None,None,:]
        pores = np.random.default_rng(28).normal(0,.009,horizontal.shape)
        redness = np.exp(-((horizontal+.21)/.69)**2-((vertical+.31)/.79)**2)
        cavity = np.exp(-((horizontal+.33)/.19)**2-((vertical+.14)/.20)**2)
        fold = np.exp(-((horizontal+.06)/.38)**2-((vertical-.41)/.18)**2)
        outside = base*(1+pores[:,:,None])
        outside += redness[:,:,None]*np.array((.033,-.011,-.008))
        outside -= cavity[:,:,None]*np.array((.200,.151,.108))
        outside -= fold[:,:,None]*np.array((.041,.024,.019))
        posterior = base*(1+pores[:,:,None])
        posterior += redness[:,:,None]*np.array((.018,-.008,-.006))
        self.bake('Vega · cartílago y piel de ambas orejas',material,np.concatenate((outside,posterior),axis=1))
