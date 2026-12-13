import test from 'node:test';
import assert from 'node:assert/strict';
import { JUGADOR, CUCHILLO } from '../shared/constantes.js';
import { caja, hayLineaDeVision, huellaToca } from '../shared/geometria.js';
import { crearEstadoJugador, pasoFisico, puntoOjos } from '../shared/fisica.js';
import { resolverAtaque } from '../shared/impactos.js';
import { crearJugadorSim, pasoSim } from '../shared/jugador.js';
import { arenasNuevas } from '../shared/mapas/arenas.js';
import { MAPAS } from '../shared/mapas/index.js';
import { celdaDe } from '../shared/nav.js';
import { analizarMapa } from '../tools/analizar-mapas.js';

for (const mapa of arenasNuevas) test(`${mapa.nombre}: apariciones protegidas, colisiones simétricas y tres rutas`, () => {
  assert.equal(MAPAS[mapa.id], mapa);
  assert.equal(mapa.habilitado, true);
  assert.equal(new Set(mapa.cajas.map((b) => b.id)).size, mapa.cajas.length);
  const { rejilla, rutas, sim, visApar } = analizarMapa(mapa);
  assert.equal(visApar.visibles, 0);
  assert.equal(sim.conGemela, sim.total);
  assert.equal(rutas.length, 3);
  for (const r of rutas) {
    assert.equal(rejilla.libre[celdaDe(rejilla, ...r.paso)], 1, r.nombre);
    assert.ok(r.desdeA && r.desdeB, r.nombre);
    assert.ok(Math.abs(r.desdeA.largo - r.desdeB.largo) < .4, r.nombre);
  }
  const cercanas = Object.values(mapa.apariciones).map((p) => [p.x, JUGADOR.ojosDePie, p.z - Math.sign(p.z) * 2]);
  assert.equal(hayLineaDeVision(mapa.cajas, ...cercanas), false);
  for (const [x, , z] of cercanas) assert.ok(!mapa.cajas.some((b) => b.y0 < 1.8 && huellaToca(b, x, z, JUGADOR.radio)));
});

test('la madera reduce el daño con cada capa; tres capas, hormigón y el cuchillo bloquean el ataque', () => {
  const jugador = { id: 'r', vivo: true, estado: crearEstadoJugador(0, 0, -4) };
  const pared = (z, material = 'madera') => caja({ id: `cierre_${z}`, x: 0, z, w: 2, d: .2, h: 2, material });
  const ataque = (cajas) => resolverAtaque({ cajas }, [jugador], 'a', [0, 1.21, 0], [0, 0, -1], 'm4a1');
  assert.equal(ataque([]).dano, 34);
  assert.equal(ataque([pared(-1)]).dano, 20);
  const dos = ataque([pared(-2), pared(-1)]);
  assert.equal(dos.dano, 11);
  assert.deepEqual(dos.atravesadas.map((i) => i.caja), ['cierre_-1', 'cierre_-2']);
  assert.equal(ataque([pared(-1, 'hormigon'), pared(-2)]).tipo, 'mundo');
  assert.equal(ataque([pared(-1), pared(-3), pared(-2)]).caja, 'cierre_-3');
  assert.equal(ataque([pared(-5)]).dano, 34);
  jugador.estado.z = -1.4;
  assert.equal(resolverAtaque({ cajas: [pared(-.8)] }, [jugador], 'a', [0, 1.21, 0], [0, 0, -1], 'cuchillo').tipo, 'mundo');
});

test('arrastrarse baja la vista y las zonas de impacto, impide saltar y requiere espacio para levantarse', () => {
  const mundo = { cajas: [] };
  const s = crearEstadoJugador(0, 0, 0);
  for (let i = 0; i < 60; i++) pasoFisico(s, { adelante: 1, arrastrarse: true, saltar: true }, 1 / 60, mundo);
  assert.equal(s.tendido, true);
  assert.equal(s.y, 0);
  assert.equal(puntoOjos(s)[1], JUGADOR.ojosTendido);
  assert.equal(Math.abs(s.vz), JUGADOR.velocidadTendido);
  const rival = { id: 'r', vivo: true, estado: s };
  assert.equal(resolverAtaque(mundo, [rival], 'a', [0, 1.21, -4], [0, 0, 1], 'm4a1'), null);
  assert.equal(resolverAtaque(mundo, [rival], 'a', [0, .43, -4], [0, 0, 1], 'm4a1').zona, 'cabeza');
  mundo.cajas.push(caja({ x: 0, z: s.z, w: 2, d: 2, h: 1.5, y0: .68 }));
  pasoFisico(s, {}, 1 / 60, mundo);
  assert.equal(s.tendido, true);
  pasoFisico(s, {}, 1 / 60, { cajas: [] });
  assert.equal(s.tendido, false);
});

test('al alternar el cuchillo sube 7 % la velocidad de caminar y vuelve al equipar el arma', () => {
  const j = crearJugadorSim(0, 0, 0, 0, 'm4a1');
  const mundo = { cajas: [] };
  const avanzar = (ent) => { for (let i = 0; i < 60; i++) pasoSim(j, { adelante: 1, caminar: true, ...ent }, 1 / 60, mundo); };
  avanzar();
  assert.equal(Math.abs(j.estado.vz), JUGADOR.velocidadCaminar);
  pasoSim(j, { cambiarArma: true }, 1 / 60, mundo);
  avanzar();
  assert.equal(Math.abs(j.estado.vz), JUGADOR.velocidadCaminar * CUCHILLO.factorMovimiento);
  avanzar({ arrastrarse: true });
  assert.equal(Math.abs(j.estado.vz), JUGADOR.velocidadTendido);
  pasoSim(j, { cambiarArma: true }, 1 / 60, mundo);
  avanzar();
  assert.equal(Math.abs(j.estado.vz), JUGADOR.velocidadCaminar);
});

test('cuchillo: clic izquierdo corta rápido por 10 y clic derecho da un gancho de 50 (uno por clic)', () => {
  const rival = { id: 'r', vivo: true, estado: crearEstadoJugador(0, 0, -1.2) };
  const golpe = (tipo) => resolverAtaque({ cajas: [] }, [rival], 'a', [0, 1.21, 0], [0, 0, -1], 'cuchillo', tipo);
  assert.equal(golpe('rapido').dano, 10);
  assert.equal(golpe('gancho').dano, 50);
  assert.equal(golpe().dano, 10);

  const j = crearJugadorSim(0, 0, 0, 0, 'm4a1');
  const mundo = { cajas: [] };
  pasoSim(j, { cambiarArma: true }, 1 / 60, mundo);
  const golpes = (ent, cuadros) => {
    const hechos = [];
    for (let i = 0; i < cuadros; i++) {
      const r = pasoSim(j, ent, 1 / 60, mundo);
      if (r.inicioGolpe) hechos.push(`lanza ${r.inicioGolpe} @${i}`);
      if (r.disparo) hechos.push(r.disparo.golpe === 'gancho' ? `gancho @${i}` : r.disparo.golpe);
    }
    return hechos;
  };
  golpes({}, 30); // termina el cambio de arma
  // Mantener el izquierdo repite cortes rápidos cada 0,32 s y nunca hace zoom.
  const rapidos = golpes({ disparar: true }, 70);
  assert.deepEqual(rapidos, ['rapido', 'rapido', 'rapido', 'rapido']);
  golpes({}, 30);
  // Mantener el derecho da un solo gancho; su daño llega 0,3 s después (cuando la animación llega al frente).
  assert.deepEqual(golpes({ apuntar: true }, 120), ['lanza gancho @0', 'gancho @18']);
  golpes({}, 2);
  // Hay que soltar para el siguiente; aunque se suelte el botón, el gancho lanzado igual golpea.
  assert.deepEqual(golpes({ apuntar: true }, 1), ['lanza gancho @0']);
  assert.deepEqual(golpes({}, 30), ['gancho @17']);
  // Guardar el cuchillo a mitad del gancho lo cancela: no hay daño.
  golpes({}, 60);
  assert.deepEqual(golpes({ apuntar: true }, 1), ['lanza gancho @0']);
  pasoSim(j, { cambiarArma: true }, 1 / 60, mundo);
  assert.deepEqual(golpes({}, 30), []);
  pasoSim(j, { cambiarArma: true }, 1 / 60, mundo);
  golpes({}, 30);
  assert.equal(pasoSim(j, { apuntar: true }, 1 / 60, mundo).apuntando, false);
});
