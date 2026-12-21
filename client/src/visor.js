import { Vida } from './render/vida.js';
import * as T from 'three';
import { historial, buscarCuadro } from './archivo.js';
import { MAPAS } from '../../shared/mapas/index.js';
import { clonarMundo, aplicarEstadoDinamicos } from '../../shared/dinamicos.js';
import { construirEscenario } from './render/escenario.js';
import { cargarModelos } from './render/modelos.js';
import { prepararBarrio } from './render/materialesBarrios.js';
import { Personaje, PERFILES } from './render/personaje.js';
import { aplicarHora, Clima } from './render/ambiente.js';
import { fijarCalidad } from './render/materiales.js';
import { ajustarTexturas } from './render/memoria.js';
import { CALIDADES } from './calidades.js';
import { puntoOjos } from '../../shared/fisica.js';

const $ = selector => document.querySelector(selector);
const lista = $('#lista'), estado = $('#estado'), barra = $('#tiempo'), canvas = $('canvas'), actor = $('#actor');
const reloj = ms => Math.floor(ms/60000) + ':' + String(Math.floor(ms/1000)%60).padStart(2,'0');
const abrir = id => { location.hash = id; location.reload(); };
async function iniciar() {
  const ids = (await historial('listar')).reverse();
  if (!ids.length) {
    estado.textContent = 'Todavía no hay duelos guardados. Completa una práctica o partida en línea.';
    lista.disabled = $('#borrar').disabled = true;
    return;
  }
  for (const id of ids) lista.add(new Option(new Date(id).toLocaleString('es-CL'), id));
  const id = ids.includes(+location.hash.slice(1)) ? +location.hash.slice(1) : ids[0];
  lista.value = id;
  lista.onchange = () => abrir(lista.value);
  $('#borrar').onclick = async () => {
    if (!confirm('¿Eliminar esta repetición de este navegador?')) return;
    await historial('borrar', id);
    abrir('');
  };
  const a = await historial('ver', id), mapa = clonarMundo(MAPAS[a.mapa]);
  estado.textContent = 'Preparando ' + mapa.nombre + '…';
  fijarCalidad('ahorro');
  const armas = [...new Set(a.cuadros.flatMap(c => c.p.map(p => p[13])))];
  await Promise.all([cargarModelos({ ahorro: true, mapa: a.mapa, personajes: a.actores, armas, estricto: true }),
    mapa.estiloBarrio && prepararBarrio(mapa.estiloBarrio, true)]);
  const render = new T.WebGLRenderer({canvas, powerPreference:'low-power'});
  render.toneMapping = T.ACESFilmicToneMapping;
  render.toneMappingExposure = .68;
  const escena = new T.Scene(), cam = new T.PerspectiveCamera(65, 16/9, .045, 900);
  const lugar = construirEscenario(mapa, { ligero:true, sombras:false });
  escena.add(lugar.grupo);
  escena.fog = lugar.niebla;
  aplicarHora(lugar, escena, mapa, a.hora, {ligero:true});
  const barrio = new Vida(escena,mapa,a.hora,a.clima,CALIDADES.ahorro);
  const clima = new Clima(escena, a.clima, {ligero:true});
  const modelos = a.actores.map((id,i) => {
    const modelo = new Personaje(id, {sombras:false, arma:a.cuadros[0].p[i][13]});
    actor.add(new Option((i ? 'J'+(i+1) : 'Tú') + ' · ' + PERFILES[id].nombre, i));
    escena.add(modelo.grupo);
    return modelo;
  });
  ajustarTexturas(escena, CALIDADES.ahorro);
  $('#visor').hidden = false;
  estado.textContent = [mapa.nombre, a.resultado, a.puntos?.join(' – ')].filter(Boolean).join(' · ');
  const fin = a.cuadros.at(-1).t;
  barra.max = fin;
  let tiempo = 0, activo = true, antes = 0, dinamicos, ronda, refrescar = true;
  function reproducir(play) {
    activo = play;
    $('#ver').textContent = play ? 'Pausa' : tiempo >= fin ? 'Repetir' : 'Continuar';
  }
  $('#ver').onclick = () => { if (tiempo >= fin) tiempo = 0; reproducir(!activo); };
  barra.oninput = () => { tiempo = +barra.value; refrescar = true; };
  for (const e of [actor, $('#camara')]) e.onchange = () => { refrescar = true; };
  window.onresize = () => { refrescar = true; };
  function cuadro(t) {
    requestAnimationFrame(cuadro);
    if (document.hidden || (!activo && !refrescar)) { antes = t; return; }
    if (t - antes < 33) return;
    const dt = Math.min(.12, (t-antes)/1000);
    antes = t;
    const ancho = Math.min(960, canvas.clientWidth), alto = Math.round(ancho * canvas.clientHeight / canvas.clientWidth);
    if (canvas.width !== ancho || canvas.height !== alto) {
      render.setSize(ancho,alto,false); cam.aspect = ancho/alto; cam.updateProjectionMatrix();
    }
    if (activo) tiempo = Math.min(fin, tiempo + dt * 1000 * +$('#ritmo').value);
    if (tiempo >= fin) reproducir(false);
    barra.value = tiempo;
    const c = buscarCuadro(a.cuadros, tiempo);
    const foco = +actor.value, vista = $('#camara').selectedIndex;
    $('output').textContent = 'Ronda ' + c.r + ' · ' + reloj(tiempo) + ' / ' + reloj(fin);
    if (dinamicos !== c.d) {
      for (const cambio of aplicarEstadoDinamicos(mapa,c.d)) lugar.dinamica(cambio.id,cambio);
      dinamicos = c.d;
    }
    lugar.animar?.(dt);
    for (const m of lugar.grupo.children) if (m.userData.tipo === 'techo') m.visible = vista !== 2;
    c.p.forEach(([x,y,z,yaw,pitch,vx,vz,barrida,inclinacion,agachado,tendido,enSuelo,salud,arma,accion], i) => {
      const m = modelos[i], sin = Math.sin(yaw), cos = Math.cos(yaw);
      if (ronda !== c.r || (salud > 0 && m.muerto)) m.revivir();
      m.grupo.position.set(x,y,z); m.grupo.rotation.y = yaw;
      m.grupo.visible = i !== foco || vista !== 1;
      m.equiparArma(arma);
      if (salud <= 0) m.morir();
      else if (salud < m.saludAnterior) m.recibirImpacto();
      if (accion && !m.accion) m.disparar();
      m.accion = accion; m.saludAnterior = salud;
      const pose = {x,y,z,yaw,pitch,agachado,tendido,barrida,inclinacion,enSuelo,mapa};
      m.actualizar(dt * +$('#ritmo').value, {...pose,adelante:-sin*vx-cos*vz,derecha:cos*vx-sin*vz});
      if (i !== foco) return;
      const ojo = new T.Vector3(...puntoOjos(pose));
      if (vista === 1) { cam.position.copy(ojo); cam.rotation.set(pitch,yaw,0,'YXZ'); }
      else {
        if (vista === 2) cam.position.set(x,y+18,z+.01);
        else cam.position.set(x+sin*3.25,y+2.3,z+cos*3.25);
        cam.lookAt(ojo);
      }
    });
    ronda = c.r;
    refrescar = false;
    barrio.actualizar(dt,cam);
    clima.actualizar(dt,cam);
    render.render(escena,cam);
  }
  requestAnimationFrame(cuadro);
}
iniciar().catch(error => { console.error(error); estado.textContent = 'No se pudo abrir el historial 3D en este navegador.'; });
