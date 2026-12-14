import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Bone, Vector3 } from 'three';
import { iniciarMarcha, moverPiernas, presentacion, saltoDeMuestra } from '../client/src/render/locomocion.js';

const ancho = { vega: 1, risco: .87, andes: .99, condor: .79 };

// Mismas proporciones que el esqueleto de avatar.js, sin texturas ni WebGL.
function figura(id='vega') {
  const p = {
    id, alturaCadera:.955, largoMuslo:.393, largoPantorrilla:.375, t:0,
    pasoFrontal:0, pasoLateral:0, agachadoSuave:0, aireSuave:0, tendidoSuave:0,
    cadera:new Bone(), piernas:{}, brazos:{}, columna:new Bone(), cuello:new Bone(), cabeza:new Bone(),
  };
  for(const [lado,s] of [['izq',-1],['der',1]]) {
    const cadera=new Bone(), rodilla=new Bone(), tobillo=new Bone();
    p.cadera.add(cadera);
    cadera.position.set(s*.112*ancho[id],-.04,0);
    cadera.add(rodilla);
    rodilla.position.y=-p.largoMuslo;
    rodilla.add(tobillo);
    tobillo.position.y=-p.largoPantorrilla;
    p.piernas[lado]={cadera,rodilla,tobillo};
    p.brazos[lado]={hombro:new Bone(),codo:new Bone(),mano:new Bone()};
  }
  iniciarMarcha(p);
  return p;
}

function animar(p,dt) {
  p.t+=dt;
  moverPiernas(p,dt,{enSuelo:!p.aireSuave});
  presentacion(p);
  p.cadera.updateMatrixWorld(true);
}

test('los tobillos alcanzan el destino y las suelas apoyan sobre el plano al cambiar de dirección',()=>{
  const punto=new Vector3();
  for(const id of Object.keys(ancho)) {
    const p=figura(id);
    for(const [z,x,ag] of [[0,0,0],[1.55,0,0],[5.2,0,0],[-1.36,0,0],[0,1.5,0],[0,-2.6,0],[2,2,0],[1.13,0,1]]) {
      p.pasoFrontal=z;
      p.pasoLateral=x;
      p.agachadoSuave=ag;
      for(let n=0;n<120;n++) {
        animar(p,1/60);
        for(const [i,lado] of ['izq','der'].entries()) {
          const pie=p.marcha.pies[i], pierna=p.piernas[lado];
          const error=punto.setFromMatrixPosition(pierna.tobillo.matrixWorld).distanceTo(pie.meta);
          assert.ok(error<.001, [id,z,x,ag,n,error].join(' '));
          assert.ok(pierna.rodilla.rotation.x<=0);
          const suelo=punto.set(0,-.147,pie.giro<0 ? -.207 : .107).applyMatrix4(pierna.tobillo.matrixWorld).y;
          assert.ok(suelo>=-.0001);
          if(pie.alza===0) assert.ok(suelo<.0001);
        }
      }
    }
  }
});

test('el paso se mantiene a 30, 60 y 120 Hz y el brazo contrario acompaña al pie',()=>{
  const fases=[30,60,120].map(hz=>{
    const p=figura();
    p.pasoFrontal=1.55;
    animar(p,0);
    assert.ok(p.marcha.pies[0].meta.z<p.marcha.pies[1].meta.z);
    assert.ok(p.brazos.der.hombro.rotation.x>p.brazos.izq.hombro.rotation.x);
    for(let i=0;i<hz*2;i++) animar(p,1/hz);
    return p.fase;
  });
  for(const fase of fases) assert.ok(Math.abs(fase-fases[0])<1e-9);
});

test('el reposo mantiene los pies en su sitio y el aterrizaje amortigua y se recupera',()=>{
  const p=figura('condor');
  animar(p,0);
  const inicial=p.marcha.pies[0].meta.clone(), pecho=p.columna.rotation.x;
  for(let i=0;i<60;i++) animar(p,1/60);
  assert.ok(inicial.distanceTo(p.marcha.pies[0].meta)<1e-6);
  assert.notEqual(pecho,p.columna.rotation.x);
  const altura=p.cadera.position.y;
  assert.ok(saltoDeMuestra(.45).flexion>0);
  assert.ok(saltoDeMuestra(.86).altura>.38);
  assert.equal(saltoDeMuestra(1.2).altura,0);
  p.aireSuave=1;
  animar(p,.05);
  assert.ok(p.marcha.pies[0].meta.y>.21);
  p.aireSuave=0;
  for(let i=0;i<8;i++) animar(p,1/60);
  assert.ok(p.cadera.position.y<altura-.05);
  for(let i=0;i<16;i++) animar(p,1/60);
  assert.ok(Math.abs(p.cadera.position.y-altura)<.01);
});
