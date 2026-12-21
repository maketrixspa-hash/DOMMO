import { caja, huellaToca } from '../geometria.js';

// Los modelos de estos objetos ya los dibuja el barrio. Las huellas solo
// afectan al movimiento y no crean paredes invisibles para la vista.
export function mobiliario(mapa, cajas) {
  const objetos = [];
  function pieza(nombre,x,z,w,d,h,rot=0,desfase=0,y0=0) {
    objetos.push(caja({id:'objeto_'+objetos.length, tipo:'mobiliario', nombre,
      visual:'ninguno', opaca:false, x:x+Math.sin(rot)*desfase, z:z+Math.cos(rot)*desfase, w,d,h,rot,y0}));
  }
  function banco(x,z,rot) {
    pieza('banca',x,z,1.84,.53,.535,rot,.194);
    pieza('respaldo',x,z,1.84,.11,.98,rot,-.098);
  }
  function puesto(x,z,rot) {
    pieza('mostrador',x,z,2,.75,.88,rot,.39);
    for (const l of [-1,1]) pieza('soporte',x+l*Math.cos(rot),z-l*Math.sin(rot),.09,.09,2.54,rot,.2);
  }
  const tronco = (x,z) => pieza('tronco',x,z,.37,.37,3.5);
  const maceta = (x,z) => pieza('macetero',x,z,.6,.6,.68);
  const estilo = mapa.estiloBarrio;
  const {minX,maxX,minZ,maxZ}=mapa.limites;
  if (estilo) {
    const sidney=estilo==='kirribilli', dubai=estilo==='alseef', egipto=estilo==='nubia';
    if (sidney) { banco(-18,-3.1,0); banco(-18,3.1,Math.PI); }
    if (egipto) for (const x of [-6.3,6.3]) for(const z of [-3.1,11.3]) {
      tronco(x,z);
      banco(x*.76,z,z<0?0:Math.PI);
    }
    for (const b of mapa.edificios) {
      // Un macetero junto al marco izquierdo, fuera del vano de 2,15 m.
      for (const lado of [-1,1]) {
        if (b.w > 7.15) pieza('macetero de fachada',b.x-lado*1.69,b.z+lado*(b.d/2+.4),.56,.56,.64);
        if (b.d > 7.15) pieza('macetero de fachada',b.x+lado*(b.w/2+.4),b.z+lado*1.69,.56,.56,.64);
      }
      const l=Math.sign(b.x)||1, n=Math.sign(b.z)||1;
      const costado=b.x-l*b.w/2, z=b.z+n*(b.d/2-1.24), giro=-l*Math.PI/2;
      const arbol=b.z-n*(b.d/2-.63);
      if (dubai) {
        const frente=b.z-n*b.d/2;
        puesto(b.x+5.5,frente-n*.18,n<0?0:Math.PI);
        tronco(b.x-6.9,frente-n*.58);
      } else if (egipto) {
        if (b.x) puesto(costado-l*.14,z,giro);
        else puesto(-4.68,-6.34,0);
      } else {
        if (b.d>9) banco(costado-l*.24,z,giro);
        if (sidney) for(const p of [arbol,z+n*.56]) tronco(costado-l*1.42,p);
        else tronco(costado-l*.65,arbol);
      }
      if (dubai || egipto) for (let i=0;i<3;i++)
        pieza('rollo',b.x+(b.w/2-.72-i*.52)*l,b.z+b.d/2+.19,.39,.39,1.66+.24*i);
      if (!dubai || n>0) maceta(b.x-b.w/2+.66,b.z+b.d/2+.4);
      for(const s of [-1,1]) {
        if (!b.escalera) maceta(b.x+s*(b.w/2-1.04),b.z+s*(b.d/2-.91));
        if ((b.d-2.15)/2>2.62 && (!b.escalera || b.escalera.terraza))
          pieza('aparador',b.x+s*(b.w/2-.55),b.z+s*(b.d+2.15)/4,.55,1.56,.99);
        for(const k of [-1,1]) pieza('columna',b.x+s*(b.w/2-.46),b.z+k*(b.d/2-.46),.24,.24,2.8);
      }
    }
    for (const s of [-1,1]) {
      if(!dubai) banco(-3.32,s*(maxZ-.48),s<0?0:Math.PI);
      for(const x of [-13,-5.24,5.46,13]) tronco(x,s*(maxZ-((egipto || dubai) ? .69 : .68)));
      for(let z=-maxZ+2;z<maxZ;z+=5.5) if(!dubai||Math.abs(z)>=3)
        tronco((s>0?maxX:minX)-s*.66,z);
    }
  }
  if (mapa.id==='cerro_portuario') {
    for(const z of [-18,-10,10,18]) pieza('bolardo',10.32,z,.08,.08,.48);
    for(const z of [-12,-9,-5,5,9,12]) for(const x of [-.8,2.8]) pieza('macetero',x,z,.29,.22,.18);
  }
  if (mapa.id==='muelle_de_vidrio') for (const s of [-1,1]) {
    for (const z of [-18,0,18]) pieza('poste',s*18.6,z,.1,.1,3.6);
    for (let z=-22;z<=22;z+=4) pieza('pilote',s*13,z,.3,.3,.9);
  }
  if (estilo || mapa.id==='cerro_portuario') for (const b of mapa.edificios ?? cajas.filter(c=>c.abierta && c.id.startsWith('fachada_')).map(c=>({x:c.cx,z:c.cz,w:c.hw*2,d:c.hd*2}))) {
    const l=b.escalera?.x>0?-1:1, largo=Math.min(2.1,b.d/2-1.55);
    const x=b.x+l*(b.w/2-.57), z=b.d/2-.85-largo/2;
    pieza('cocina',x,b.z+z,.56,largo,.9);
    pieza('cama',x-l*.06,b.z-z,.84,largo,.48);
  }
  // Todos los perfiles ven los mismos postes. Se encienden solo de noche.
  for (const [lado,fondo] of [[maxX,minZ],[minX,maxZ],[minX,minZ],[maxX,maxZ]]) {
    for (const [u,v] of [[.7,.7],[.9,.7],[.7,.9],[.9,.9],[.48,.7],[.7,.48],[.48,.9],[.9,.48]]) {
      const x=lado*u, z=fondo*v;
      if ([...cajas,...objetos].some(b=>(b.colision || b.puerta) && huellaToca(b,x,z,1.1))) continue;
      if (Object.values(mapa.apariciones ?? {}).some(p=>Math.hypot(p.x-x,p.z-z)<2)) continue;
      if (mapa.edificios?.some(b=>Math.abs(x-b.x)<b.w/2+1 && Math.abs(z-b.z)<b.d/2+1)) continue;
      pieza('foco',x,z,.2,.2,6);
      break;
    }
  }
  return objetos;
}
