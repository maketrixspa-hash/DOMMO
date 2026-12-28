import test from 'node:test';
import assert from 'node:assert/strict';
import { hayNueva, tocaPreguntar } from '../client/src/actualizaciones.js';
import { serviceWorker } from '../tools/vite-sw.js';

test('hay versión nueva solo si la publicada existe y es distinta', () => {
  assert.equal(hayNueva('a', 'b'), true);
  assert.equal(hayNueva('a', 'a'), false);
  assert.equal(hayNueva(null, 'b'), false, 'en desarrollo no avisa');
  for (const mala of [null, undefined, '', 7]) assert.equal(hayNueva('a', mala), false);
});

test('no pregunta durante una partida ni justo después de "Más tarde"', () => {
  const base = { nueva: 'b', libre: true, ahora: 1000, descansoHasta: 0 };
  assert.equal(tocaPreguntar(base), true);
  assert.equal(tocaPreguntar({ ...base, libre: false }), false);
  assert.equal(tocaPreguntar({ ...base, descansoHasta: 1001 }), false);
  assert.equal(tocaPreguntar({ ...base, nueva: null }), false);
});

test('el código, el service worker y version.json comparten el número de versión', () => {
  const p = serviceWorker(), salida = {};
  p.generateBundle.call({ emitFile: (f) => { salida[f.fileName] = f.source; } }, null, { 'index.html': {} });
  const { version } = JSON.parse(salida['version.json']);
  assert.equal(JSON.parse(p.config().define.__DOMO_VERSION__), version);
  assert.ok(salida['sw.js'].includes(`domo-${version}`));
  assert.doesNotThrow(() => new Function(salida['sw.js']));
});
