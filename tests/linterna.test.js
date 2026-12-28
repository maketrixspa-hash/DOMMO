// Linterna de noche y tope de cuadros por segundo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { CALIDADES, FPS_MAX, limitarCuadros, topeFps } from '../client/src/calidades.js';
import { teclasConfiguradas } from '../client/src/entrada/teclado.js';
import { botonesConfigurados } from '../client/src/entrada/tactil.js';
import { Duelo, limitarDatosRival } from '../shared/duelo.js';
import { MAPAS } from '../shared/mapas/index.js';

test('nunca pasa de 120 cuadros por segundo, y las pantallas más lentas no pierden ninguno', () => {
  assert.equal(FPS_MAX, 120);
  const contar = (hz, tope = 120) => {
    const toca = limitarCuadros(tope);
    let n = 0;
    for (let i = 0; i < hz * 10; i++) if (toca(1000 + i * 1000 / hz)) n++;
    return n / 10;
  };
  for (const hz of [144, 165, 240, 360]) assert.ok(contar(hz) <= 120.2 && contar(hz) > 110, hz + ' Hz: ' + contar(hz));
  for (const hz of [60, 75, 90, 120]) assert.ok(contar(hz) >= hz - .2, hz + ' Hz: ' + contar(hz));
  for (const c of Object.values(CALIDADES)) assert.equal(topeFps(c), c.fps ?? 120);
});

test('la linterna tiene tecla y botón propios, también con teclas ya personalizadas', () => {
  assert.deepEqual(teclasConfiguradas({}).linterna, ['KeyF', 'KeyL']);
  // Quien guardó su teclado antes tiene la F en la animación del rival: la linterna queda en L.
  assert.deepEqual(teclasConfiguradas({ teclasPC: { animRival: ['KeyF', null] } }).linterna, [null, 'KeyL']);
  assert.equal(botonesConfigurados().linterna.texto, 'Luz');
});

test('el servidor avisa a los demás si tu linterna está prendida, y nada más cambia', () => {
  const d = new Duelo({ mapa: MAPAS.patio_ferroviario, semilla: 3 });
  for (const id of ['a', 'b']) d.agregar({ id });
  const j = d.jugadores[0];
  if (!j) return assert.fail('sin jugadores');
  d.procesar(j, { n: 1, linterna: true });
  const visto = () => limitarDatosRival(d.instantanea(), 'otro').jugadores.find((x) => x.id === j.id).linterna;
  assert.equal(visto(), true);
  d.procesar(j, { n: 2 });
  assert.equal(visto(), true, 'una entrada sin el dato no la apaga');
  d.procesar(j, { n: 3, linterna: 'si' });
  assert.equal(visto(), true, 'un valor raro se ignora');
  d.procesar(j, { n: 4, linterna: false });
  assert.equal(visto(), false);
});

test('las luces se crean al empezar y solo cambia su intensidad', async () => {
  globalThis.document ??= { createElement: () => ({ getContext: () => ({ createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }) }) };
  const { Linternas } = await import('../client/src/render/linterna.js');
  const escena = new THREE.Scene(), camara = new THREE.PerspectiveCamera();
  const muro = { cx: 0, cz: -5, hw: 4, hd: .2, y0: 0, y1: 3, rot: 0, cos: 1, sin: 0, opaca: true, colision: true };
  const l = new Linternas(escena, { cajas: [muro] }, { ajenas: 1 });
  const luces = () => { let n = 0; escena.traverse((o) => { if (o.isLight) n++; }); return n; };
  assert.equal(luces(), 2);
  const estado = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };
  l.actualizar(camara, true, [{ estado, encendida: true }]);
  assert.ok(l.propia.intensity > 0 && l.luces[0].intensity > 0);
  assert.ok(l.luces[0].distance < 8, 'sin sombras no atraviesa el muro');
  l.actualizar(camara, false, [{ estado, encendida: false }]);
  assert.equal(l.propia.intensity + l.luces[0].intensity, 0);
  assert.equal(luces(), 2);
});

test('la voz del headshot existe y es liviana', () => {
  assert.ok(readFileSync('client/public/audio/voz-headshot.wav').length < 90 * 1024);
});
