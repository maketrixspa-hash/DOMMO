// Bodegas laterales abiertas: entrar por el portón, subir al entrepiso y disparar por las ventanas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JUGADOR } from '../shared/constantes.js';
import { crearEstadoJugador, pasoFisico } from '../shared/fisica.js';
import { hayLineaDeVision } from '../shared/geometria.js';
import { patioFerroviario as mapa, BODEGA_ABIERTA as B } from '../shared/mapas/patioFerroviario.js';

const DT = 1 / 60;
function simular(s, ent, seg) { for (let i = 0; i < Math.round(seg / DT); i++) pasoFisico(s, ent, DT, mapa); return s; }
// yaw: 0 mira a -z (hacia el patio desde la Bodega Sur), π mira a +z.

for (const [nombre, cx] of [['oeste', -8.75], ['este', 8.75]]) {
  const xPorton = cx + (cx < 0 ? 0.25 : -0.25);
  const xEscalera = cx + (cx < 0 ? -1 : 1) * (B.w / 2 - B.muro - B.anchoEscalera / 2);
  const zBorde = 30 + B.muro + B.fondoEntrepiso;

  test(`bodega sur ${nombre}: se entra caminando por el portón abierto`, () => {
    const s = crearEstadoJugador(xPorton, 0, 27, Math.PI);
    simular(s, { adelante: 1 }, 1.6);
    assert.ok(s.z > 31.2, `z=${s.z}`);
    assert.equal(s.y, 0);
  });

  test(`bodega sur ${nombre}: la escalera sube al entrepiso a 3 m`, () => {
    const s = crearEstadoJugador(xEscalera, 0, 36.9, 0); // al pie, mirando al frente
    simular(s, { adelante: 1 }, 2.5);
    assert.ok(Math.abs(s.y - B.piso) < 1e-6, `y=${s.y}`);
    assert.ok(s.z < zBorde, 'quedó sobre el entrepiso');
  });

  test(`bodega sur ${nombre}: desde el entrepiso se ve el patio por la ventana, de pie y agachado`, () => {
    for (const dx of [-3.5, 3.5]) {
      for (const ojos of [JUGADOR.ojosDePie, JUGADOR.ojosAgachado]) {
        const ojo = [cx + dx, B.piso + ojos, 31.3];
        // Agachado se ve el patio lejano; justo bajo la ventana lo tapa el alféizar, como en una ventana real.
        assert.ok(hayLineaDeVision(mapa.cajas, ojo, [cx + dx, 1.4, ojos > 1.5 ? 20 : 2]), `ventana ${dx}, ojos ${ojos}`);
      }
    }
    // Sin ventana, el muro tapa.
    assert.equal(hayLineaDeVision(mapa.cajas, [cx, B.piso + JUGADOR.ojosDePie, 31.3], [cx, 4.6, 20]), false);
  });

  test(`bodega sur ${nombre}: nadie cabe por la ventana, ni saltando ni agachado`, () => {
    for (const agachar of [false, true]) {
      const s = crearEstadoJugador(cx + 3.5, B.piso, 31.4, 0);
      for (let i = 0; i < 120; i++) pasoFisico(s, { adelante: 1, saltar: i % 30 === 0, agachar }, DT, mapa);
      assert.ok(s.z > 30.58 + JUGADOR.radio - 0.01, `z=${s.z}`);
    }
  });
}

test('bodega norte: es la sur girada 180° (portón y escalera en el mismo lugar relativo)', () => {
  const s = crearEstadoJugador(-(-8.75 + 0.25), 0, -27, 0);
  simular(s, { adelante: 1 }, 1.6);
  assert.ok(s.z < -31.2, `z=${s.z}`);
  const e = crearEstadoJugador(8.75 + (B.w / 2 - B.muro - B.anchoEscalera / 2), 0, -36.9, Math.PI);
  simular(e, { adelante: 1 }, 2.5);
  assert.ok(Math.abs(e.y - B.piso) < 1e-6, `y=${e.y}`);
});

test('desde la puerta lateral de la bahía de aparición se llega al interior', () => {
  const s = crearEstadoJugador(-2.5, 0, 33, Math.PI / 2); // mirando al oeste desde la aparición A
  simular(s, { adelante: 1 }, 1.5);
  assert.ok(s.x < -4.4, `x=${s.x}`);
});

test('ninguna ventana del entrepiso ve una aparición rival (ni de pie ni agachado)', () => {
  for (const [ap, signo] of [[mapa.apariciones.B, 1], [mapa.apariciones.A, -1]]) {
    for (const cx of [-8.75, 8.75]) for (const dx of [-3.5, 3.5]) for (const ojos of [JUGADOR.ojosDePie, JUGADOR.ojosAgachado]) {
      const ojo = [(cx + dx) * signo, B.piso + ojos, 31.3 * signo];
      // Zona de aparición: 1 m alrededor del punto, a la altura del pecho y de la cabeza.
      for (const ddx of [-1, 0, 1]) for (const ddz of [-0.5, 0, 0.5]) for (const y of [1.3, 1.65]) {
        assert.equal(hayLineaDeVision(mapa.cajas, ojo, [ap.x + ddx, y, ap.z + ddz]), false, `ventana ${cx + dx} → aparición ${ap.nombre}`);
      }
    }
  }
});
