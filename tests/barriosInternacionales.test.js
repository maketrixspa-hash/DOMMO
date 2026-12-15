import { test } from 'node:test';
import assert from 'node:assert/strict';
import { barriosInternacionales } from '../shared/mapas/barriosInternacionales.js';
import { hayLineaDeVision } from '../shared/geometria.js';
import { buscarRuta, construirRejilla, centroDe } from '../shared/nav.js';
import { JUGADOR } from '../shared/constantes.js';
import { crearEstadoJugador, pasoFisico } from '../shared/fisica.js';

// Seguir los giros reales de cada calle, sin teletransportar al jugador.
function caminar(mapa, jugador, [x, z], nombre, altura = 0, hz = 60) {
  const distancia = () => Math.hypot(x - jugador.x, z - jugador.z);
  for (let paso = 0; paso < hz * 16 && distancia() > .14; paso++) {
    jugador.yaw = Math.atan2(jugador.x - x, jugador.z - z);
    pasoFisico(jugador, { adelante: 1 }, 1 / hz, mapa);
  }
  const error = nombre + ' a ' + [x,z] + ', terminó en ' + [jugador.x,jugador.y,jugador.z];
  assert.ok(distancia() <= .14, error);
  assert.ok(Math.abs(jugador.y - altura) < .001, error);
  for (let i = 0; i < hz / 3; i++) pasoFisico(jugador, {}, 1 / hz, mapa);
}

test('se recorren los trazados de calle y los dos recorridos interiores en ambas direcciones', () => {
  for (const mapa of barriosInternacionales) {
    for (const ruta of mapa.rutas) {
      for (const puntos of [ruta.puntos, [...ruta.puntos].reverse()]) {
        const [[x, z], ...resto] = puntos;
        const jugador = crearEstadoJugador(x, 0, z, 0);
        for (const p of resto) caminar(mapa, jugador, p, mapa.nombre + ' ' + ruta.nombre);
      }
    }
  }
});

test('cada casa de ITALY y DUBAI permite subir, recorrer el segundo nivel y volver sin saltar', () => {
  for (const mapa of barriosInternacionales.filter(m => ['napoles', 'dubai'].includes(m.id))) {
    assert.equal(mapa.nombre, mapa.id === 'napoles' ? 'ITALY' : 'DUBAI');
    for (const { id, x, z, w, escalera: a } of mapa.edificios) {
      for (const hz of [30, 60]) {
        const pie = [x + a.x - a.dx, z + a.z - a.dz];
        const salida = [x + a.x + (a.largo + .81) * a.dx, z + a.z + (a.largo + .81) * a.dz];
        const jugador = crearEstadoJugador(pie[0], 0, pie[1], 0);
        const descanso = a.dx ? [salida[0], z] : [x, salida[1]];
        const destino = a.terraza ? [x - a.dx * 5, z] : [x - Math.sign(x) * (w / 2 + .83), z];
        for (const punto of [salida, descanso, [x, z], destino, [x, z], descanso, salida]) {
          caminar(mapa, jugador, punto, id, a.altura, hz);
        }
        caminar(mapa, jugador, pie, id, 0, hz);
      }
    }
  }
});

test('los cuatro accesos de cada casa permiten cruzar la planta baja en ambos sentidos', () => {
  for (const mapa of barriosInternacionales) {
    assert.ok(!mapa.cajas.some(b => b.puerta));
    for (const { id, x, z, w, d } of mapa.edificios) {
      for (const lateral of [false, true]) {
        const recorrido = (lateral ? w : d) / 2 + .75;
        for (const signo of [-1, 1]) {
          const jugador = crearEstadoJugador(
            lateral ? x + signo * recorrido : x, 0, lateral ? z : z + signo * recorrido,
            (lateral ? Math.PI / 2 : 0) + (signo < 0 ? Math.PI : 0),
          );
          const avance = () => signo * (lateral ? jugador.x - x : jugador.z - z);
          for (let paso = 0; paso < 600 && avance() > -recorrido; paso++) {
            pasoFisico(jugador, { adelante: 1 }, 1 / 60, mapa);
          }
          assert.ok(avance() <= -recorrido, `${id} · eje ${lateral ? 'x' : 'z'} · sentido ${signo}`);
          assert.equal(jugador.y, 0);
        }
      }
    }
  }
});

test('cada barrio tiene distribución propia, coberturas y una alternativa al cruce central', () => {
  assert.equal(new Set(barriosInternacionales.map(m => m.edificios.length)).size, 4);
  for (const mapa of barriosInternacionales) {
    const { A, B } = mapa.apariciones;
    const ojo = p => [p.x, JUGADOR.ojosDePie, p.z];
    assert.equal(hayLineaDeVision(mapa.cajas, ojo(A), ojo(B)), false, mapa.nombre);
    const refugios = mapa.cajas.filter(b => b.id.startsWith('refugio_') && b.colision && b.opaca);
    assert.ok(refugios.some(b => b.y0 === 0 && b.y1 >= JUGADOR.alturaDePie));
    assert.ok(refugios.some(b => b.y0 === 0 && b.y1 >= JUGADOR.ojosAgachado && b.y1 < JUGADOR.ojosDePie));
    assert.ok(mapa.cajas.every(b => b.hw > 0 && b.hd > 0 && b.y1 > b.y0));
    assert.equal(new Set(mapa.cajas.map(b => b.id)).size, mapa.cajas.length);

    const r = construirRejilla(mapa, .4);
    const ruta = () => buscarRuta(r, A.x, A.z, B.x, B.z);
    assert.ok(ruta(), mapa.nombre);
    const centro = mapa.zonaDesempate;
    for (let i = 0; i < r.libre.length; i++) {
      const [x, , z] = centroDe(r, i);
      if (Math.hypot(x - centro.x, z - centro.z) < 4.5) r.libre[i] = 0;
    }
    assert.ok(ruta(), mapa.nombre + ' debe poder rodearse por los costados');
  }
});
