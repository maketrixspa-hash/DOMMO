// Servidor real con dos clientes WebSocket: sala con código, inicio del duelo, entradas, reconexión,
// sala inexistente (servidor reiniciado) y cierre ordenado (duelo anulado, no abandono).
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, rmdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { barriosInternacionales } from '../shared/mapas/barriosInternacionales.js';
import { crearServidor } from '../server/servidor.js';
import { arenasNuevas } from '../shared/mapas/arenas.js';

class Cliente {
  constructor(puerto) {
    this.ws = new WebSocket(`ws://127.0.0.1:${puerto}/ws`);
    this.mensajes = [];
    this.esperas = [];
    this.ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      this.mensajes.push(m);
      this.esperas = this.esperas.filter((w) => !(w.f(m) && (w.ok(m), true)));
    };
    this.cerrado = new Promise((ok) => { this.ws.onclose = ok; });
    this.abierto = new Promise((ok, mal) => { this.ws.onopen = ok; this.ws.onerror = mal; });
  }
  enviar(m) { this.ws.send(JSON.stringify(m)); }
  esperar(f, ms = 3000) {
    const ya = this.mensajes.find(f);
    if (ya) return Promise.resolve(ya);
    return new Promise((ok, mal) => {
      const t = setTimeout(() => mal(new Error('tiempo agotado esperando mensaje')), ms);
      this.esperas.push({ f, ok: (m) => { clearTimeout(t); ok(m); } });
    });
  }
  ultimoEstado() { return this.mensajes.filter((m) => m.t === 'estado').at(-1); }
  cerrar() { this.ws.close(); return this.cerrado; }
}

async function montar() {
  const srv = crearServidor({ puerto: 0, host: '127.0.0.1', registro: () => {} });
  const puerto = await srv.escuchar();
  return { srv, puerto };
}

test('recursos de mapa: HEAD sirve metadatos y ETag evita volver a transferir el modelo', async () => {
  const carpeta = await mkdtemp(join(tmpdir(), 'domo-estaticos-'));
  const archivo = join(carpeta, 'modelo.glb');
  const srv = crearServidor({ puerto: 0, host: '127.0.0.1', estaticos: carpeta, registro: () => {} });
  try {
    await writeFile(archivo, 'datos de modelo');
    const puerto = await srv.escuchar(), url = `http://127.0.0.1:${puerto}/modelo.glb`;
    const primero = await fetch(url, { method: 'HEAD' });
    assert.equal(primero.status, 200);
    assert.equal(primero.headers.get('content-type'), 'model/gltf-binary');
    assert.equal(primero.headers.get('content-length'), '15');
    const etag = primero.headers.get('etag');
    assert.ok(etag);
    assert.equal((await fetch(url, { headers: { 'If-None-Match': etag } })).status, 304);
    assert.equal(await (await fetch(url)).text(), 'datos de modelo');
  } finally {
    await srv.cerrar();
    await rm(archivo, { force: true });
    await rmdir(carpeta);
  }
});

test('la cuenta regresiva espera la carga de ambos y descarta el listo de un rival anterior', async () => {
  const { srv, puerto } = await montar();
  try {
    const pc = new Cliente(puerto); await pc.abierto;
    pc.enviar({ t: 'crear', carga: true, arma: 'm4a1' });
    const pcSala = await pc.esperar((m) => m.t === 'sala');
    const unir = async () => {
      const cel = new Cliente(puerto); await cel.abierto;
      cel.enviar({ t: 'unir', codigo: pcSala.codigo, carga: true, arma: 'm4a1', control: 'tactil' });
      const sala = await cel.esperar((m) => m.t === 'sala');
      return [cel, sala.id];
    };
    const [celAntiguo, idAntiguo] = await unir();
    celAntiguo.enviar({ t: 'carga_estado', rival: pcSala.id, estado: 'descargando' });
    const descarga = await pc.esperar((m) => m.t === 'estado' && m.jugadores.some((j) => j.id === idAntiguo && j.cargaEstado === 'descargando'));
    assert.equal(descarga.jugadores.find((j) => j.id === idAntiguo).reserva, undefined);
    assert.equal(descarga.jugadores.find((j) => j.id === pcSala.id).reserva, 90);
    celAntiguo.enviar({ t: 'carga_estado', rival: pcSala.id, estado: 'error' });
    await pc.esperar((m) => m.t === 'estado' && m.jugadores.some((j) => j.id === idAntiguo && j.cargaEstado === 'error'));
    const listo = (jugadores, id) => jugadores.find((j) => j.id === id)?.listo;
    pc.enviar({ t: 'listo', rival: idAntiguo });
    const uno = await pc.esperar((m) => m.t === 'estado' && listo(m.jugadores, pcSala.id));
    assert.equal(uno.fase, 'espera');
    assert.equal(listo(uno.jugadores, idAntiguo), false);
    await celAntiguo.cerrar();
    await pc.esperar((m) => m.t === 'estado' && m.tick > uno.tick && m.jugadores.length === 1);

    const [cel, idCel] = await unir();
    pc.enviar({ t: 'listo', rival: idAntiguo });
    cel.enviar({ t: 'listo', rival: pcSala.id });
    const reemplazo = await pc.esperar((m) => m.t === 'estado' && listo(m.jugadores, idCel));
    assert.equal(reemplazo.fase, 'espera');
    assert.equal(listo(reemplazo.jugadores, pcSala.id), false);
    assert.equal(reemplazo.jugadores.find((j) => j.id === pcSala.id).cargaEstado, 'esperando');
    assert.equal(reemplazo.ronda, 0);
    pc.enviar({ t: 'listo', rival: idCel });
    const comienza = (m) => m.t === 'estado' && m.fase === 'previa';
    const [estadoPC, estadoCel] = await Promise.all([pc.esperar(comienza), cel.esperar(comienza)]);
    assert.equal(estadoPC.tick, estadoCel.tick);
    assert.equal(estadoPC.ronda, 1);
    await Promise.all([pc.cerrar(), cel.cerrar()]);
  } finally { await srv.cerrar(); }
});

test('dos clientes juegan en una sala privada: código, inicio, movimiento y marcador', async () => {
  const { srv, puerto } = await montar();
  try {
    const pc = new Cliente(puerto); await pc.abierto;
    pc.enviar({ t: 'crear', nombre: 'Ana', personaje: 'vega', control: 'pc' });
    const sala = await pc.esperar((m) => m.t === 'sala');
    assert.match(sala.codigo, /^[A-HJ-NP-Z2-9]{5}$/);
    assert.equal(sala.lado, 'A');

    const cel = new Cliente(puerto); await cel.abierto;
    cel.enviar({ t: 'unir', codigo: sala.codigo.toLowerCase(), nombre: 'Beto', personaje: 'risco', control: 'tactil' });
    const sala2 = await cel.esperar((m) => m.t === 'sala');
    assert.equal(sala2.lado, 'B');
    assert.equal(sala2.codigo, sala.codigo);

    const tercero = new Cliente(puerto); await tercero.abierto;
    tercero.enviar({ t: 'unir', codigo: sala.codigo });
    assert.equal((await tercero.esperar((m) => m.t === 'error')).motivo, 'sala_llena');
    await tercero.cerrar();

    const est = await pc.esperar((m) => m.t === 'estado' && m.fase === 'previa');
    assert.deepEqual(est.jugadores.map((j) => [j.nombre, j.personaje, j.control]), [['Ana', 'vega', 'pc'], ['Beto', 'risco', 'tactil']]);

    // El PC corre hacia adelante una vez empezada la ronda: el servidor mueve al jugador y confirma la entrada.
    await pc.esperar((m) => m.t === 'estado' && m.fase === 'jugando', 4000);
    const z0 = pc.ultimoEstado().jugadores[0].estado.z;
    let n = 0;
    for (let k = 0; k < 30; k++) {
      pc.enviar({ t: 'ent', e: [{ n: ++n, adelante: 1, yaw: pc.ultimoEstado().jugadores[0].estado.yaw, pitch: 0 }] });
      await new Promise((r) => setTimeout(r, 16));
    }
    const fin = await pc.esperar((m) => m.t === 'estado' && m.jugadores[0].ultimaEnt === 30, 2000);
    assert.notEqual(fin.jugadores[0].estado.z, z0);
    assert.deepEqual(fin.puntos, { A: 0, B: 0 });
    assert.ok(fin.tiempo < 120, 'el reloj de 2 minutos corre');

    // Ping con el tick del servidor (sincronía de relojes del cliente).
    pc.enviar({ t: 'ping', c: 123 });
    const pong = await pc.esperar((m) => m.t === 'pong');
    assert.equal(pong.c, 123);
    assert.ok(pong.tick > 0);
    await pc.cerrar(); await cel.cerrar();
  } finally { await srv.cerrar(); }
});

test('las arenas (incluidas las de francotirador) abren un duelo privado y sincronizan arrastre y cuchillo', async () => {
  const { srv, puerto } = await montar();
  try {
    await Promise.all([...arenasNuevas, ...barriosInternacionales].map(async (mapa) => {
      const pc = new Cliente(puerto), cel = new Cliente(puerto);
      try {
        await Promise.all([pc.abierto, cel.abierto]);
        pc.enviar({ t: 'crear', mapa: mapa.id, arma: 'm4a1', personaje: 'vega' });
        const sala = await pc.esperar((m) => m.t === 'sala');
        assert.equal(sala.mapa, mapa.id);
        if (mapa.soloArma) assert.equal(sala.arma, mapa.soloArma, 'el mapa de francotirador fija el arma');
        cel.enviar({ t: 'unir', codigo: sala.codigo, arma: 'm4a1', personaje: 'risco', control: 'tactil' });
        const rival = await cel.esperar((m) => m.t === 'sala');
        assert.equal(rival.mapa, mapa.id);
        const enJuego = await pc.esperar((m) => m.t === 'estado' && m.fase === 'jugando', 5000);
        assert.equal(enJuego.ronda, 1);
        assert.equal(enJuego.jugadores.find((j) => j.id === sala.id).estado.z, mapa.apariciones.A.z);
        // El cliente no calcula el resultado del cambio para el rival: lo recibe del servidor.
        pc.enviar({ t: 'ent', e: [{ n: 1, ronda: 1, yaw: mapa.apariciones.A.yaw, arrastrarse: true, cambiarArma: true, adelante: 1 }] });
        const cambio = await cel.esperar((m) => m.t === 'estado' && m.jugadores.some((j) => j.id === sala.id && j.estado.tendido && j.arma === 'cuchillo'));
        const movido = cambio.jugadores.find((j) => j.id === sala.id).estado;
        const inicio = mapa.apariciones.A;
        const avance = (inicio.x - movido.x) * Math.sin(inicio.yaw) + (inicio.z - movido.z) * Math.cos(inicio.yaw);
        assert.ok(avance > 0, mapa.nombre);
      } finally {
        await Promise.all([pc.cerrar(), cel.cerrar()]);
      }
    }));
  } finally { await srv.cerrar(); }
});

test('reconexión con la sesión dentro del plazo; el rival ve la pausa y la vuelta', async () => {
  const { srv, puerto } = await montar();
  try {
    const a = new Cliente(puerto); await a.abierto;
    a.enviar({ t: 'crear', nombre: 'A' });
    const sala = await a.esperar((m) => m.t === 'sala');
    const b = new Cliente(puerto); await b.abierto;
    b.enviar({ t: 'unir', codigo: sala.codigo, nombre: 'B', control: 'tactil' });
    const salaB = await b.esperar((m) => m.t === 'sala');
    await a.esperar((m) => m.t === 'estado' && m.fase === 'previa');

    await b.cerrar(); // se cae el celular
    const caida = await a.esperar((m) => m.t === 'eventos' && m.e.some((e) => e.tipo === 'desconexion'));
    assert.equal(caida.e.find((e) => e.tipo === 'desconexion').plazo, 30);
    await a.esperar((m) => m.t === 'estado' && m.pausa?.id === salaB.id);

    const b2 = new Cliente(puerto); await b2.abierto;
    b2.enviar({ t: 'volver', codigo: sala.codigo, token: 'falso' });
    assert.equal((await b2.esperar((m) => m.t === 'error')).motivo, 'sesion_invalida');
    b2.enviar({ t: 'volver', codigo: sala.codigo, token: salaB.token });
    const otra = await b2.esperar((m) => m.t === 'sala');
    assert.equal(otra.id, salaB.id);
    assert.equal(otra.lado, 'B');
    await a.esperar((m) => m.t === 'eventos' && m.e.some((e) => e.tipo === 'reconexion'));
    const est = await a.esperar((m) => m.t === 'estado' && m.pausa === null && m.jugadores.every((j) => j.conectado) && m.tick > caida.e[0].tick);
    assert.ok(est);
    await a.cerrar(); await b2.cerrar();
  } finally { await srv.cerrar(); }
});

test('sala inexistente al volver (servidor reiniciado) y cierre ordenado del servidor', async () => {
  const { srv, puerto } = await montar();
  try {
    const a = new Cliente(puerto); await a.abierto;
    a.enviar({ t: 'volver', codigo: 'ZZZZZ', token: 'x' });
    assert.equal((await a.esperar((m) => m.t === 'error')).motivo, 'sala_inexistente');
    a.enviar({ t: 'crear' });
    await a.esperar((m) => m.t === 'sala');
    const sinSala = new Cliente(puerto); await sinSala.abierto;
    const aviso = a.esperar((m) => m.t === 'cierre');
    await srv.cerrar();
    assert.equal((await aviso).motivo, 'servidor_detenido');
    assert.equal((await a.cerrado).code, 1001);
    assert.equal((await sinSala.cerrado).code, 1001);
  } finally { await srv.cerrar(); }
});

test('comprar chaleco por el socket: el servidor valida, descuenta $20 y lo informa en el estado', async () => {
  const { srv, puerto } = await montar();
  try {
    const a = new Cliente(puerto); await a.abierto;
    a.enviar({ t: 'crear', nombre: 'Ana' });
    const sala = await a.esperar((m) => m.t === 'sala');
    const b = new Cliente(puerto); await b.abierto;
    b.enviar({ t: 'unir', codigo: sala.codigo, nombre: 'Beto' });
    await a.esperar((m) => m.t === 'estado' && m.fase === 'previa');
    a.enviar({ t: 'comprar', articulo: 'chaleco' });
    const ev = await a.esperar((m) => m.t === 'eventos' && m.e.some((e) => e.tipo === 'compra'));
    assert.equal(ev.e.find((e) => e.tipo === 'compra').dinero, 0);
    const est = await a.esperar((m) => m.t === 'estado' && m.jugadores[0].chaleco === true);
    assert.equal(est.jugadores[0].dinero, 0);
    assert.equal(est.jugadores[1].chaleco, false);
    a.enviar({ t: 'comprar', articulo: 'chaleco' });
    const rechazo = await a.esperar((m) => m.t === 'eventos' && m.e.some((e) => e.tipo === 'compra_rechazada'));
    assert.equal(rechazo.e.find((e) => e.tipo === 'compra_rechazada').motivo, 'ya_tiene');
    await a.cerrar(); await b.cerrar();
  } finally {
    await srv.cerrar();
  }
});

test('voz: el servidor pasa las señales solo al rival de la sala, con tope de tamaño y frecuencia', async () => {
  const { srv, puerto } = await montar();
  try {
    const a = new Cliente(puerto); await a.abierto;
    a.enviar({ t: 'voz', d: { tipo: 'listo' } }); // sin sala: se ignora
    a.enviar({ t: 'crear', nombre: 'Ana', personaje: 'vega', control: 'pc' });
    const sala = await a.esperar((m) => m.t === 'sala');
    const b = new Cliente(puerto); await b.abierto;
    b.enviar({ t: 'unir', codigo: sala.codigo, nombre: 'Beto', personaje: 'risco', control: 'pc' });
    await b.esperar((m) => m.t === 'sala');

    a.enviar({ t: 'voz', d: { tipo: 'oferta', sdp: { type: 'offer', sdp: 'v=0' } } });
    const oferta = await b.esperar((m) => m.t === 'voz');
    assert.deepEqual(oferta.d, { tipo: 'oferta', sdp: { type: 'offer', sdp: 'v=0' } });
    b.enviar({ t: 'voz', d: { tipo: 'respuesta', sdp: { type: 'answer', sdp: 'v=0' } } });
    assert.equal((await a.esperar((m) => m.t === 'voz')).d.tipo, 'respuesta');
    assert.equal(a.mensajes.filter((m) => m.t === 'voz').length, 1, 'quien envía no recibe su propia señal');

    // Demasiado grande o demasiado seguido: no pasa.
    a.enviar({ t: 'voz', d: { tipo: 'ice', c: 'x'.repeat(13000) } });
    for (let k = 0; k < 60; k++) a.enviar({ t: 'voz', d: { tipo: 'ice', k } });
    a.enviar({ t: 'ping', c: 1 });
    await a.esperar((m) => m.t === 'pong');
    await new Promise((r) => setTimeout(r, 100));
    const ice = b.mensajes.filter((m) => m.t === 'voz' && m.d.tipo === 'ice');
    assert.ok(ice.length >= 30 && ice.length <= 40, `pasaron ${ice.length}`);
    assert.ok(ice.every((m) => typeof m.d.k === 'number'));
    await a.cerrar(); await b.cerrar();
  } finally { await srv.cerrar(); }
});
