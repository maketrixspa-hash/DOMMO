// Nadie se ve enterrado ni flotando: el bot de práctica pisa el suelo en toda su ruta, los pies y los cuerpos tendidos
// siguen la ladera y las zonas de impacto coinciden con lo que se dibuja. Se revisa en todos los mapas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MAPAS } from '../shared/mapas/index.js';
import { alturaTerreno } from '../shared/terreno.js';
import { huellaToca } from '../shared/geometria.js';
import { construirRejilla, buscarRuta, puntoEnRuta } from '../shared/nav.js';
import { crearEstadoJugador, seguirSuelo } from '../shared/fisica.js';
import { cajasDeImpacto } from '../shared/impactos.js';
import { alturaApoyo } from '../client/src/render/detalle.js';
import { JUGADOR } from '../shared/constantes.js';

const VELOCIDAD = JUGADOR.velocidadCorrer * .8, DT = 1 / 30;

test('el bot de práctica va con los pies en el suelo en todas las rutas de todos los mapas', () => {
  for (const m of Object.values(MAPAS)) {
    const r = construirRejilla(m, .25), t = m.cajas.terreno, { A, B } = m.apariciones;
    // Suelo bajo los pies: la loma o la caja más alta que se pisa desde esa altura.
    const piso = (s) => Math.max(alturaTerreno(t, s.x, s.z), ...m.cajas.filter((b) => b.colision && b.tipo !== 'mobiliario' && b.y1 <= s.y + JUGADOR.alturaPaso + .01 && huellaToca(b, s.x, s.z, JUGADOR.radio * .6)).map((b) => b.y1));
    for (const { paso: [px, pz] } of m.rutas) for (const [a, b] of [[[A.x, A.z], [px, pz]], [[px, pz], [B.x, B.z]], [[B.x, B.z], [-px, -pz]]]) {
      const ruta = buscarRuta(r, ...a, ...b);
      if (!ruta) continue;
      const s = crearEstadoJugador(ruta.puntos[0][0], ruta.puntos[0][1], ruta.puntos[0][2]);
      let mal = 0;
      for (let d = 0; d < ruta.largo; d += VELOCIDAD * DT) {
        const [x, , z] = puntoEnRuta(ruta.puntos, d);
        seguirSuelo(s, m.cajas, x, z, DT);
        assert.ok(s.y >= alturaTerreno(t, x, z) - 1e-6, `${m.id}: enterrado en (${x.toFixed(1)}, ${z.toFixed(1)})`);
        // Subir o bajar un peldaño toma unos cuadros; quedar hundido o flotando, no.
        mal = Math.abs(s.y - piso(s)) > .08 ? mal + DT : 0;
        assert.ok(mal < .5, `${m.id}: ${(s.y - piso(s)).toFixed(2)} m del suelo en (${x.toFixed(1)}, ${z.toFixed(1)})`);
      }
    }
  }
});

test('en una loma los pies apoyan en el suelo y el cuerpo tendido recibe balas donde se ve', () => {
  for (const m of Object.values(MAPAS)) {
    const t = m.cajas.terreno;
    if (!t?.max) continue; // sin lomas (la central nevada solo tiene trincheras)
    let k = 0, x, z, desnivel = 0;
    t.alto.forEach((h, i) => { if (h > t.alto[k]) k = i; });
    const cx = t.minX + (k % t.nx) * t.celda, cz = t.minZ + Math.floor(k / t.nx) * t.celda;
    assert.ok(Math.abs(alturaApoyo(m, cx, alturaTerreno(t, cx, cz), cz)) < .02, m.id);
    for (let i = 0; i < 200; i++) {
      x = cx + Math.sin(i) * (i % 40) / 6; z = cz + Math.cos(i) * (i % 40) / 6;
      const y = alturaTerreno(t, x, z), zonas = cajasDeImpacto({ x, y, z, yaw: i, tendido: true }, t);
      for (const b of zonas) assert.ok(b.y0 >= alturaTerreno(t, b.cx, b.cz) - 1e-6, `${m.id}: ${b.zona} bajo el suelo`);
      desnivel = Math.max(desnivel, Math.abs(zonas[0].y0 - zonas[4].y0 - (.43 - .128 - .194 + .14)));
    }
    assert.ok(desnivel > .15, `${m.id}: el cuerpo no sigue la ladera`);
  }
});
