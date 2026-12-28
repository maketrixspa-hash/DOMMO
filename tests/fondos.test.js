import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { FONDOS, indiceSiguiente } from '../client/src/fondos.js';

test('los fondos de la portada existen y no se repiten', () => {
  assert.ok(FONDOS.length >= 1);
  assert.equal(new Set(FONDOS.map((f) => f.archivo)).size, FONDOS.length);
  for (const f of FONDOS) {
    assert.ok(existsSync(new URL(`../client/public${f.archivo}`, import.meta.url)), f.archivo);
    assert.match(f.pos, /^\d+% \d+%$/);
    assert.match(f.vertical, /^\d+% \d+%$/);
  }
});

test('el fondo avanza en orden, da la vuelta y con uno solo se queda', () => {
  assert.deepEqual([0, 1, 2].map((i) => indiceSiguiente(i, 3)), [1, 2, 0]);
  assert.equal(indiceSiguiente(0, 1), 0);
});
