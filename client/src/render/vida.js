import * as T from 'three';
import { aleatorio } from './materialesBarrios.js';
import { oculto } from './detalle.js';
import { puntoDentroHuella } from '../../../shared/geometria.js';

const paletas = {
  positano: [0x24778b,0xffde7f,0xe6eee2], alseef: [0x91512c,0xd5ab61,0xefe2bd],
  nubia: [0x177cc0,0xf9b43e,0xf2dec0], kirribilli: [0x334759,0x77978c,0xf7eee0],
  portuario: [0xa03e28,0x278885,0xede3bf],
};

export function casasDe(mapa) {
  if (mapa.edificios) return mapa.edificios;
  return mapa.cajas.filter(b => b.id?.startsWith('fachada_') && b.abierta && !b.colision)
    .map(b=>({x:b.cx,z:b.cz,w:b.hw*2,d:b.hd*2,h:b.y1}));
}

function poner(m, i, x,y,z, w,h,d, color, giro=0) {
  const matriz = new T.Matrix4().makeRotationY(giro);
  matriz.scale(new T.Vector3(w,h,d)).setPosition(x,y,z);
  m.setMatrixAt(i,matriz);
  m.setColorAt(i,new T.Color(color));
}

// Muebles a los costados, a distancia de los accesos y en el lado opuesto a la escalera.
function habitacion(b, i, estilo, caja, mat) {
  const piezas = new T.InstancedMesh(caja,mat,64);
  const [color,acento,loza] = paletas[estilo];
  const lado = b.escalera?.x > 0 ? -1 : 1;
  const largo = Math.min(2.1,b.d/2-1.55);
  const x = lado*(b.w/2-.57);
  const z = b.d/2-.85-largo/2;
  let n=0;
  const pieza = (dx,y,dz,w,h,d,c) => poner(piezas,n++,x-lado*dx,y,z+dz,w,h,d,c);
  pieza(0,.43,0,.47,.78,largo,color);
  pieza(0,.86,0,.56,.07,largo+.04,loza);
  pieza(.02,1.71,0,.28,.05,largo,0x714c33);
  pieza(0,.075,-2*z,.75,.12,largo,0x72412d);
  pieza(.06,.28,-2*z,.81,.27,largo,loza);
  pieza(.06,.43,-2*z+.19,.84,.1,largo*.68,acento);
  pieza(.06,.48,-2*z-.33*largo,.64,.14,.32,loza);
  pieza(-.25,.54,-2*z-.5*largo,.07,.93,.08,0x623c22);
  piezas.userData.basico=n;
  for (let k=0;k<3;k++) {
    const u=(k-1)*largo/3;
    pieza(.25,.44,u,.038,.67,largo/3-.032,acento);
    pieza(.281,.63,u,.05,.035,.14,0x302920);
    pieza(.04,1.83,u,.13,.2,.14,k%2?color:loza);
    pieza(.04,1.94,u,.14,.025,.15,0x383437);
  }
  pieza(.01,.9,0,.36,.02,.48,0x777b80);
  pieza(-.14,1.015,.11,.04,.25,.04,0x979fa4);
  pieza(-.055,1.13,.11,.21,.035,.04,0xbbc1c0);
  for (let k=0;k<4;k++) pieza(.06,.49,-2*z+.05+k*.14,.85,.025,.04,color);
  // Alfombra de bandas, con motivos y tonos de cada barrio.
  pieza(.94,.047,-2*z,.84,.012,largo,color);
  for (let k=-3;k<=3;k++) pieza(.94,.055,-2*z+largo*k/8,.8,.006,k%2?.023:.072,k%2?loza:acento);
  piezas.count=n;
  piezas.userData.completo=n;
  piezas.position.set(b.x,0,b.z);
  piezas.name = 'Interior ' + i;
  return piezas;
}

function tela(estilo, bandera) {
  const c=document.createElement('canvas');
  c.width=384; c.height=160;
  const ctx=c.getContext('2d');
  const tonos=paletas[estilo].map(v=>'#'+v.toString(16).padStart(6,'0'));
  if (bandera) {
    const franjas = {positano:['#168457','#fff','#c93534'],alseef:['#248e48','#fff','#222'],
      nubia:['#cc302c','#fff','#151515'],portuario:['#fff','#cc302d'],kirribilli:['#112d63']}[estilo];
    franjas.forEach((color,i)=>{
      ctx.fillStyle=color;
      if(estilo==='positano') ctx.fillRect(i*128,0,128,160);
      else ctx.fillRect(0,i*160/franjas.length,384,Math.ceil(160/franjas.length));
    });
    if (estilo==='alseef') {ctx.fillStyle='#be211e';ctx.fillRect(0,0,89,160);}
    if (estilo==='portuario') {ctx.fillStyle='#174589';ctx.fillRect(0,0,96,80);ctx.fillStyle='white';ctx.font='48px serif';ctx.fillText('★',24,57);}
    if (estilo==='kirribilli') {
      ctx.fillStyle='white'; ctx.font='32px serif';
      for(const [x,y] of [[60,133],[234,66],[280,38],[325,74],[281,138],[294,93]])ctx.fillText('★',x,y);
      for(const [ancho,color] of [[27,'white'],[13,'#cf2836']]){
        ctx.fillStyle=color;ctx.fillRect(0,42-ancho/2,156,ancho);ctx.fillRect(78-ancho/2,0,ancho,84);
      }
    }
    if (estilo==='nubia') {ctx.fillStyle='#ae8534';ctx.beginPath();ctx.ellipse(192,80,14,20,0,0,7);ctx.fill();}
  } else {
    ctx.fillStyle='#493b31';ctx.fillRect(0,0,384,4);
    for(let i=0;i<4;i++){
      ctx.fillStyle=tonos[(i+2)%3];
      const x=6+i*96;
      ctx.fillRect(x+15,3,57,i%2?112:140);
      if(i%2)ctx.fillRect(x,4,88,37);
      ctx.fillStyle='#c1976b';ctx.fillRect(x+20,0,5,13);ctx.fillRect(x+60,0,5,13);
    }
  }
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
  return new T.MeshLambertMaterial({map,alphaTest:.45,side:T.DoubleSide});
}

function luzCalida() {
  const c=document.createElement('canvas');c.width=c.height=64;
  const ctx=c.getContext('2d'), grad=ctx.createRadialGradient(32,32,0,32,32,32);
  grad.addColorStop(0,'#ffd487bc');grad.addColorStop(.5,'#ffae5352');grad.addColorStop(1,'#ffa24300');
  ctx.fillStyle=grad;ctx.fillRect(0,0,64,64);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
  return new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
}

export class Vida {
  constructor(escena,mapa,hora,clima,perfil) {
    this.grupo = new T.Group();
    escena.add(this.grupo);
    this.t=0;
    this.mapa=mapa;
    this.limite=perfil.lod;
    this.casas=casasDe(mapa);
    this.ropas=[];
    this.interiores=[];
    const estilo=mapa.estiloBarrio ?? 'portuario';
    const azar=aleatorio(4242+mapa.id.length);
    const caja = new T.BoxGeometry(), mat = new T.MeshLambertMaterial({vertexColors:false});
    const telas = new Map();
    const calida = hora==='noche' && this.casas.length ? luzCalida() : null;
    const plano = new T.PlaneGeometry();
    this.casas.forEach((b,i)=>{
      const cuarto = habitacion(b,i,estilo,caja,mat);
      this.interiores.push({cuarto,b,centro:new T.Vector3(b.x,1,b.z)});
      this.grupo.add(cuarto);
      if (calida) {
        const piso=new T.Mesh(plano,calida);
        piso.rotation.x=-Math.PI/2;piso.scale.set(Math.min(5,b.w-.6),Math.min(7,b.d-.6),1);
        piso.position.set(b.x,.059,b.z);this.grupo.add(piso);
        for(const s of [-1,1]) {
          const halo=new T.Mesh(plano,calida);
          halo.position.set(b.x+s*(b.w/2-.29),1.5,b.z+b.d*.29);
          halo.rotation.y=-s*Math.PI/2;
          halo.scale.set(Math.min(2.7,b.d*.38),2.9,1);this.grupo.add(halo);
        }
      }
      const bandera=i%2===0;
      if(!telas.has(bandera)) telas.set(bandera,tela(estilo,bandera));
      const paño=new T.Mesh(new T.PlaneGeometry(bandera?1.44:3.15,bandera?.83:1.01,10,4),telas.get(bandera));
      const lado=b.z>0?-1:1;
      paño.position.set(b.x,Math.min(b.h-.65,3.84),b.z+lado*(b.d/2+.58));
      const barra=new T.Mesh(caja,mat);
      barra.position.copy(paño.position);barra.position.y+=bandera?.42:.5;
      barra.scale.set(bandera?1.6:3.28,.027,.032);
      this.grupo.add(paño,barra);
      this.ropas.push({paño,barra});
    });
    const {minX,maxX,minZ,maxZ}=mapa.limites ?? {minX:-20,maxX:20,minZ:-20,maxZ:20};
    this.area={minX,maxX,minZ,maxZ};
    if (clima==='lluvia') escena.traverse(o=>{
      if(o.userData.tipo==='suelo' && o.material?.isMeshStandardMaterial){
        o.material=o.material.clone(); o.material.roughness=.24; o.material.color.multiplyScalar(.75);
      }
    });
    if(clima==='lluvia'){
      const geo = new T.CircleGeometry(1,24), p=geo.attributes.position;
      for(let i=1;i<p.count;i++) {
        const r=.83+.17*Math.sin(i*2.1);
        p.setXY(i,p.getX(i)*r,p.getY(i)*r);
      }
      geo.rotateX(-Math.PI/2);
      const agua=new T.MeshStandardMaterial({color:0x69819a,roughness:.09,metalness:.35,transparent:true,opacity:.52,depthWrite:false});
      const manchas=new T.InstancedMesh(geo,agua,36);
      let n=0;
      this.charcos=[];
      for(let i=0;i<130 && n<36;i++){
        const x=minX+2+azar()*(maxX-minX-4),z=minZ+2+azar()*(maxZ-minZ-4);
        if(this.casas.some(b=>Math.abs(x-b.x)<b.w/2+1&&Math.abs(z-b.z)<b.d/2+1) ||
          mapa.cajas.some(b=>b.colision && b.y1>.18 && puntoDentroHuella(b,x,z,.6)))continue;
        const w=.5+azar()*1.15,d=.25+azar()*.48;
        poner(manchas,n++,x,.039,z,w,1,d,0xffffff);
        this.charcos.push({x,z,w,d});
      }
      manchas.count=n;this.grupo.add(manchas);
    }
    const cantidad=perfil.fps?12:perfil.efectos?62:30;
    this.hojas=new T.InstancedMesh(plano,new T.MeshLambertMaterial({side:T.DoubleSide}),cantidad);
    this.hojas.frustumCulled=false;
    this.datos=Array.from({length:cantidad},(_,i)=>{
      this.hojas.setColorAt(i,new T.Color([0xdbd6c2,0xb67c38,0x88762e,0xab9359][i%4]));
      return {x:azar(),z:azar(),fase:azar()*6.28};
    });
    this.objeto=new T.Object3D();
    this.grupo.add(this.hojas);
    if (perfil.efectos && clima==='despejado') {
      const geo=new T.BufferGeometry(), puntos=new Float32Array(3*200);
      for(let i=0;i<puntos.length;i++) puntos[i]=(azar()-.5)*(i%3===1?6:24);
      geo.setAttribute('position',new T.BufferAttribute(puntos,3));
      this.polvo=new T.Points(geo,new T.PointsMaterial({size:.027,opacity:.31,transparent:true,color:0xf5dfb1,depthWrite:false}));
      this.grupo.add(this.polvo);
    }
    this.viento=new Set();
    escena.traverse(o=>{ if(o.material?.userData?.brisa)this.viento.add(o.material.userData.brisa); });
  }

  actualizar(dt,camara) {
    const t=this.t+=dt, ojo=camara.position;
    for(const v of this.viento)v.value=t;
    for(const {cuarto,b,centro} of this.interiores){
      const d=ojo.distanceTo(centro);
      cuarto.visible=d<Math.max(b.w,b.d) || !oculto(this.mapa.cajas,ojo,centro,b.w/2,1.1,b.d/2);
      cuarto.count=d>this.limite ? cuarto.userData.basico : cuarto.userData.completo;
    }
    this.ropas.forEach(({paño,barra},i)=>{
      const d=ojo.distanceTo(paño.position);
      barra.visible=paño.visible=d<this.limite*2;
      if(!paño.visible)return;
      const {position:p,uv}=paño.geometry.attributes;
      for(let k=0;k<p.count;k++){
        const peso=1-uv.getY(k);
        p.setZ(k,peso*(.09+.13*Math.sin(t*3.5+i+uv.getX(k)*9+peso*3)+.055*Math.sin(t*5+uv.getX(k)*17)));
      }
      p.needsUpdate=true;
      paño.geometry.computeVertexNormals();
    });
    const {minX,maxX,minZ,maxZ}=this.area;
    this.datos.forEach(({x,z,fase},i)=>{
      const o=this.objeto, a=fase+t;
      o.position.set(minX+((x+t*.018)%1)*(maxX-minX),.078+.34*Math.max(0,Math.sin(a))**4,minZ+z*(maxZ-minZ)+Math.sin(a)*.56);
      o.rotation.set(-1.5+.5*Math.cos(a),Math.sin(a),a);
      o.scale.set(i%4?.058:.16,i%4?.105:.20,1);o.updateMatrix();
      this.hojas.setMatrixAt(i,o.matrix);
    });
    this.hojas.instanceMatrix.needsUpdate=true;
    if(this.polvo)this.polvo.position.set(ojo.x+Math.sin(t),ojo.y+Math.sin(t*.62),ojo.z);
  }
}
