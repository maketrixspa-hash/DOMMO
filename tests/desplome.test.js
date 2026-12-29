// La caída al morir: el cuerpo termina en el suelo, entero, sin enterrarse ni meterse en las murallas, en todos los mapas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Desplome, ObjetoSuelto, P } from '../client/src/render/desplome.js';
import { MAPAS } from '../shared/mapas/index.js';
import { alturaTerreno } from '../shared/terreno.js';
import { aLocal, huellaToca } from '../shared/geometria.js';
import { construirRejilla, buscarRuta } from '../shared/nav.js';
import { JUGADOR } from '../shared/constantes.js';

const DE_PIE = [[0, 1.02, 0], [-.11, .915, 0], [.11, .915, 0], [-.187, 1.42, .035], [.187, 1.42, .035], [0, 1.505, 0], [0, 1.66, -.01], [-.3, 1.2, -.15], [.3, 1.2, -.1],
  [-.1, 1.3, -.35], [.1, 1.25, -.25], [-.12, .525, -.02], [.12, .525, -.02], [-.13, .15, 0], [.13, .15, 0], [-.13, .045, -.17], [.13, .045, -.17]];
const azar = (n) => () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
const parado = (x, y, z) => DE_PIE.map(([a, b, c]) => [x + a, y + b, z + c]);
const caer = (d) => { while (!d.dormido) d.avanzar(1 / 60); return d; };

test('cae en cerca de un segundo hacia donde iba la bala, sin salir volando ni quedar con una pierna en el aire', () => {
  for (const zona of ['torso', 'cabeza', 'piernas']) for (let i = 0; i < 24; i++) {
    const a = i / 24 * Math.PI * 2, dir = [Math.sin(a), 0, Math.cos(a)];
    const d = new Desplome(DE_PIE, { golpe: { dir, zona }, sorteo: azar(i + 7) });
    let alto = 0, suelo = null, avance = null;
    while (!d.dormido) {
      d.avanzar(1 / 60);
      alto = Math.max(alto, d.p[P.C][1]);
      if (avance === null && d.t > .35) avance = (d.p[P.K][0] - DE_PIE[P.K][0]) * dir[0] + (d.p[P.K][2] - DE_PIE[P.K][2]) * dir[2];
      if (suelo === null && d.p[P.C][1] < .45) suelo = d.t;
    }
    assert.ok(suelo > .2 && suelo < 1.6, `${zona} ${i}: la cintura llega al suelo en ${suelo} s`);
    assert.ok(alto < 1.1, 'nadie salta al morir');
    assert.ok(Math.hypot(d.p[P.C][0], d.p[P.C][2]) < 1.7, 'cae cerca de donde estaba');
    assert.ok(Math.max(...d.p.map((q) => q[1])) < .62, `${zona} ${i}: nada queda en el aire`);
    if (zona === 'cabeza') assert.ok(avance > .2, 'la cabeza va hacia donde iba la bala');
  }
});

test('los huesos no se estiran y un segundo balazo no vuelve a empujar', () => {
  const d = new Desplome(DE_PIE, { velocidad: [0, 0, -5.2], golpe: { dir: [0, 0, 1], zona: 'torso' }, sorteo: azar(3) });
  const v = JSON.stringify(d.v);
  d.golpear({ dir: [1, 0, 0], zona: 'cabeza' });
  assert.equal(JSON.stringify(d.v), v);
  caer(d);
  for (const [a, b, l] of d.huesos) assert.ok(Math.abs(Math.hypot(...d.p[a].map((x, e) => x - d.p[b][e])) - l) < l * .04 + .004);
});

test('en todos los mapas el cuerpo y el arma quedan sobre el suelo y fuera de las murallas', () => {
  for (const m of Object.values(MAPAS)) {
    const r = construirRejilla(m, .4), t = m.cajas.terreno, { A, B } = m.apariciones, lugares = [];
    for (const { paso: [px, pz] } of m.rutas) {
      const ruta = buscarRuta(r, A.x, A.z, px, pz) ?? buscarRuta(r, B.x, B.z, px, pz);
      if (ruta) for (const k of [.4, 1]) lugares.push(ruta.puntos[Math.floor((ruta.puntos.length - 1) * k)]);
    }
    assert.ok(lugares.length, m.id);
    lugares.forEach(([x, y0, z], i) => {
      const y = Math.max(alturaTerreno(t, x, z), ...m.cajas.filter((b) => b.colision && b.y1 <= y0 + JUGADOR.alturaPaso && huellaToca(b, x, z, .1)).map((b) => b.y1));
      const d = caer(new Desplome(parado(x, y, z), { cajas: m.cajas, golpe: { dir: [Math.sin(i * 2.4), 0, Math.cos(i * 2.4)], zona: i % 2 ? 'torso' : 'cabeza', fuerza: 1.7 }, sorteo: azar(i + 1) }));
      const arma = caer(new ObjetoSuelto([[x, y + 1.3, z - .8], [x, y + 1.28, z], [x, y + 1.15, z - .3]], { cajas: m.cajas, sorteo: azar(i + 5) }));
      const cerca = m.cajas.filter((b) => b.colision && Math.hypot(b.cx - x, b.cz - z) < 5 + Math.hypot(b.hw, b.hd));
      for (const q of [...d.p, ...arma.p]) {
        assert.ok(q.every(Number.isFinite));
        assert.ok(q[1] > alturaTerreno(t, q[0], q[2]) - .01, `${m.id}: enterrado en ${x.toFixed(1)}, ${z.toFixed(1)}`);
        for (const b of cerca) if (q[1] > b.y0 + .02 && q[1] < b.y1 - .02) {
          const [lx, lz] = aLocal(b, q[0], q[2]), dentro = Math.min(b.hw - Math.abs(lx), b.hd - Math.abs(lz), b.y1 - q[1]);
          assert.ok(dentro < .06, `${m.id}: metido ${dentro.toFixed(2)} m en ${b.tipo} (${b.cx.toFixed(1)}, ${b.cz.toFixed(1)})`);
        }
      }
    });
  }
});
