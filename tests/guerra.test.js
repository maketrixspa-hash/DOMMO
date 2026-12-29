import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import { JUGADOR } from '../shared/constantes.js';
import { crearEstadoJugador, pasoFisico } from '../shared/fisica.js';
import { hayLineaDeVision, huellaToca } from '../shared/geometria.js';
import { crearGranada, pasoGranada } from '../shared/granadas.js';
import { MAPAS } from '../shared/mapas/index.js';
import { clonarMundo } from '../shared/dinamicos.js';
import { alturaTerreno } from '../shared/terreno.js';
import { fondoZanja, HONDO } from '../shared/trincheras.js';

const CON_TRINCHERAS = ['rapa_nui', 'egipto', 'torres_del_paine', 'valle_del_glaciar', 'costa_larga', 'central_invernal'];

test('los mapas naturales, Egipto y la central nevada tienen trincheras a la altura del pecho, iguales para los dos bandos', () => {
  for (const id of CON_TRINCHERAS) {
    const m = MAPAS[id], t = m.cajas.terreno;
    assert.ok(Math.abs(t.min + HONDO) < 1e-6, id);
    for (const z of m.relieve.zanjas) {
      assert.ok(m.relieve.zanjas.some((g) => Math.abs(g.x + z.x) < 1e-9 && Math.abs(g.z + z.z) < 1e-9), id);
      if (!z.rampa) assert.ok(Math.abs(alturaTerreno(t, z.x, z.z) + HONDO) < 1e-6);
    }
    assert.ok(HONDO < JUGADOR.ojosDePie - .3 && HONDO > JUGADOR.ojosTendido + .3, 'de pie se dispara por encima; tendido no se ve');
  }
});

test('agachado en la trinchera no lo ven a ras de suelo; el talud detiene la vista', () => {
  const m = MAPAS.rapa_nui, z = m.relieve.zanjas.find((q) => q.w === 12 && q.z > 0), y = -HONDO + JUGADOR.ojosAgachado;
  assert.equal(hayLineaDeVision(m.cajas, [z.x, y - .25, z.z], [z.x + 3, .9, z.z + 9]), false);
  assert.equal(hayLineaDeVision(m.cajas, [z.x, -HONDO + JUGADOR.ojosDePie, z.z], [z.x + 1, 1.4, z.z + 4]), true);
});

test('de cada trinchera se sale corriendo por sus rampas y saltando el borde', () => {
  for (const id of CON_TRINCHERAS) {
    const mundo = clonarMundo(MAPAS[id]), t = mundo.cajas.terreno;
    for (const z of mundo.relieve.zanjas.filter((q) => q.rampa)) {
      const [dx, dz] = { '+x': [1, 0], '-x': [-1, 0], '+z': [0, 1], '-z': [0, -1] }[z.rampa], largo = dx ? z.w : z.d;
      const s = crearEstadoJugador(z.x - dx * (largo / 2 + .3), -HONDO, z.z - dz * (largo / 2 + .3), Math.atan2(-dx, -dz));
      for (let i = 0; i < 120; i++) pasoFisico(s, { adelante: 1 }, 1 / 60, mundo);
      assert.ok(s.y >= -.05, `${id} ${z.x},${z.z} ${z.rampa}: quedó en ${s.y.toFixed(2)}`);
      assert.ok(alturaTerreno(t, s.x, s.z) >= -.05);
    }
    // El salto alcanza a sacar al jugador donde no hay sacos.
    const recta = mundo.relieve.zanjas.find((q) => !q.rampa && q.w >= 8), dir = Math.sign(recta.z);
    const s = crearEstadoJugador(recta.x, -HONDO, recta.z, dir > 0 ? Math.PI : 0);
    for (let i = 0; i < 150; i++) pasoFisico(s, { adelante: 1, saltar: i % 40 === 5 }, 1 / 60, mundo);
    assert.ok(s.y > -.05, `${id}: no pudo salir de un salto (${s.y.toFixed(2)})`);
  }
});

test('la granada cae al fondo de la trinchera y se queda ahí', () => {
  const mundo = clonarMundo(MAPAS.rapa_nui), z = mundo.relieve.zanjas.find((q) => q.w === 12 && q.z > 0);
  const g = crearGranada('humo', { ...crearEstadoJugador(z.x, -HONDO, z.z), yaw: Math.PI / 2, pitch: -.9 }, 1, mundo);
  let fin; for (let i = 0; i < 400 && !fin; i++) fin = pasoGranada(g, 1 / 60, mundo);
  assert.ok(fondoZanja(mundo.relieve.zanjas, g.x ?? g.pos[0], g.z ?? g.pos[2]) > 0);
  assert.ok((g.y ?? g.pos[1]) < -.8);
});

test('las coberturas de guerra dejan libres las apariciones, las puertas y el paso de cada ruta', () => {
  for (const m of Object.values(MAPAS)) {
    const nuevas = m.cajas.filter((b) => /^(sacos|auto|escombros|erizo|tanque|muralla)/.test(b.id) && b.colision);
    if (m.habilitado) assert.ok(nuevas.length, `${m.id}: sin coberturas de guerra`);
    for (const b of nuevas) {
      for (const a of Object.values(m.apariciones)) assert.ok(Math.hypot(a.x - b.cx, a.z - b.cz) > 3, `${m.id}: ${b.id} sobre la aparición`);
      for (const p of m.cajas) if (p.puerta) assert.ok(!huellaToca(b, p.cx, p.cz, .9), `${m.id}: ${b.id} tapa ${p.id}`);
      for (const q of m.rutas) assert.ok(!huellaToca(b, ...q.paso, JUGADOR.radio), `${m.id}: ${b.id} en el paso de ${q.nombre}`);
    }
  }
});

test('los modelos de guerra están completos en las dos calidades y pesan poco', () => {
  let pc = 0, ahorro = 0;
  const mide = (f) => { assert.ok(existsSync(f), f); return statSync(f).size; };
  for (const [m, variantes] of Object.entries({ sedan: ['', '_blanco'], camioneta: ['', '_arena'], tanque: ['', '_arena'], sacos: [''], escombros: [''], esfinge: [''] })) {
    pc += mide(`client/public/guerra/${m}.glb`) + mide(`client/public/guerra/${m}_nor.webp`) + mide(`client/public/guerra/${m}_orm.webp`);
    ahorro += mide(`client/public/ahorro/${m}.glb`);
    for (const v of variantes) { pc += mide(`client/public/guerra/${m}${v}_diff.webp`); ahorro += mide(`client/public/ahorro/${m}${v}_diff.webp`); }
  }
  assert.ok(pc < 8e6, `PC: ${pc}`); assert.ok(ahorro < 1.2e6, `liviana: ${ahorro}`);
});

test('las murallas reventadas: por la brecha se cruza corriendo y por el boquete se ve al otro lado, pero el muro tapa', () => {
  for (const m of Object.values(MAPAS)) {
    if (!m.habilitado) continue;
    const murallas = m.cajas.filter((b) => /^muralla_rota/.test(b.visual ?? ''));
    assert.ok(murallas.length >= 2, `${m.id}: sin murallas reventadas`);
    for (const b of murallas) {
      const tipo = b.visual.at(-1), w = b.hw * 2, solo = m.cajas.filter((c) => c.id?.startsWith(`${b.id}_f`));
      const en = (u, y, v) => [b.cx + b.cos * u * w + b.sin * v, b.y0 + y, b.cz - b.sin * u * w + b.cos * v];
      assert.equal(hayLineaDeVision(solo, en(-.42, 1, 1.5), en(-.42, 1, -1.5)), false, `${m.id}: ${b.id} no tapa`);
      if (tipo !== '1') { assert.equal(hayLineaDeVision(solo, en(tipo === '2' ? .02 : -.17, 1.4, 1.5), en(tipo === '2' ? .02 : -.17, 1.4, -1.5)), true, `${m.id}: ${b.id}`); continue; }
      const [x, , z] = en(-.005, 0, 1.2), s = crearEstadoJugador(x, 0, z, b.rot);
      for (let i = 0; i < 45; i++) pasoFisico(s, { adelante: 1 }, 1 / 60, { cajas: solo });
      assert.ok((s.x - b.cx) * b.sin + (s.z - b.cz) * b.cos < -.8, `${m.id}: ${b.id} no se cruza`);
    }
  }
});
