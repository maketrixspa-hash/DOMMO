// Modo espectador de salas privadas: vista táctica en vivo (mapa desde arriba) con los dos jugadores, su salud,
// el marcador, el tiempo, el humo y las bajas. Sirve para que un amigo mire o para transmitir. Solo lectura.
import { urlWebSocket } from './servidor.js';
import { MAPAS } from '../../shared/mapas/index.js';
import { clonarMundo, aplicarEstadoDinamicos } from '../../shared/dinamicos.js';
import { ARMAS } from '../../shared/constantes.js';

const $ = (s) => document.querySelector(s);
const COLORES = { A: '#8cf0cf', B: '#ff9679' };

export function abrirEspectador(codigo) {
  const pantalla = $('#pantalla-espectador');
  const lienzo = $('#lienzo-espectador');
  const g = lienzo.getContext('2d');
  const info = $('#info-espectador'), feed = $('#feed-espectador');
  $('#menu').hidden = true;
  pantalla.hidden = false;
  info.textContent = `Conectando a la sala ${codigo}…`;
  let mapa = null, estado = null, anterior = null, tEstado = 0, cerrado = false, socket = null, intentos = 0;
  const nombres = {};

  function conectar() {
    socket = new WebSocket(urlWebSocket());
    socket.onopen = () => { intentos = 0; socket.send(JSON.stringify({ t: 'mirar', codigo })); };
    socket.onmessage = (e) => {
      let m;
      try { m = JSON.parse(e.data); } catch { return; }
      if (m.t === 'espectador') {
        mapa = MAPAS[m.mapa] ? clonarMundo(MAPAS[m.mapa]) : null; // copia: puertas y vidrios cambian durante el duelo
        $('#titulo-espectador').textContent = `${mapa?.nombre ?? 'Sala'} · ${ARMAS[m.arma]?.nombre ?? ''} · sala ${m.codigo}`;
      } else if (m.t === 'estado') {
        if (m.mapa && MAPAS[m.mapa] && mapa?.id !== m.mapa) {
          mapa = clonarMundo(MAPAS[m.mapa]);
          estado = null;
          $('#titulo-espectador').textContent = mapa.nombre + ' · Sala privada';
        }
        anterior = estado; estado = m; tEstado = performance.now();
        if (mapa && m.dinamicos) aplicarEstadoDinamicos(mapa, m.dinamicos);
        for (const j of m.jugadores) nombres[j.id] = j.nombre;
      } else if (m.t === 'eventos') {
        for (const ev of m.e) {
          if (ev.tipo === 'muerte') agregar(`${nombres[ev.de] ?? 'Alguien'} eliminó a ${nombres[ev.id] ?? 'su rival'}${ev.zona === 'cabeza' ? ' (cabeza)' : ''}`);
          else if (ev.tipo === 'fin_ronda') agregar(ev.resultado === 'empate' ? 'Ronda empatada' : `Ronda para ${nombreLado(ev.resultado)}`);
          else if (ev.tipo === 'granada') agregar(`${nombres[ev.id] ?? 'Alguien'} lanzó ${ev.granada.tipo === 'humo' ? 'humo' : 'una cegadora'}`);
          else if (ev.tipo === 'fin_duelo') agregar(ev.resultado.ganador ? `¡${nombreLado(ev.resultado.ganador)} gana el duelo!` : 'Duelo sin ganador');
        }
      } else if (m.t === 'error') {
        info.textContent = m.motivo === 'espectadores_llena' ? 'La sala ya tiene el máximo de espectadores.' : 'No existe esa sala privada (o ya cerró).';
        cerrado = true;
        socket.close();
      }
    };
    socket.onclose = () => {
      if (cerrado) return;
      info.textContent = 'Se cortó la conexión. Reintentando…';
      setTimeout(conectar, Math.min(8000, 1000 * 2 ** intentos++));
    };
  }
  const nombreLado = (lado) => estado?.jugadores.filter(j => j.lado === lado).map(j => j.nombre).join(' + ') || `Lado ${lado}`;
  function agregar(texto) {
    const li = document.createElement('li');
    li.textContent = texto;
    feed.prepend(li);
    while (feed.children.length > 8) feed.lastChild.remove();
  }

  function dibujar() {
    if (cerrado && !estado) return;
    requestAnimationFrame(dibujar);
    const ancho = (lienzo.width = lienzo.clientWidth * devicePixelRatio), alto = (lienzo.height = lienzo.clientHeight * devicePixelRatio);
    g.fillStyle = '#121812';
    g.fillRect(0, 0, ancho, alto);
    if (!mapa || !estado) return;
    const L = mapa.limites;
    const escala = Math.min(ancho / (L.maxX - L.minX + 6), alto / (L.maxZ - L.minZ + 6));
    g.save();
    g.translate(ancho / 2 - ((L.maxX + L.minX) / 2) * escala, alto / 2 - ((L.maxZ + L.minZ) / 2) * escala);
    for (const c of mapa.cajas) {
      if (!c.colision || c.y0 > 1.5 || c.y1 < .4) continue;
      g.save();
      g.translate(c.cx * escala, c.cz * escala);
      g.rotate(-c.rot);
      g.fillStyle = c.y1 > 1.6 ? '#596158' : '#394540';
      g.fillRect(-c.hw * escala, -c.hd * escala, 2 * c.hw * escala, 2 * c.hd * escala);
      g.restore();
    }
    for (const n of estado.nubes ?? []) {
      g.fillStyle = 'rgba(200,200,200,.45)';
      g.beginPath(); g.arc(n.x * escala, n.z * escala, (n.radio ?? 3.5) * escala, 0, Math.PI * 2); g.fill();
    }
    // Interpolación simple entre las dos últimas instantáneas (20 por segundo).
    const k = anterior ? Math.min(1, (performance.now() - tEstado) / 50) : 1;
    for (const j of estado.jugadores) {
      const p = anterior?.jugadores.find((x) => x.id === j.id)?.estado ?? j.estado, e = j.estado;
      const x = (p.x + (e.x - p.x) * k) * escala, z = (p.z + (e.z - p.z) * k) * escala;
      g.strokeStyle = g.fillStyle = COLORES[j.lado];
      g.lineWidth = 3 * devicePixelRatio;
      g.beginPath(); g.arc(x, z, 7 * devicePixelRatio, 0, Math.PI * 2);
      if (j.vivo) g.fill(); else g.stroke();
      if (j.vivo) {
        g.beginPath(); g.moveTo(x, z); g.lineTo(x - 22 * devicePixelRatio * Math.sin(e.yaw), z - 22 * devicePixelRatio * Math.cos(e.yaw)); g.stroke();
      }
      g.font = `${13 * devicePixelRatio}px system-ui`;
      g.fillText(`${j.nombre} · ${j.salud}${j.chaleco ? ' 🛡' : ''}`, x + 10 * devicePixelRatio, z - 10 * devicePixelRatio);
    }
    g.restore();
    const [a, b] = ['A', 'B'].map(nombreLado);
    const tiempo = Math.max(0, Math.ceil(estado.tiempo ?? 0));
    info.textContent = `${a} ${estado.puntos.A} – ${estado.puntos.B} ${b} · Ronda ${estado.ronda} · ${estado.fase === 'jugando' ? `${Math.floor(tiempo / 60)}:${String(tiempo % 60).padStart(2, '0')}` : ({ espera: 'Esperando jugadores', previa: 'Cuenta regresiva', fin_ronda: 'Fin de ronda', fin_duelo: 'Duelo terminado' })[estado.fase] ?? ''}`;
  }

  $('#salir-espectador').onclick = () => {
    cerrado = true;
    socket?.close();
    pantalla.hidden = true;
    $('#menu').hidden = false;
    history.replaceState(null, '', location.pathname);
  };
  conectar();
  requestAnimationFrame(dibujar);
}
