// Movimiento determinista del jugador. El cliente lo usa para predecir y el servidor (entrega 2) para decidir.
import { JUGADOR } from './constantes.js';
import { circuloVsCaja, huellaToca } from './geometria.js';
import { alturaTerreno } from './terreno.js';

const EPS = 1e-4;

export function crearEstadoJugador(x, y, z, yaw = 0) {
  return {
    x, y, z, vx: 0, vy: 0, vz: 0, yaw, pitch: 0,
    enSuelo: true, agachado: false, tendido: false, frenado: 0, barrida: 0, enfriaBarrida: 0, inclinacion: 0,
  };
}

export function alturaActual(s) {
  return s.tendido ? JUGADOR.alturaTendido : s.agachado ? JUGADOR.alturaAgachado : JUGADOR.alturaDePie;
}

export function alturaOjos(s) {
  return s.tendido ? JUGADOR.ojosTendido : s.agachado ? JUGADOR.ojosAgachado : JUGADOR.ojosDePie;
}

// Vectores de dirección según yaw (mirando hacia -z con yaw = 0).
export function adelante(yaw) { return [-Math.sin(yaw), -Math.cos(yaw)]; }
export function derecha(yaw) { return [Math.cos(yaw), -Math.sin(yaw)]; }

export function puntoOjos(s) {
  const [x, z] = adelante(s.yaw);
  const avance = s.tendido ? .68 : 0;
  const i = (s.inclinacion || 0) * JUGADOR.inclinacionMax;
  const [rx, rz] = derecha(s.yaw);
  return [s.x + x * avance + rx * i, s.y + alturaOjos(s) - .05 * Math.abs(s.inclinacion || 0), s.z + z * avance + rz * i];
}

// Cuánto se puede asomar hacia un lado (-1 izquierda, 1 derecha) sin meter la cabeza en una pared: 0..1.
const FRACCIONES_INCLINACION = [1, .75, .5, .25];
function espacioInclinar(s, cajas, lado) {
  const ojo = s.y + alturaOjos(s);
  const [rx, rz] = derecha(s.yaw);
  for (const f of FRACCIONES_INCLINACION) {
    const d = lado * f * JUGADOR.inclinacionMax;
    const px = s.x + rx * d, pz = s.z + rz * d;
    const choca = cajas.some((b) => b.colision && b.y0 < ojo + .15 && b.y1 > ojo - .35 && huellaToca(b, px, pz, .14));
    if (!choca) return f;
  }
  return 0;
}

function espacioLibre(s, cajas, altura, apoyos = [0]) {
  const desde = s.y + JUGADOR.alturaPaso;
  const hasta = s.y + altura;
  const [fx, fz] = adelante(s.yaw);
  for (const b of cajas) {
    if (!b.colision) continue;
    if (b.y0 >= hasta || b.y1 <= desde) continue;
    if (apoyos.some((d) => huellaToca(b, s.x + fx * d, s.z + fz * d, JUGADOR.radio))) return false;
  }
  return true;
}

const APOYOS_TENDIDO = [0, .54, -.55];

// Las huellas de los cuerpos tendidos incluyen cabeza y piernas. Cada
// entrada solo modifica al jugador que se mueve, también en predicción.
export function tocaJugador(s, otro) {
  return separarCuerpos(s, otro, false);
}

function separarCuerpos(s, otro, resolver) {
  if (s === otro || s.y >= otro.y + alturaActual(otro) || otro.y >= s.y + alturaActual(s)) return false;
  const radio = 2 * JUGADOR.radio;
  if (Math.abs(s.x-otro.x)>2 || Math.abs(s.z-otro.z)>2) return false;
  let contacto = false;
  for (const a of s.tendido ? APOYOS_TENDIDO : [0]) {
    for (const b of otro.tendido ? APOYOS_TENDIDO : [0]) {
      const dx = s.x - otro.x - a*Math.sin(s.yaw) + b*Math.sin(otro.yaw);
      const dz = s.z - otro.z - a*Math.cos(s.yaw) + b*Math.cos(otro.yaw);
      const d = Math.hypot(dx,dz);
      if (d >= radio - EPS) continue;
      if (!resolver) return true;
      const nx = d ? dx/d : 1, nz = d ? dz/d : 0;
      s.x += (radio - d) * nx;
      s.z += (radio - d) * nz;
      const entrada = Math.min(0, s.vx * nx + s.vz * nz);
      s.vx -= nx * entrada;
      s.vz -= nz * entrada;
      contacto = true;
    }
  }
  return contacto;
}

// Estimar la distancia libre con la velocidad vertical anterior al aterrizaje.
// Al apoyar los pies la simulación deja vy en cero y no se repite el daño.
export function danoCaida(s, vyAnterior) {
  if (!s.enSuelo || vyAnterior >= 0) return 0;
  const metros = vyAnterior ** 2 / (2 * JUGADOR.gravedad);
  return Math.min(100, Math.max(0, Math.round((metros - 5) * 20)));
}

function resolverHorizontal(s, cajas, cuerpos) {
  const alt = alturaActual(s);
  const escalon = s.tendido ? .20 : JUGADOR.alturaPaso;
  const [fx, fz] = s.tendido ? adelante(s.yaw) : [0, 0];
  const apoyos = s.tendido ? APOYOS_TENDIDO : [0];
  for (let it = 0; it < 3; it++) {
    let movido = false;
    for (const otro of cuerpos) if (separarCuerpos(s, otro, true)) movido = true;
    for (const b of cajas) {
      if (!b.colision) continue;
      if (b.y1 <= s.y + (b.tipo === 'mobiliario' ? 0 : escalon) + EPS) continue; // se puede subir o pasar por encima
      if (b.y0 >= s.y + alt) continue;
      for (const d of apoyos) {
        const p = circuloVsCaja(b, s.x + fx * d, s.z + fz * d, JUGADOR.radio);
        if (!p) continue;
        s.x += p.x; s.z += p.z;
        const vn = s.vx * p.nx + s.vz * p.nz;
        if (vn < 0) { s.vx -= vn * p.nx; s.vz -= vn * p.nz; }
        movido = true;
      }
    }
    if (!movido) break;
  }
}

function alturaSuelo(s, cajas, yRef, margenSubida) {
  let suelo = alturaTerreno(cajas.terreno, s.x, s.z);
  for (const b of cajas) {
    if (!b.colision) continue;
    if (b.y1 > yRef + (b.tipo === 'mobiliario' ? 0 : margenSubida) + EPS) continue;
    if (b.y1 <= suelo) continue;
    if (huellaToca(b, s.x, s.z, JUGADOR.radio * 0.6)) suelo = b.y1;
  }
  return suelo;
}

// Lleva a quien sigue una ruta trazada (el bot de práctica) hasta (x, z) con los pies en el suelo: lomas, peldaños y
// entrepisos. La ruta une puntos lejanos en línea recta, así que su altura no sirve entre ellos.
const VELOCIDAD_APOYO = 6; // m/s: en una ladera va pegado; un peldaño lo sube en menos de una décima
export function seguirSuelo(s, cajas, x, z, dt) {
  s.x = x; s.z = z;
  const falta = alturaSuelo(s, cajas, s.y, JUGADOR.alturaPaso) - s.y, tope = VELOCIDAD_APOYO * dt;
  s.y += Math.max(-tope, Math.min(tope, falta));
  s.y = Math.max(s.y, alturaTerreno(cajas.terreno, x, z));
}

// ent: { adelante, derecha (-1..1), saltar, agachar, caminar, arrastrarse, inclinar (-1, 0, 1) }
export function pasoFisico(s, ent, dt, mundo, factorVelocidad = 1, cuerpos = []) {
  const cajas = mundo.cajas;
  const estabaEnSuelo = s.enSuelo;

  // Barrida: arrastrarse yendo a la carrera (no caminando ni agachado) desliza en vez de tenderse.
  s.enfriaBarrida = Math.max(0, (s.enfriaBarrida || 0) - dt);
  if (ent.arrastrarse && !s.tendido && !s.agachado && !(s.barrida > 0) && s.enSuelo && !ent.caminar && s.enfriaBarrida <= 0) {
    const rapidez = Math.hypot(s.vx, s.vz);
    if (rapidez >= JUGADOR.velocidadCorrer * factorVelocidad * JUGADOR.minimoBarrida) {
      const k = Math.max(rapidez, JUGADOR.velocidadCorrer * factorVelocidad * JUGADOR.impulsoBarrida) / rapidez;
      s.vx *= k; s.vz *= k;
      s.barrida = JUGADOR.duracionBarrida;
      s.agachado = true;
    }
  }
  const barriendo = s.barrida > 0;

  if (!barriendo && !s.tendido && ent.arrastrarse && s.enSuelo && espacioLibre(s, cajas, JUGADOR.alturaTendido, APOYOS_TENDIDO)) s.tendido = true;
  if (s.tendido && !ent.arrastrarse) {
    if (espacioLibre(s, cajas, JUGADOR.alturaAgachado)) { s.tendido = false; s.agachado = true; }
  }
  if (ent.agachar) s.agachado = true;
  else if (!barriendo && !s.tendido && s.agachado && espacioLibre(s, cajas, JUGADOR.alturaDePie)) s.agachado = false;

  // Asomarse: solo en el suelo, de pie o agachado (no tendido ni barriéndose), sin atravesar paredes.
  const lado = Math.sign(ent.inclinar || 0);
  const puedeInclinar = s.enSuelo && !s.tendido && !(s.barrida > 0);
  const objetivo = lado && puedeInclinar ? lado * espacioInclinar(s, cajas, lado) : 0;
  const actual = s.inclinacion || 0;
  const pasoInc = JUGADOR.velocidadInclinar * dt;
  s.inclinacion = Math.abs(objetivo - actual) <= pasoInc ? objetivo : actual + Math.sign(objetivo - actual) * pasoInc;
  // Si una pared aparece al lado (p. ej. al caminar), la inclinación se recoge hasta lo que cabe.
  if (s.inclinacion) {
    const cabe = espacioInclinar(s, cajas, Math.sign(s.inclinacion));
    if (Math.abs(s.inclinacion) > cabe) s.inclinacion = Math.sign(s.inclinacion) * cabe;
  }
  const inclinado = Math.abs(s.inclinacion) > .05;

  let postura = s.agachado ? JUGADOR.velocidadAgachado : ent.caminar ? JUGADOR.velocidadCaminar : JUGADOR.velocidadCorrer;
  if (inclinado) postura = Math.min(postura, JUGADOR.velocidadCaminar);
  s.frenado = Math.max(0, (s.frenado || 0) - JUGADOR.recuperaFrenado * dt);
  const vel = (s.tendido ? JUGADOR.velocidadTendido : postura * factorVelocidad) * (1 - s.frenado);
  let mf = ent.adelante || 0, md = ent.derecha || 0;
  const len = Math.hypot(mf, md);
  if (len > 1) { mf /= len; md /= len; }
  const [fx, fz] = adelante(s.yaw);
  const [rx, rz] = derecha(s.yaw);
  const dx = (fx * mf + rx * md) * vel;
  const dz = (fz * mf + rz * md) * vel;

  if (barriendo) {
    // Desliza en la dirección en que venía, sin aceleración del jugador, y pierde velocidad poco a poco.
    const k = Math.max(0, 1 - JUGADOR.friccionBarrida * dt);
    s.vx *= k; s.vz *= k;
    s.barrida = Math.max(0, s.barrida - dt);
    if (!s.enSuelo || Math.hypot(s.vx, s.vz) < JUGADOR.velocidadAgachado) s.barrida = 0;
    if (s.barrida === 0) s.enfriaBarrida = JUGADOR.enfriamientoBarrida;
  } else if (s.enSuelo) {
    // Fricción: pierde una fracción de la velocidad (constante bajo la velocidad de parada).
    const rapidez = Math.hypot(s.vx, s.vz);
    if (rapidez > 0) {
      const control = Math.max(rapidez, Math.min(JUGADOR.velocidadParada, vel));
      const k = Math.max(0, rapidez - control * JUGADOR.friccion * dt) / rapidez;
      s.vx *= k; s.vz *= k;
    }
    // Aceleración hacia la dirección deseada, sin pasar la velocidad deseada en esa dirección.
    const deseada = Math.hypot(dx, dz);
    if (deseada > 0) {
      const wx = dx / deseada, wz = dz / deseada;
      const falta = deseada - (s.vx * wx + s.vz * wz);
      if (falta > 0) {
        const suma = Math.min(falta, JUGADOR.acelerar * Math.max(deseada, JUGADOR.velocidadParada) * dt);
        s.vx += wx * suma; s.vz += wz * suma;
      }
    }
  } else {
    const acc = JUGADOR.aceleracionAire * dt;
    let ex = dx - s.vx, ez = dz - s.vz;
    const el = Math.hypot(ex, ez);
    if (el > acc) { ex *= acc / el; ez *= acc / el; }
    s.vx += ex; s.vz += ez;
  }

  if (ent.saltar && s.enSuelo && !s.agachado && !s.tendido) {
    s.vy = Math.sqrt(2 * JUGADOR.gravedad * JUGADOR.alturaSalto);
    s.enSuelo = false;
  }

  // Desplazamiento horizontal en subpasos cortos para no atravesar cajas delgadas.
  const dist = Math.hypot(s.vx, s.vz) * dt;
  const n = Math.max(1, Math.ceil(dist / 0.1));
  for (let i = 0; i < n; i++) {
    const x = s.x, z = s.z;
    s.x += (s.vx * dt) / n;
    s.z += (s.vz * dt) / n;
    resolverHorizontal(s, cajas, cuerpos);
    // Si una esquina no permite resolver el contacto, conservar el último apoyo.
    if (cuerpos.some(otro => tocaJugador(s, otro)) && !cuerpos.some(otro => tocaJugador({ ...s, x, z }, otro))) {
      s.x = x; s.z = z;
    }
  }

  // Vertical.
  const yPrev = s.y;
  s.vy -= JUGADOR.gravedad * dt;
  s.y += s.vy * dt;
  const alt = alturaActual(s);

  if (s.vy > 0) {
    for (const b of cajas) {
      if (!b.colision) continue;
      if (b.y0 < yPrev + alt - EPS || b.y0 >= s.y + alt) continue;
      if (huellaToca(b, s.x, s.z, JUGADOR.radio * 0.9)) { s.y = b.y0 - alt; s.vy = 0; }
    }
  }

  // En el suelo o cayendo se permite subir un borde bajo (escalones, bordillos); subiendo en un salto, no.
  const escalon = s.tendido ? .2 : JUGADOR.alturaPaso;
  const suelo = alturaSuelo(s, cajas, yPrev, estabaEnSuelo || s.vy <= 0 ? escalon : 0.02);
  if (s.y <= suelo) {
    s.y = suelo; s.vy = 0; s.enSuelo = true;
  } else if (estabaEnSuelo && s.vy <= 0 && yPrev - suelo <= escalon + EPS) {
    s.y = suelo; s.vy = 0; s.enSuelo = true; // bajar escalones sin "despegar"
  } else {
    s.enSuelo = false;
  }
  return s;
}
