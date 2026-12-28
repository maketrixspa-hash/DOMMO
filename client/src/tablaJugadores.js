// Tabla de la partida: nombre, bajas, asistencias y muertes de los dos equipos. La cuenta la lleva el servidor.
import { BANDOS } from '../../shared/equipos.js';

// Grupos en orden: el propio primero y, dentro de cada uno, quien lleva más bajas.
export function gruposTabla(jugadores, id, { bandos = false } = {}) {
  const lado = jugadores.find((j) => j.id === id)?.lado ?? 'A';
  return [lado, lado === 'A' ? 'B' : 'A'].map((l) => ({
    propio: l === lado,
    titulo: (l === lado ? 'Tu equipo' : 'Equipo contrario') + (bandos ? ` · ${BANDOS[l].nombre}` : ''),
    filas: jugadores.filter((j) => j.lado === l).map((j) => {
      const [bajas, asistencias, muertes] = j.cuenta ?? [0, 0, 0];
      return { nombre: j.nombre, yo: j.id === id, caido: j.vivo === false, fuera: j.conectado === false, bajas, asistencias, muertes };
    }).sort((a, b) => b.bajas - a.bajas || b.asistencias - a.asistencias || a.muertes - b.muertes),
  }));
}

const crear = (tipo, texto, clase) => Object.assign(document.createElement(tipo), { textContent: texto ?? '', className: clase ?? '' });

// Los nombres los escriben los jugadores: siempre como texto, nunca como HTML.
export function pintarTabla(contenedor, grupos, { caidos = true } = {}) {
  const tabla = crear('table', '', 'tabla-jugadores');
  for (const g of grupos) {
    const cuerpo = crear('tbody', '', g.propio ? 'propio' : 'rival'), cabeza = crear('tr');
    const titulo = crear('th', g.titulo);
    titulo.scope = 'col';
    cabeza.append(titulo, ...['Bajas', 'Asist.', 'Muertes'].map((t) => Object.assign(crear('th', t), { scope: 'col' })));
    cuerpo.append(cabeza);
    for (const f of g.filas) {
      const fila = crear('tr', '', [f.yo && 'yo', caidos && f.caido && 'caido'].filter(Boolean).join(' '));
      const nombre = crear('td', f.nombre);
      if (f.yo) nombre.append(crear('small', ' (tú)'));
      if (f.fuera) nombre.append(crear('small', ' · sin conexión'));
      fila.append(nombre, ...[f.bajas, f.asistencias, f.muertes].map((n) => crear('td', String(n))));
      cuerpo.append(fila);
    }
    tabla.append(cuerpo);
  }
  contenedor.replaceChildren(tabla);
}
