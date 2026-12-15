// Colisión ajustada al dibujo (sin bordes invisibles) y teclas del PC editables sin repetirse.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MAPAS } from '../shared/mapas/index.js';
import { FORMAS } from '../shared/mapas/formas.js';
import { rayoMundo } from '../shared/geometria.js';
import { CONTROLES_PC, teclasConfiguradas, teclaValida, migrarTeclasPC } from '../client/src/entrada/teclado.js';

test('ninguna pieza con forma choca con su caja entera: lo hacen sus partes', () => {
  for (const mapa of Object.values(MAPAS)) {
    for (const b of mapa.cajas) {
      if (!FORMAS[b.visual ?? b.tipo] || b.vida || b.puerta) continue; // lo que se rompe o se abre sigue siendo una sola caja
      assert.equal(b.colision, false, `${mapa.id}: ${b.id}`);
      assert.equal(b.opaca, false, `${mapa.id}: ${b.id}`);
      const partes = mapa.cajas.filter((p) => p.colision && p.visual === 'ninguno' && p.rot === b.rot
        && Math.hypot(p.cx - b.cx, p.cz - b.cz) <= Math.hypot(b.hw, b.hd) + .01);
      assert.ok(partes.length > 0, `${mapa.id}: ${b.id} sin partes`);
    }
  }
});

test('la esquina de una roca ya no para balas; el centro sí', () => {
  const mapa = MAPAS.rapa_nui;
  const roca = mapa.cajas.find((b) => b.id === 'basalto_central');
  const { cx, cz, hw, hd, cos, sin, y1 } = roca;
  // Esquina superior de la caja (en el aire, fuera del dibujo redondeado), disparada en diagonal hacia abajo.
  const esquina = [cx + cos * hw * .97 + sin * hd * .97, y1 - .15, cz - sin * hw * .97 + cos * hd * .97];
  const desde = [esquina[0], esquina[1] + 3, esquina[2]];
  const r = rayoMundo(mapa.cajas, ...desde, 0, -1, 0, 3.05);
  assert.equal(r, null);
  const centro = rayoMundo(mapa.cajas, cx, y1 + 2, cz, 0, -1, 0, 10);
  assert.ok(centro && centro.t < 2.6, 'el centro de la roca para la bala');
});

test('Costa Larga ya no tiene la roca central', () => {
  assert.ok(!MAPAS.costa_larga.cajas.some((b) => String(b.id).startsWith('ahu_central')));
});

test('las barandas atajan al jugador pero no a las balas', () => {
  const barandas = Object.values(MAPAS).flatMap((m) => m.cajas.filter((b) => (b.visual ?? b.tipo) === 'baranda'));
  assert.ok(barandas.length > 0);
  for (const b of barandas) { assert.equal(b.opaca, false); assert.notEqual(b.colision, false); }
});

test('teclas del PC: las de siempre, sin repetirse', () => {
  const t = teclasConfiguradas({});
  const todas = Object.values(t).flat().filter(Boolean);
  assert.equal(new Set(todas).size, todas.length);
  assert.deepEqual(t.arrastrarse, ['KeyX', null]);
  assert.deepEqual(t.asomarDer, ['KeyP', null]);
  assert.deepEqual(t.adelante, ['KeyW', 'ArrowUp']);
  assert.deepEqual(t.disparar, ['Mouse0', null]);
  assert.equal(CONTROLES_PC.length, Object.keys(t).length);
});

test('teclas del PC: lo elegido manda y lo que choca se descarta', () => {
  const t = teclasConfiguradas({ teclasPC: { recargar: ['Space', null] } });
  assert.deepEqual(t.recargar, ['Space', null]);
  assert.deepEqual(t.saltar, [null, null]); // Espacio ya es de recargar: no se repite
  const todas = Object.values(t).flat().filter(Boolean);
  assert.equal(new Set(todas).size, todas.length);
  // Una configuración guardada con teclas repetidas (archivo editado a mano) se limpia igual.
  const sucia = teclasConfiguradas({ teclasPC: { recargar: ['KeyQ', 'KeyQ'], cambiarArma: ['KeyQ', null] } });
  const lista = Object.values(sucia).flat().filter(Boolean);
  assert.equal(new Set(lista).size, lista.length);
});

test('teclas del PC: el formato viejo (cinco acciones) se respeta y las reservadas no se aceptan', () => {
  const t = teclasConfiguradas({ teclas: { recargar: 'KeyY' } });
  assert.equal(t.recargar[0], 'KeyY');
  for (const c of ['Escape', 'KeyK', 'F8', 'Tab', 'cualquiera']) assert.equal(teclaValida(c), false, c);
  for (const c of ['KeyY', 'Mouse4', 'Digit3', 'ShiftLeft', 'Semicolon']) assert.equal(teclaValida(c), true, c);
  assert.equal(teclasConfiguradas({ teclasPC: { saltar: ['Escape', null] } }).saltar[0], null);
});

test('la barrida pasa a X una sola vez y respeta las teclas personalizadas', () => {
  const opciones = { teclasPC: { arrastrarse: ['KeyP', 'Mouse3'], asomarDer: ['KeyX', null] } };
  migrarTeclasPC(opciones);
  assert.deepEqual(teclasConfiguradas(opciones).arrastrarse, ['KeyX', 'Mouse3']);
  assert.deepEqual(teclasConfiguradas(opciones).asomarDer, ['KeyP', null]);
  opciones.teclasPC.arrastrarse[0] = 'KeyP';
  opciones.teclasPC.asomarDer[0] = 'KeyX';
  migrarTeclasPC(opciones);
  assert.equal(teclasConfiguradas(opciones).arrastrarse[0], 'KeyP');
  const otra = { teclasPC: { arrastrarse: ['KeyY', null], asomarDer: ['KeyX', null] } };
  migrarTeclasPC(otra);
  assert.equal(teclasConfiguradas(otra).arrastrarse[0], 'KeyY');
  assert.equal(teclasConfiguradas(otra).asomarDer[0], 'KeyX');
});
