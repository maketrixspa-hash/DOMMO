// Bandos de la sala: cada lado juega con sus dos personajes.
export const BANDOS = {
  A: { nombre: 'Militares', personajes: ['andes', 'condor'] },
  B: { nombre: 'Terroristas', personajes: ['vega', 'risco'] },
};
export const SEGUNDOS_ELECCION = 30; // con la sala llena; quien no alcanza a elegir juega con lo que tiene puesto
export const SEGUNDOS_ELECCION_PRIVADA = 60; // en la sala privada también se eligen el mapa y el arma
export const SEGUNDOS_TRAS_CAMBIO = 12; // mínimo que queda si cambian el mapa o el arma a última hora

export const bandoDe = (personaje) => (BANDOS.A.personajes.includes(personaje) ? 'A' : 'B');
// El mismo personaje si es del bando; si no, su equivalente en el otro (Vega ↔ Andes, Risco ↔ Cóndor).
export function personajeDeBando(lado, personaje) {
  if (BANDOS[lado].personajes.includes(personaje)) return personaje;
  return BANDOS[lado].personajes[Math.max(0, BANDOS[lado === 'A' ? 'B' : 'A'].personajes.indexOf(personaje))];
}

// Las superficies irregulares se miden por el contorno real, sin incluir
// los rincones del rectángulo que quedan fuera del área de juego.
export function admiteEquipos(mapa) {
  if (!mapa?.habilitado || !mapa.suelo?.length || !mapa.apariciones) return false;
  const { A, B } = mapa.apariciones;
  const dobleArea = mapa.suelo.reduce((suma, [x, z], i, poligono) => {
    const [u, v] = poligono[(i + 1) % poligono.length];
    return suma + x * v - z * u;
  }, 0);
  return Math.abs(dobleArea) >= 4000 || Math.hypot(A.x - B.x, A.z - B.z) >= 50;
}

// Dos posiciones a izquierda y derecha de la orientación original. En la
// central se evitan los pilares y en el zoco, la vista directa por el canal.
export function aparicionEquipo(mapa, lado, puesto) {
  const base = mapa.apariciones[lado];
  const margen = mapa.id === 'central_invernal' ? 1 : mapa.id === 'dubai' ? 2 : 1.4;
  const desplazamiento = puesto === 0 ? -margen : margen;
  return { ...base, x: base.x + Math.cos(base.yaw) * desplazamiento, z: base.z - Math.sin(base.yaw) * desplazamiento };
}
