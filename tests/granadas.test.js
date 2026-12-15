// Asomarse por las esquinas y granadas de humo y cegadora (física compartida, compra y duelo autoritativo).
import test from 'node:test';
import assert from 'node:assert/strict';
import { JUGADOR } from '../shared/constantes.js';
import { crearEstadoJugador, pasoFisico, puntoOjos } from '../shared/fisica.js';
import { cajasDeImpacto } from '../shared/impactos.js';
import { caja } from '../shared/geometria.js';
import { comprar, pagarRonda } from '../shared/economia.js';
import { GRANADAS, crearGranada, pasoGranada, crearNube, pasoNube, ocultaHumo, cegueraDe, sinGranadas } from '../shared/granadas.js';
import { Duelo, RED } from '../shared/duelo.js';

const DT = 1 / 60;
const abierto = { cajas: [] };
const pasos = (s, ent, seg, mundo = abierto) => { for (let i = 0; i < Math.round(seg / DT); i++) pasoFisico(s, ent, DT, mundo); };

test('asomarse corre los ojos y la cabeza hacia el lado, y deja las piernas en su lugar', () => {
  const s = crearEstadoJugador(0, 0, 0, 0); // mira hacia -z: la derecha es +x
  pasos(s, { inclinar: 1 }, 0.3);
  assert.equal(s.inclinacion, 1);
  const [ox, , oz] = puntoOjos(s);
  assert.ok(Math.abs(ox - JUGADOR.inclinacionMax) < 1e-9 && Math.abs(oz) < 1e-9, 'ojos a la derecha');
  const zonas = cajasDeImpacto(s);
  const cabeza = zonas.find((b) => b.zona === 'cabeza'), piernas = zonas.find((b) => b.zona === 'piernas');
  assert.ok(Math.abs(cabeza.cx - JUGADOR.inclinacionMax) < 1e-6, 'la cabeza se corre entera');
  assert.ok(Math.abs(piernas.cx) < 1e-6, 'las piernas no se mueven');
  pasos(s, { inclinar: -1 }, 0.5);
  assert.equal(s.inclinacion, -1);
  pasos(s, {}, 0.5);
  assert.equal(s.inclinacion, 0);
});

test('no se asoma a través de una pared y asomado avanza a lo más caminando', () => {
  const pared = { cajas: [caja({ x: 0.55, z: 0, w: 0.2, d: 4, h: 3 })] }; // pared a la derecha, cara en x = 0,45
  const s = crearEstadoJugador(0, 0, 0, 0);
  pasos(s, { inclinar: 1 }, 0.4, pared);
  assert.ok(s.inclinacion > 0 && s.inclinacion < 1, `se asoma solo lo que cabe (${s.inclinacion})`);
  assert.ok(puntoOjos(s)[0] < 0.45 - 0.1, 'la cabeza queda fuera de la pared');
  const c = crearEstadoJugador(0, 0, 0, 0);
  pasos(c, { adelante: 1, inclinar: -1 }, 2);
  assert.ok(Math.hypot(c.vx, c.vz) <= JUGADOR.velocidadCaminar + 1e-6);
});

test('la granada vuela, rebota en una pared sin atravesarla, se detiene y estalla al cumplir la mecha', () => {
  const mundo = { cajas: [caja({ x: 0, z: -6, w: 8, d: 0.4, h: 4 })] }; // pared a 6 m al frente
  const s = crearEstadoJugador(0, 0, 0, 0);
  const g = crearGranada('humo', s, 1, mundo);
  let estallo = false, minZ = Infinity;
  for (let i = 0; i < 6 * 60 && !estallo; i++) { estallo = pasoGranada(g, DT, mundo); minZ = Math.min(minZ, g.z); }
  assert.ok(estallo);
  assert.ok(minZ > -5.8, `no atraviesa la pared (z mínima ${minZ.toFixed(2)})`);
  assert.ok(g.y < 0.2, 'queda en el suelo');
  assert.ok(Math.abs(g.t - GRANADAS.humo.mecha) < 0.02);
});

test('el humo tapa la línea de vista mientras dura y la cegadora depende de la distancia, la orientación y las paredes', () => {
  const nube = crearNube({ id: 1, x: 0, y: 0, z: -5 });
  const a = [0, 1.6, 0], b = [0, 1.6, -10];
  assert.equal(ocultaHumo([nube], a, b), false, 'recién estalla todavía no tapa');
  for (let i = 0; i < 90; i++) pasoNube(nube, DT);
  assert.equal(ocultaHumo([nube], a, b), true);
  assert.equal(ocultaHumo([nube], [6, 1.6, 0], [6, 1.6, -10]), false, 'una línea que pasa lejos no se tapa');
  while (!pasoNube(nube, DT));
  assert.equal(ocultaHumo([nube], a, b), false, 'al disiparse deja de tapar');

  const mirando = crearEstadoJugador(0, 0, 0, 0), deEspaldas = crearEstadoJugador(0, 0, 0, Math.PI);
  const frente = cegueraDe(mirando, [0, 0.1, -5], abierto);
  assert.ok(frente > 0.9);
  assert.ok(cegueraDe(deEspaldas, [0, 0.1, -5], abierto) < frente / 3);
  assert.ok(cegueraDe(mirando, [0, 0.1, -25], abierto) < frente);
  const tapado = { cajas: [caja({ x: 0, z: -2.5, w: 4, d: 0.3, h: 3 })] };
  assert.equal(cegueraDe(mirando, [0, 0.1, -5], tapado), 0);
});

test('compra de granadas: una de cada tipo, se pierden al morir y se conservan al sobrevivir', () => {
  const cuenta = { dinero: 30, chaleco: false, granadas: sinGranadas() };
  assert.equal(comprar(cuenta, 'humo', 'previa', 0), null);
  assert.equal(comprar(cuenta, 'humo', 'previa', 0), 'ya_tiene');
  assert.equal(comprar(cuenta, 'cegadora', 'previa', 0), null);
  assert.equal(cuenta.dinero, 10);
  pagarRonda(cuenta, { gano: true, murio: false });
  assert.deepEqual(cuenta.granadas, { humo: 1, cegadora: 1 });
  pagarRonda(cuenta, { gano: false, murio: true });
  assert.deepEqual(cuenta.granadas, { humo: 0, cegadora: 0 });
});

test('en el duelo autoritativo se compra en la previa, se lanza en juego y el servidor avisa el humo y la ceguera', () => {
  const CAMPO = { apariciones: { A: { x: 0, z: 10, yaw: 0 }, B: { x: 0, z: -20, yaw: Math.PI } }, cajas: [] };
  const d = new Duelo({ mapa: CAMPO, semilla: 3 });
  d.agregar({ id: 'a' });
  d.agregar({ id: 'b' });
  const n = { a: 0, b: 0 };
  const correr = (seg, extra = {}) => {
    for (let i = 0; i < Math.round(seg * RED.hz); i++) {
      for (const j of d.jugadores) {
        const s = j.sim.estado;
        d.entrada(j.id, { yaw: s.yaw, pitch: s.pitch, vista: d.tick, ...(i === 0 ? extra[j.id] : null), n: ++n[j.id] });
      }
      d.paso();
    }
  };
  correr(0.1);
  assert.equal(d.fase, 'previa');
  d.jugador('a').dinero = 40;
  assert.equal(d.comprar('a', 'humo'), null);
  assert.equal(d.comprar('a', 'cegadora'), null);
  correr(0.2, { a: { preparar: 'humo', lanzar: 'humo' } });
  assert.equal(d.jugador('a').granadas.humo, 1, 'en la cuenta regresiva no se lanza');
  correr(RED.cuentaRegresiva);
  assert.equal(d.fase, 'jugando');
  d.tomarEventos();
  correr(GRANADAS.humo.mecha + 0.2, { a: { preparar: 'humo', lanzar: 'humo' } });
  let ev = d.tomarEventos();
  assert.ok(ev.some((e) => e.tipo === 'granada' && e.id === 'a'));
  assert.ok(ev.some((e) => e.tipo === 'humo'));
  assert.equal(d.nubes.length, 1);
  assert.equal(d.jugador('a').granadas.humo, 0);
  assert.equal(d.instantanea().nubes.length, 1);
  // La cegadora lanzada hacia B estalla frente a B, que la mira de frente.
  correr(GRANADAS.cegadora.mecha + 0.2, { a: { preparar: 'cegadora', lanzar: 'cegadora', pitch: 0.15 } });
  ev = d.tomarEventos();
  const ceg = ev.find((e) => e.tipo === 'cegadora');
  assert.ok(ceg, 'estalla la cegadora');
  assert.ok((ceg.cegados.b ?? 0) > 0.4, `B queda cegado (${ceg.cegados.b})`);
});

test('el contador compartido dura tres segundos, sin reiniciarse por pulsos, vuelo o falta de entradas', () => {
  const mapa = { apariciones: { A: { x: 0, z: 10, yaw: 0 }, B: { x: 0, z: -10, yaw: Math.PI } }, cajas: [] };
  for (const tipo of ['humo','cegadora']) for (const soltar of [null, 1, 66, 178]) {
    const d = new Duelo({ mapa });
    d.agregar({ id: 'a' }); d.agregar({ id: 'b' });
    for (let i = 0; i < 5 * RED.hz && d.fase !== 'jugando'; i++) d.paso();
    assert.equal(d.fase, 'jugando');
    d.jugador('a').granadas[tipo] = 1;
    d.entrada('a', { n: 1, lanzar: tipo });
    d.paso();
    assert.equal(d.granadas.length, 0, 'no se puede lanzar sin haber activado');
    d.tomarEventos();
    for (let i = 0; i < RED.hz * 3; i++) {
      if (i < 6 || i === soltar) d.entrada('a', { n: i + 2, preparar: tipo, lanzar: i === soltar ? tipo : undefined });
      d.paso();
      const eventos = d.tomarEventos();
      assert.equal(eventos.filter(e => e.tipo === 'granada').length, Number(i === soltar));
      assert.equal(eventos.some(e => e.tipo === tipo), i === RED.hz * 3 - 1, tipo + ' en paso ' + i);
      if (i === RED.hz && soltar === null) assert.ok(d.instantanea().jugadores[0].preparacion.t > 1);
    }
    assert.equal(d.jugador('a').granadas[tipo], 0);
    assert.equal(d.granadas.length, 0);
  }
});
