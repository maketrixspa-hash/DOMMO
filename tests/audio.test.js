// Atenuación por distancia: pasos solo de cerca, disparos en todo el mapa.
import test from 'node:test';
import assert from 'node:assert/strict';
import { gananciaPorDistancia as g } from '../client/src/audio.js';

test('pasos: fuertes de cerca, cada vez más suaves y mudos desde 36 m', () => {
  assert.equal(g('paso', 1), 1);
  for (let d = 2; d < 36; d += 1) assert.ok(g('paso', d + 1) < g('paso', d), `baja a los ${d} m`);
  assert.ok(g('paso', 5) > 0.6);
  assert.ok(g('paso', 12) > .5);
  assert.ok(g('paso', 22) > .28);
  assert.equal(g('paso', 36), 0);
  assert.equal(g('paso', 40), 0);
});

test('disparos: se oyen de un extremo al otro del patio (≈ 75 m) aunque más bajos', () => {
  assert.ok(g('disparo', 75) > 0.08);
  assert.ok(g('disparo', 75) < g('disparo', 20));
  assert.ok(g('disparo', 40) > g('paso', 30), 'a media distancia el disparo domina a los pasos');
});

test('la invitación y la amistad tienen melodías distintas en el canal de efectos', async () => {
  const { Audio } = await import('../client/src/audio.js');
  const a = new Audio();
  a.ctx = { currentTime: 1 };
  a.efectos = {};
  const notas = [];
  a.tono = (canal, t, { frec }) => {
    assert.equal(canal, a.efectos);
    notas.push(frec);
  };
  a.social('invitacion');
  const invitacion = notas.splice(0);
  a.social('amistad');
  assert.ok(invitacion.length > 1 && notas.length > 1);
  assert.notDeepEqual(notas, invitacion);
  assert.ok(notas.at(-1) < notas[0]);
  assert.ok(invitacion.at(-1) > invitacion[0]);
});
