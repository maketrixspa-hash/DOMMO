import test from 'node:test';
import assert from 'node:assert/strict';
import { ligaActual, ritmoDeMapas } from '../server/competicion.js';
import { crearAlmacen } from '../server/almacen.js';
import { Torneos } from '../server/torneos.js';

test('la liga solo agrega duelos de la temporada, arma y control de cada jugador', () => {
  const ahora = Date.UTC(2027, 1, 10);
  const partida = { competitivo: true, arma: 'm4a1', fin: ahora, lados: { A: 'a', B: 'b' }, controles: { A: 'pc', B: 'tactil' }, resultado: { tipo: 'victoria', ganadorLado: 'A' } };
  const datos = { cuentas: { a: { alias: 'Vega' }, b: { alias: 'Risco' } }, duelos: { a: partida, b: { ...partida, arma: 'ak47' }, c: { ...partida, fin: Date.UTC(2026, 11, 31) } } };
  assert.deepEqual(ligaActual(datos, 'm4a1', 'pc', ahora).tabla, [{ alias: 'Vega', puntos: 3, ganados: 1, jugados: 1 }]);
  assert.equal(ligaActual(datos, 'm4a1', 'tactil', ahora).tabla[0].puntos, 0);
});

test('el ritmo cuenta contactos, rutas y victorias por lado sin devolver identidades', () => {
  const [patio] = ritmoDeMapas({ a: { mapa: 'patio_ferroviario', resumen: { rondas: [
    { ganador: 'B', primerDanoMs: 900, encuentro: { lado: 'A', origen: 'Andén', destino: 'Patio' } },
    { ganador: 'empate', primerDanoMs: null },
  ] } } });
  assert.deepEqual([patio.rondas, patio.sinContacto, patio.medianaPrimerDanoMs, patio.primeros.A, patio.victorias.B], [2, 1, 900, 1, 1]);
  assert.deepEqual(patio.rutas, [['Andén → Patio', 1]]);
});

test('una copa programada valida el horario, la presencia y el avance por ausencia', () => {
  const al = crearAlmacen();
  let reloj = Date.UTC(2027, 0, 4, 19);
  const inicio = reloj + 60000, torneos = new Torneos(al, () => reloj);
  for (let i = 0; i < 8; i++) al.datos.cuentas[`c${i}`] = { alias: `Jugador ${i}` };
  const { codigo } = torneos.crear('c0', { nombre: 'Copa Arena', arma: 'm4a1', mapa: 'patio_ferroviario', horario: inicio });
  for (let i = 1; i < 8; i++) torneos.inscribir(codigo, `c${i}`);
  assert.throws(() => torneos.confirmar(codigo, 0, 'c0'), /torneo_presencia/);
  reloj = inicio;
  torneos.confirmar(codigo, 0, 'c0');
  torneos.confirmar(codigo, 1, 'c2');
  torneos.confirmar(codigo, 1, 'c3');
  assert.equal(torneos.preparar(codigo, 1, 'c2').arma, 'm4a1');
  assert.throws(() => torneos.preparar(codigo, 0, 'c0'), /torneo_presencia/);
  assert.throws(() => torneos.ausencia(codigo, 0, 'c0'), /torneo_ausencia/);
  reloj += 16 * 60000;
  assert.equal(torneos.ausencia(codigo, 0, 'c0').cruces[0].por, 'ausencia');
  torneos.avanzar({ codigo, numero: 1 }, 'c2');
  assert.equal(torneos.detalle(codigo, 'c0').cruces[4].confirmar, true);
});
