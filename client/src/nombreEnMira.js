// A quién se está apuntando, para mostrar su nombre. Nunca delata: exige ver al jugador (ni muros ni humo).
import { rayoContraJugador } from '../../shared/impactos.js';
import { hayLineaDeVision } from '../../shared/geometria.js';
import { ocultaHumo } from '../../shared/granadas.js';

const ALCANCE_NOMBRE = 90;
const HOLGURA = .22; // al amigo se le acierta más fácil: el rayo también cuenta si pasa cerca

export function jugadorEnMira(origen, dir, jugadores, cajas, nubes) {
  const [ox, oy, oz] = origen, [dx, dy, dz] = dir;
  let mejor = null;
  for (const j of jugadores) {
    const ensayos = j.aliado ? [0, -HOLGURA, HOLGURA] : [0];
    const largo = Math.hypot(dx, dz) || 1;
    for (const h of ensayos) {
      const r = rayoContraJugador(j.estado, ox + dz / largo * h, oy, oz - dx / largo * h, dx, dy, dz, mejor?.t ?? ALCANCE_NOMBRE, cajas.terreno);
      if (r) { mejor = { t: r.t, j }; break; }
    }
  }
  if (!mejor) return null;
  const punto = [ox + dx * mejor.t, oy + dy * mejor.t, oz + dz * mejor.t];
  return hayLineaDeVision(cajas, origen, punto) && !ocultaHumo(nubes, origen, punto) ? mejor.j : null;
}
