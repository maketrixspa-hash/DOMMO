// Grabaciones reales: el banco, los ambientes y el respaldo sintetizado.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { AMBIENTES, Audio } from '../client/src/audio.js';
import { BANCO } from '../client/src/bancoSonidos.js';
import { MAPAS } from '../shared/mapas/index.js';
import { ARMAS } from '../shared/constantes.js';

const carpeta = 'client/public/audio/';

test('cada arma tiene su disparo y cada piso sus pisadas', () => {
  for (const id of Object.keys(ARMAS)) assert.ok(BANCO.sonidos['disparo_' + id]?.length, id);
  const juego = readFileSync('client/src/juego.js', 'utf8');
  for (const s of ['tierra', 'pasto', 'hormigon', 'madera', 'baldosa', 'metro', 'metal', 'chapa', 'grava', 'nieve', 'vidrio', 'agua']) {
    assert.ok(BANCO.sonidos['paso_' + s]?.length >= 3, s);
  }
  assert.match(juego, /'metro'/);
  for (const m of Object.values(MAPAS)) if (m.superficie) assert.ok(BANCO.sonidos['paso_' + m.superficie], m.id);
});

test('las tomas del banco no se pisan entre sí ni con la marca', () => {
  const tomas = Object.values(BANCO.sonidos).flat().sort((a, b) => a[0] - b[0]);
  assert.ok(tomas[0][0] > BANCO.marca + .1);
  for (let i = 1; i < tomas.length; i++) assert.ok(tomas[i][0] >= tomas[i - 1][0] + tomas[i - 1][1] + .05);
});

test('todos los mapas tienen ambiente y los archivos son livianos', () => {
  for (const id of Object.keys(MAPAS)) assert.ok(AMBIENTES[id], id);
  for (const n of new Set(Object.values(AMBIENTES))) {
    const f = `${carpeta}ambiente/${n}.mp3`;
    assert.ok(existsSync(f), f);
    assert.ok(statSync(f).size < 350 * 1024, f);
  }
  assert.ok(statSync(carpeta + BANCO.archivo).size < 1300 * 1024);
  const fuentes = readFileSync(carpeta + 'FUENTES.txt', 'utf8');
  assert.match(fuentes, /CC0/);
});

test('sin banco suena el respaldo; con banco no se repite la misma toma', () => {
  const a = new Audio(), tocadas = [];
  assert.equal(a.real('paso_tierra', {}), false);
  a.banco = {}; a.desfase = .01;
  a.reproducir = (_, __, o) => tocadas.push(o);
  for (let i = 0; i < 40; i++) assert.equal(a.real('paso_tierra', {}), true);
  for (let i = 1; i < 40; i++) assert.notEqual(tocadas[i].desde, tocadas[i - 1].desde);
  assert.equal(a.real('no_existe', {}), false);
});

test('un balazo suena a golpe y quejido, y en la cabeza suena distinto', () => {
  const a = new Audio(), nombres = [];
  a.ctx = { currentTime: 1 };
  a.salida = () => ({});
  a.tono = () => {};
  a.real = (n) => { nombres.push(n); return true; };
  a.dolor('vega');
  a.ctx.currentTime = 2;
  a.dolor('condor', 'balazo_cabeza');
  assert.deepEqual(nombres, ['balazo', 'quejido_hombre', 'balazo_cabeza', 'quejido_mujer']);
});
