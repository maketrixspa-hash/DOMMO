// Atenuación por distancia: pasos solo de cerca, disparos en todo el mapa.
import test from 'node:test';
import assert from 'node:assert/strict';
import { gananciaPorDistancia as g } from '../client/src/audio.js';

test('pasos: fuertes de cerca, cada vez más suaves y mudos desde 22 m', () => {
  assert.equal(g('paso', 1), 1);
  for (let d = 2; d < 22; d += 1) assert.ok(g('paso', d + 1) < g('paso', d), `baja a los ${d} m`);
  assert.ok(g('paso', 5) > 0.6);
  assert.ok(g('paso', 12) < 0.4);
  assert.equal(g('paso', 22), 0);
  assert.equal(g('paso', 40), 0);
});

test('disparos: se oyen de un extremo al otro del patio (≈ 75 m) aunque más bajos', () => {
  assert.ok(g('disparo', 75) > 0.08);
  assert.ok(g('disparo', 75) < g('disparo', 20));
  assert.ok(g('disparo', 40) > 5 * g('paso', 20), 'a media distancia el disparo domina a los pasos');
});
