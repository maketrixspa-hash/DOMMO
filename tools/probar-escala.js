import assert from 'node:assert/strict';
import { monitorEventLoopDelay } from 'node:perf_hooks';
import { setTimeout as esperar } from 'node:timers/promises';
import { crearServidor } from '../server/servidor.js';

// La prueba abre un servidor aislado y cuentas invitadas en localhost.
const cantidad = Math.max(1, Math.min(60, Number(process.argv[2]) || 24));
const duracionMs = Math.max(5.5, Math.min(45, Number(process.argv[3]) || 5.5)) * 1000;
const demora = Math.max(0, Math.min(140, Number(process.argv[4]) || 0));
const variacion = Math.max(0, Math.min(35, Number(process.argv[5]) || 0));
const perdida = Math.max(0, Math.min(.15, Number(process.argv[6]) || 0));
const pendientes = new Set();
let mensajes = 0, saltados = 0;

function degradar(accion) {
  if (!demora && !variacion && !perdida) { accion(); return; }
  const n = ++mensajes;
  if ((n * 47 % 100) / 100 < perdida) { saltados++; return; }
  const t = setTimeout(() => { pendientes.delete(t); accion(); }, Math.max(0, demora + Math.sin(n * 2.2) * variacion));
  pendientes.add(t);
}
const servidor = crearServidor({ puerto: 0, host: '127.0.0.1', registro: () => {} });
const puerto = await servidor.escuchar();
const clientes = [];

function conectar(solicitud) {
  return new Promise((resolver, cancelar) => {
    const socket = new WebSocket(`ws://127.0.0.1:${puerto}/ws`);
    const datos = { socket, sala: null, estado: null, estados: 0, entrada: 0, latencias: [], demorasEstados: [] };
    clientes.push(datos);
    const limite = setTimeout(() => cancelar(new Error('Zona de prueba: no llegó la sala.')), 5000);
    socket.addEventListener('error', () => { clearTimeout(limite); cancelar(new Error('No se pudo abrir la conexión local.')); }, { once: true });
    socket.addEventListener('open', () => socket.send(JSON.stringify(solicitud)), { once: true });
    socket.addEventListener('message', (e) => {
      const m = JSON.parse(e.data);
      if (m.t === 'sala') { datos.sala = m; clearTimeout(limite); resolver(datos); }
      if (m.t === 'estado') {
        const llegada = performance.now();
        degradar(() => {
          if (datos.estado && m.tick < datos.estado.tick) return;
          datos.estado = m; datos.estados++;
          datos.demorasEstados.push(performance.now() - llegada);
        });
      }
      if (m.t === 'pong') degradar(() => datos.latencias.push(performance.now() - m.c));
    });
  });
}

const retrasos = monitorEventLoopDelay({ resolution: 5 });
let reloj;
try {
  const anfitriones = await Promise.all(Array.from({ length: cantidad }, (_, i) => conectar({ t: 'crear', nombre: `Vega ${i}`, arma: 'm4a1' })));
  await Promise.all(anfitriones.map(({ sala }, i) => conectar({ t: 'unir', codigo: sala.codigo, nombre: `Risco ${i}`, arma: 'm4a1' })));
  const vence = Date.now() + 7000;
  while (!clientes.every(({ estado }) => estado?.fase === 'jugando') && Date.now() < vence) await esperar(35);
  assert.ok(clientes.every(({ estado }) => estado?.fase === 'jugando'));
  const inicial = clientes.map((c) => c.estados);
  const inicio = performance.now();
  let turno = 0;
  retrasos.enable();
  reloj = setInterval(() => {
    turno++;
    for (const c of clientes) {
      const yo = c.estado.jugadores.find((j) => j.id === c.sala.id);
      const movimiento = Math.floor(turno / 40) % 2 ? -1 : 1;
      const lote = Array.from({ length: 3 }, () => ({ n: ++c.entrada, ronda: c.estado.ronda,
        yaw: yo.estado.yaw, pitch: 0, adelante: movimiento, derecha: .2, disparar: turno % 13 === 0 }));
      const enviar = (m) => degradar(() => { if (c.socket.readyState === WebSocket.OPEN) c.socket.send(JSON.stringify(m)); });
      enviar({ t: 'ent', e: lote });
      if (turno % 10 === 0) enviar({ t: 'ping', c: performance.now() });
    }
  }, 50);
  await esperar(duracionMs);
  const duracion = (performance.now() - inicio) / 1000;
  const frecuencias = clientes.map((c, i) => (c.estados - inicial[i]) / duracion);
  const idas = clientes.flatMap((c) => c.latencias).sort((a, b) => a - b);
  const demorasEstados = clientes.flatMap((c) => c.demorasEstados).sort((a, b) => a - b);
  assert.ok(clientes.every((c) => c.estado.fase === 'jugando' && c.estado.jugadores.find((j) => j.id === c.sala.id)?.ultimaEnt > 200));
  assert.ok(Math.min(...frecuencias) >= (perdida || variacion ? 12 : 16), 'El cliente más lento perdió demasiadas instantáneas.');
  console.log(JSON.stringify({ salas: cantidad, clientes: clientes.length, segundos: +duracion.toFixed(1),
    minimoEstadosPorSegundo: +Math.min(...frecuencias).toFixed(1), idaYVueltaP95Ms: +idas[Math.floor(idas.length * .95)].toFixed(1),
    confirmacionMinima: Math.min(...clientes.map((c) => c.estado.jugadores.find((j) => j.id === c.sala.id).ultimaEnt)),
    demoraEstadoP95Ms: +demorasEstados[Math.floor(demorasEstados.length * .95)].toFixed(1),
    mensajesSimulados: mensajes, saltados, demora, variacion, perdida, demoraBucleP95Ms: +(retrasos.percentile(95) / 1e6).toFixed(1) }, null, 2));
} finally {
  clearInterval(reloj);
  for (const t of pendientes) clearTimeout(t);
  retrasos.disable();
  await servidor.cerrar();
}
