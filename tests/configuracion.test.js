// Configuración: botones táctiles con posición, tamaño propio y tamaño general saneados, y lo que se pide
// al navegador para el micrófono.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BOTONES_POR_DEFECTO, BOTON_HABLAR, botonesConfigurados } from '../client/src/entrada/tactil.js';
import { restriccionesMicrofono } from '../client/src/voz.js';

test('botones táctiles: sin preferencias quedan como el original', () => {
  const b = botonesConfigurados({});
  for (const [accion, def] of Object.entries(BOTONES_POR_DEFECTO)) {
    assert.equal(b[accion].x, def.x);
    assert.equal(b[accion].y, def.y);
    assert.equal(b[accion].tam, def.tam);
  }
  assert.equal(b.hablar, undefined);
  assert.deepEqual({ x: botonesConfigurados({}, { conHablar: true }).hablar.x, tam: botonesConfigurados({}, { conHablar: true }).hablar.tam }, { x: BOTON_HABLAR.x, tam: BOTON_HABLAR.tam });
});

test('botones táctiles: posición, tamaño propio y tamaño general se combinan', () => {
  const b = botonesConfigurados({ escalaBotones: 1.5, botones: { disparar: { x: 0.5, y: 0.3, tam: 100 }, saltar: { x: 0.2 } } });
  assert.deepEqual([b.disparar.x, b.disparar.y, b.disparar.tam], [0.5, 0.3, 150]);
  assert.equal(b.saltar.x, 0.2);
  assert.equal(b.saltar.y, BOTONES_POR_DEFECTO.saltar.y);
  assert.equal(b.saltar.tam, Math.round(BOTONES_POR_DEFECTO.saltar.tam * 1.5));
});

test('botones táctiles: valores guardados rotos o extremos no sacan el botón de la pantalla', () => {
  const b = botonesConfigurados({ escalaBotones: 9, botones: { disparar: { x: -3, y: 'x', tam: 9999 }, medir: { x: null, y: 2, tam: 1 } } });
  assert.equal(b.disparar.x, 0.02);
  assert.equal(b.disparar.y, BOTONES_POR_DEFECTO.disparar.y);
  assert.equal(b.disparar.tam, Math.round(BOTONES_POR_DEFECTO.disparar.tam * 1.7 * 1.5));
  assert.equal(b.medir.x, BOTONES_POR_DEFECTO.medir.x);
  assert.equal(b.medir.y, 0.96);
  assert.equal(b.medir.tam, Math.round(BOTONES_POR_DEFECTO.medir.tam * 0.6 * 1.5));
  assert.equal(botonesConfigurados({ escalaBotones: 0.1 }).saltar.tam, Math.round(BOTONES_POR_DEFECTO.saltar.tam * 0.7));
});

test('micrófono: aparato elegido como preferencia y reducción de ruido opcional', () => {
  assert.deepEqual(restriccionesMicrofono(), { echoCancellation: true, noiseSuppression: true, autoGainControl: true });
  assert.deepEqual(restriccionesMicrofono({ dispositivo: 'abc', reduccionRuido: false }),
    { echoCancellation: true, noiseSuppression: false, autoGainControl: false, deviceId: { ideal: 'abc' } });
  assert.equal(restriccionesMicrofono({ dispositivo: '' }).deviceId, undefined);
});
