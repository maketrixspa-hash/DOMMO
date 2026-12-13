// Pruebas del núcleo compartido: física, impactos y mapas. Ejecutar con: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JUGADOR, ARMA, danoPorZona, ZONAS_IMPACTO } from '../shared/constantes.js';
import { crearEstadoJugador, pasoFisico } from '../shared/fisica.js';
import { resolverDisparo, cajasDeImpacto } from '../shared/impactos.js';
import { hayLineaDeVision } from '../shared/geometria.js';
import { patioFerroviario as mapa } from '../shared/mapas/patioFerroviario.js';
import { construirRejilla, buscarRuta } from '../shared/nav.js';

const DT = 1 / 60;
const quieto = { adelante: 0, derecha: 0 };

function simular(s, ent, segundos) {
  for (let i = 0; i < Math.round(segundos / DT); i++) pasoFisico(s, ent, DT, mapa);
  return s;
}

test('el jugador aparece apoyado en el suelo y no lo atraviesa', () => {
  const s = crearEstadoJugador(0, 0, 33, 0);
  simular(s, quieto, 2);
  assert.equal(s.y, 0);
  assert.ok(s.enSuelo);
});

test('velocidad de carrera estable en 5,2 m/s', () => {
  const s = crearEstadoJugador(-11.5, 0, 10, 0);
  simular(s, { adelante: 1 }, 1);
  assert.ok(Math.abs(Math.hypot(s.vx, s.vz) - JUGADOR.velocidadCorrer) < 0.05);
});

test('el vagón bloquea el paso', () => {
  const s = crearEstadoJugador(-4, 0, 0, -Math.PI / 2); // mirando al este, hacia el vagón
  simular(s, { adelante: 1 }, 3);
  assert.ok(s.x <= -1.7 - JUGADOR.radio + 0.01, `x=${s.x}`);
});

test('las escaleras del andén permiten subir y el borde de 1,2 m no', () => {
  const s = crearEstadoJugador(-18, 0, 17, 0); // al pie de la escalera sur del Andén Oeste
  simular(s, { adelante: 1 }, 2);
  assert.ok(Math.abs(s.y - 1.2) < 1e-6, `y=${s.y}`);
  const t = crearEstadoJugador(-12, 0, 0, -Math.PI / 2 * -1); // mirando al oeste hacia el borde interior
  t.yaw = Math.PI / 2;
  simular(t, { adelante: 1 }, 2);
  assert.equal(t.y, 0);
  assert.ok(t.x >= -14 + JUGADOR.radio - 0.01);
});

test('salto de 1 m y caída de vuelta al suelo', () => {
  const s = crearEstadoJugador(-11, 0, 0, 0);
  pasoFisico(s, { saltar: true }, DT, mapa);
  let max = 0;
  for (let i = 0; i < 120; i++) { pasoFisico(s, quieto, DT, mapa); max = Math.max(max, s.y); }
  assert.ok(max > 0.9 && max < 1.05, `max=${max}`);
  assert.equal(s.y, 0);
});

test('no se puede levantar bajo un techo bajo', () => {
  const s = crearEstadoJugador(-11, 0, 0, 0);
  s.agachado = true;
  const techo = { cajas: [...mapa.cajas, { ...mapa.cajas[0], cx: -11, cz: 0, hw: 1, hd: 1, y0: 1.5, y1: 1.7, cos: 1, sin: 0, rot: 0, colision: true }] };
  pasoFisico(s, { agachar: false }, DT, techo);
  assert.ok(s.agachado);
});

test('daño por zona en pesos enteros: cabeza 102, torso 34, extremidades 26', () => {
  assert.equal(danoPorZona('cabeza'), 102);
  assert.equal(danoPorZona('torso'), 34);
  assert.equal(danoPorZona('brazos'), 26);
  assert.equal(danoPorZona('piernas'), 26);
  assert.equal(ARMA.cargador, 30);
});

test('disparo a la cabeza, al torso y a las piernas acierta la zona correcta', () => {
  const objetivo = { id: 'b', vivo: true, estado: { x: -11, y: 0, z: -10, yaw: 0, agachado: false } };
  const casos = [['cabeza', 1.65], ['torso', 1.2], ['piernas', 0.5]];
  for (const [zona, h] of casos) {
    const r = resolverDisparo(mapa, [objetivo], 'a', [-11, h, 0], [0, 0, -1], 200);
    assert.equal(r?.tipo, 'jugador');
    assert.equal(r.zona, zona);
  }
});

test('una pared entre ambos detiene la bala', () => {
  const objetivo = { id: 'b', vivo: true, estado: { x: 0, y: 0, z: -12, yaw: 0, agachado: false } };
  const r = resolverDisparo(mapa, [objetivo], 'a', [0, 1.5, 12], [0, 0, -1], 200);
  assert.equal(r.tipo, 'mundo'); // el vagón
});

test('Vega y Risco comparten zonas de impacto (mismas cajas para cualquier personaje)', () => {
  const a = cajasDeImpacto({ x: 0, y: 0, z: 0, yaw: 0.3, agachado: false });
  assert.equal(a.length, ZONAS_IMPACTO.dePie.length);
  const alturaMax = Math.max(...a.map((b) => b.y1));
  assert.ok(Math.abs(alturaMax - 1.78) < 0.01);
});

test('mapa: sin línea de visión entre ambos puntos de aparición', () => {
  const { A, B } = mapa.apariciones;
  for (const dx of [-1, 0, 1]) for (const h of [JUGADOR.ojosDePie, JUGADOR.ojosAgachado]) {
    assert.equal(hayLineaDeVision(mapa.cajas, [A.x + dx, h, A.z], [B.x - dx, 1.4, B.z]), false);
  }
});

test('mapa: rutas por el vagón equivalentes desde A y desde B (±0,5 m)', () => {
  const r = construirRejilla(mapa);
  const { A, B } = mapa.apariciones;
  const a = buscarRuta(r, A.x, A.z, B.x, B.z), b = buscarRuta(r, B.x, B.z, A.x, A.z);
  assert.ok(a && b);
  assert.ok(Math.abs(a.largo - b.largo) < 0.5, `${a.largo} vs ${b.largo}`);
});

// Coberturas rehechas en la revisión visual: la colisión sigue el contorno visible.
test('la barrera de hormigón bloquea el paso y no se sube caminando', () => {
  // Barrera de la entrada del vagón (-4,6; -2,2), girada 90°: se camina hacia el oeste contra su cara.
  const s = crearEstadoJugador(-2.4, 0, -2.2, Math.PI / 2);
  simular(s, { adelante: 1 }, 2);
  assert.ok(s.x >= -4.6 + 0.27 + JUGADOR.radio - 0.01, `x=${s.x}`);
  assert.equal(s.y, 0);
});

test('la base de la torre de iluminación bloquea el paso', () => {
  const s = crearEstadoJugador(-17.5, 0, 26, 0);
  simular(s, { adelante: 1 }, 2);
  assert.ok(s.z >= 23 + 0.45 + JUGADOR.radio - 0.01, `z=${s.z}`);
  assert.equal(s.y, 0);
});

test('el contenedor del patio bloquea el paso', () => {
  const caja = mapa.cajas.find((c) => c.visual === 'contenedor');
  const s = crearEstadoJugador(caja.cx, 0, caja.cz + caja.hd + 2, 0);
  simular(s, { adelante: 1 }, 2);
  assert.ok(s.z >= caja.cz + caja.hd + JUGADOR.radio - 0.01, `z=${s.z}`);
});
