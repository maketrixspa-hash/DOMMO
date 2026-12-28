// Al quedar en 0 balas la recarga parte sola, sin tocar nada.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ARMAS } from '../shared/constantes.js';
import { PASO } from '../shared/duelo.js';
import { crearJugadorSim, pasoArma } from '../shared/jugador.js';

const ctx = { disparar: true };
function jugador(id) {
  const j = crearJugadorSim({ x: 0, y: 0, z: 0, yaw: 0 }, id);
  j.arma = j.armaPrincipal = id;
  Object.assign(j, { cargador: 1, reserva: ARMAS[id].reserva, cadencia: 0, recarga: 0, vivo: true });
  return j;
}

for (const id of Object.keys(ARMAS)) {
  test(`${id}: gasta la última bala, recarga sola una vez y queda lista`, () => {
    const j = jugador(id), { intervalo, tiempoRecarga, cargador, reserva } = ARMAS[id];
    assert.ok(pasoArma(j, { disparar: true }, PASO, ctx).disparo);
    assert.equal(j.cargador, 0);
    let recargas = 0, vacios = 0, t = 0;
    while (j.cargador === 0 && t < 10) { // con el gatillo suelto
      const r = pasoArma(j, {}, PASO, ctx);
      recargas += r.recargo; vacios += r.vacio; t += PASO;
    }
    assert.equal(recargas, 1);
    assert.equal(vacios, 0);
    assert.equal(j.cargador, cargador);
    assert.equal(j.reserva, reserva - cargador);
    assert.ok(Math.abs(t - intervalo - tiempoRecarga) < .1, String(t));
  });
}

test('con el gatillo apretado también recarga y sigue disparando', () => {
  const j = jugador('m4a1');
  let recargas = 0, disparos = 0;
  for (let t = 0; t < 4; t += PASO) { const r = pasoArma(j, { disparar: true }, PASO, ctx); recargas += r.recargo; disparos += !!r.disparo; }
  assert.equal(recargas, 1);
  assert.ok(disparos > 1);
});

test('sin reserva no recarga: solo el clic en vacío', () => {
  const j = jugador('pistola');
  Object.assign(j, { cargador: 0, reserva: 0 });
  assert.equal(pasoArma(j, {}, PASO, ctx).recargo, false);
  const r = pasoArma(j, { disparar: true }, PASO, ctx);
  assert.equal(r.vacio, true);
  assert.equal(r.recargo, false);
});

test('con balas no recarga sola, y con el cuchillo espera a volver al arma', () => {
  const j = jugador('ak47');
  for (let i = 0; i < 60; i++) assert.equal(pasoArma(j, {}, PASO, ctx).recargo, false);
  j.cargador = 0; j.arma = 'cuchillo';
  for (let i = 0; i < 60; i++) assert.equal(pasoArma(j, {}, PASO, ctx).recargo, false);
  let recargas = +pasoArma(j, { cambiarArma: true }, PASO, ctx).recargo;
  assert.equal(recargas, 0);
  for (let i = 0; i < 60; i++) recargas += pasoArma(j, {}, PASO, ctx).recargo;
  assert.equal(recargas, 1);
});
