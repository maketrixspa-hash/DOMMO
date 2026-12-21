import test from 'node:test';
import assert from 'node:assert/strict';
import { CALIDADES, escalaGrafica, posicionSuave, vigilarRendimiento } from '../client/src/calidades.js';

test('Ahorro mantiene resolución nativa en 960x540 y hasta 720p en pantallas grandes', () => {
  assert.equal(escalaGrafica(CALIDADES.ahorro,960,540,1),1);
  assert.equal(escalaGrafica(CALIDADES.ahorro,1920,1080,1),2/3);
});

test('el movimiento de cámara interpola sin modificar la simulación ni retrasar la puntería', () => {
  const s = {x:1,z:2,yaw:1.5};
  const vista = posicionSuave(s,{x:.8,z:2.2},.5);
  assert.deepEqual(vista,{x:.9,z:2.1,yaw:1.5});
  assert.equal(s.x,1);
  assert.equal(posicionSuave(s,{x:5,z:6},.3),s);
});

test('los FPS bajos quitan sombras sin bajar la resolución del duelo', t => {
  let paso;
  globalThis.document = {hidden:false};
  globalThis.requestAnimationFrame = fn => { paso=fn; };
  t.after(()=>{ delete globalThis.document; delete globalThis.requestAnimationFrame; });
  const juego={fase:'jugando',cuadrosPresentados:0,renderer:{shadowMap:{enabled:true}}};
  const parar=vigilarRendimiento(juego,{automatico:true,nivel:'media'});
  paso(0);
  for(let i=1;i<=140;i++){
    juego.cuadrosPresentados++;
    paso(i*50);
  }
  assert.equal(juego.renderer.shadowMap.enabled,false);
  assert.equal(juego.omitirOclusion,true);
  parar();
});
