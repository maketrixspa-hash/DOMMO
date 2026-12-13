// Etapa 5: minijuegos con el mismo desafío para ambos y validación del servidor repitiendo el registro.
import test from 'node:test';
import assert from 'node:assert/strict';
import { patioFerroviario as mapa } from '../shared/mapas/patioFerroviario.js';
import {
  dianasDe, validarPunteria, ticksPunteria, ojoTirador, miraRegistro, PUNTERIA,
  RECORRIDO, nuevoCorredor, pasoRecorrido, entradaRecorrido, validarRecorrido, mejorResultado,
} from '../shared/minijuegos.js';

// ------------------------------------------------------------------ puntería
// Tirador automático: gira con velocidad humana hacia la diana activa y dispara cuando está alineado.
function jugarPunteria(semilla, { error = 0, giro = 0.12 } = {}) {
  const dianas = dianasDe(semilla, mapa), o = ojoTirador();
  let yaw = PUNTERIA.tirador.yaw, pitch = 0, ultimo = -99;
  const mira = [], disparos = [];
  for (let k = 0; k < ticksPunteria(); k++) {
    const c = dianas.find((x) => k >= x.t0 && k < x.t1 && !x.hecha);
    if (c) {
      const dx = c.x - o[0], dy = c.y - o[1], dz = c.z - o[2];
      const objYaw = Math.atan2(-dx, -dz) + error, objPitch = Math.atan2(dy, Math.hypot(dx, dz));
      const paso = (a, b) => a + Math.max(-giro, Math.min(giro, b - a));
      yaw = paso(yaw, objYaw); pitch = paso(pitch, objPitch);
      mira.push(miraRegistro(yaw, pitch));
      if (Math.abs(yaw - objYaw) < 1e-3 && Math.abs(pitch - objPitch) < 1e-3 && k - ultimo >= PUNTERIA.cadenciaMin) { disparos.push(k); ultimo = k; c.hecha = true; }
    } else mira.push(miraRegistro(yaw, pitch));
  }
  return { mira, disparos };
}

test('puntería: la misma semilla da las mismas 30 dianas, todas visibles desde el tirador', () => {
  const a = dianasDe(12345, mapa), b = dianasDe(12345, mapa), c = dianasDe(999, mapa);
  assert.equal(a.length, 30);
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, c);
  for (const d of a) assert.ok(d.z < PUNTERIA.tirador.z - 6);
});

test('puntería: el servidor recalcula el puntaje del registro; mejor puntería, más puntos', () => {
  const bueno = validarPunteria(777, mapa, jugarPunteria(777));
  assert.equal(bueno.valido, true);
  assert.ok(bueno.aciertos >= 27, `aciertos ${bueno.aciertos}`);
  assert.ok(bueno.puntaje > 27 * 150, `puntaje ${bueno.puntaje}`);
  assert.equal(bueno.completo, true);
  assert.ok(bueno.medianaDianaMs >= 0 && bueno.medianaDianaMs < 300);
  assert.ok(bueno.centralidad >= 95);
  const malo = validarPunteria(777, mapa, jugarPunteria(777, { error: 0.2 }));
  assert.equal(malo.aciertos, 0);
  assert.equal(malo.puntaje, 0);
  assert.equal(malo.medianaDianaMs, null);
});

test('puntería: rechaza mira imposible (sin giro humano) y ráfagas más rápidas que la cadencia', () => {
  const r = jugarPunteria(5, { giro: 3 });
  assert.equal(validarPunteria(5, mapa, r).motivo, 'giro_imposible');
  const j = jugarPunteria(5);
  assert.equal(validarPunteria(5, mapa, { mira: j.mira, disparos: [10, 12] }).motivo, 'cadencia');
  assert.equal(validarPunteria(5, mapa, { mira: 'x', disparos: [] }).motivo, 'formato');
});

// ------------------------------------------------------------------ recorrido
// Corredor automático por puntos de paso (incluye los puntos de control) con giro limitado.
const CAMINO = [
  [-2.6, 33], [-5.6, 33], [-10.5, 37], [-12.8, 37.1], [-12.8, 32.6], [-9.0, 31.7], [-12.8, 32.6], [-12.8, 37.0],
  [-10.5, 37], [-8.5, 34], [-8.5, 27.5], [-12, 26], [-15.5, 20], [-18, 16.6], [-18, 12], [-17.5, 0], [-18, -12],
  [-18, -16.6], [-12, -17.5], [-3, -19], [0, -11], [4, -14], [12, -17], [18, -16.6], [18, -12], [16.8, -6], [17.2, 0],
];
function correr({ desvio = 0 } = {}) {
  const c = nuevoCorredor();
  const entradas = [];
  let i = 0, yaw = RECORRIDO.salida.yaw;
  for (let k = 0; k < RECORRIDO.limite * 60 && !c.terminado && i < CAMINO.length; k++) {
    const [x, z] = CAMINO[i];
    const dx = x - c.s.x, dz = z - c.s.z;
    if (Math.hypot(dx, dz) < 0.5) { i++; k--; continue; }
    const obj = Math.atan2(-dx, -dz) + desvio;
    let dif = Math.atan2(Math.sin(obj - yaw), Math.cos(obj - yaw));
    dif = Math.max(-0.25, Math.min(0.25, dif));
    yaw += dif;
    const e = entradaRecorrido(Math.abs(dif) > 0.2 ? 0.3 : 1, 0, yaw);
    entradas.push(e);
    pasoRecorrido(c, e, mapa);
  }
  return { c, entradas };
}

test('recorrido: se puede completar (bodega, entrepiso, andenes) y el servidor obtiene el mismo tiempo', () => {
  const { c, entradas } = correr();
  assert.equal(c.terminado, true, `se quedó en el punto ${c.siguiente}: ${RECORRIDO.puntos[c.siguiente]?.nombre} en (${c.s.x.toFixed(1)}, ${c.s.y.toFixed(2)}, ${c.s.z.toFixed(1)})`);
  const v = validarRecorrido(mapa, { entradas: JSON.parse(JSON.stringify(entradas)) });
  assert.equal(v.valido, true);
  assert.equal(v.completo, true);
  assert.equal(v.tiempo, Math.round((c.ticks / 60) * 1000) / 1000);
  assert.equal(v.parciales.length, RECORRIDO.puntos.length);
  assert.equal(v.parciales.at(-1), v.tiempo);
  assert.ok(v.parciales.every((tiempo, i) => tiempo > (v.parciales[i - 1] ?? 0)));
  assert.ok(v.tiempo > 20 && v.tiempo < 90, `tiempo ${v.tiempo}`);
});

test('recorrido: un registro alterado no llega a la meta; atajos imposibles no cuentan', () => {
  const { entradas } = correr();
  const cortado = entradas.slice(0, Math.floor(entradas.length / 2));
  const v = validarRecorrido(mapa, { entradas: cortado });
  assert.equal(v.completo, false);
  const trucho = entradas.map((e) => [e[0] * 3, e[1], e[2], e[3]]); // "velocidad x3"
  assert.equal(validarRecorrido(mapa, { entradas: trucho }).motivo, 'formato');
  assert.equal(validarRecorrido(mapa, { entradas: [] }).motivo, 'formato');
});

test('comparación de resultados para la clasificación y los duelos de minijuego', () => {
  assert.ok(mejorResultado('punteria', { puntaje: 3000 }, { puntaje: 2900 }));
  assert.ok(mejorResultado('recorrido', { completo: true, tiempo: 40 }, { completo: true, tiempo: 41 }));
  assert.ok(mejorResultado('recorrido', { completo: true, tiempo: 90 }, { completo: false, puntos: 5 }));
  assert.ok(!mejorResultado('recorrido', { completo: false, puntos: 2 }, { completo: false, puntos: 3 }));
});
