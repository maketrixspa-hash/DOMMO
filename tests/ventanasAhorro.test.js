import test from 'node:test';
import assert from 'node:assert/strict';
import { ventanas } from '../shared/mapas/ventanas.js';
import { cerroPortuario } from '../shared/mapas/cerroPortuario.js';
import { barriosInternacionales } from '../shared/mapas/barriosInternacionales.js';
import { hayLineaDeVision } from '../shared/geometria.js';
import { CALIDADES, nivelGrafico, escalaGrafica } from '../client/src/calidades.js';
import { crearEstadoJugador, tocaJugador } from '../shared/fisica.js';

test('la calidad automática reconoce equipos limitados y el ahorro acota los píxeles en 4K',()=>{
  assert.equal(nivelGrafico('auto',true,{}),'minima');
  assert.equal(nivelGrafico('auto',false,{hardwareConcurrency:4}),'minima');
  assert.equal(nivelGrafico('auto',false,{hardwareConcurrency:12,deviceMemory:8}),'media');
  assert.equal(nivelGrafico('completa',true,{}),'completa');
  const c=CALIDADES.ahorro;
  assert.equal(c.fps,30);
  assert.ok(!c.sombras && !c.reflejos && !c.oclusion && !c.efectos);
  for (const [w,h] of [[3840,2160],[1920,1080],[412,850]]) {
    const r=escalaGrafica(c,w,h,3);
    assert.ok(w*h*r*r<=c.presupuesto+.001);
  }
});

test('los cuerpos tienen altura, incluyen las piernas al estar tendido y no bloquean el piso superior',()=>{
  const a=crearEstadoJugador(0,0,0), b=crearEstadoJugador(0,0,1);
  assert.equal(tocaJugador(a,b),false);
  a.tendido=true;
  assert.equal(tocaJugador(a,b),true);
  b.y=3;
  assert.equal(tocaJugador(a,b),false);
});

for (const mapa of [cerroPortuario,...barriosInternacionales]) {
  test(mapa.nombre+' tiene vanos reales en los muros de las casas, salvo bajo los grafitis',()=>{
    const casas=mapa.edificios ?? mapa.cajas.filter(c=>c.visual?.startsWith('portuario_') && c.id.startsWith('fachada_') && !c.colision)
      .map(c=>({id:c.id,x:c.cx,z:c.cz,w:c.hw*2,d:c.hd*2,h:c.y1}));
    assert.ok(casas.length);
    for (const b of casas) {
      const muros=mapa.cajas.filter(c=>c.colision && c.id.startsWith(b.id+'_') && c.tipo==='muro');
      assert.ok(muros.length,b.id);
      for (const lateral of [true,false]) for(const lado of [-1,1]) {
        const lista=ventanas(b,mapa.estiloBarrio ?? 'portuario',lateral,lado);
        assert.ok(lista.some(v=>!v.pintura));
        for (const v of lista) {
          const punto = f => lateral ? [b.x+lado*(b.w/2+f), v.y, b.z-lado*v.x]
            : [b.x+lado*v.x, v.y, b.z+lado*(b.d/2+f)];
          assert.equal(hayLineaDeVision(muros,punto(-.38),punto(.18)),!v.pintura,b.id);
        }
      }
    }
  });
}
