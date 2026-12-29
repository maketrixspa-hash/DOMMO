// Relieve de los mapas de naturaleza: justo para los dos bandos, se camina sin saltos y tapa vista y balas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { MAPAS } from '../shared/mapas/index.js';
import { alturaTerreno, rayoTerreno } from '../shared/terreno.js';
import { hayLineaDeVision, huellaToca } from '../shared/geometria.js';
import { clonarMundo } from '../shared/dinamicos.js';
import { crearGranada, pasoGranada } from '../shared/granadas.js';
import { resolverDisparo } from '../shared/impactos.js';
import { construirRejilla, buscarRuta } from '../shared/nav.js';
import { crearEstadoJugador, pasoFisico } from '../shared/fisica.js';
import { JUGADOR } from '../shared/constantes.js';

const NATURALEZA = ['torres_del_paine', 'rapa_nui', 'egipto', 'valle_del_glaciar', 'costa_larga'];
// Junto a una trinchera el corte es vertical a propósito: ahí no rige la pendiente de las lomas.
const juntoAZanja = (t, x, z, r = .7) => t.min < 0 && [-r, 0, r].some((a) => [-r, 0, r].some((b) => alturaTerreno(t, x + a, z + b) < -.01));
const cima = (t) => { let k = 0; t.alto.forEach((h, i) => { if (h > t.alto[k]) k = i; }); return [t.minX + (k % t.nx) * t.celda, t.minZ + Math.floor(k / t.nx) * t.celda]; };

test('solo los mapas de naturaleza tienen lomas, y son iguales para los dos bandos', () => {
  for (const m of Object.values(MAPAS)) assert.equal((m.cajas.terreno?.max ?? 0) > 0, NATURALEZA.includes(m.id), m.id);
  for (const id of NATURALEZA) {
    const m = MAPAS[id], t = m.cajas.terreno;
    assert.ok(t.max > .9 && t.max < 2, `${id}: ${t.max}`);
    for (let i = 0; i < 400; i++) {
      const x = Math.sin(i * 3.7) * m.limites.maxX, z = Math.sin(i * 5.3) * m.limites.maxZ;
      assert.ok(Math.abs(alturaTerreno(t, x, z) - alturaTerreno(t, -x, -z)) < 1e-4);
      if (!juntoAZanja(t, x, z)) assert.ok(Math.abs(alturaTerreno(t, x + .1, z) - alturaTerreno(t, x, z)) < .06, `${id}: ladera muy empinada`);
    }
    for (const a of Object.values(m.apariciones)) assert.equal(alturaTerreno(t, a.x, a.z), 0);
    // Pegado a una roca o a un muro el suelo sigue plano: la cobertura mide lo mismo que antes.
    for (const b of m.cajas) if (b.colision && b.y0 < .1) assert.ok(alturaTerreno(t, b.cx, b.cz) < .02, `${id}: ${b.id}`);
  }
});

test('la loma corta la vista, detiene la bala y no estorba por encima', () => {
  for (const id of NATURALEZA) {
    const mundo = clonarMundo(MAPAS[id]), t = mundo.cajas.terreno, [x, z] = cima(t), soloSuelo = Object.assign([], { terreno: t });
    const y = t.max * .5;
    assert.equal(hayLineaDeVision(soloSuelo, [x - 6, y + 1, z], [x + 6, y - 1, z]), false, id);
    assert.equal(hayLineaDeVision(soloSuelo, [x - 6, t.max + .3, z], [x + 6, t.max + .3, z]), true, id);
    const r = resolverDisparo({ ...mundo, cajas: soloSuelo }, [], 'a', [x, t.max + 2, z], [0, -1, 0], 50);
    assert.ok(Math.abs(r.punto[1] - t.max) < .03 && r.caja === null, id);
    assert.equal(rayoTerreno(t, x, t.max + 1, z, 0, 1, 0, 50), null);
  }
});

test('se corre por las lomas pegado al suelo y sin quedar trabado', () => {
  for (const id of NATURALEZA) {
    const mundo = clonarMundo(MAPAS[id]), t = mundo.cajas.terreno;
    const ap = mundo.apariciones.A, s = crearEstadoJugador(ap.x, 0, ap.z, ap.yaw);
    let maxima = 0, separado = 0;
    for (let i = 0; i < 60 * 25; i++) {
      s.yaw = ap.yaw + Math.sin(i / 90) * 1.2;
      pasoFisico(s, { adelante: 1, derecha: 0, yaw: s.yaw, pitch: 0 }, 1 / 60, mundo);
      const suelo = alturaTerreno(t, s.x, s.z);
      maxima = Math.max(maxima, s.y);
      assert.ok(s.y >= suelo - .02, `${id}: bajo el suelo`);
      separado = Math.max(separado, mundo.cajas.some((b) => b.colision && huellaToca(b, s.x, s.z, .5)) || juntoAZanja(t, s.x, s.z, 2.5) ? 0 : s.y - suelo);
    }
    assert.ok(maxima > .2, `${id}: no subió ninguna loma (${maxima})`);
    assert.ok(separado < .12, `${id}: queda en el aire (${separado})`);
  }
});

test('desde una loma no se salta el borde del mapa', () => {
  for (const id of NATURALEZA) {
    const m = MAPAS[id], t = m.cajas.terreno, borde = Math.min(...m.cajas.filter((b) => /borde|perimetro|murete/.test(b.id + b.visual) && Math.hypot(b.cx, b.cz) > m.limites.maxX * .9).map((b) => b.y1));
    for (let z = m.limites.minZ; z <= m.limites.maxZ; z += .5) for (const s of [-1, 1]) {
      assert.ok(alturaTerreno(t, s * (m.limites.maxX - 1.6), z) + JUGADOR.alturaSalto < borde, id);
    }
  }
});

test('la granada rueda y queda apoyada en la ladera; los bots encuentran ruta', () => {
  for (const id of NATURALEZA) {
    const mundo = clonarMundo(MAPAS[id]), t = mundo.cajas.terreno, [x, z] = cima(t);
    const g = crearGranada('humo', { ...crearEstadoJugador(x, t.max, z), yaw: .4, pitch: .2 }, 1, mundo);
    for (let i = 0; i < 300 && !pasoGranada(g, 1 / 60, mundo); i++);
    const piso = alturaTerreno(t, g.x, g.z);
    assert.ok(g.y >= piso && g.y < Math.max(piso + .4, 3), `${id}: ${g.y} sobre ${piso}`);
    const r = construirRejilla(mundo, .5), { A, B } = mundo.apariciones;
    assert.ok(buscarRuta(r, A.x, A.z, B.x, B.z), id);
  }
});

test('las superficies y cielos están completos, con versión liviana y peso acotado', () => {
  const nombres = [...readFileSync('client/src/render/arenas.js', 'utf8').matchAll(/conFoto\(m\.\w+, '(\w+)'(?:, \{ (?:carpeta: '(\w+)')?)?/g)];
  assert.ok(nombres.length >= 10);
  let total = 0;
  for (const [, n, carpeta] of nombres) for (const s of ['_diff', '_nor_gl']) for (const c of [carpeta ?? 'mapas', 'ahorro']) {
    assert.ok(existsSync(`client/public/${c}/${n}${s}.webp`), `${c}/${n}${s}`);
  }
  for (const n of ['cielo_paine', 'cielo_rapanui']) assert.ok(existsSync(`client/public/mapas/${n}.webp`) && existsSync(`client/public/ahorro/${n}.webp`));
  for (const n of ['granito', 'pasto', 'tierra', 'madera', 'hormigon', 'bloques', 'nieve', 'estuco']) for (const s of ['_diff', '_nor_gl']) total += statSync(`client/public/ahorro/${n}${s}.webp`).size;
  assert.ok(total < 700e3, `livianas: ${total}`);
});
