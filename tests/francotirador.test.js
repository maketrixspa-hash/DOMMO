// Balas que pasan cerca y cerrojo del francotirador.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { balaCerca, RADIO_BALA } from '../client/src/balaCerca.js';
import { CERROJO, poseCerrojo } from '../client/src/cerrojo.js';
import { Audio, gananciaPorDistancia } from '../client/src/audio.js';
import { ARMAS } from '../shared/constantes.js';

const ojos = [0, 1.6, 0]; // mirando hacia -z (yaw 0): la derecha es +x

test('la bala se oye por el lado por donde pasa, y más fuerte mientras más cerca', () => {
  const der = balaCerca([.5, 1.6, -30], [.5, 1.6, 20], ojos, 0), izq = balaCerca([-.5, 1.6, -30], [-.5, 1.6, 20], ojos, 0);
  assert.ok(der.pan[1] > .9 && izq.pan[1] < -.9);
  assert.ok(Math.abs(der.pan[0]) < Math.abs(der.pan[1]), 'llega de frente y cruza hacia el oído');
  assert.ok(balaCerca([.2, 1.6, -30], [.2, 1.6, 20], ojos, 0).cerca > der.cerca);
  // De espaldas, la misma bala pasa por el otro oído.
  assert.ok(balaCerca([.5, 1.6, -30], [.5, 1.6, 20], ojos, Math.PI).pan[1] < -.9);
  // De costado cruza de un oído al otro.
  const cruza = balaCerca([-30, 1.6, -.5], [30, 1.6, -.5], ojos, 0);
  assert.ok(cruza.pan[0] < -.8 && cruza.pan[2] > .8);
});

test('no se oye si pasa lejos, choca antes, va hacia otro lado o disparan encima', () => {
  assert.equal(balaCerca([RADIO_BALA + .1, 1.6, -30], [RADIO_BALA + .1, 1.6, 20], ojos, 0), null);
  assert.equal(balaCerca([.3, 1.6, -30], [.3, 1.6, -5], ojos, 0), null);
  assert.equal(balaCerca([.3, 1.6, -10], [.3, 1.6, -60], ojos, 0), null);
  assert.equal(balaCerca([.3, 1.6, -2], [.3, 1.6, 20], ojos, 0), null);
  assert.equal(balaCerca(ojos, ojos, ojos, 0), null);
});

test('una ráfaga no apila silbidos en el mismo instante', () => {
  const a = new Audio(), param = () => ({ setValueAtTime() {}, linearRampToValueAtTime() {} });
  let sonidos = 0;
  a.ctx = { currentTime: 1, createGain: () => ({ gain: {}, connect() {} }), createStereoPanner: () => ({ pan: param(), connect() {} }) };
  a.efectos = {};
  a.real = () => { sonidos++; return true; };
  const paso = { cerca: 1, pan: [0, 1, 1] };
  for (let i = 0; i < 8; i++) a.silbido(paso);
  assert.equal(sonidos, 1);
  a.ctx.currentTime += .1;
  a.silbido(paso);
  assert.equal(sonidos, 2);
});

test('el cerrojo abre, bota la vaina, mete la bala y termina antes del tiro siguiente', () => {
  assert.ok(CERROJO.vuelve < ARMAS.sniper.intervalo);
  assert.equal(poseCerrojo(-1).activo, false);
  assert.equal(poseCerrojo(CERROJO.vuelve).activo, false);
  assert.equal(poseCerrojo(CERROJO.abre).atras, 0, 'no corre antes de levantar la palanca');
  const abierto = poseCerrojo((CERROJO.atras + CERROJO.avanza) / 2);
  assert.deepEqual([abierto.giro, abierto.atras, abierto.mano], [1, 1, 1]);
  assert.equal(poseCerrojo(CERROJO.atras - .01).vaina, true);
  assert.equal(abierto.vaina, false, 'ya saltó');
  assert.ok(poseCerrojo(CERROJO.adelante - .02).bala > .9);
  assert.equal(poseCerrojo(CERROJO.adelante).bala, 0, 'quedó en la recámara');
  assert.equal(poseCerrojo(CERROJO.cierra).giro, 0);
});

test('el francotirador se oye más lejos que las demás armas y su grabación es liviana', () => {
  for (const d of [10, 40, 75]) assert.ok(gananciaPorDistancia('disparo_grande', d) > gananciaPorDistancia('disparo', d) * 1.2);
  const f = 'client/public/audio/francotirador.wav';
  assert.ok(existsSync(f) && statSync(f).size < 260 * 1024);
});

test('headshot: un solo golpe por tiro, más fuerte si mata, y sin pitidos al terminar la ronda', () => {
  const a = new Audio(), golpes = [];
  a.ctx = { currentTime: 1 };
  a.salida = () => ({});
  a.muestras = { headshot: {} };
  a.reproducir = (m, s, o) => golpes.push(o);
  a.headshot(false, 'escopeta');
  a.headshot(false, 'escopeta'); // otro perdigón del mismo tiro
  a.ctx.currentTime = 2;
  a.headshot(true, 'sniper');
  assert.equal(golpes.length, 2);
  assert.ok(golpes[1].ganancia > golpes[0].ganancia && golpes[1].demora > golpes[0].demora);
  for (const f of ['juego', 'juegoEnLinea']) assert.doesNotMatch(readFileSync(`client/src/${f}.js`, 'utf8'), /aviso\('(fin|victoria)'\)/);
  assert.ok(statSync('client/public/audio/headshot.wav').size < 80 * 1024);
});
