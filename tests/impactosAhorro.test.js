import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { Texture, CanvasTexture } from 'three';
import { Audio, gananciaPorDistancia } from '../client/src/audio.js';
import { CALIDADES, nivelGrafico } from '../client/src/calidades.js';
import { texturaParaNivel } from '../client/src/render/memoria.js';

test('con 4 GB o menos el modo automático arranca en Ahorro incluso con muchos núcleos', () => {
  for (const deviceMemory of [2, 4]) {
    for (const tactil of [false, true]) {
      assert.equal(nivelGrafico('auto', tactil, { deviceMemory, hardwareConcurrency: 8 }), 'ahorro');
    }
  }
  assert.equal(nivelGrafico('media', false, { deviceMemory: 4 }), 'media');
  assert.equal(nivelGrafico('auto', false, { hardwareConcurrency: 8, deviceMemory: 8 }), 'media');
});

test('los materiales comparten copias limitadas sin modificar el original ni los lienzos dinámicos', t => {
  const documento = globalThis.document;
  t.after(() => { if (documento) globalThis.document = documento; else delete globalThis.document; });
  globalThis.document = { createElement: () => ({ getContext: () => ({ drawImage() {} }) }) };
  const original = new Texture({ width: 2048, height: 2048 });
  const reducida = texturaParaNivel(original, CALIDADES.ahorro);
  assert.equal(reducida.image.width, 512);
  assert.equal(original.image.width, 2048);
  assert.equal(texturaParaNivel(original, CALIDADES.ahorro), reducida);
  assert.equal(texturaParaNivel(reducida, CALIDADES.media).image.width, 1024);
  assert.equal(texturaParaNivel(reducida, CALIDADES.completa), original);
  const animada = new CanvasTexture({ width: 2048, height: 2048 });
  assert.equal(texturaParaNivel(animada, CALIDADES.ahorro), animada);
});

test('Ahorro incluye las superficies de los cuatro barrios y conserva la malla del personaje', () => {
  const leer = ruta => readFileSync(new URL('../client/public/' + ruta, import.meta.url));
  for (const archivo of readdirSync(new URL('../client/public/barrios/', import.meta.url))) {
    if (archivo.endsWith('.webp')) assert.equal(leer('ahorro/' + archivo).toString('ascii', 8, 12), 'WEBP');
  }
  const leerModelo = ruta => {
    const glb = leer(ruta + '/dommo-base.glb');
    assert.equal(glb.readUInt32LE(8), glb.length);
    const fin = 20 + glb.readUInt32LE(12);
    const json = JSON.parse(glb.subarray(20, fin));
    const inicio = fin + 8;
    assert.equal(json.buffers[0].byteLength, glb.length - inicio);
    return { glb, json, inicio };
  };
  const original = leerModelo('modelos'), copia = leerModelo('ahorro');
  assert.deepEqual(original.json.meshes, copia.json.meshes);
  assert.deepEqual(original.json.accessors, copia.json.accessors);
  function datos(modelo, i) {
    const v = modelo.json.bufferViews[i], pos = modelo.inicio + (v.byteOffset ?? 0);
    return modelo.glb.subarray(pos, pos + v.byteLength);
  }
  for (const a of original.json.accessors) assert.ok(datos(copia, a.bufferView).equals(datos(original, a.bufferView)));
  for (const img of copia.json.images) assert.ok(datos(copia, img.bufferView).length < datos(original, img.bufferView).length);
});

test('las voces de daño son audibles y cada jugador tiene su propia pausa entre quejidos', () => {
  const audio = new Audio(), eventos = [];
  audio.ctx = { currentTime: 0, sampleRate: 44100 };
  audio.ctx.createBuffer = (_, largo) => {
    const canal = new Float32Array(largo);
    return { getChannelData: () => canal };
  };
  audio.salida = (d, pan, tipo) => ({ d, pan, tipo });
  audio.reproducir = (muestra, salida, opciones) => eventos.push({ muestra, salida, opciones });
  audio.tono = () => {};
  audio.quejido(5, 0, true, 'vega', 'a');
  audio.quejido(33, 0, false, 'andes', 'b');
  assert.equal(eventos.length, 0);
  audio.quejido(16, .6, false, 'risco', 'a');
  audio.quejido(16, .6, false, 'risco', 'a');
  audio.quejido(16, -.5, false, 'risco', 'b');
  audio.dolor('condor');
  assert.equal(eventos.length, 3);
  assert.equal(eventos[0].muestra, eventos[1].muestra);
  assert.notEqual(eventos[0].muestra, eventos[2].muestra);
  assert.ok(gananciaPorDistancia('dolor', 16) > .4);
  for (const e of eventos) {
    assert.equal(e.salida.tipo, 'dolor');
    assert.ok(e.opciones.demora > 0);
    const canal = e.muestra.getChannelData(0);
    const rms = Math.sqrt(canal.reduce((s, v) => s + v * v, 0) / canal.length);
    assert.ok(rms > .06 && rms < .7);
    assert.ok(Math.abs(canal.at(-1)) < .001);
  }
  audio.ctx.currentTime = .4;
  audio.quejido(4, 0, false, 'risco', 'a');
  assert.equal(eventos.length, 4);
});
