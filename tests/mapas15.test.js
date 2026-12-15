// Mejoras de mapas: vidrio y madera que se rompen, puertas corredizas, zonas ruidosas, rotación competitiva,
// hora del día y editor de mapas (codificación y validación).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Duelo, RED } from '../shared/duelo.js';
import { caja } from '../shared/geometria.js';
import { crearEstadoJugador, pasoFisico } from '../shared/fisica.js';
import { MAPAS, rotacionCompetitiva, armaDelMapa } from '../shared/mapas/index.js';
import { mapaDelEditor } from '../shared/mapas/arenas.js';
import { zonaRuidosa } from '../shared/mapas/construir.js';
import { clonarMundo, danarCajas, alternarPuerta, estadoDinamicos, aplicarEstadoDinamicos, reiniciarDinamicos } from '../shared/dinamicos.js';
import { codificarMapa, decodificarMapa, validarMapa } from '../client/src/editor.js';
import { horaDeCodigo } from '../client/src/render/ambiente.js';

const corre = (mundo, x, z, yaw, n = 120) => {
  const s = crearEstadoJugador(x, 0, z);
  s.yaw = yaw;
  for (let i = 0; i < n; i++) pasoFisico(s, { adelante: 1 }, 1 / 60, mundo);
  return s;
};

test('la vitrina se rompe con dos balas, deja pasar y el mapa original no cambia', () => {
  const m = clonarMundo(MAPAS.muelle_de_vidrio);
  assert.deepEqual(danarCajas(m, [-6.5, 1.5, 10], [0, 0, -1], 30, 34), []);
  assert.deepEqual(danarCajas(m, [-6.5, 1.5, 10], [0, 0, -1], 30, 34), ['vitrina']);
  assert.ok(corre(m, -6.5, 9, 0).z < 6, 'se cruza por donde estaba el vidrio');
  assert.equal(MAPAS.muelle_de_vidrio.cajas.find((b) => b.id === 'vitrina').colision, true);
  reiniciarDinamicos(m);
  assert.equal(m.cajas.find((b) => b.id === 'vitrina').colision, true);
});

test('las cajas de madera aguantan varios tiros antes de romperse', () => {
  const m = clonarMundo(MAPAS.muelle_de_vidrio);
  const rotas = [];
  for (let i = 0; i < 5; i++) rotas.push(...danarCajas(m, [4, .8, 17], [0, 0, -1], 1.5, 34));
  assert.deepEqual(rotas, []);
  for (let i = 0; i < 2; i++) rotas.push(...danarCajas(m, [4, .8, 17], [0, 0, -1], 1.5, 34));
  assert.deepEqual(rotas, ['cajas_pesca']);
});

test('el portón corredizo se abre, deja pasar y no se cierra encima de alguien', () => {
  const m = clonarMundo(MAPAS.torre_de_agua);
  assert.ok(corre(m, 11.6, 6, 0).z > 2.7, 'cerrado bloquea');
  assert.deepEqual(alternarPuerta(m, { x: 11.6, z: 3.6 }), { id: 'porton_callejon', abierta: true });
  assert.ok(corre(m, 11.6, 6, 0).z < 0, 'abierto deja pasar');
  assert.equal(alternarPuerta(m, { x: 11.6, z: 3.6 }, [{ x: 11.6, z: 2.5 }]), null);
  // Su gemela del otro lado es independiente.
  assert.equal(m.cajas.find((b) => b.id === 'porton_callejon_b').abierta, false);
});

test('el estado de puertas y piezas rotas se sincroniza entre servidor y cliente', () => {
  const servidor = clonarMundo(MAPAS.muelle_de_vidrio), cliente = clonarMundo(MAPAS.muelle_de_vidrio);
  for (let i = 0; i < 2; i++) danarCajas(servidor, [-6.5, 1.5, 10], [0, 0, -1], 30, 34);
  const cambios = aplicarEstadoDinamicos(cliente, estadoDinamicos(servidor));
  assert.deepEqual(cambios, [{ id: 'vitrina', rota: true }]);
  assert.deepEqual(aplicarEstadoDinamicos(cliente, estadoDinamicos(servidor)), [], 'sin cambios repetidos');
});

test('en línea: usar abre la puerta y disparar rompe el vidrio, con eventos y estado en la instantánea', () => {
  const vidrio = caja({ id: 'vidrio', x: 0, z: 0, w: 4, d: .16, h: 2.6, opaca: false, material: 'vidrio', vida: 45 });
  const puerta = caja({ id: 'puerta', x: 6, z: 9, w: 3, d: .2, h: 2.5, material: 'madera', puerta: true });
  const mapa = { apariciones: { A: { x: 0, z: 10, yaw: 0 }, B: { x: 0, z: -10, yaw: Math.PI } }, cajas: [vidrio, puerta] };
  const d = new Duelo({ mapa, semilla: 3 });
  d.agregar({ id: 'a' });
  d.agregar({ id: 'b' });
  let n = 0;
  const paso = (ent = {}) => { for (const j of d.jugadores) d.entrada(j.id, { yaw: j.sim.estado.yaw, pitch: 0, vista: d.tick, ...(j.id === 'a' ? ent : {}), n: ++n }); d.paso(); };
  for (let i = 0; i < Math.round((RED.cuentaRegresiva + .1) * RED.hz); i++) paso();
  assert.equal(d.fase, 'jugando');
  d.jugador('a').sim.estado.x = 6;
  d.jugador('a').sim.estado.z = 10;
  paso({ usar: true });
  assert.ok(d.tomarEventos().some((e) => e.tipo === 'puerta' && e.abierta));
  assert.deepEqual(d.instantanea().dinamicos.abiertas, ['puerta']);
  d.jugador('a').sim.estado.x = 1;
  for (let i = 0; i < 40 && !d.instantanea().dinamicos.rotas.length; i++) paso({ disparar: true, yaw: 0, pitch: 0 });
  assert.deepEqual(d.instantanea().dinamicos.rotas, ['vidrio']);
  assert.equal(mapa.cajas[0].colision, true, 'el mapa compartido no se toca');
});

test('zonas ruidosas reflejadas y piezas nuevas sin romper la simetría', () => {
  assert.equal(zonaRuidosa(MAPAS.torre_de_agua, -13.65, 3), 'chapa');
  assert.equal(zonaRuidosa(MAPAS.torre_de_agua, 13.65, -3), 'chapa');
  assert.equal(zonaRuidosa(MAPAS.calle_volcada, 13.6, -4), 'grava');
  assert.equal(zonaRuidosa(MAPAS.calle_volcada, 0, 0), null);
});

test('rotación competitiva: cada semana descansa un mapa distinto y vuelven todos', () => {
  const total = Object.values(MAPAS).filter((m) => m.habilitado && !m.prototipo && !m.soloArma).length;
  const vistos = new Set();
  for (let s = 0; s < total; s++) {
    const { descansa, activos } = rotacionCompetitiva(s);
    assert.equal(activos.length, total - 1);
    assert.ok(!activos.includes(descansa));
    vistos.add(descansa);
  }
  assert.equal(vistos.size, total);
});

test('la hora del día sale igual para los dos jugadores de una sala', () => {
  assert.equal(horaDeCodigo('ABCD'), horaDeCodigo('ABCD'));
  const horas = new Set(Array.from({ length: 60 }, (_, i) => horaDeCodigo(`S${i}`)));
  assert.deepEqual([...horas].sort(), ['atardecer', 'dia', 'noche']);
});

test('editor: el enlace guarda el mapa y la validación exige bases protegidas y rutas libres', () => {
  const def = { nombre: 'Prueba ñ', tamano: 'chico', piezas: [{ tipo: 'muro', x: 0, z: 6, w: 8, d: .4, rot: 0 }, { tipo: 'vidrio', x: -6, z: 3, w: 3, d: .16, rot: 0 }] };
  const vuelta = decodificarMapa(codificarMapa(def));
  assert.equal(vuelta.nombre, 'Prueba ñ');
  assert.equal(vuelta.piezas.length, 2);
  assert.equal(decodificarMapa('%%%'), null);
  const vacio = validarMapa(mapaDelEditor({ piezas: [] }));
  assert.equal(vacio.ok, false);
  assert.equal(vacio.controles[0][0], false, 'sin nada al medio las bases se ven');
  const bueno = validarMapa(mapaDelEditor(vuelta));
  assert.equal(bueno.controles[0][0], true);
  assert.equal(bueno.ok, true, bueno.controles.filter((c) => !c[0]).map((c) => c[2]).join(' '));
  const tapado = validarMapa(mapaDelEditor({ piezas: [{ tipo: 'muro', x: 0, z: 0, w: 30, d: .6 }] }));
  assert.equal(tapado.controles[1][0], false, 'un muro de lado a lado corta las rutas');
});

test('mapas de francotirador: largos, solo en la fila de francotirador y fuera de las demás', () => {
  const largos = Object.values(MAPAS).filter((m) => m.soloArma === 'sniper');
  assert.deepEqual(largos.map((m) => m.id).sort(), ['costa_larga', 'valle_del_glaciar']);
  for (const m of largos) {
    const distancia = Math.abs(m.apariciones.A.z - m.apariciones.B.z);
    assert.ok(distancia >= 100, `${m.nombre}: ${distancia} m entre bases`);
    assert.ok(m.cajas.length > 10, 'tiene coberturas para avanzar');
  }
  for (let s = 0; s < 12; s++) {
    assert.deepEqual(rotacionCompetitiva(s, 'sniper').activos.sort(), ['costa_larga', 'valle_del_glaciar']);
    for (const arma of [null, 'm4a1', 'escopeta']) assert.ok(rotacionCompetitiva(s, arma).activos.every((id) => !MAPAS[id].soloArma));
  }
  assert.equal(armaDelMapa(MAPAS.valle_del_glaciar, 'm4a1'), 'sniper');
  assert.equal(armaDelMapa(MAPAS.mall, 'm4a1'), 'm4a1');
});
