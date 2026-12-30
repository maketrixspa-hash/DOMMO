// Los modelos de las armas traen las piezas que el juego mueve, sus UV y las texturas de cada calidad.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { ARMAS } from '../shared/constantes.js';

const raiz = new URL('../', import.meta.url);
const GLB = { ak47: 'AK47', pistola: 'Pistola', sniper: 'Francotirador', subfusil: 'Subfusil', escopeta: 'Escopeta' };

for (const [id, nombre] of Object.entries(GLB)) {
  test(`arma ${id}: piezas, triángulos y texturas`, () => {
    assert.ok(ARMAS[id], 'el arma existe en las reglas');
    const b = readFileSync(new URL(`docs/modelos/${nombre}.glb`, raiz));
    const glb = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)));
    const piezas = glb.nodes.filter((n) => n.mesh !== undefined).map((n) => n.name);
    for (const p of ['Cuerpo', 'Cargador', ...(id === 'sniper' ? ['Palanca'] : [])]) assert.ok(piezas.includes(p), `falta ${p}: ${piezas}`);
    const primitivas = glb.meshes.flatMap((m) => m.primitives);
    assert.ok(primitivas.every((p) => p.attributes.TEXCOORD_0 !== undefined), 'todas las piezas llevan UV');
    const triangulos = primitivas.reduce((t, p) => t + glb.accessors[p.indices].count / 3, 0);
    assert.ok(triangulos < 22000, `${triangulos} triángulos`);
    for (const t of [`modelos/${id}_diff`, `modelos/${id}_nor`, `modelos/${id}_orm`, `ahorro/${id}_diff`]) {
      assert.ok(existsSync(new URL(`client/public/${t}.webp`, raiz)), `falta ${t}.webp`);
    }
    assert.ok(existsSync(new URL(`client/public/armas/${id}.webp`, raiz)), 'icono del menú');
  });
}
