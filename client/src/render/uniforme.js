import { boina, cuelloCamisa, puños, reloj } from './confeccion.js';
import { texturaAvatar } from './modelos.js';
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { materialManga, materialPierna } from './ropa.js';

const uniformes = new WeakMap();
export function materialUniforme(id, zona) {
  const base = zona === 'pierna' ? materialPierna('risco') : materialManga('risco');
  if (!uniformes.has(base)) uniformes.set(base, new Map());
  const cache = uniformes.get(base);
  if (!cache.has(id)) {
    // Conservar las costuras y las sombras pintadas, descartando el tinte marrón.
    const fuente = base.map.image;
    const lienzo = document.createElement('canvas');
    lienzo.width = fuente.width;
    lienzo.height = fuente.height;
    const ctx = lienzo.getContext('2d');
    ctx.filter = 'grayscale(100%) brightness(260%)';
    ctx.drawImage(fuente, 0, 0);
    const mat = base.clone();
    mat.map = base.map.clone();
    mat.map.source = new T.Source(lienzo);
    mat.map.needsUpdate = true;
    mat.color.set(id === 'andes' ? 0x52657d : 0x63768e);
    if (zona === 'pierna') mat.color.multiplyScalar(.46);
    mat.emissiveMap = mat.map;
    mat.emissive.copy(mat.color);
    mat.emissiveIntensity = .24;
    cache.set(id, mat);
  }
  return cache.get(id);
}

// Un lote por hueso. La ropa rígida acompaña la animación sin añadir una llamada por costura.
const lona = new T.MeshStandardMaterial({ vertexColors: true, roughness: .78 });
function piezas(hueso, nombre) {
  const partes = [];
  function agregar(geo, color, x, y, z, giro = [0,0,0]) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.rotateX(giro[0]); g.rotateY(giro[1]); g.rotateZ(giro[2]);
    g.translate(x,y,z);
    const c = new T.Color(color), pos = g.attributes.position;
    const rgb = new Float32Array(3 * pos.count);
    for (let i=0; i<pos.count; i++) c.toArray(rgb,3*i);
    g.setAttribute('color', new T.BufferAttribute(rgb,3));
    partes.push(g);
  }
  const caja = (color,x,y,z,w,h,d,r=.005,giro) => agregar(new RoundedBoxGeometry(w,h,d,1,r),color,x,y,z,giro);
  const ovalo = (color,x,y,z,w,h,d,giro) => agregar(new T.SphereGeometry(1,24,14).scale(w,h,d),color,x,y,z,giro);
  const cordon = (color,radio,puntos) => agregar(new T.TubeGeometry(new T.CatmullRomCurve3(puntos.map(p=>new T.Vector3(...p))),16,radio,6),color,0,0,0);
  function montar() {
    const malla = new T.Mesh(mergeGeometries(partes),lona);
    malla.name = nombre;
    hueso.add(malla);
  }
  return { caja, ovalo, cordon, montar };
}

const negro = 0x202630, gris = 0x38414e, borde = 0x4d5969, azul = 0x4d6381;
export function vestirMilitar(p) {
  const andes = p.id === 'andes';
  cuelloCamisa(p);
  puños(p);
  if (!andes) { boina(p); reloj(p); }
  const { caja, cordon, montar } = piezas(p.columna, 'Chaleco de campaña');
  const ancho = andes ? .345 : .278;
  caja(negro,0,.205,0,ancho+.012,.303,.287,.067);
  caja(gris,0,.235,-.108,ancho-.053,.265,.058,.026);
  caja(gris,0,.219,.184,ancho-.046,.295,.071,.031);
  for (let i=0;i<5;i++) {
    caja(negro,0,.122+i*.038,.22,ancho-.074,.019,.009);
    for (let j=-2;j<=2;j++) caja(borde,j*.044,.122+i*.038,.225,.003,.019,.005);
  }
  for (const s of [-1,1]) {
    caja(negro,s*.106,.35,0,.067,.16,.23,.029,[0,0,-s*.16]);
    caja(gris,s*.106,.346,-.117,.06,.106,.04,.012,[.22,0,-s*.17]);
    caja(borde,s*.105,.359,-.14,.065,.018,.009);
    caja(negro,s*.105,.359,-.147,.048,.009,.006);
    for(let i=0;i<4;i++) caja(gris,s*(ancho/2+.006),.116+i*.044,0,.024,.027,.192);
  }
  const placa = new RoundedBoxGeometry(ancho-.038,.302,.064,5,.027);
  const {position,uv}=placa.attributes;
  for(let i=0;i<position.count;i++) {
    const x=position.getX(i), y=position.getY(i);
    position.setX(i,x*(1-.19*T.MathUtils.smoothstep(y,.046,.151)));
    uv.setXY(i,.5-x/(ancho-.049),.5+y/.278);
    position.setZ(i,position.getZ(i)+1.3*x*x+(y>.09 ? (y-.09)*.14 : 0));
  }
  placa.computeVertexNormals();
  const panel = new T.Mesh(placa,new T.MeshStandardMaterial({map:texturaAvatar('chaleco'),roughness:.82}));
  panel.position.set(0,.214,-.195);
  panel.name='Panel de lona';
  p.columna.add(panel);
  cordon(negro,.007,[[.118,.38,-.127],[.152,.29,-.11],[.15,.13,-.145]]);
  montar();
  p.columna.children.at(-1).position.z = -.016;
  for (const s of [-1,1]) {
    const tirante=piezas(p.columna,'Tirante de lona');
    const x=s*(andes ? .107 : .092);
    tirante.caja(negro,x,.364,-.134,.058,.17,.032,.013,[.5,0,-s*.09]);
    tirante.caja(gris,x,.362,-.154,.045,.12,.016,.006,[.5,0,-s*.09]);
    for(let j=0;j<4;j++) tirante.caja(borde,x,.326+j*.019,-.184+j*.01,.047,.005,.007,.002,[.5,0,0]);
    tirante.montar();
    const cinta=p.columna.children.at(-1);
    cinta.position.set(0,.032,andes ? .006 : .031);
    cinta.scale.set(1,.96,1);
  }
  if (!andes) {
    panel.position.z = -.17;
    panel.scale.set(.95,.94,.89);
    p.columna.getObjectByName('Chaleco de campaña').scale.set(.87,.95,.83);
  }
  const cintura = piezas(p.cadera,'Cinturón y bolsos');
  cintura.caja(negro,0,.027,0,.365,.061,.277,.029);
  cintura.caja(borde,0,.027,-.144,.085,.043,.012);
  cintura.caja(negro,0,.027,-.151,.062,.028,.008);
  for(const s of [-1,1]) {
    cintura.caja(gris,s*.168,.018,-.079,.07,.092,.10,.012);
    cintura.caja(negro,s*.175,.038,-.093,.063,.035,.081);
  }
  cintura.caja(negro,0,.039,.148,.29,.048,.052,.021);
  cintura.montar();
  const cinturon = p.cadera.children.at(-1);
  cinturon.position.z = -.012;
  if (!andes) cinturon.scale.set(.67,.81,.83);
  for(const [lado,s] of [['izq',-1],['der',1]]) {
    const brazo = piezas(p.brazos[lado].hombro,'Insignia de unidad');
    brazo.caja(gris,s*.065,-.105,0,.013,.088,.083);
    brazo.caja(0x94b9d9,s*.071,-.105,0,.006,.067,.065);
    brazo.caja(0xd6e6ec,s*.075,-.105,.009,.004,.009,.026,.002,[.7,0,0]);
    brazo.caja(0xd6e6ec,s*.075,-.105,-.009,.004,.009,.026,.002,[-.7,0,0]);
    brazo.montar();
    const parche=p.brazos[lado].hombro.children.at(-1);
    parche.position.x=-s*(andes ? .002 : .027);
    parche.rotation.z=-s*.065;
    if (andes) {
      const pierna = piezas(p.piernas[lado].rodilla,'Rodillera articulada');
      pierna.caja(negro,0,-.035,-.071,.139,.158,.056,.025);
      pierna.ovalo(gris,0,-.034,-.096,.061,.067,.021);
      for(const x of [-.044,.044]) for(const y of [-.066,-.002]) pierna.ovalo(borde,x,y,-.108,.005,.005,.005);
      for (const y of [-.083,.014]) pierna.caja(negro,0,y,.006,.16,.027,.164,.013);
      pierna.montar();
      p.piernas[lado].rodilla.children.at(-1).position.z=.019;
    }
  }
  const h = piezas(p.cabeza,andes ? 'Casco y gafas' : 'Boina y auricular');

  if (andes) {
    h.ovalo(gris,0,.224,.007,.113,.066,.131);
    h.ovalo(negro,0,.19,.005,.116,.014,.134);
    h.ovalo(gris,0,.172,.058,.111,.059,.092);
    for(const s of [-1,1]) {
      h.caja(gris,s*.102,.18,.008,.016,.044,.122,.007);
      h.caja(borde,s*.112,.178,.008,.009,.018,.112);
      h.cordon(gris,.005,[[s*.039,.276,-.041],[s*.075,.265,.023],[s*.091,.23,.079]]);
    }
    for(const s of [-1,1]) {
      h.caja(negro,s*.043,.218,-.108,.09,.061,.039,.016,[.22,-s*.22,0]);
      h.caja(0x425465,s*.043,.218,-.124,.075,.043,.023,.011,[.22,-s*.22,0]);
      h.cordon(0xb3bcc1,.0016,[[s*.013,.233,-.14],[s*.028,.234,-.138],[s*.058,.234,-.131]]);
      for(let i=0;i<3;i++) h.caja(borde,s*.107,.185,.011+i*.016,.011,.01,.009);
      h.cordon(negro,.007,[[s*.098,.161,-.02],[s*.077,.083,-.022],[s*.044,.028,-.062],[0,.022,-.075]]);
    }
  } else {
    h.ovalo(0x2d201c,0,.132,.052,.091,.081,.073);
    for (const s of [-1,1]) {
      for(let i=0;i<7;i++) h.cordon(i%2?0x312018:0x422f24,.005,[[s*(.062+.004*i),.168,-.06+i*.005],[s*.084,.134,-.044+i*.006],[s*.083,.085,.021+i*.003],[s*.051,.073,.097]]);
    }
    h.ovalo(0x30241e,0,.094,.099,.061,.058,.06);
    for(let i=0;i<22;i++){
      const a=i*Math.PI/11, x=Math.cos(a), y=Math.sin(a);
      h.cordon(i%3 ? 0x271c18 : 0x3f2e24,.0028,[[.048*x,.095+.046*y,.087],[.06*x,.093+.056*y,.109],[.04*x,.094+.041*y,.144],[.01*x,.094+.013*y,.158]]);
    }


    h.cordon(negro,.0022,[[.091,.12,-.015],[.098,.087,-.069],[.065,.072,-.103]]);
    h.ovalo(negro,.065,.072,-.103,.011,.0065,.007);
  }
  for(const s of [-1,1]) {
    h.ovalo(negro,s*.082,.127,.008,.019,.038,.032);
    h.ovalo(gris,s*.096,.127,.008,.012,.028,.025);
  }
  h.montar();
  const equipo = p.cabeza.children.at(-1);
  equipo.position.y = andes ? -.011 : .004;
  equipo.scale.x = andes ? .95 : .852;
  if (!andes) {
    equipo.scale.y=.92;
    equipo.position.y=.008;
  }
}


export function vestirRisco(p) {
  puños(p);
  const tela = new T.MeshStandardMaterial({color:0xc58a24,roughness:.92,side:T.DoubleSide,vertexColors:true});
  const geo = new T.CylinderGeometry(.091,.146,.217,56,36,true);
  const pos=geo.attributes.position;
  const tonos=new Float32Array(pos.count*3);
  for (let i=0;i<pos.count;i++) {
    const a=Math.atan2(pos.getX(i),pos.getZ(i));
    const v=.5-pos.getY(i)/.217;
    const frente=Math.max(0,-Math.cos(a));
    const pliegue=.005*Math.sin(28*v+3*Math.sin(a*2))+.002*Math.sin(61*v+4*Math.cos(a));
    const radio=.087-.004*Math.sin(v*4)+.043*v**3+pliegue
      +.027*Math.exp(-(((v-.71)/.19)**2));
    const nuca=Math.max(0,Math.cos(a));
    const tono=.83+pliegue*29+.065*Math.sin(v*207+a*7);
    tonos.fill(tono,i*3,i*3+3);
    pos.setXYZ(i,radio*Math.sin(a),.10-.177*v-.099*frente**4*v**3+.017*v*Math.sin(a+v*4)-.047*(1-v)*(1-frente)+.043*nuca*v,
      (radio+.008+.038*frente)*Math.cos(a)-.013*frente*v+.009*nuca*v);
  }
  geo.computeVertexNormals();
  geo.setAttribute("color",new T.BufferAttribute(tonos,3));
  const scarf=new T.Mesh(geo,tela);
  scarf.name='Pañuelo ocre';
  p.cabeza.add(scarf);
  const pelo=piezas(p.cabeza,'Cabello corto');
  for(let i=0;i<118;i++) {
    const ang=i*2.4, t=Math.sqrt(i/118);
    const x=.083*t*Math.sin(ang), z=.111*t*Math.cos(ang);
    const y=.25-.057*t*t;
    pelo.cordon([0x251913,0x3d271e,0x211917][i%3],.005,[[x,y,z],[x+.006,y+.006,z-.01],[x+.012,y+.002,z-.015]]);
  }
  pelo.ovalo(0x261d19,0,.195,.009,.084,.052,.103);
  pelo.ovalo(0x281d17,0,.151,.056,.085,.091,.069);
  pelo.ovalo(0x291e19,0,.194,.004,.086,.05,.097);
  for(let i=0;i<68;i++) {
    const a=i*2.4, r=Math.sqrt(i/68);
    pelo.ovalo(i%2?0x33231d:0x291e19,.075*r*Math.sin(a),.235-.036*r*r,.009+.091*r*Math.cos(a),.016,.013,.016);
  }
  pelo.montar();
  const ribete=piezas(p.cabeza,'Flecos de sarga');
  for(let i=0;i<=36;i++) {
    const a=-.89+i*.0495, f=Math.cos(a);
    const x=-.126*Math.sin(a), y=.10-.177-.099*f**4-.017*Math.sin(a+4);
    const z=-(.13+.008+.038*f)*f-.013*f;
    ribete.cordon(i%2 ? 0x986820 : 0xd9a344,.0017,[[x,y+.008,z],[x+.002,y-.008,z+.002],[x+.003,y-.014-.006*Math.sin(i*3.1),z+.003]]);
  }
  ribete.montar();
}
