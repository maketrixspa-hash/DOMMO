import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAPAS, rotacionCompetitiva } from '../shared/mapas/index.js';
import { crearEstadoJugador, pasoFisico } from '../shared/fisica.js';

test('Cerro Portuario permite cruzar por las tres rutas sin saltar', () => {
  const mapa = MAPAS.cerro_portuario;
  for (const { nombre, paso: [x] } of mapa.rutas) {
    const jugador = crearEstadoJugador(x, 0, 20, 0);
    let alturaMaxima = 0;
    for (let t = 0; t < 900 && jugador.z > -19; t++) {
      pasoFisico(jugador, { adelante: 1 }, 1 / 60, mapa);
      alturaMaxima = Math.max(alturaMaxima, jugador.y);
    }
    assert.ok(jugador.z <= -19, nombre);
    assert.equal(alturaMaxima, nombre === 'Escalera' ? 3 : 0, nombre);
  }
  assert.ok(!rotacionCompetitiva(0).activos.includes(mapa.id));
});

test('las cinco casas se cruzan por los vanos longitudinales sin puertas', () => {
  const mapa = MAPAS.cerro_portuario;
  const casas = mapa.cajas.filter(pieza => pieza.abierta && pieza.id.startsWith('fachada_'));
  assert.equal(casas.length, 5);
  for (const casa of casas) {
    const jugador = crearEstadoJugador(casa.cx, 0, casa.cz + casa.hd + .85, 0);
    const salida = casa.cz - casa.hd - .35;
    for (let t = 0; t < 600 && jugador.z > salida; t++) {
      pasoFisico(jugador, { adelante: 1 }, 1 / 60, mapa);
    }
    assert.ok(jugador.z <= salida, casa.id);
    assert.equal(jugador.y, 0, casa.id);
  }
});
