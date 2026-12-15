import test from 'node:test';
import assert from 'node:assert/strict';
import { prepararRepeticion, cuadroRepeticion } from '../client/src/camaraMuerte.js';
import { DUELO } from '../shared/constantes.js';

const cuadro = (t, yaw = 3.1) => ({ t, yo: { x: 1, y: 0, z: 0, yaw: 0 },
  otros: { b: { x: 2, y: 0, z: 0, yaw: 0 }, d: { x: 4, y: 0, z: 1, yaw, arma: 'm4a1' } } });
const evento = { de: 'd', autor: { x: 5, yaw: -3.1 }, victima: { x: 0 }, arma: 'm4a1' };

test('elige al segundo rival, interpola el giro corto y conserva la caída en la pausa', () => {
  const disparos = [{ t: 8.1, id: 'b' }, { t: 9.98, id: 'd', arma: 'm4a1' }];
  const c = prepararRepeticion([cuadro(5), cuadro(7.6), cuadro(9)], disparos, cuadro(10), evento);
  const pausa = DUELO.pausaEntreRondas;
  assert.equal(cuadroRepeticion(c, 21, pausa), null);
  const mitad = cuadroRepeticion(c, c.desde + 1.9, pausa);
  assert.ok(Math.abs(mitad.rival.x - 4.5) < 1e-8);
  assert.ok(Math.abs(mitad.rival.yaw - Math.PI) < .001);
  assert.equal(mitad.accion, undefined);
  const final = cuadroRepeticion(c, 21 + pausa - 1, pausa);
  assert.equal(final.rival.x, 5);
  assert.equal(final.yo.x, 0);
  assert.equal(final.accion.arma, evento.arma);
  assert.equal(final.final, true);
  assert.equal(cuadroRepeticion(c, 21 + pausa - .2, pausa).accion, undefined);
});

test('sin cuadros previos o con una pausa más corta conserva el último gesto', () => {
  for (const previos of [[], [cuadro(1), cuadro(2)]]) {
    const c = prepararRepeticion(previos, [], cuadro(3), evento);
    cuadroRepeticion(c, 0, 1.5);
    const pose = cuadroRepeticion(c, .45, 1);
    assert.ok(pose.final);
    assert.equal(pose.accion.arma, evento.arma);
  }
});
