import { saltoDeMuestra } from './render/locomocion.js';
import * as T from 'three';
import { cargarModelos } from './render/modelos.js';
import { Personaje, PERFILES } from './render/personaje.js';

const $=s=>document.querySelector(s);
const estado=$('#estado');
try {
  const ids=Object.keys(PERFILES);
  await cargarModelos({mapa:null,personajes:ids,estricto:true});
  const canvas=$('canvas');
  const render=new T.WebGLRenderer({canvas,antialias:true,alpha:true,preserveDrawingBuffer:true});
  render.setPixelRatio(Math.min(devicePixelRatio,2));
  render.shadowMap.enabled=true;
  render.shadowMap.type=T.PCFSoftShadowMap;
  render.toneMapping=T.ACESFilmicToneMapping;
  render.toneMappingExposure=1.04;
  const escena=new T.Scene(), cam=new T.PerspectiveCamera(26,1,.05,40);
  escena.add(new T.HemisphereLight(0xfffbef,0xc1bfd4,1.15));
  function foco(color,fuerza,x,y,z) {
    const f=new T.DirectionalLight(color,fuerza);
    f.position.set(x,y,z);
    escena.add(f);
    return f;
  }
  const sol=foco(0xffe2c3,2.24,-3,5,3);
  sol.castShadow=true;
  sol.shadow.mapSize.set(2048,2048);
  Object.assign(sol.shadow.camera,{left:-3,right:3,top:3,bottom:-2,near:.1,far:13});
  sol.shadow.normalBias=.006;
  sol.shadow.bias=-.00022;
  foco(0xbad9ff,1.05,3,1,2);
  foco(0xffdfb6,4.6,2,3,-4);
  foco(0xfbe5cf,.57,-2,2,4);
  // Ciclorama continuo con dos temperaturas de luz.
  const fondo=document.createElement('canvas');
  fondo.width=1024; fondo.height=512;
  const ctx=fondo.getContext('2d'), grad=ctx.createLinearGradient(0,0,1024,0);
  grad.addColorStop(0,'#4a372d');grad.addColorStop(.34,'#735c4e');
  grad.addColorStop(.66,'#465565');grad.addColorStop(1,'#202733');
  ctx.fillStyle=grad;ctx.fillRect(0,0,1024,512);
  const luz=ctx.createLinearGradient(0,0,0,512);
  luz.addColorStop(0,'#07091288');luz.addColorStop(.68,'#ffe3ce24');luz.addColorStop(1,'#0a090977');
  ctx.fillStyle=luz;ctx.fillRect(0,0,1024,512);
  const textura=new T.CanvasTexture(fondo);
  textura.colorSpace=T.SRGBColorSpace;
  escena.background=textura;
  const piso=new T.Mesh(new T.PlaneGeometry(20,20),new T.ShadowMaterial({opacity:.36}));
  piso.rotation.x=-Math.PI/2;piso.receiveShadow=true;escena.add(piso);
  const sombra=document.createElement('canvas');
  sombra.width=sombra.height=128;
  const cc=sombra.getContext('2d'), dif=cc.createRadialGradient(64,64,0,64,64,64);
  dif.addColorStop(0,'#000a');dif.addColorStop(1,'#0000');
  cc.fillStyle=dif;cc.fillRect(0,0,128,128);
  const contacto=new T.MeshBasicMaterial({map:new T.CanvasTexture(sombra),transparent:true,depthWrite:false});
  const figuras=ids.map((id,i)=>{
    const p=new Personaje(id);
    escena.add(p.grupo);
    const base=new T.Mesh(new T.PlaneGeometry(.94,.58),contacto);
    base.rotation.x=-Math.PI/2;base.position.y=.002;
    p.grupo.add(base);
    p.sombraSuelo=base;
    return p;
  });
  let seleccionado=0, giro=.135, zoom=1, detalle=false;
  const opciones=['Todos',...ids.map(id=>PERFILES[id].nombre)];
  function seleccionar(i){
    seleccionado=i;
    if(!i) detalle=false;
    zoom=1;
    $('#detalle').setAttribute('aria-pressed',detalle);
    [...$('#seleccion').children].forEach((b,j)=>b.setAttribute('aria-pressed',i===j));
    figuras.forEach((p,j)=>{
      p.grupo.visible=!i||j===i-1;
      p.grupo.position.x=i?0:[-1.49,-.57,.57,1.49][j];
    });
  }
  opciones.forEach((nombre,i)=>{
    const b=document.createElement('button');
    b.textContent=nombre;b.onclick=()=>seleccionar(i);$('#seleccion').append(b);
  });
  seleccionar(innerWidth<680?1:0);
  $('#detalle').onclick=()=>{detalle=!detalle;seleccionar(seleccionado||1);};
  $('#frente').onclick=()=>{giro=0;};
  $('#perfil').onclick=()=>{giro=Math.PI/2;};
  $('#espalda').onclick=()=>{giro=Math.PI;};
  let inicio=0,angulo=0;
  canvas.onpointerdown=e=>{inicio=e.clientX;angulo=giro;canvas.setPointerCapture(e.pointerId);};
  canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))giro=angulo+(e.clientX-inicio)*.012;};
  canvas.onwheel=e=>{e.preventDefault();zoom=T.MathUtils.clamp(zoom*Math.exp(e.deltaY*.001),.47,1.4);};
  new ResizeObserver(()=>{
    render.setSize(canvas.clientWidth,canvas.clientHeight,false);
    cam.aspect=canvas.clientWidth/Math.max(1,canvas.clientHeight);cam.updateProjectionMatrix();
  }).observe(canvas);
  let previo=performance.now(), tiempo=0, pausa=false, lento=false;
  $('#pausa').onclick=()=>{
    pausa=!pausa;
    $('#pausa').setAttribute('aria-pressed',pausa);
    $('#pausa').textContent=pausa?'Reanudar':'Pausar';
  };
  $('#lento').onclick=()=>{
    lento=!lento;
    $('#lento').setAttribute('aria-pressed',lento);
  };
  $('#pose').onchange=()=>{
    tiempo=0;
    if(pausa) $('#pausa').click();
  };
  const velocidades=[0,1.55,5.2,0,0,1.13,-1.36,0];
  function cuadro(t){
    const dt=pausa?0:Math.min(.1,Math.max(0,t-previo)*.001)*(lento ? .32 : 1);
    previo=t;
    tiempo+=dt;
    const pos=$('#pose').selectedIndex;
    const {altura:salto,flexion}=saltoDeMuestra(pos===7?tiempo:0);
    contacto.opacity=1-1.9*salto;
    const e={adelante:velocidades[pos],derecha:pos===4?1.5:0,enSuelo:salto===0,
      agachado:pos===3||pos===5, flexion,pitch:0};
    for(const p of figuras) {
      p.grupo.rotation.y=Math.PI+giro;
      p.grupo.position.y=salto;
      p.sombraSuelo.position.y=.002-salto;
      p.actualizar(dt,e);
      p.presentar();
    }
    const ag=figuras[seleccionado?seleccionado-1:0].agachadoSuave;
    const centro=detalle?1.61+salto-.32*ag:(pos===7?1.08:.92);
    const d=detalle?1.24:Math.max(pos===7?5.12:4.58,(seleccionado?2.4:8.48)/cam.aspect);
    cam.position.set(0,centro+(detalle ? -.032 : -.07),d*zoom);cam.lookAt(0,centro,0);
    render.render(escena,cam);
    estado.hidden=true;
    requestAnimationFrame(cuadro);
  }
  cuadro(performance.now());
} catch(error) {
  estado.textContent='Error al abrir el plantel. '+error.message;
  throw error;
}
