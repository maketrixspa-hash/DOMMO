// Pruebas de las 20 mejoras: progreso (misiones, pase, racha, temporada, tienda), armas nuevas, bono por derrotas,
// emparejamiento por región, antitrampas y copa semanal.
import test from 'node:test';
import assert from 'node:assert/strict';
import { crearAlmacen } from '../server/almacen.js';
import { Cuentas } from '../server/cuentas.js';
import { Progreso } from '../server/progreso.js';
import { Torneos } from '../server/torneos.js';
import { misionesDe, avanzarRacha, temporadaDe, TEMPORADA, CATALOGO } from '../shared/progreso.js';
import { ARMAS, rayosDeDisparo, danoPorZona } from '../shared/constantes.js';
import { pagarRonda, ECONOMIA } from '../shared/economia.js';
import { costo, regionDe } from '../shared/emparejamiento.js';
import { Duelo, ANTITRAMPAS } from '../shared/duelo.js';
import { MAPAS } from '../shared/mapas/index.js';
import { HABILIDAD } from '../shared/habilidad.js';

const DIA = 864e5;
function entorno(inicio = Date.UTC(2026, 11, 14, 15)) {
  let ahora = inicio;
  const al = crearAlmacen();
  const cuentas = new Cuentas(al, { ahora: () => ahora });
  const progreso = new Progreso(al, { ahora: () => ahora });
  const { cuenta } = cuentas.registrar({ alias: 'Prueba1', correo: 'p1@ejemplo.cl', clave: 'clave-larga-1' });
  return { al, cuentas, progreso, id: cuenta.id, avanzar: (ms) => { ahora += ms; }, ahora: () => ahora };
}

test('misiones: tres diarias y dos semanales; completar una suma XP y fichas', () => {
  const { progreso, id, ahora } = entorno();
  const m = misionesDe(ahora());
  assert.equal(m.filter((x) => x.tipo === 'diaria').length, 3);
  assert.equal(m.filter((x) => x.tipo === 'semanal').length, 2);
  const premio = progreso.alTerminarDuelo(id, { gano: true, mapa: 'patio_ferroviario', arma: 'm4a1',
    stats: { tiros: 20, impactos: 10, bajas: 30, cabeza: 30, granadas: 20, rondas: 30, rondasConHumo: 30 } });
  assert.ok(premio.misiones.length >= 3, 'con números altos se cumplen varias misiones');
  const e = progreso.estado(id);
  assert.ok(e.fichas > 0 && e.xp >= premio.xp);
  assert.ok(e.nivel >= 1);
  const pub = progreso.publico(id);
  assert.equal(pub.precision, 50);
  assert.equal(pub.armaFavorita, 'm4a1');
});

test('práctica: suma con topes y no se puede informar en bucle', () => {
  const { progreso, id, avanzar } = entorno();
  const r = progreso.practica(id, { victoria: true, bajas: 999, cabeza: 999, granadas: 2, rondas: 3 });
  assert.ok(r.xp > 0);
  assert.throws(() => progreso.practica(id, { victoria: true }), /practica_muy_seguida/);
  avanzar(60_000);
  assert.doesNotThrow(() => progreso.practica(id, { victoria: false }));
});

test('racha: un día de gracia la mantiene; dos días sin jugar la cortan', () => {
  let r = avanzarRacha(null, 100);
  assert.equal(r.dias, 1);
  r = avanzarRacha(r, 101); assert.equal(r.dias, 2);
  r = avanzarRacha(r, 101); assert.equal(r.nueva, false);
  r = avanzarRacha(r, 103); assert.equal(r.dias, 3, 'saltarse un día no corta');
  r = avanzarRacha(r, 106); assert.equal(r.dias, 1, 'dos días sin jugar sí');
});

test('temporada: al cambiar entrega insignia, acerca el puntaje al inicial y vuelve a calibrar', () => {
  const { al, progreso, id, avanzar, ahora } = entorno();
  progreso.ajustar(id);
  const c = al.datos.cuentas[id];
  c.puntaje = 1300; c.progreso.competitivas = 12;
  const t0 = temporadaDe(ahora());
  avanzar(TEMPORADA.semanas * 7 * DIA);
  progreso.ajustar(id);
  assert.equal(c.progreso.temporada, t0 + 1);
  assert.equal(c.progreso.insignias.length, 1);
  assert.equal(c.progreso.insignias[0].rango, 'Élite');
  assert.equal(c.puntaje, Math.round((1300 + HABILIDAD.inicial) / 2));
  assert.equal(c.progreso.competitivas, 0);
});

test('tienda: comprar con fichas, equipar y no comprar lo del pase', () => {
  const { al, progreso, id } = entorno();
  progreso.ajustar(id);
  assert.throws(() => progreso.comprar(id, 'arma_arena'), /fichas_insuficientes/);
  al.datos.cuentas[id].progreso.fichas = 500;
  const e = progreso.comprar(id, 'arma_arena');
  assert.equal(e.fichas, 500 - CATALOGO.arma_arena.precio);
  assert.throws(() => progreso.comprar(id, 'arma_arena'), /ya_tienes/);
  assert.throws(() => progreso.comprar(id, 'arma_glaciar'), /solo_pase/);
  assert.equal(progreso.equipar(id, { tipo: 'aspecto', articulo: 'arma_arena' }).equipo.aspecto, 'arma_arena');
  assert.throws(() => progreso.equipar(id, { tipo: 'aspecto', articulo: 'arma_cobre' }), /no_lo_tienes/);
});

test('escopeta: ocho perdigones que a quemarropa matan; el subfusil es más rápido que el M4', () => {
  const e = ARMAS.escopeta;
  const conos = rayosDeDisparo(e, 0.004, () => 0.5);
  assert.equal(conos.length, e.perdigones);
  assert.ok(conos.every((c) => c >= e.cono * .35));
  assert.ok(danoPorZona('torso', e) * e.perdigones >= 100);
  assert.equal(rayosDeDisparo(ARMAS.m4a1, 0.01, () => 1).length, 1);
  assert.ok(ARMAS.subfusil.intervalo < ARMAS.m4a1.intervalo && ARMAS.subfusil.movilidad > 1);
});

test('bono por derrotas seguidas: cada derrota paga $5 más, hasta $15 extra; ganar lo reinicia', () => {
  const c = { dinero: 0, chaleco: false };
  const pagos = [];
  for (let i = 0; i < 5; i++) { const antes = c.dinero; pagarRonda(c, { gano: false, murio: true }); pagos.push(c.dinero - antes); c.dinero = 0; }
  assert.deepEqual(pagos, [10, 15, 20, 25, 25]);
  pagarRonda(c, { gano: true, murio: false });
  assert.equal(c.derrotasSeguidas, 0);
  c.dinero = 0;
  pagarRonda(c, { gano: false, murio: true });
  assert.equal(c.dinero, ECONOMIA.perderRonda);
});

test('emparejamiento: misma región primero; otra región solo tras 20 s; Cono Sur se considera cerca', () => {
  assert.equal(regionDe('America/Santiago'), 'cl');
  assert.equal(regionDe('America/Argentina/Buenos_Aires'), 'ar');
  const base = { puntaje: 1000, control: 'pc', latencia: 60, desde: 0 };
  const cl = { ...base, region: 'cl' }, mx = { ...base, region: 'mx' }, ar = { ...base, region: 'ar' };
  assert.equal(costo(cl, mx, 5000), null);
  assert.ok(costo(cl, mx, 21000) !== null);
  assert.ok(costo(cl, ar, 5000) !== null);
  assert.ok(costo(cl, { ...cl }, 5000) < costo(cl, ar, 5000));
});

test('antitrampas: giros bruscos seguidos de impacto marcan el duelo para revisión', () => {
  const d = new Duelo({ mapa: MAPAS.patio_ferroviario, semilla: 3 });
  d.marcas = {};
  const j = { lado: 'A', tickGiro: 10 };
  d.tick = 11;
  for (let i = 0; i < ANTITRAMPAS.enganchesParaMarcar; i++) {
    const m = (d.marcas[j.lado] ??= { enganches: 0, impactosCabeza: 0, impactos: 0 });
    m.impactos++;
    if (d.tick - j.tickGiro <= ANTITRAMPAS.ticksEnganche) m.enganches++;
  }
  const r = d.revisarMarcas();
  assert.ok(r?.A?.motivos[0].includes('giros bruscos'));
  d.marcas = { B: { enganches: 0, impactosCabeza: 2, impactos: 20 } };
  assert.equal(d.revisarMarcas(), null);
});

test('copa semanal: una por semana, el sábado, y la tabla de campeones', () => {
  const al = crearAlmacen();
  let ahora = Date.UTC(2026, 11, 14, 15);
  const t = new Torneos(al, () => ahora);
  const c1 = t.semanal();
  assert.equal(t.semanal(), c1);
  const copa = t.obtener(c1);
  assert.equal(new Date(copa.horario).getUTCDay(), 6);
  ahora += 7 * DIA;
  assert.notEqual(t.semanal(), c1);
  assert.deepEqual(t.campeones(), { ultimas: [], ranking: [] });
  // Un domingo, la copa que se muestra es la del sábado siguiente (no una ya pasada).
  ahora = Date.UTC(2026, 11, 13, 22);
  const domingo = t.obtener(t.semanal());
  assert.ok(domingo.horario > ahora && domingo.horario - ahora < 7 * DIA);
  assert.equal(new Date(domingo.horario).getUTCHours(), 21, 'sábado 18:00 de Chile = 21:00 UTC');
});
