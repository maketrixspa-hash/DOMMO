import test from 'node:test';
import assert from 'node:assert/strict';
import { Duelo } from '../shared/duelo.js';
import { MAPAS } from '../shared/mapas/index.js';
import { caja } from '../shared/geometria.js';
import { oculto, alturaApoyo } from '../client/src/render/detalle.js';
import { buscarCuadro } from '../client/src/archivo.js';
import { nivelGrafico, CALIDADES } from '../client/src/calidades.js';

for (const equipos of [false,true]) {
  test('revancha con cambio de mapa espera la nueva carga de todos, equipos=' + equipos, () => {
    const d = new Duelo({mapa:MAPAS.napoles,equipos});
    for(let i=0;i<d.cupo;i++)d.agregar({id:String(i),requiereCarga:true});
    d.fase='fin_duelo';
    for(let i=0;i<d.cupo;i++) d.pedirRevancha(String(i),i<d.cupo/2+1,()=>MAPAS.dubai);
    assert.equal(d.instantanea().mapa,'dubai');
    d.paso();
    assert.equal(d.fase,'espera');
    for(let i=0;i<d.cupo;i++)d.marcarListo(String(i),String(i^1));
    d.paso();
    assert.equal(d.fase,'previa');
    assert.ok(d.jugadores.every(j=>!j.revancha && !j.cambiarMapa));
  });
}
test('el voto duplicado no altera un empate',()=>{
  const d=new Duelo({mapa:MAPAS.napoles});
  for(const id of ['a','b'])d.agregar({id});
  d.fase='fin_duelo';
  d.pedirRevancha('a',false);
  assert.equal(d.pedirRevancha('a',true),false);
  d.pedirRevancha('b',true,()=>MAPAS.dubai);
  assert.equal(d.mapa.id,'napoles');
  assert.equal(d.fase,'previa');
});
test('solo un muro opaco que cubre el volumen completo puede ocultarlo',()=>{
  const b=caja({x:0,z:0,w:6,h:3,d:.3});
  const tapa=()=>oculto([b],{x:0,y:1,z:5},{x:0,y:1,z:-5},.6,.9,.6);
  assert.equal(tapa(),true);
  b.material='vidrio';
  assert.equal(tapa(),false);
  b.material='madera'; b.y1=.8;
  assert.equal(tapa(),false);
  b.y1=.22;
  assert.equal(alturaApoyo({cajas:[b]},0,0,0),.22);
});
test('la cámara interpola por el giro corto y nunca mezcla rondas',()=>{
  const cuadros=[{r:1,t:10,p:[[0,1,0,3.1]]},{r:1,t:30,p:[[2,1,0,-3.1]]}];
  const p=buscarCuadro(cuadros,20).p[0];
  assert.equal(p[0],1);
  assert.ok(Math.abs(p[3]-Math.PI)<.001);
  cuadros[1].r=2;
  assert.equal(buscarCuadro(cuadros,20).p[0][0],0);
});
test('Lite es voluntario y conserva texturas en automático',()=>{
  assert.equal(nivelGrafico('auto',true,{deviceMemory:2}),'ahorro');
  assert.equal(nivelGrafico('lite',false,{}),'lite');
  assert.ok(CALIDADES.lite.presupuesto<CALIDADES.ahorro.presupuesto);
});
