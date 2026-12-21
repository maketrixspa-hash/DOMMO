import test from 'node:test';
import assert from 'node:assert/strict';
import { MAPAS } from '../shared/mapas/index.js';
import { crearEstadoJugador, pasoFisico } from '../shared/fisica.js';
import { aLocal, huellaToca } from '../shared/geometria.js';
import { JUGADOR } from '../shared/constantes.js';

const objetos = Object.values(MAPAS).flatMap(m => m.cajas.filter(b => b.tipo === 'mobiliario'));

for (const modo of ['correr','arrastre','barrida']) {
  test('El mobiliario bloquea el movimiento en ' + modo, () => {
    for (const nombre of ['foco','macetero','macetero de fachada','banca','tronco','poste','bolardo','cama']) {
      const b = objetos.filter(o => o.nombre === nombre).sort((a,b) => a.y1-b.y1)[0];
      const d = b.hd + 1.35;
      const s = crearEstadoJugador(b.cx + b.sin*d, 0, b.cz + b.cos*d, b.rot);
      if (modo === 'barrida') {
        s.vx = -b.sin * JUGADOR.velocidadCorrer;
        s.vz = -b.cos * JUGADOR.velocidadCorrer;
      }
      for (let i=0; i<100; i++) {
        pasoFisico(s,{adelante:1,arrastrarse:modo==='arrastre' || (modo==='barrida' && i===0)},1/60,{cajas:[b]});
        if (!i && modo==='barrida') assert.ok(s.barrida > 0);
        if (modo==='arrastre') assert.ok(s.tendido);
        assert.ok(aLocal(b,s.x,s.z)[1] >= b.hd + JUGADOR.radio - .001,nombre);
        assert.equal(s.y,0,nombre);
      }
      assert.ok(aLocal(b,s.x,s.z)[1] < d-.1,nombre);
    }
  });
}

test('Las apariciones quedan libres de mobiliario', () => {
  for (const m of Object.values(MAPAS)) for (const p of Object.values(m.apariciones)) {
    for (const b of m.cajas.filter(b=>b.tipo==='mobiliario')) {
      assert.ok(!huellaToca(b,p.x,p.z,JUGADOR.radio),m.id+' '+b.nombre);
    }
  }
});
