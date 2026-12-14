import { geometriaCondor } from '../client/src/render/condor.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PERFILES, rivalPractica } from '../client/src/perfiles.js';
import { Duelo } from '../shared/duelo.js';
import { patioFerroviario } from '../shared/mapas/index.js';

test('los cuatro personajes se conservan en red y en práctica tienen un rival de la otra facción', () => {
  for (const id of ['vega','risco','andes','condor']) {
    const rival = rivalPractica(id);
    assert.notEqual(PERFILES[id].rol.split(' · ')[0], PERFILES[rival].rol.split(' · ')[0]);
    const duelo = new Duelo({ mapa: patioFerroviario });
    duelo.agregar({ id: 'a', personaje: id });
    duelo.agregar({ id: 'b', personaje: rival });
    assert.deepEqual(duelo.instantanea().jugadores.map(j => j.personaje), [id, rival]);
  }
});

test('el rostro de Cóndor mantiene escala humana y UV dentro de su mitad del atlas', () => {
  const g = geometriaCondor();
  g.computeBoundingBox();
  const { min, max } = g.boundingBox;
  assert.ok(max.y - min.y > .18 && max.y - min.y < .215);
  assert.ok(max.x - min.x > .13 && max.x - min.x < .16);
  assert.ok(max.z - min.z > .17 && max.z - min.z < .24);
  const { uv } = g.attributes;
  for (let i=0; i<uv.count; i++) {
    assert.ok(uv.getX(i) >= .5 && uv.getX(i) <= 1);
    assert.ok(uv.getY(i) >= 0 && uv.getY(i) <= 1);
  }
});
