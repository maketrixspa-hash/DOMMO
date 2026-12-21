import { alturaApoyo } from './detalle.js';
import { Vector3, Quaternion, MathUtils } from 'three';
import movimientos from './movimientos.json' with { type: 'json' };
import { JUGADOR } from '../../../shared/constantes.js';

const { lerp, clamp, smoothstep: suave } = MathUtils;
const TAU = Math.PI * 2;
// Curvas generadas en Blender. El recorrido gobierna la fase, de modo que
// el mismo apoyo sirve a cualquier velocidad y frecuencia de pantalla.
export function muestra(clip, fase, canal) {
  const datos = movimientos[clip];
  const f = clamp(fase, 0, 1) * (datos.length - 1);
  const i = Math.min(datos.length - 2, Math.floor(f));
  return lerp(datos[i][canal], datos[i + 1][canal], f - i);
}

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
    arranque:1, freno:1, velocidad:0, lateral:0, frontal:0, impacto:0, enAire:false, desdeCaida:1,
    barrida:0, recorrido:0, faseBarrida:0, pecho:0, hombro:0, apoyoMano:0, alzaMano:0, lider:1, desvio:0, entrada:false, avance:0, costado:0,
    impulso:0, cambioLateral:0, giro:0, yaw:null, gateo:0, fraccionTendido:0,
    pies: lados.map(() => ({ meta:new Vector3(), cadera:new Vector3(), giro:0 })),
    inversa:new Quaternion(), orientacion:new Quaternion(), vector:new Vector3(),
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
function resolver(p,pierna,pie) {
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
    .multiply(m.orientacion.setFromAxisAngle(ejeY,pie.apertura))
    .multiply(m.orientacion.setFromAxisAngle(ejeX,flexion));
  pierna.rodilla.rotation.x=-rodilla;
  const tobillo=pierna.tobillo.quaternion;
  tobillo.copy(p.cadera.quaternion).multiply(q).multiply(pierna.rodilla.quaternion).invert()
    .multiply(m.orientacion.setFromAxisAngle(ejeX,pie.giro));
}
const ejeX=new Vector3(1,0,0), ejeY=new Vector3(0,1,0), ejeZ=new Vector3(0,0,1);

// La vista del jugador y el esqueleto comparten la misma transición.
export function pesoBarrida(restante) {
  if (!(restante>0)) return 0;
  return muestra('barrida',1-restante/JUGADOR.duracionBarrida,0);
}

// El reloj llega en segundos restantes desde la simulación. El pie que
// entraba en apoyo al arrancar la barrida sigue delante aunque el jugador gire.
function actualizarBarrida(p,dt,e) {
  const m=p.marcha;
  if (e.barrida>0 && !p.muerto) {
    if (!m.entrada) {
      m.lider=Math.cos(p.fase+.32)>0 ? -1 : 1;
      m.entrada=true;
    }
    const t=JUGADOR.duracionBarrida-e.barrida;
    m.faseBarrida=clamp(t/JUGADOR.duracionBarrida,0,1);
    m.recorrido=suave(t,.08,JUGADOR.duracionBarrida);
    m.barrida=pesoBarrida(e.barrida);
    // La pelvis sigue la trayectoria, sin dar vuelta el tronco al ir hacia atrás.
    const angulo=Math.atan2(-p.pasoLateral,Math.max(.9,Math.abs(p.pasoFrontal)));
    m.desvio=lerp(m.desvio,angulo*.71,1-Math.exp(-dt*20));
  } else {
    m.entrada=false;
    m.barrida=Math.max(0,m.barrida-dt/.16);
    if (!m.barrida) m.desvio=0;
  }
}

// Inercia al arrancar, frenar o cambiar de dirección. El pecho acompaña
// los pies con algo de retraso sin sacudir la cabeza con cada zancada.
function inercia(p,dt) {
  const m=p.marcha, yaw=p.grupo?.rotation.y ?? 0;
  const giro=yaw-(m.yaw ?? yaw);
  m.yaw=yaw;
  m.giro=clamp(m.giro*Math.exp(-dt*9)+Math.atan2(Math.sin(giro),Math.cos(giro)),-.48,.48);
  const k=1-Math.exp(-dt*7);
  m.avance=lerp(m.avance,p.pasoFrontal,k);
  m.costado=lerp(m.costado,p.pasoLateral,k);
  m.impulso=clamp((p.pasoFrontal-m.avance)*.062,-.135,.135);
  m.cambioLateral=clamp((p.pasoLateral-m.costado)*.064,-.14,.14);
}

export function moverPiernas(p,dt,e) {
  const m=p.marcha;
  actualizarBarrida(p,dt,e);
  inercia(p,dt);
  const v=Math.hypot(p.pasoFrontal,p.pasoLateral);
  const pr=p.tendidoSuave, ag=p.agachadoSuave*(1-pr), aire=p.aireSuave;
  const barrida=m.barrida*(1-pr);
  const carrera=suave(v,2.45,4.95)*(1-ag)*(1-pr)*(1-barrida);
  const actividad=suave(v,.025,.85)*(1-aire)*(1-barrida);
  const lateral=p.pasoLateral/Math.max(.1,v), frontal=p.pasoFrontal/Math.max(.1,v);
  const costado=Math.abs(lateral);
  const longitudBase=(1.02+.275*Math.min(v,5.45)+.36*carrera)*m.longitud*(1-.23*ag);
  const apoyo=lerp(.61,.32,carrera)-.115*costado;
  // También limita el paso cuando aún hay impulso al terminar una barrida.
  const longitud=Math.min(.89/apoyo,lerp(lerp(longitudBase,Math.max(.82,v/2.55),costado*costado),1.02*m.longitud,pr));
  p.fase=(p.fase+TAU*dt*Math.min(v/longitud,2.55)*(1-.84*aire)*(1-barrida))%TAU;
  const ciclo=p.fase/TAU;
  const osc=Math.cos(p.fase-.12);
  const peso=Math.sin(p.fase+.12);
  const respiracion=Math.sin(p.t*m.respiracion+m.desfase);
  const reposo=Math.sin(p.t*.84+m.desfase)*(1-actividad)*(1-aire);
  // Los gestos de inicio y fin se reproducen una sola vez al cruzar el umbral.
  if (m.velocidad<2.8 && v>=2.8 && frontal>.5 && !e.barrida && !e.agachado && pr<.1 && aire<.1) m.arranque=0;
  if (m.velocidad>.78 && v<=.78 && e.tendido && pr>.9) m.freno=0;
  m.velocidad=v;
  m.arranque=Math.min(1,m.arranque+dt/.42);
  m.freno=Math.min(1,m.freno+dt/.36);
  m.actividad=actividad;
  m.ritmo=carrera;
  m.frontal=frontal;
  m.lateral=lateral;
  m.apoyo=peso;
  m.gateo=pr*Math.max(actividad,1-suave(m.freno,.24,1))*(1-aire);
  if(m.enAire && e.enSuelo!==false) m.desdeCaida=0;
  m.enAire=e.enSuelo===false;
  m.desdeCaida+=dt;
  m.impacto=Math.sin(Math.PI*Math.min(1,m.desdeCaida/.26))*(1-ag);
  const pasoActivo=actividad*(1-pr), gateo=m.gateo;
  const correr=carrera*suave(frontal,.3,.91)*(1-aire);
  const deslizar=m.faseBarrida;
  const principal=p.arma === 'cuchillo' ? 'ligera' : p.fusil?.agarre?.pistola ? 'corta' : 'correr';
  const grupo=frontal<0 ? 'atras' : principal;
  const strafe=lateral<0 ? 'izquierda' : 'derecha';
  const deLado=suave(costado,.32,.93);
  const captura=(t,n)=>lerp(muestra(grupo,t,n),muestra(strafe,t,n),deLado);
  const pesoCaptura=carrera*(1-aire);
  // Un brazo busca el suelo mientras la rodilla opuesta recupera.
  const arrastre=frontal<0 ? 1-ciclo : ciclo;
  m.apoyoMano=muestra('arrastre',arrastre,3);
  m.alzaMano=muestra('arrastre',arrastre,4)+muestra('freno',m.freno,0)*(1-actividad);
  m.pecho=lerp(.12*carrera,captura(ciclo,4),pesoCaptura)+muestra('arranque',m.arranque,1)*correr;
  m.hombro=lerp(.061*Math.cos(p.fase-.21),captura(ciclo,5),pesoCaptura);
  m.torsionSuelo=(muestra('arrastre',arrastre,5)+muestra('freno',m.freno,1)*(1-actividad))*gateo;
  m.ladeoBarrida=muestra('barrida',deslizar,6)*barrida*m.lider;
  m.reclinado=muestra('barrida',deslizar,2)*barrida;
  const erguido=(1-pr)*(1-barrida);
  p.cadera.position.x=(-peso*.036*pasoActivo*(1-.58*carrera)+.018*reposo)*erguido
    +.047*peso*gateo-.067*m.lider*barrida;
  p.cadera.position.z=(ag*.087+.006*respiracion)*erguido-.062*barrida+.03*pr+.032*Math.sin(p.fase*2-.34)*gateo;
  p.cadera.rotation.x=-1.48*pr;
  p.cadera.rotation.y=(-(.116*osc+.04*correr*Math.cos(p.fase-.36))*pasoActivo*frontal+.026*reposo-.64*m.giro)*erguido
    +(m.desvio+m.lider*muestra('barrida',deslizar,5))*barrida;
  p.cadera.rotation.z=(.044*peso*pasoActivo-.019*reposo)*erguido+.082*m.lider*barrida+m.torsionSuelo;
  m.inversa.copy(p.cadera.quaternion).invert();
  const rebote=-Math.cos(2*p.fase-(carrera*1.72+.34));
  let pelvis=p.alturaCadera-.012-.324*ag-.065*m.impacto
    +pasoActivo*(-.038+.022*rebote+.029*carrera*rebote)+.0025*respiracion;
  pelvis=lerp(pelvis,p.alturaCadera+captura(ciclo,3)-.045*m.impacto,pesoCaptura);
  pelvis+=muestra('arranque',m.arranque,0)*correr;
  pelvis=lerp(pelvis,muestra('barrida',deslizar,1)+.003*respiracion,barrida);
  pelvis=lerp(pelvis,.226+.012*gateo*rebote,pr)-.047*Math.sin(pr*Math.PI);
  const pieBase=p.alturaCadera-.04-p.largoMuslo-p.largoPantorrilla;
  for(let i=0;i<2;i++) {
    const s=i===0?-1:1, lado=lados[i], pierna=p.piernas[lado];
    const pie=paso((ciclo+i*.5)%1,apoyo,longitud,carrera,m.pies[i]);
    const delante=m.lider===s;
    const fasePie=(ciclo+i*.5)%1;
    if (pesoCaptura>0) {
      pie.avance=lerp(pie.avance,longitud*captura(fasePie,0),correr);
      pie.alza=lerp(pie.alza,captura(fasePie,1),pesoCaptura);
      pie.giro=lerp(pie.giro,captura(fasePie,2),correr);
    }
    const faseSuelo=(arrastre+(1-i)*.5)%1;
    const traccion=pr*actividad*muestra('arrastre',faseSuelo,0);
    const apertura=pr*actividad*muestra('arrastre',faseSuelo,1);
    const giro=pie.giro*actividad*frontal*(1-.6*ag)*(frontal<0 ? .58 : 1)*(1-pr)-.22*aire
      +barrida*(delante ? .94-.29*m.recorrido : -1.18)+pr*lerp(-1.28,muestra('arrastre',faseSuelo,2),gateo);
    pie.giro=giro;
    const pivote=giro<0?-.207:.107;
    const seno=Math.sin(giro), coseno=Math.cos(giro);
    const giroY=pieBase*(coseno-1)+pivote*seno;
    const giroZ=pivote*(1-coseno)+pieBase*seno;
    const desplazamiento=pie.avance*pasoActivo;
    const ancho=Math.abs(pierna.cadera.position.x)+.043-.055*correr+.04*ag+.096*costado*actividad;
    // Mantener los pies en carriles separados en desplazamiento lateral.
    const x=s*ancho+desplazamiento*lateral;
    pie.meta.set(s*Math.max(.041,s*x),pieBase+giroY+pie.alza*pasoActivo*(1-.4*ag)+aire*(.14+.044*s),
      -desplazamiento*frontal+giroZ+s*(.036*(1-actividad)+costado*.067*actividad)+(.06-.13*s)*aire);
    if (e.mapa && !p.muerto) {
      const {x,y,z} = p.grupo.position, yaw = p.grupo.rotation.y;
      const cos = Math.cos(yaw), sin = Math.sin(yaw);
      const suelo = alturaApoyo(e.mapa,x+pie.meta.x*cos+pie.meta.z*sin,y,z-pie.meta.x*sin+pie.meta.z*cos);
      pie.desnivel = lerp(pie.desnivel ?? 0, suelo, 1-Math.exp(-dt*23));
      pie.meta.y += pie.desnivel * (1-pr) * (1-barrida) * (1-aire);
    }
    // Talón delante, rodilla y punta de la bota contraria apoyadas detrás.
    // Al gatear, la pierna que se recoge abre también la rodilla.
    if (barrida>0) {
      const rot=p.cadera.rotation.y, cos=Math.cos(rot), sen=Math.sin(rot);
      const dx=s*(delante ? .18 : .22), dz=delante ? -muestra('barrida',deslizar,3) : muestra('barrida',deslizar,4);
      pie.meta.x=lerp(pie.meta.x,p.cadera.position.x+cos*dx+sen*dz,barrida);
      pie.meta.z=lerp(pie.meta.z,p.cadera.position.z-sen*dx+cos*dz,barrida);
    }
    if (pr>0) {
      pie.meta.x=lerp(pie.meta.x,s*(.222+.144*apertura),pr);
      pie.meta.z=lerp(pie.meta.z,.811-.236*traccion,pr);
    }
    pie.apertura=-s*((delante ? .1 : .14)*barrida+.1*ag*(1-barrida)
      +pr*(.49+.81*apertura)+.54*Math.sin(pr*Math.PI));
    const c=pie.cadera.copy(pierna.cadera.position).applyQuaternion(p.cadera.quaternion);
    const dx=pie.meta.x-c.x-p.cadera.position.x, dz=pie.meta.z-c.z-p.cadera.position.z;
    const alcance=p.largoMuslo+p.largoPantorrilla-.004;
    const limite=pie.meta.y-c.y+Math.sqrt(Math.max(.01,alcance*alcance-dx*dx-dz*dz));
    // Mínimo redondeado para evitar golpes de rodilla al extender la pierna.
    pelvis=Math.min(pelvis,limite)-Math.max(0,.026-Math.abs(pelvis-limite))**2/.104;
  }
  p.cadera.position.y=pelvis;
  for(let i=0;i<2;i++) resolver(p,p.piernas[lados[i]],m.pies[i]);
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
