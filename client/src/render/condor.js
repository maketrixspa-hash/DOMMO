import { gestoFacial } from './detalle.js';
import * as T from 'three';

// Perfil de Cóndor en milímetros, desde el mentón. Cada fila define
// la altura, la semianchura, la profundidad frontal y la nuca.
const cortes = [
  [0,1,67,-66],[3,15,78,-51],[10,28,86,-27],[18,39,87,2],
  [30,49,85,33],[45,57,86,61],[64,65,85,79],[82,70,84,90],
  [98,72,84,94],[113,71,83,97],[128,71,84,99],[144,72,86,99],
  [161,71,82,95],[177,65,73,87],[192,52,58,75],[206,33,38,54],[214,1,-5,6]
];
const campana = (x,ancho) => Math.exp(-((x/ancho)**2));
function perfil(y,col) {
  let k=0;
  while (k<cortes.length-2 && cortes[k+1][0]<y) k++;
  const a=cortes[k], b=cortes[k+1], paso=b[0]-a[0], t=(y-a[0])/paso;
  const anterior=cortes[Math.max(0,k-1)], siguiente=cortes[Math.min(k+2,cortes.length-1)];
  const m0=paso*(b[col]-anterior[col])/(b[0]-anterior[0]);
  const m1=paso*(siguiente[col]-a[col])/(siguiente[0]-a[0]);
  return T.MathUtils.lerp(a[col],b[col],t*t*(3-2*t))+t*(1-t)*((1-t)*m0-t*m1);
}

let prototipo;
export function geometriaCondor() {
  const segmentos=128, filas=110;
  const geo=new T.PlaneGeometry(1,1,segmentos,filas);
  const {position,uv}=geo.attributes;
  for (let i=0;i<position.count;i++) {
    const ang=(uv.getX(i)-.5)*2*Math.PI, y=uv.getY(i)*214;
    const cos=Math.cos(ang), x=-perfil(y,1)*Math.sin(ang), a=Math.abs(x);
    const f=perfil(y,2), nuca=perfil(y,3);
    let z=(nuca-f)/2-(nuca+f)*cos/2;
    if(cos>0) {
      // Curvatura de los pómulos, órbitas, nariz y labios. Los centros
      // coinciden con los ojos y la boca en la segunda mitad del atlas.
      const relieve=(cx,cy,rx,ry)=>campana(a-cx,rx)*campana(y-cy,ry);
      const nariz=13*relieve(0,79,9,28)+12*relieve(0,69,11,9)+7*relieve(11,65,6,5);
      const boca=4*relieve(0,46,20,5)+5*relieve(0,38,18,5)-2*relieve(0,42,16,1.8);
      const mejilla=8*relieve(39,85,24,19)+6*relieve(41,120,24,13);
      const ojo=-5*relieve(29,104,20,11)+4*relieve(29,104,12,6);
      z-=T.MathUtils.smoothstep(cos,0,.6)*(nariz+boca+mejilla+ojo+9*(1-cos));
    }
    // Calota bajo la boina, sin atravesar la lana al girar la cabeza.
    const bajoBoina=1-.19*T.MathUtils.smoothstep(y,146,211);
    position.setXYZ(i,x*bajoBoina*.001,.016+(y-.55*Math.max(0,y-160))*.001,z*bajoBoina*.001);
    const lateral=T.MathUtils.smoothstep(cos,-.09,.33);
    const u=T.MathUtils.lerp(.5-Math.sign(x)*.45,.5-x*.00461,lateral);
    uv.setXY(i,.5+.5*u,Math.min(.99,.053+y*.00477));
  }
  geo.computeVertexNormals();
  return geo;
}

export function rostroCondor(mapa) {
  if (prototipo?.material.map === mapa && prototipo) return prototipo.clone();
  const geo=geometriaCondor();
  gestoFacial(geo,true);
  prototipo=new T.Mesh(geo,new T.MeshStandardMaterial({map:mapa,roughness:.7,
    emissiveMap:mapa,emissive:0xffffff,emissiveIntensity:.105,side:T.DoubleSide}));
  prototipo.name='Cóndor · rostro';
  return prototipo.clone();
}
