// Retroceso distinto por arma: patrón fijo por disparo (aprendible), subida, deriva lateral y recuperación propias.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ARMAS } from '../shared/constantes.js';
import { RETROCESO, nuevoRetroceso, aplicarDisparo, pasoRetroceso, patronRetroceso } from '../shared/retroceso.js';

const sinAzar = () => 0;
// Ráfaga de n disparos a la cadencia del arma; devuelve la mira acumulada [pitch, yaw].
function rafaga(arma, n) {
  const r = nuevoRetroceso(), dt = ARMAS[arma].intervalo;
  for (let i = 0; i < n; i++) { aplicarDisparo(r, arma, sinAzar); pasoRetroceso(r, arma, dt); }
  return r;
}

test('cada arma tiene su propio perfil de retroceso', () => {
  for (const id of Object.keys(ARMAS)) assert.ok(RETROCESO[id], id);
  const firmas = Object.keys(ARMAS).map((id) => JSON.stringify([0, 1, 5, 10].map((n) => patronRetroceso(id, n))));
  assert.equal(new Set(firmas).size, firmas.length);
});

test('la AK-47 sube más que la M4A1 en la misma ráfaga y la M4 deriva primero a la derecha', () => {
  const m4 = rafaga('m4a1', 10), ak = rafaga('ak47', 10);
  assert.ok(ak.pitch > m4.pitch * 1.3, `${ak.pitch} vs ${m4.pitch}`);
  assert.ok(rafaga('m4a1', 6).yaw < 0); // yaw negativo = derecha
});

test('la AK-47 barre a la izquierda y luego a la derecha (forma de S)', () => {
  const izq = rafaga('ak47', 11).yaw, der = rafaga('ak47', 18).yaw;
  assert.ok(izq > 0.01, `izquierda ${izq}`);
  assert.ok(der < izq - 0.02, `derecha ${der}`);
});

test('el primer disparo del francotirador patea mucho más que el de la pistola y vuelve más lento', () => {
  const sn = nuevoRetroceso(), pi = nuevoRetroceso();
  aplicarDisparo(sn, 'sniper', sinAzar); aplicarDisparo(pi, 'pistola', sinAzar);
  assert.ok(sn.pitch > pi.pitch * 2);
  for (let i = 0; i < 18; i++) { pasoRetroceso(sn, 'sniper', 1 / 60); pasoRetroceso(pi, 'pistola', 1 / 60); }
  assert.ok(pi.pitch / 0.021 < 0.15, 'la pistola casi volvió');
  assert.ok(sn.pitch / 0.048 > 0.4, 'el francotirador sigue arriba');
});

test('una pausa reinicia la ráfaga y la mira vuelve sola a su lugar', () => {
  const r = rafaga('m4a1', 12);
  assert.ok(r.disparos === 12 && r.pitch > 0.05);
  for (let i = 0; i < 60; i++) pasoRetroceso(r, 'm4a1', 1 / 60);
  assert.ok(r.pitch < 0.001 && Math.abs(r.yaw) < 0.001);
  aplicarDisparo(r, 'm4a1', sinAzar);
  assert.equal(r.disparos, 1);
  assert.ok(Math.abs(r.pitch - patronRetroceso('m4a1', 0)[0]) < 0.001); // vuelve a la patada suave del primer disparo
});

test('la subida tiene tope por arma (no apunta al cielo con el cargador completo)', () => {
  for (const id of Object.keys(ARMAS)) assert.ok(rafaga(id, ARMAS[id].cargador).pitch <= RETROCESO[id].maximo + 1e-9, id);
});
