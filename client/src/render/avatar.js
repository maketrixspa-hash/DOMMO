import { gestoFacial } from './detalle.js';
import { rostroCondor } from './condor.js';
import * as T from 'three';
import { modeloBlender, texturaAvatar } from './modelos.js';
import { vestirMilitar, vestirRisco } from './uniforme.js';

const variantes = new Map();
let geometriaBase;
const suave = T.MathUtils.smoothstep;
const lados = [['izq',-1], ['der',1]];
const ancho = { vega: 1, risco: .87, andes: .99, condor: .79 };

// El GLB está en pose A, de un metro, y mira a +X. Las medidas de corte están
// en metros después de normalizar la altura y girar hacia -Z.
function preparar(id, indices) {
  const modelo = modeloBlender('dommo-base');
  if (!modelo) throw Error('Falta cargar el modelo base de DOMMO');
  const base = modelo.children[0];
  if (geometriaBase !== base.geometry) {
    variantes.clear();
    geometriaBase = base.geometry;
  }
  if (variantes.has(id)) return variantes.get(id);
  const geo = base.geometry.clone().rotateY(Math.PI/2).scale(1.8,1.8,1.8).translate(0,.9,0);
  const pos = geo.attributes.position;
  const huesos = new Uint16Array(pos.count*4), pesos = new Float32Array(pos.count*4);
  const costura = new Float32Array(pos.count*2);
  const uvCara = new Float32Array(pos.count*3);
  const tintes = new Float32Array(pos.count*4);
  const militar = id === 'andes' || id === 'condor', mujer = id === 'condor';
  const uniforme = new T.Color(mujer ? 0x556881 : 0x465570);
  const chaleco = new T.Color(0x354052), pantalon = new T.Color(0x9a7f55);
  const manga = new T.Color(0x68432e), cuero = new T.Color(0x272831);
  const camisa = new T.Color(0xd2c2a5);
  const color = new T.Color();
  for (let i=0;i<pos.count;i++) {
    const x=pos.getX(i), y=pos.getY(i), z=pos.getZ(i), a=Math.abs(x), signo=Math.sign(x);
    const lado=x<0?'izq':'der';
    const corte = Math.min(.258, .167+.38*(1.35-y));
    const margen = .012 + .041*suave(y,1.22,1.39);
    const empalme = suave(a,corte-margen,corte+margen);
    const brazo = empalme * (1-suave(y,1.399,1.505)) * suave(y,.71,.765);
    const pierna = (1-suave(y,.82,1.005))*suave(a,.001,.072);
    const cuello = suave(y,1.48,1.56);
    const torso = suave(y,.922,1.14);
    let k=i*4;
    function peso(nombre, valor) {
      if (valor>0) { huesos[k]=indices[nombre]; pesos[k++]=valor; }
    }
    if (brazo>0) {
      const codo = 1-suave(y,1.064,1.226);
      const mano = 1-suave(y,.94,1.018);
      peso('hombro_'+lado,brazo*(1-codo));
      peso('codo_'+lado,brazo*codo*(1-mano));
      peso('mano_'+lado,brazo*mano);
      peso('columna',1-brazo);
    } else if (y<1.01) {
      const talon = 1-suave(y,.11,.21);
      const rodilla = 1-suave(y,.435,.608);
      peso('tobillo_'+lado,pierna*talon);
      peso('rodilla_'+lado,pierna*(rodilla-talon));
      peso('muslo_'+lado,pierna*(1-rodilla));
      peso('cadera',(1-pierna)*(1-torso));
      peso('columna',(1-pierna)*torso);
    } else {
      const cabeza=suave(y,1.538,1.60);
      peso('cadera',(1-torso)*(1-cuello));
      peso('columna',torso*(1-cuello));
      peso('cuello',cuello*(1-cabeza));
      peso('cabeza',cuello*cabeza);
    }
    const cara = suave(y,1.52,1.60);
    const talle = Math.exp(-(((y-1.09)/.18)**2));
    const escala = T.MathUtils.lerp(ancho[id],mujer ? .92 : .985,cara);
    let nx = x*escala, nz = z*escala, ny = y;
    const campana = (centro,radio) => Math.exp(-(((y-centro)/radio)**2));
    if (id==='vega') {
      // Equilibrar la anchura de hombros y el volumen del pantalón.
      nx*=1-.032*campana(1.37,.14)-.036*campana(.68,.24);
      nx*=1-.03*campana(1.61,.044);
      nx+=signo*.0035*campana(.55,.14)*Math.sin(y*106+x*21);
    }
    if (id==='risco') {
      nx*=1-.07*campana(1.38,.19);
      nx+=signo*.007*campana(1.08,.13)*(1-brazo);
    }
    if (mujer) {
      const cuelloEstrecho=suave(y,1.425,1.507)*(1-suave(a,.082,.123));
      nx *= 1-.17*talle*(1-brazo)+.176*campana(.85,.138)*(1-brazo);
      nx *= 1-.25*cuelloEstrecho;
      nz *= 1-.21*cuelloEstrecho;
      ny-=.023*campana(1.44,.086)*suave(a,.075,.185);
      nx-=signo*.009*brazo;
      nz-=.023*campana(1.3,.105)*(1-brazo)*suave(-z,.015,.12);
      // Hundir el remate del cuello dentro de la nueva cabeza.
      if (y>1.55) {
        const union=suave(y,1.55,1.604);
        nx*=1-.33*union;
        nz*=1-.52*union;
        ny=Math.min(1.638,ny);
      }
    }
    // Suavizar el contorno muscular bajo la tela y marcar el doblez en el puño.
    const fin = mujer ? 1.151 : 1.002;
    const uniformeBrazo = suave(y,fin-.022,fin-.009);
    costura[i*2]=y-fin;
    costura[i*2+1]=brazo;
    if (id!=='vega' && brazo>.01 && y>.86) {
      // Centro del brazo en el GLB, desde la muñeca hasta el deltoides.
      const eje = .38-.445*(y-1)-.09*Math.max(0,1.045-y);
      const centroZ = -.032+.083*suave(y,.94,1.265);
      const dx=a-eje, dz=z-centroZ;
      const d=Math.max(.002,Math.hypot(dx,dz));
      const radio=(.046+.021*suave(y,1,1.28))*(mujer ? .83 : id==='risco' ? .94 : 1.07);
      const onda=.003*Math.sin(y*93+z*33)+.002*Math.cos(y*154+dx*30);
      const puño=.003*campana(fin+.026,.022);
      const fuerza=brazo*suave(y,.86,.97)*(1-suave(y,1.255,1.41));
      const tela=(radio+onda+puño)/d;
      const volumen=T.MathUtils.lerp(mujer ? .59 : escala, .76*tela+.24*escala,uniformeBrazo);
      const ajuste=fuerza*(volumen-escala);
      nx+=signo*dx*ajuste;
      nz+=dz*ajuste;
      if (y<1.31 && y>fin) {
        ny+=.005*Math.sin(65*y+.7*z)*fuerza;
      }
      if (mujer) {
        nx-=signo*dx*.15*campana(1.35,.079)*brazo;
        nz-=dz*.17*campana(1.35,.079)*brazo;
      }
    }
    if (id==='andes' && y>1.57) {
      // Coordenadas de las dos islas del atlas facial. Interpolar hacia el tono de
      // piel en las sienes para que no aparezca una costura en vistas laterales.
      const u = T.MathUtils.clamp(.5-x*4.47,.03,.97);
      uvCara[i*3] = u*.5;
      uvCara[i*3+1] = T.MathUtils.clamp(.56+(y-1.691)*4.38 - .041*Math.exp(-(((y-1.651)/.028)**2)),.01,.99);
      uvCara[i*3+2] = suave(-z,.006,.054)*suave(y,1.574,1.597);
    }
    pos.setXYZ(i,nx,ny,nz);
    if (id==='vega') continue;
    let mezcla=1;
    if (brazo>.45) {
      color.copy(militar ? uniforme : manga);
      mezcla=1;
      color.multiplyScalar((militar ? .68 : .83)*(1-.38*Math.exp(-(((y-fin-.02)/.018)**2))));
    } else if (y>1.543) {
      mezcla=0;
    } else if (y>1.04) {
      color.copy(militar ? chaleco : (a<.045 && z<0 ? camisa : manga));
      mezcla=1-suave(y,1.47,1.517)*(1-suave(a,.046,.081));
      if (militar && a>.12 && y>1.32 && z<.10) color.copy(uniforme);
    } else if (y>.299 && y<1.008) {
      color.copy(militar?uniforme:pantalon);
      color.multiplyScalar(1+.12*Math.sin(115*y+21*x)*campana(.53,.17));
    } else {
      color.copy(cuero);
      mezcla=militar?1:0;
    }
    color.toArray(tintes,i*4);
    tintes[i*4+3]=mezcla;
  }
  // Conservar las normales continuas de la malla en las costuras UV.
  geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(huesos,4));
  geo.setAttribute('skinWeight',new T.Float32BufferAttribute(pesos,4));
  const mat = base.material.clone();
  mat.roughness=1.35;
  mat.metalness=.02;
  if (militar) mat.normalScale.setScalar(.22);
  if (id==='vega') mat.normalScale.setScalar(.72);
  mat.emissiveMap = mat.map;
  mat.emissive.setScalar(id==='vega' ? .18 : .14);
  if (id!=='vega') {
    geo.setAttribute('costura',new T.Float32BufferAttribute(costura,2));
    geo.setAttribute('uvCara',new T.Float32BufferAttribute(uvCara,3));
    geo.setAttribute('tinte',new T.Float32BufferAttribute(tintes,4));
    // Teñir las fibras conservando el microdetalle y la oclusión del material original.
    mat.onBeforeCompile = shader => {
      shader.uniforms.atlasCara = {value:texturaAvatar('rostros')};
      shader.vertexShader='attribute vec2 costura; varying vec2 vManga; attribute vec3 uvCara; varying vec3 vCara; attribute vec4 tinte; varying vec4 vTinte;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvTinte=tinte; vCara=uvCara; vManga=costura;');
      shader.fragmentShader='varying vec2 vManga; uniform sampler2D atlasCara; varying vec3 vCara; varying vec4 vTinte;\n'+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
        float gris = dot(diffuseColor.rgb,vec3(.3,.59,.11));
        float brazo=smoothstep(.15,.55,vManga.y);
        float costura=smoothstep(-.001,.001,vManga.x);
        float fibra=vTinte.a*mix(1.,costura,brazo);
        float urdimbre = sin(vMapUv.x*1550.)*sin(vMapUv.y*1410.);
        float detalle=1.-smoothstep(.6,2.,length(fwidth(vMapUv))*1100.);
        float pliegue=sin(vManga.x*120.+vMapUv.x*48.);
        float forma=mix(clamp(pow(gris*8.,.57),.08,1.35),.86+gris*.46+.098*pliegue,brazo);
        diffuseColor.rgb=mix(diffuseColor.rgb,vTinte.rgb*forma*(1.+.16*detalle*urdimbre),fibra);
        diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(atlasCara,vCara.xy).rgb,vCara.z);`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.82,max(fibra,vCara.z));')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= diffuseColor.rgb;');
    };
    mat.customProgramCacheKey=()=> 'dommo-tela-1';
  }
  if (!mujer) gestoFacial(geo);
  const datos={geo,mat};
  variantes.set(id,datos);
  return datos;
}

export function montarAvatar(p) {
  const lista=[], indices={};
  function hueso(nombre,padre,x,y,z) {
    const b=new T.Bone();
    b.name=nombre;
    b.position.set(x,y,z);
    padre.add(b);
    indices[nombre]=lista.length;
    lista.push(b);
    return b;
  }
  p.alturaCadera=.955;
  p.alturaPie=.19;
  p.largoMuslo=.393;
  p.largoPantorrilla=.375;
  p.largoBrazo=.303;
  p.largoAntebrazo=.234;
  p.fondoFusil=-.16;
  p.cadera=hueso('cadera',p.pivote,0,p.alturaCadera,0);
  p.columna=hueso('columna',p.cadera,0,.065,0);
  p.cuello=hueso('cuello',p.columna,0,.485,0);
  p.cabeza=hueso('cabeza',p.cuello,0,.06,0);
  p.brazos={}; p.piernas={}; p.manos={};
  for(const [l,s] of lados) {
    const hombro=hueso('hombro_'+l,p.columna,s*.187*ancho[p.id],.402,.035);
    const codo=hueso('codo_'+l,hombro,0,-p.largoBrazo,0);
    const mano=hueso('mano_'+l,codo,0,-p.largoAntebrazo,0);
    const clavicula=hueso('clavicula_'+l,p.columna,...hombro.position.toArray());
    p.brazos[l]={hombro,codo,mano,clavicula,claviculaReposo:clavicula.position.clone()};
    const grupo=new T.Group();
    mano.add(grupo);
    grupo.rotation.y=l==='der'?Math.PI/2:-.5;
    p.manos[l]={grupo,pose(nombre){this.agarre=nombre;}};
    const muslo=hueso('muslo_'+l,p.cadera,s*.112*ancho[p.id],-.04,0);
    const rodilla=hueso('rodilla_'+l,muslo,0,-p.largoMuslo,0);
    const tobillo=hueso('tobillo_'+l,rodilla,0,-p.largoPantorrilla,0);
    p.piernas[l]={cadera:muslo,rodilla,tobillo};
    hombro.rotation.set(-.025,0,s*.435*ancho[p.id]);
    codo.rotation.set(.295,0,-s*.098);
    muslo.rotation.z=s*.085;
    tobillo.rotation.z=-s*.085;
  }
  p.pivote.updateMatrixWorld(true);
  p.esqueleto=new T.Skeleton(lista);
  const {geo,mat}=preparar(p.id,indices);
  const cuerpo=new T.SkinnedMesh(geo,mat);
  p.baseCuerpo = geo;
  p.cuerpo = cuerpo;
  cuerpo.name=p.perfil.nombre;
  cuerpo.frustumCulled=false;
  p.pivote.add(cuerpo);
  cuerpo.bind(p.esqueleto,new T.Matrix4());
  for(const b of lista) b.rotation.set(0,0,0);
  if (p.id==='condor') {
    p.rostro = rostroCondor(texturaAvatar('rostros'));
    p.cabeza.add(p.rostro);
  }
  if(p.militar) vestirMilitar(p);
  if(p.id==='risco') vestirRisco(p);
}
