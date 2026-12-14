// Pruebas de la tanda de arreglos de diciembre: colas competitivas de escopeta y subfusil (cada arma con la suya),
// el tiro sale del lado al que uno se asoma, actividad en vivo para la portada y medallas en placas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Duelo, RED } from '../shared/duelo.js';
import { JUGADOR } from '../shared/constantes.js';
import { crearAlmacen } from '../server/almacen.js';
import { crearServidor } from '../server/servidor.js';
import { htmlVitrina, htmlPlaca } from '../client/src/placas.js';
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { aplicarHora } from '../client/src/render/ambiente.js';

const CAMPO = { apariciones: { A: { x: 0, z: 10, yaw: 0 }, B: { x: 0, z: -10, yaw: Math.PI } }, cajas: [] };

const nEnt = {};
function correr(d, seg, entradas = {}) {
  for (let i = 0; i < Math.round(seg * RED.hz); i++) {
    for (const j of d.jugadores) {
      const s = j.sim.estado;
      const extra = entradas[j.id] ?? {};
      d.entrada(j.id, { yaw: s.yaw, pitch: s.pitch, vista: d.tick, ...extra, n: (nEnt[j.id] = (nEnt[j.id] ?? 0) + 1) });
    }
    d.paso();
  }
}

test('duelo con escopeta: cada disparo tira sus 8 perdigones', () => {
  const d = new Duelo({ mapa: CAMPO, semilla: 3 });
  d.agregar({ id: 'a', arma: 'escopeta' });
  d.agregar({ id: 'b', arma: 'escopeta' });
  assert.deepEqual(d.jugadores.map((j) => j.armaPrincipal), ['escopeta', 'escopeta']);
  correr(d, RED.cuentaRegresiva + 0.05);
  assert.equal(d.fase, 'jugando');
  d.tomarEventos();
  correr(d, 1 / 30, { a: { disparar: true } });
  const tiros = d.tomarEventos().filter((e) => e.tipo === 'disparo' && e.id === 'a');
  assert.equal(tiros.length, 8);
  assert.ok(tiros.every((e) => e.arma === 'escopeta'));
});

test('asomarse: el disparo sale corrido hacia el lado de la inclinación (servidor)', () => {
  const origenCon = (inclinar) => {
    const d = new Duelo({ mapa: CAMPO, semilla: 5 });
    d.agregar({ id: 'a', arma: 'm4a1' });
    d.agregar({ id: 'b', arma: 'm4a1' });
    correr(d, RED.cuentaRegresiva + 0.05);
    correr(d, 0.6, { a: { inclinar } });
    d.tomarEventos();
    correr(d, 1 / 30, { a: { inclinar, disparar: true } });
    const tiro = d.tomarEventos().find((e) => e.tipo === 'disparo' && e.id === 'a');
    return { origen: tiro.origen, x: d.jugador('a').sim.estado.x };
  };
  const centro = origenCon(0), der = origenCon(1), izq = origenCon(-1);
  const lateral = (o) => o.origen[0] - o.x; // A mira hacia -z: la derecha es +x
  assert.ok(Math.abs(lateral(centro)) < 1e-6);
  assert.ok(Math.abs(lateral(der) - JUGADOR.inclinacionMax) < 0.02, `derecha: ${lateral(der)}`);
  assert.ok(Math.abs(lateral(izq) + JUGADOR.inclinacionMax) < 0.02, `izquierda: ${lateral(izq)}`);
});

// ---------------------------------------------------------------- servidor real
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
  esperar(f, ms = 4000) {
    const ya = this.mensajes.find(f);
    if (ya) return Promise.resolve(ya);
    return new Promise((ok, mal) => {
      const t = setTimeout(() => mal(new Error('tiempo agotado esperando mensaje')), ms);
      this.esperas.push({ f, ok: (m) => { clearTimeout(t); ok(m); } });
    });
  }
  cerrar() { this.ws.close(); return this.cerrado; }
}

async function montar(opciones = {}) {
  const srv = crearServidor({ puerto: 0, host: '127.0.0.1', registro: () => {}, devolverCodigos: true, ...opciones });
  const puerto = await srv.escuchar();
  const api = async (ruta, cuerpo, token) => {
    const r = await fetch(`http://127.0.0.1:${puerto}/api/${ruta}`, {
      method: cuerpo === undefined ? 'GET' : 'POST',
      headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    });
    return { estado: r.status, ...(await r.json()) };
  };
  return { srv, puerto, api };
}

test('cola competitiva: escopeta con escopeta y subfusil con subfusil, sin mezclarse', async () => {
  const { srv, puerto, api } = await montar();
  try {
    const c = Object.fromEntries(['e1', 'e2', 's1', 's2'].map((n) => [n, new Cliente(puerto)]));
    for (const x of Object.values(c)) await x.abierto;
    const buscar = (x, nombre, arma) => x.enviar({ t: 'buscar', nombre, personaje: 'vega', control: 'tactil', arma, latencia: 30 });
    buscar(c.e1, 'Ana', 'escopeta');
    buscar(c.s1, 'Beto', 'subfusil');
    const cola = await c.e1.esperar((m) => m.t === 'cola');
    assert.equal(cola.arma, 'escopeta');
    assert.equal((await c.s1.esperar((m) => m.t === 'cola')).arma, 'subfusil');
    await new Promise((ok) => setTimeout(ok, 1500)); // dos revisiones de la cola: no se mezclan
    assert.equal(c.e1.mensajes.some((m) => m.t === 'sala'), false, 'escopeta no se empareja con subfusil');
    assert.deepEqual(await api('actividad').then((r) => [r.buscando, r.jugando]), [2, 0]);
    buscar(c.e2, 'Caro', 'escopeta');
    buscar(c.s2, 'Dani', 'subfusil');
    const salas = await Promise.all(Object.values(c).map((x) => x.esperar((m) => m.t === 'sala')));
    assert.equal(salas[0].codigo, salas[1].codigo);
    assert.equal(salas[2].codigo, salas[3].codigo);
    assert.notEqual(salas[0].codigo, salas[2].codigo);
    assert.deepEqual(salas.map((s) => s.arma), ['escopeta', 'escopeta', 'subfusil', 'subfusil']);
    const estado = await c.e1.esperar((m) => m.t === 'estado' && m.jugadores?.length === 2);
    assert.ok(estado.jugadores.every((j) => j.armaPrincipal === 'escopeta'));
    assert.equal((await api('actividad')).jugando, 4);
    for (const x of Object.values(c)) await x.cerrar();
  } finally { await srv.cerrar(); }
});

test('medallas: el perfil y el progreso traen insignias de temporada, copas ganadas y retos superados', async () => {
  const al = crearAlmacen();
  const { srv, api } = await montar({ almacen: al });
  try {
    const reg = await api('registro', { alias: 'Placas', correo: 'placas@prueba.cl', clave: 'clave-segura-1' });
    const id = reg.cuenta.id;
    assert.deepEqual((await api('perfil?alias=Placas')).medallas, []);
    (await api('progreso', undefined, reg.token)); // crea el progreso de la cuenta
    al.datos.cuentas[id].progreso.insignias.push({ temporada: 1, rango: 'Oro' }, { temporada: 2, rango: 'Élite' });
    al.datos.torneos.X1 = { codigo: 'X1', nombre: 'Copa del Sábado', semanal: 4, creado: 1, ganador: id, participantes: [id], cruces: [] };
    al.datos.semanales = { 7: { [id]: { resultado: {}, fecha: 2, insignia: true } }, 8: { [id]: { resultado: {}, fecha: 3, insignia: false } } };
    const { medallas } = await api('perfil?alias=Placas');
    assert.deepEqual(medallas.map((m) => [m.tipo, m.nivel, m.detalle]), [
      ['temporada', 'elite', 'Rango Élite'], ['temporada', 'oro', 'Rango Oro'],
      ['copa', 'copa', 'Campeón'], ['reto', 'reto', 'Meta superada'],
    ]);
    assert.equal((await api('progreso', undefined, reg.token)).medallas.length, 4);
  } finally { await srv.cerrar(); }
});

test('placas: escapan el texto y la vitrina vacía invita a ganarlas', () => {
  const html = htmlPlaca({ tipo: 'copa', nivel: 'copa', titulo: '<b>Copa</b>', detalle: 'Campeón' }, 'A"na', 0, true);
  assert.doesNotMatch(html, /<b>Copa<\/b>/);
  assert.match(html, /placa-copa placa-grande/);
  assert.match(html, /A&quot;na/);
  assert.match(htmlVitrina([], 'Ana', { propia: true }), /primera placa/);
  assert.match(htmlVitrina([{ tipo: 'temporada', nivel: 'oro', titulo: 'Temporada 1', detalle: 'Rango Oro' }], 'Ana'), /placa-oro/);
});

test('competitivo sortea un mapa común sin repetir el anterior de ninguno de los dos', async () => {
  const { srv, puerto } = await montar();
  const anteriores = new Map();
  try {
    for (let i = 0; i < 12; i++) {
      const nombres = ['Ana', i % 2 ? 'Beto' : 'Caro'];
      const par = nombres.map(() => new Cliente(puerto));
      await Promise.all(par.map(c => c.abierto));
      par.forEach((c, j) => c.enviar({ t: 'buscar', nombre: nombres[j], personaje: 'vega', control: 'pc', arma: 'm4a1' }));
      const [a, b] = await Promise.all(par.map(c => c.esperar(m => m.t === 'sala')));
      assert.ok(a.mapa);
      assert.equal(a.mapa, b.mapa);
      for (const nombre of nombres) {
        assert.notEqual(a.mapa, anteriores.get(nombre));
        anteriores.set(nombre, a.mapa);
      }
      await Promise.all(par.map(c => c.cerrar()));
    }
  } finally { await srv.cerrar(); }
});

test('hora del día: atardecer y noche funcionan con el cielo físico (antes el mapa no se preparaba)', () => {
  const mapa = { id: 'patio', limites: { minX: -20, maxX: 20, minZ: -20, maxZ: 20 } };
  for (const hora of ['atardecer', 'noche']) {
    const escena = new THREE.Scene();
    const sol = new THREE.DirectionalLight(0xffffff, 2); sol.position.set(30, 60, 20);
    const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1);
    const cielo = new Sky();
    assert.doesNotThrow(() => aplicarHora({ sol, hemi, cielo }, escena, mapa, hora), hora);
    if (hora === 'noche') { assert.equal(cielo.visible, false); assert.ok(escena.background instanceof THREE.Color); }
    else assert.ok(cielo.material.uniforms.sunPosition.value.y < 0.3, 'el sol del cielo queda bajo');
  }
});
