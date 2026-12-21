import { estadoDinamicos } from '../../shared/dinamicos.js';

// Sólo poses y estado visible del mundo. No guardar nombres, chat, voz o credenciales.
export function registrarCuadro(j, dt) {
  if (j.pausado || j.libre || j.desafio || j.tutorial || j.instantanea?.pausa ||
      !['jugando','fin','fin_ronda'].includes(j.fase)) return;
  const otros = j.remotos ? [...j.remotos.values()] : [{ personaje: j.idRival, sim: j.rival }];
  if (!otros.length || !j.yo || otros.some(p=>!p.sim?.estado)) return;
  const participantes = [{ personaje: j.idPersonaje, sim: j.yo }, ...otros];
  const a = j.archivo ??= { version: 1, mapa: j.mapa.id, hora: j.hora, clima: j.tipoClima, fecha: Date.now(),
    actores: participantes.map(p => p.personaje), cuadros: [], tiempo: 0, siguiente: 0 };
  a.tiempo += dt;
  if (a.tiempo < a.siguiente || a.actores.length !== participantes.length) return;
  a.siguiente = a.tiempo + .083;
  const poses = participantes.map(({sim}) => {
    const s = sim.estado;
    return [s.x, s.y, s.z, s.yaw, s.pitch, s.vx, s.vz, s.barrida, s.inclinacion].map(n => Math.round((n || 0)*1000)/1000)
      .concat([+!!s.agachado, +!!s.tendido, +(s.enSuelo !== false), sim.salud, sim.arma, sim.cadencia > 0]);
  });
  const dinamicos = j.instantanea?.dinamicos ?? estadoDinamicos(j.mapa);
  const anterior = a.cuadros.at(-1);
  const entorno = anterior && JSON.stringify(anterior.d) === JSON.stringify(dinamicos) ? anterior.d : dinamicos;
  a.cuadros.push({ t: Math.round(a.tiempo*1000), r: j.ronda, p: poses, d: entorno });
}

function base() {
  return new Promise((resolve, reject) => {
    const peticion = indexedDB.open('dommo-repeticiones', 1);
    peticion.onupgradeneeded = () => peticion.result.createObjectStore('partidas', {keyPath:'fecha'});
    peticion.onerror = () => reject(peticion.error);
    peticion.onsuccess = () => resolve(peticion.result);
  });
}

export async function historial(accion, valor) {
  const db = await base();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('partidas', 'readwrite'), tabla = tx.objectStore('partidas');
      if (accion === 'guardar') tabla.put(valor);
      if (accion === 'borrar') tabla.delete(valor);
      const consulta = accion === 'ver' ? tabla.get(valor) : tabla.getAllKeys();
      consulta.onsuccess = () => {
        if (accion === 'guardar') for (const id of consulta.result.slice(0,-5)) tabla.delete(id);
      };
      tx.oncomplete = () => resolve(consulta.result);
      tx.onabort = () => reject(tx.error);
    });
  } finally { db.close(); }
}

export function buscarCuadro(cuadros, t) {
  let i = 0, fin = cuadros.length - 1;
  while (i < fin) {
    const medio = Math.ceil((i + fin)/2);
    if (cuadros[medio].t <= t) i = medio;
    else fin = medio - 1;
  }
  const a = cuadros[i], b = cuadros[i+1] ?? a;
  const f = b.r !== a.r || b.t === a.t ? 0 : Math.max(0, Math.min(1, (t-a.t)/(b.t-a.t)));
  return { ...a, p: a.p.map((pose, k) => pose.map((v, n) => {
    if (n >= 9) return v;
    const diferencia = b.p[k][n] - v;
    return v + (n === 3 ? Math.atan2(Math.sin(diferencia), Math.cos(diferencia)) : diferencia)*f;
  })) };
}
