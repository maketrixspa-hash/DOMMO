import * as T from 'three';

// Perfiles de sastrería locales al hueso. Cada anillo describe y, radios y
// desplazamientos en milímetros. Se comparten las piezas simétricas.
const cache = new Map();
function pieza(nombre, color, anillos, deformar, rugosidad=.86) {
  if (cache.has(nombre)) return cache.get(nombre).clone();
  const geo=new T.PlaneGeometry(1,1,48,anillos.length-1);
  const {position,uv}=geo.attributes;
  for(let i=0;i<position.count;i++) {
    const u=uv.getX(i), v=uv.getY(i);
    const j=Math.round(v*(anillos.length-1)), a=2*Math.PI*(u-.5);
    const [y,rx,rz,cx=0,cz=0]=anillos[j];
    const punto=[cx-rx*Math.sin(a),y,cz-rz*Math.cos(a)];
    deformar?.(punto,a,j,v);
    position.setXYZ(i,...punto.map(n=>n*.001));
  }
  geo.computeVertexNormals();
  const mat=new T.MeshStandardMaterial({color,side:T.DoubleSide,roughness:rugosidad});
  const pieza=new T.Mesh(geo,mat);
  pieza.name=nombre;
  cache.set(nombre,pieza);
  return pieza.clone();
}

export function boina(p) {
  const borde=pieza('Vivo de cuero',0x171a24,[[0,75,92],[1,80,97],[6,80,97],[9,77,95]],
    (v,a)=>{v[1]+=6*Math.cos(a)-.06*v[0];},.57);
  const copa=pieza('Boina de paño',0x334765,[
    [4,78,96],[8,82,100],[11,86,102,2],[15,90,104,4],[22,95,107,8],
    [31,99,109,12],[40,99,107,14],[50,93,100,14],[57,83,94,13],
    [65,66,79,10],[71,41,55,7],[74,23,34,4],[75,.1,.1]
  ],(v,a,j,t)=>{
    const caida=T.MathUtils.smoothstep(t,.04,.36);
    v[1]+=6*Math.cos(a)*(1-t)-(.06+.22*caida)*v[0]-14*caida*Math.max(0,Math.cos(a))**2*(1-t);
    v[2]+=Math.sin(a*5+t*3)*1.8*Math.sin(t*Math.PI);
  });
  // La insignia sigue la curvatura del paño.
  const placa=new T.BufferGeometry();
  placa.setAttribute('position',new T.Float32BufferAttribute([
    -.048,.187,-.095, -.035,.21,-.101, -.023,.187,-.105, -.035,.196,-.103
  ],3));
  placa.setIndex([0,1,3,3,1,2]);
  placa.computeVertexNormals();
  p.cabeza.add(new T.Mesh(placa,new T.MeshStandardMaterial({color:0xffe4ad,side:T.DoubleSide,roughness:.48})));
  for(const objeto of [borde,copa]) {
    objeto.position.set(0,.157,.001);
    p.cabeza.add(objeto);
  }
}

export function cuelloCamisa(p) {
  const ajustado=p.id==='condor';
  const cuello=pieza('Cuello de sarga',0x3e5068,[
    [-76,114,92],[-60,96,85],[-39,79,78],[-18,72,72],[3,70,69],
    [6,68,68],[7,64,64],[2,62,62],[-21,64,63]
  ],(v,a,j)=>{
    const abertura=Math.max(0,Math.cos(a))**7;
    v[1]-=abertura*26;
    v[2]-=abertura*18;
  });
  if (ajustado) cuello.scale.set(.84,1,.89);
  cuello.position.y=.013;
  p.cuello.add(cuello);
}

export function puños(p) {
  const corto=p.id==='condor', civil=p.id==='risco';
  const color=civil ? 0x68432e : corto ? 0x51617a : 0x364761;
  const vuelta=pieza('Puño '+p.id,color,[
    [-29,41,41],[-27,56,54],[-23,61,57],[-14,61,59],[-9,58,57],[-6,59,57],
    [-4,62,60],[4,63,61],[13,62,60],[16,60,59],[21,63,60],[29,62,60],[34,51,48]
  ],(v,a,j,t)=>{
    v[1]+=4*Math.sin(a*2+t*4)+2*Math.cos(a*3);
    v[0]+=2*Math.sin(a*5+t);
  });
  for(const [lado,s] of [['izq',-1],['der',1]]) {
    const m=vuelta.clone();
    if(corto) {
      m.position.set(s*.005,.008,-.013);
      m.scale.set(.88,1.09,.95);
    } else {
      m.position.set(s*(civil ? .009 : .002),-.168,-.024);
      m.scale.set(civil ? .89 : 1,.72,.98);
    }
    p.brazos[lado].codo.add(m);
  }
}

export function reloj(p) {
  const correa=pieza('Correa de reloj',0x242327,[
    [-14,30,31],[-12,37,37],[10,37,37],[12,30,31]
  ]);
  correa.position.set(-.004,-.165,-.025);
  const esfera=new T.Mesh(new T.CylinderGeometry(.022,.021,.011,24),new T.MeshStandardMaterial({color:0x414754,metalness:.45,roughness:.45}));
  esfera.rotation.z=Math.PI/2;
  esfera.position.x=-.036;
  correa.add(esfera);
  p.brazos.izq.codo.add(correa);
}
