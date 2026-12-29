import * as T from 'three';
import { rayoVsCaja, puntoDentroHuella } from '../../../shared/geometria.js';
import { alturaTerreno } from '../../../shared/terreno.js';

// Una caja opaca y convexa debe cubrir el volumen completo. No sumar rayos
// de paredes distintas: podría quedar una ventana entre ellas.
export function oculto(cajas, ojo, centro, rx, ry, rz) {
  const {x,y,z} = ojo, dx = centro.x-x, dy = centro.y-y, dz = centro.z-z;
  for (const b of cajas) {
    if (!b.opaca || b.material === 'vidrio' || b.puerta || b.rota || b.y1-b.y0 < 1 ||
        b.y1 < Math.min(y,centro.y) || b.y0 > Math.max(y,centro.y)) continue;
    const r = Math.abs(b.hw) + Math.abs(b.hd);
    if (Math.abs(b.cx-x-dx*.5) > Math.abs(dx)*.5+r || Math.abs(b.cz-z-dz*.5) > Math.abs(dz)*.5+r) continue;
    const golpe = rayoVsCaja(b,x,y,z,dx,dy,dz,1);
    if (!golpe || golpe.t <= .001) continue;
    let tapa = true;
    for (let i=0;i<8 && tapa;i++) {
      tapa = !!rayoVsCaja(b,x,y,z,dx+(i&1?rx:-rx),dy+(i&2?ry:-ry),dz+(i&4?rz:-rz),.999);
    }
    if (tapa) return true;
  }
  return false;
}

const distantes = new WeakMap();
// Agrupar vértices del mismo hueso en celdas pequeñas. Compartir atributos
// con la malla original, cambiando solamente el índice de triángulos.
export function mallaLejana(geo) {
  if (distantes.has(geo)) return distantes.get(geo);
  const {position:p, skinIndex, uv} = geo.attributes;
  const indices = new Uint32Array(p.count), celdas = new Map();
  for (let i=0;i<p.count;i++) {
    const clave = [Math.round(p.getX(i)*35), Math.round(p.getY(i)*35), Math.round(p.getZ(i)*35),
      skinIndex.getX(i), Math.floor(uv.getX(i)*12), Math.floor(uv.getY(i)*12)].join('/');
    if (!celdas.has(clave)) celdas.set(clave,i);
    indices[i] = celdas.get(clave);
  }
  const lejano = new T.BufferGeometry(), idx = [];
  for (const [k,v] of Object.entries(geo.attributes)) lejano.setAttribute(k,v);
  lejano.morphAttributes = geo.morphAttributes;
  lejano.morphTargetsRelative = geo.morphTargetsRelative;
  const orig = geo.index?.array;
  for (let i=0;i<(orig?.length ?? p.count);i+=3) {
    const a=indices[orig?.[i] ?? i], b=indices[orig?.[i+1] ?? i+1], c=indices[orig?.[i+2] ?? i+2];
    if (a!==b && a!==c && b!==c) idx.push(a,b,c);
  }
  lejano.setIndex(idx);
  distantes.set(geo,lejano);
  return lejano;
}

const centro = new T.Vector3();
export function detalleActor(m, ojo, mapa, limite, zoom) {
  if (!m?.cuerpo) return;
  const pos = m.grupo.position, distancia = pos.distanceTo(ojo);
  centro.copy(pos).y += .93;
  const radio = m.tendidoSuave > .05 || m.muerto ? 1.7 : 1.15;
  m.grupo.visible = distancia < 3 || !oculto(mapa.cajas, ojo, centro, radio, 1.12, radio);
  const lejos = !zoom && distancia > limite;
  m.cuerpo.geometry = lejos ? mallaLejana(m.baseCuerpo) : m.baseCuerpo;
  if (m.rostro) m.rostro.visible = true;
}

export function alturaApoyo(mapa, x,y,z) {
  let altura = Math.max(y <= .37 && !(mapa.cajas.terreno?.min < 0) ? 0 : y-.36, alturaTerreno(mapa.cajas.terreno,x,z));
  for (const b of mapa.cajas) {
    if (!b.colision || b.y1 <= altura || b.y1 > y+.34 || b.rota) continue;
    if (puntoDentroHuella(b,x,z)) altura = b.y1;
  }
  return altura-y;
}

// Curvas de tensión en los labios y el entrecejo sobre la malla original.
export function gestoFacial(geo, cara = false) {
  const p = geo.attributes.position, deltas = new Float32Array(p.count*3);
  for (let i=0;i<p.count;i++) {
    const y = p.getY(i)-(cara ? .016 : 1.588), x = Math.abs(p.getX(i));
    if (y < 0 || y > .18 || x > .074 || p.getZ(i)>-.024) continue;
    const labio = Math.exp(-(((y-.033)/.019)**2 + (x/.039)**2));
    const ceja = Math.exp(-(((y-.121)/.012)**2 + ((x-.025)/.03)**2));
    deltas[3*i+1] = -.011*labio - .007*ceja;
    deltas[3*i+2] = .006*labio;
  }
  geo.morphTargetsRelative = true;
  geo.morphAttributes.position = [new T.BufferAttribute(deltas,3)];
}
