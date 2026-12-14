// Estructuras que se recorren por dentro y puertas que se abren con Usar (entrega 3).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JUGADOR } from '../shared/constantes.js';
import { crearEstadoJugador, pasoFisico } from '../shared/fisica.js';
import { hayLineaDeVision } from '../shared/geometria.js';
import { clonarMundo, alternarPuerta, reiniciarDinamicos } from '../shared/dinamicos.js';
import { MAPAS } from '../shared/mapas/index.js';
import { VAGON } from '../shared/mapas/patioFerroviario.js';

const DT = 1 / 60;
const ESTE = -Math.PI / 2, OESTE = Math.PI / 2, NORTE = 0, SUR = Math.PI; // yaw: 0 mira a -z
function simular(mundo, s, ent, seg) { for (let i = 0; i < Math.round(seg / DT); i++) pasoFisico(s, ent, DT, mundo); return s; }
const ojo = (x, y, z) => [x, y + JUGADOR.ojosDePie, z];

test('vagón: se sube por los escalones, se cruza por dentro y se baja al otro lado (los dos pasadizos)', () => {
  const mundo = clonarMundo(MAPAS.patio_ferroviario);
  for (const z of VAGON.pasos) {
    const s = crearEstadoJugador(-4.5, 0, z, ESTE);
    let maxY = 0;
    for (let i = 0; i < 4 / DT; i++) { pasoFisico(s, { adelante: 1 }, DT, mundo); maxY = Math.max(maxY, s.y); }
    assert.ok(s.x > 3, `pasadizo ${z}: x=${s.x}`);
    assert.ok(Math.abs(maxY - VAGON.piso) < 1e-6, `pasó por el piso del vagón (y máx ${maxY})`);
  }
});

test('vagón: por los pasadizos se ve de un lado al otro; con las puertas cerradas, no', () => {
  const mundo = clonarMundo(MAPAS.patio_ferroviario);
  for (const z of VAGON.pasos) assert.ok(hayLineaDeVision(mundo.cajas, ojo(-6, 0, z), ojo(6, 0, z)), `pasadizo ${z}`);
  assert.equal(hayLineaDeVision(mundo.cajas, ojo(-6, 0, 0), ojo(6, 0, 0)), false, 'entre los pasadizos el vagón tapa');
  // Cerrar las dos puertas del lado oeste del primer pasadizo corta la vista y el paso.
  const yo = crearEstadoJugador(-2.3, 0, VAGON.pasos[0], ESTE);
  const r = alternarPuerta(mundo, yo);
  assert.equal(r.abierta, false);
  assert.equal(hayLineaDeVision(mundo.cajas, ojo(-6, 0, VAGON.pasos[0]), ojo(6, 0, VAGON.pasos[0])), false);
  reiniciarDinamicos(mundo);
  assert.ok(hayLineaDeVision(mundo.cajas, ojo(-6, 0, VAGON.pasos[0]), ojo(6, 0, VAGON.pasos[0])), 'la ronda nueva las vuelve a abrir');
});

test('bodegas del patio: la cortina del portón y la puerta lateral se cierran y se vuelven a abrir', () => {
  const mundo = clonarMundo(MAPAS.patio_ferroviario);
  const s = crearEstadoJugador(-8.5, 0, 28.5, SUR);
  assert.equal(alternarPuerta(mundo, s).abierta, false);
  simular(mundo, s, { adelante: 1 }, 1.6);
  assert.ok(s.z < 30, `con la cortina abajo no se entra (z=${s.z})`);
  assert.equal(alternarPuerta(mundo, s).abierta, true);
  simular(mundo, s, { adelante: 1 }, 1.6);
  assert.ok(s.z > 31.2, `abierta se entra (z=${s.z})`);
});

// Entra por una puerta que empieza cerrada: primero choca, abre con Usar y pasa.
function cruzarPuerta(id, desde, yaw, llega) {
  const mundo = clonarMundo(MAPAS[id]);
  const s = crearEstadoJugador(desde[0], 0, desde[1], yaw);
  simular(mundo, s, { adelante: 1 }, 1.5);
  assert.equal(llega(s), false, `${id}: la puerta cerrada no deja pasar (${s.x.toFixed(2)}, ${s.z.toFixed(2)})`);
  const r = alternarPuerta(mundo, s);
  assert.ok(r?.abierta, `${id}: Usar abre la puerta`);
  simular(mundo, s, { adelante: 1 }, 1.5);
  assert.ok(llega(s), `${id}: abierta se pasa (${s.x.toFixed(2)}, ${s.z.toFixed(2)})`);
  return { mundo, s };
}

test('mall: al local se entra por la puerta de vidrio y se sale a la galería por la de servicio', () => {
  const { mundo, s } = cruzarPuerta('mall', [-5.6, 7.5], OESTE, (p) => p.x < -8);
  const r = alternarPuerta(mundo, crearEstadoJugador(-12, 0, 7.5, OESTE));
  assert.ok(r?.abierta, 'abre la puerta de servicio');
  simular(mundo, s, { adelante: 1 }, 2.5);
  assert.ok(s.x < -13.2, `sale a la galería (x=${s.x})`);
  // La vitrina deja ver hacia adentro aunque la puerta esté cerrada.
  assert.ok(hayLineaDeVision(MAPAS.mall.cajas, ojo(-5, 0, 5.45), ojo(-11, 0, 5.45)));
});

test('casa: se entra por la puerta del frente y se dispara por las ventanas', () => {
  cruzarPuerta('entre_dos_casas', [-7.47, 8], NORTE, (p) => p.z < 5.4);
  const casa = MAPAS.entre_dos_casas.cajas;
  assert.ok(hayLineaDeVision(casa, [-10.4, 1.5, 3], [-10.4, 1.5, 9]), 'por la ventana del frente');
  assert.equal(hayLineaDeVision(casa, [-8.8, 1.5, -1], [-8.8, 1.5, 9]), false, 'el muro tapa');
});

test('muelle: la caseta y el contenedor se cruzan por sus puertas', () => {
  cruzarPuerta('muelle_de_vidrio', [-4, 0], ESTE, (p) => p.x > -1.6);
  cruzarPuerta('muelle_de_vidrio', [8, 9.5], ESTE, (p) => p.x > 9.6);
});

test('calle volcada: el contenedor de la esquina se cruza por dentro y el paradero corta el eje', () => {
  const mundo = clonarMundo(MAPAS.calle_volcada);
  const s = simular(mundo, crearEstadoJugador(9.9, 0, 21.5, NORTE), { adelante: 1 }, 2);
  assert.ok(s.z < 13.5, `atraviesa el contenedor (z=${s.z})`);
  assert.equal(hayLineaDeVision(mundo.cajas, ojo(0, 0, 5), ojo(0, 0, -5)), false, 'el panel del paradero tapa el eje');
  const p = simular(mundo, crearEstadoJugador(-4, 0, 1, ESTE), { adelante: 1 }, 1.8);
  assert.ok(p.x > 3, `se pasa bajo el techo del paradero, junto al panel (x=${p.x})`);
});

test('central invernal: a las naves se entra desde la bahía y los portones de la sala empiezan abiertos', () => {
  cruzarPuerta('central_invernal', [-2, 34], OESTE, (p) => p.x < -4.2);
  const mundo = clonarMundo(MAPAS.central_invernal);
  assert.ok(hayLineaDeVision(mundo.cajas, ojo(-9, 0, 0), ojo(-3, 0, 0)), 'portón lateral abierto');
  const r = alternarPuerta(mundo, crearEstadoJugador(-7.5, 0, 0, ESTE));
  assert.equal(r.abierta, false);
  assert.equal(hayLineaDeVision(mundo.cajas, ojo(-9, 0, 0), ojo(-3, 0, 0)), false, 'cerrado tapa');
});

test('todas las puertas de todos los mapas se abren y se cierran desde ambos lados', () => {
  for (const mapa of Object.values(MAPAS)) {
    const mundo = clonarMundo(mapa);
    for (const b of mundo.cajas.filter((c) => c.puerta)) {
      const n = b.hw >= b.hd ? [0, 1] : [1, 0];
      for (const lado of [-1, 1]) {
        const yo = { x: b.cx + n[0] * lado * 0.9, z: b.cz + n[1] * lado * 0.9 };
        const antes = b.abierta;
        const r = alternarPuerta(mundo, yo);
        assert.ok(r, `${mapa.id}/${b.id}: alcanza desde el lado ${lado}`);
        if (r.id === b.id) { assert.equal(b.abierta, !antes); alternarPuerta(mundo, yo); }
      }
    }
  }
});
