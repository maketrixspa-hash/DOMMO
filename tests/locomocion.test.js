import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Bone, Vector3 } from 'three';
import movimientos from '../client/src/render/movimientos.json' with { type: 'json' };
import { muestra, pesoBarrida, iniciarMarcha, moverPiernas, presentacion, saltoDeMuestra } from '../client/src/render/locomocion.js';
import { JUGADOR } from '../shared/constantes.js';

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

test('la barrida apoya una rodilla y adelanta el talón contrario, sin seguir corriendo',()=>{
  const punto=new Vector3();
  for(const id of Object.keys(ancho)) for(const hz of [30,60,120]) {
    for(const [adelante,derecha] of [[8,0],[-6,0],[0,8],[4,-6]]) {
      const p=figura(id);
      p.pasoFrontal=adelante;
      p.pasoLateral=derecha;
      p.agachadoSuave=1;
      let faseApoyo;
      for(let i=1;i<=hz;i++) {
        p.t=i/hz;
        const barrida=Math.max(0,JUGADOR.duracionBarrida-p.t);
        moverPiernas(p,1/hz,{barrida,enSuelo:true});
        p.cadera.updateMatrixWorld(true);
        const alturas=[];
        for(const [i,pierna] of Object.values(p.piernas).entries()) {
          const pie=p.marcha.pies[i];
          assert.ok(punto.setFromMatrixPosition(pierna.tobillo.matrixWorld).distanceTo(pie.meta)<.001);
          alturas.push(punto.setFromMatrixPosition(pierna.rodilla.matrixWorld).y);
        }
        if(p.t>=.2&&p.t<=.6) {
          faseApoyo??=p.fase;
          assert.equal(p.fase,faseApoyo);
          assert.ok(Math.min(...alturas)>.04&&Math.min(...alturas)<.1);
          assert.ok(Math.max(...alturas)>.35);
          assert.ok(p.marcha.pies[0].meta.distanceTo(p.marcha.pies[1].meta)>.9);
        }
      }
      assert.equal(p.marcha.barrida,0);
      assert.notEqual(p.fase,faseApoyo);
    }
  }
});

test('en el arrastre alternan los apoyos y las rodillas se mantienen por encima del suelo',()=>{
  const punto=new Vector3();
  for(const id of Object.keys(ancho)) {
    const p=figura(id);
    p.pasoFrontal=JUGADOR.velocidadTendido;
    let izquierda=false, derecha=false;
    for(let i=0;i<120;i++){
      p.t=i/60;
      p.tendidoSuave=Math.min(1,p.t/.32,(2-p.t)/.39);
      moverPiernas(p,1/60,{enSuelo:true});
      p.cadera.updateMatrixWorld(true);
      for(const pierna of Object.values(p.piernas)) {
        assert.ok(punto.setFromMatrixPosition(pierna.rodilla.matrixWorld).y>.075);
      }
      if(p.tendidoSuave<1) continue;
      assert.ok(p.cadera.position.y<.3);
      const diferencia=p.marcha.pies[0].meta.z-p.marcha.pies[1].meta.z;
      izquierda ||= diferencia<-.18;
      derecha ||= diferencia>.18;
    }
    assert.ok(izquierda&&derecha,id);
  }
});

test('las curvas de Blender conservan las muestras y los ciclos cierran sin saltos',()=>{
  for(const nombre of ['correr','corta','ligera','atras','izquierda','derecha','arrastre','barrida','arranque','freno']) {
    const serie=movimientos[nombre];
    const columnas=nombre==='barrida' ? 7 : ['arranque','freno'].includes(nombre) ? 2 : 6;
    assert.equal(serie.length,61,nombre);
    assert.ok(serie.every(f=>f.length===columnas && f.every(Number.isFinite)),nombre);
    if (nombre!=='barrida') assert.ok(serie[0].every((v,i)=>v===serie.at(-1)[i]),nombre);
    for(let i=0;i<columnas;i++) {
      const mitad=muestra(nombre,14.5/60,i);
      assert.ok(Math.abs(mitad-(serie[14][i]+serie[15][i])/2)<1e-6,nombre);
    }
  }
  assert.equal(pesoBarrida(0),0);
  assert.equal(pesoBarrida(JUGADOR.duracionBarrida),0);
  assert.equal(pesoBarrida(JUGADOR.duracionBarrida*.5),1);
});

test('el arranque y la pausa del arrastre terminan sin volver a activarse en reposo',()=>{
  for (const id of Object.keys(ancho)) for (const hz of [30,60,120]) {
    const p=figura(id);
    p.pasoFrontal=JUGADOR.velocidadCorrer;
    animar(p,1/hz);
    assert.ok(p.marcha.arranque<.1);
    for(let i=0;i<hz;i++) animar(p,1/hz);
    assert.equal(p.marcha.arranque,1);
    p.tendidoSuave=1;
    p.pasoFrontal=JUGADOR.velocidadTendido;
    const avanzar=()=>moverPiernas(p,1/hz,{tendido:true,enSuelo:true});
    avanzar();
    p.pasoFrontal=0;
    avanzar();
    assert.ok(p.marcha.gateo>.9);
    for(let i=0;i<hz;i++) avanzar();
    assert.equal(p.marcha.gateo,0);
    assert.equal(p.marcha.freno,1);
    assert.equal(Math.abs(p.marcha.torsionSuelo),0);
  }
});
