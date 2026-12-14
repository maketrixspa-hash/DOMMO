import { Vector3, Quaternion, MathUtils } from 'three';

const { lerp, clamp, smoothstep: suave } = MathUtils;
const TAU = Math.PI * 2;
const lados = ['izq','der'];
// Semillas fijas para evitar movimientos simultáneos en el visor.
const ritmos = {
  vega:   [0, 1.56, 1.02, .95],
  risco:  [.34, 1.71, .98, 1.06],
  andes:  [.16, 1.48, 1.04, .93],
  condor: [.68, 1.64, .96, 1.02],
};

export function iniciarMarcha(p) {
  const [fase, respiracion, longitud, gesto] = ritmos[p.id];
  p.fase = fase * TAU;
  p.marcha = {
    respiracion, longitud, gesto, desfase: p.fase, actividad:0, apoyo:0, ritmo:0,
    lateral:0, frontal:0, impacto:0, enAire:false, desdeCaida:1,
    pies: lados.map(() => ({ meta:new Vector3(), cadera:new Vector3(), giro:0 })),
    giroZ:new Quaternion(), inversa:new Quaternion(), orientacion:new Quaternion(), vector:new Vector3(),
  };
}

// En contacto la suela retrocede lo mismo que avanza el cuerpo. En el retorno
// la punta sale primero y el talón prepara la recepción del siguiente paso.
export function paso(fase, apoyo, longitud, carrera, pie) {
  const vuelo = clamp((fase-apoyo)/(1-apoyo),0,1);
  const contacto = Math.min(fase/apoyo,1);
  const distancia = longitud*apoyo;
  const impulso = suave(contacto,.63,1)*(1-suave(vuelo,.08,.78));
  const talon = (1-suave(contacto,0,.24))+suave(vuelo,.68,1);
  const arco = Math.sin(Math.PI*vuelo);
  pie.avance = distancia*(.44-contacto+suave(vuelo,0,1));
  pie.giro = (.19-.115*carrera)*talon - (.48+.48*carrera)*impulso;
  pie.alza = arco*arco*(.079+.18*carrera)*(1+.27*Math.cos(Math.PI*vuelo));
  return pie;
}

// Resolver el triángulo de la pierna en el sistema local de la pelvis.
// La rodilla se flexiona hacia delante incluso al avanzar de lado.
function resolver(p,pierna,pie,s,pr,gateo) {
  const m=p.marcha, a=p.largoMuslo, b=p.largoPantorrilla;
  const destino=m.vector.copy(pie.meta).sub(p.cadera.position).applyQuaternion(m.inversa).sub(pierna.cadera.position);
  const distancia=clamp(destino.length(),Math.abs(a-b)+.001,a+b-.0001);
  const rodilla=Math.acos(clamp((distancia*distancia-a*a-b*b)/(2*a*b),-1,1));
  const lateral=Math.atan2(destino.x,Math.hypot(destino.y,destino.z));
  const flexion=Math.atan2(b*Math.sin(rodilla),a+b*Math.cos(rodilla));
  const giroFrontal=Math.atan2(-destino.z,-destino.y);
  const q=pierna.cadera.quaternion;
  q.setFromAxisAngle(ejeX,giroFrontal)
    .multiply(m.orientacion.setFromAxisAngle(ejeZ,lateral))
    .multiply(m.orientacion.setFromAxisAngle(ejeX,flexion));
  pierna.rodilla.rotation.x=-rodilla;
  const tobillo=pierna.tobillo.quaternion;
  tobillo.copy(p.cadera.quaternion).multiply(q).multiply(pierna.rodilla.quaternion).invert()
    .multiply(m.orientacion.setFromAxisAngle(ejeX,pie.giro));
  if (pr>0) {
    const alternancia=s*Math.sin(p.fase);
    q.slerp(m.orientacion.setFromAxisAngle(ejeX,-.08+.12*alternancia*gateo)
      .multiply(m.giroZ.setFromAxisAngle(ejeZ,s*(.11+.16*(1+alternancia)*gateo))),pr);
    pierna.rodilla.rotation.x=lerp(-rodilla,-.07-.27*Math.max(0,alternancia)*gateo,pr);
    tobillo.slerp(identidad,pr);
  }
}
const ejeX=new Vector3(1,0,0), ejeZ=new Vector3(0,0,1), identidad=new Quaternion();

export function moverPiernas(p,dt,e) {
  const m=p.marcha;
  const v=Math.hypot(p.pasoFrontal,p.pasoLateral);
  const pr=p.tendidoSuave, ag=p.agachadoSuave*(1-pr), aire=p.aireSuave;
  const carrera=suave(v,2.45,4.95)*(1-ag);
  const actividad=suave(v,.025,.85)*(1-aire);
  const lateral=p.pasoLateral/Math.max(.1,v), frontal=p.pasoFrontal/Math.max(.1,v);
  const costado=Math.abs(lateral);
  const longitudBase=(1.02+.275*Math.min(v,5.45)+.36*carrera)*m.longitud*(1-.23*ag);
  const longitud=lerp(longitudBase,Math.max(.82,v/2.55),costado*costado);
  const apoyo=lerp(.61,.32,carrera)-.115*costado;
  p.fase=(p.fase+TAU*dt*Math.min(v/longitud,2.55)*(1-.84*aire))%TAU;
  const ciclo=p.fase/TAU;
  const osc=Math.cos(p.fase-.12);
  const peso=Math.sin(p.fase+.12);
  const respiracion=Math.sin(p.t*m.respiracion+m.desfase);
  const reposo=Math.sin(p.t*.84+m.desfase)*(1-actividad)*(1-aire);
  m.actividad=actividad;
  m.ritmo=carrera;
  m.frontal=frontal;
  m.lateral=lateral;
  m.apoyo=peso;
  if(m.enAire && e.enSuelo!==false) m.desdeCaida=0;
  m.enAire=e.enSuelo===false;
  m.desdeCaida+=dt;
  m.impacto=Math.sin(Math.PI*Math.min(1,m.desdeCaida/.26))*(1-ag);
  const pasoActivo=actividad*(1-pr);
  p.cadera.position.x=(-peso*.032*pasoActivo*(1-.58*carrera)+.018*reposo)*(1-pr);
  p.cadera.position.z=(ag*.087+.006*respiracion)*(1-pr);
  p.cadera.rotation.y=(-.108*osc*pasoActivo*frontal+.026*reposo)*(1-pr);
  p.cadera.rotation.z=(.036*peso*pasoActivo-.019*reposo)*(1-pr);
  m.inversa.copy(p.cadera.quaternion).invert();
  const rebote=-Math.cos(2*p.fase-(carrera*1.72+.34));
  let pelvis=p.alturaCadera-.012-.324*ag-.065*m.impacto
    +pasoActivo*(-.038+.022*rebote+.029*carrera*rebote)+.0025*respiracion;
  const pieBase=p.alturaCadera-.04-p.largoMuslo-p.largoPantorrilla;
  for(let i=0;i<2;i++) {
    const s=i===0?-1:1, lado=lados[i], pierna=p.piernas[lado];
    const pie=paso((ciclo+i*.5)%1,apoyo,longitud,carrera,m.pies[i]);
    const giro=pie.giro*actividad*frontal*(1-.6*ag)*(frontal<0 ? .58 : 1)-.22*aire;
    pie.giro=giro;
    const pivote=giro<0?-.207:.107;
    const seno=Math.sin(giro), coseno=Math.cos(giro);
    const giroY=pieBase*(coseno-1)+pivote*seno;
    const giroZ=pivote*(1-coseno)+pieBase*seno;
    const desplazamiento=pie.avance*actividad;
    const ancho=Math.abs(pierna.cadera.position.x)+.043+.04*ag+.096*costado*actividad;
    // Mantener los pies en carriles separados en desplazamiento lateral.
    const x=s*ancho+desplazamiento*lateral;
    pie.meta.set(s*Math.max(.041,s*x),pieBase+giroY+pie.alza*actividad*(1-.4*ag)+aire*(.14+.044*s),
      -desplazamiento*frontal+giroZ+s*(.036*(1-actividad)+costado*.067*actividad)+(.06-.13*s)*aire);
    const c=pie.cadera.copy(pierna.cadera.position).applyQuaternion(p.cadera.quaternion);
    const dx=pie.meta.x-c.x-p.cadera.position.x, dz=pie.meta.z-c.z-p.cadera.position.z;
    const alcance=p.largoMuslo+p.largoPantorrilla-.004;
    const limite=pie.meta.y-c.y+Math.sqrt(Math.max(.01,alcance*alcance-dx*dx-dz*dz));
    // Mínimo redondeado para evitar golpes de rodilla al extender la pierna.
    pelvis=Math.min(pelvis,limite)-Math.max(0,.026-Math.abs(pelvis-limite))**2/.104;
  }
  p.cadera.position.y=lerp(pelvis,p.alturaCadera,pr);
  for(let i=0;i<2;i++) resolver(p,p.piernas[lados[i]],m.pies[i],i===0?1:-1,pr,pr*Math.min(1,v/1.06));
}

// En partida la altura viene de la simulación. Solo los visores necesitan
// reproducir la anticipación del salto y su trayectoria vertical.
export function saltoDeMuestra(tiempo) {
  const ciclo=tiempo%2.5;
  const vuelo=clamp((ciclo-.58)/.56,0,1);
  const altura=1.54*vuelo*(1-vuelo);
  const flexion=.38*suave(ciclo,.25,.48)*(1-suave(ciclo,.48,.59));
  return { altura, flexion };
}

// En presentación las manos están libres. El brazo contrario acompaña al
// pie adelantado. El antebrazo y la muñeca siguen al hombro con retardo.
export function presentacion(p) {
  const m=p.marcha, a=m.actividad, carrera=m.ritmo;
  const aire=p.aireSuave, ag=p.agachadoSuave;
  const respirar=Math.sin(p.t*m.respiracion+m.desfase);
  const reposo=Math.sin(.84*p.t+m.desfase)*(1-a);
  const giro=Math.cos(p.fase-.21+.64*carrera)*a*m.frontal;
  const mirar=Math.sin(p.t*.73+m.desfase)*.093+Math.sin(p.t*1.37+m.desfase)*.031;
  const lateral=m.lateral*a;
  const impulso=(.36+.215*carrera)*m.gesto;
  p.columna.rotation.set(.016*respirar-.19*carrera-.24*ag-.07*m.impacto-.035*a-.09*aire,
    .05*(1-a)-p.cadera.rotation.y+.096*giro,
    -.024*a*m.apoyo-.067*lateral+.021*reposo);
  p.cuello.rotation.set(.09*carrera+.115*ag,-.058*(1-a)-.073*giro+mirar*(1-.88*a),-.018*reposo);
  p.cabeza.rotation.set(.024+.012*respirar+.067*carrera+.09*ag+.013*a*Math.sin(p.fase*2-.5),
    .32*mirar*(1-a),.011*Math.sin(p.t*1.14+m.desfase));
  for(let i=0;i<2;i++) {
    const lado=lados[i], s=i===0?-1:1;
    const b=p.brazos[lado];
    const paso=s*impulso*giro*(1-.44*ag);
    const flexion=.235+.16*a+.88*carrera+.28*ag+.41*aire;
    const caida=.24+.012*respirar+.022*reposo*s;
    b.hombro.rotation.set(-.10-.30*(flexion-.235)+.22*carrera+paso+.024*respirar+.25*ag+(.71-.29*s)*aire,
      s*(.041+.12*paso),s*(caida+.046*carrera+.16*aire)+.123*lateral*Math.sin(p.fase));
    b.codo.rotation.set(flexion+.127*a*s*Math.cos(p.fase-.59)+.022*reposo,0,-s*(.104+.035*a));
    b.mano.rotation.set(.032+.064*a*s*Math.cos(p.fase-.86),s*.026*respirar,-s*.026);
  }
}
