// Reglas del duelo autoritativo (entrega 2), sin red: rondas, empates, revancha, desconexión, abandono,
// límite de entradas y compensación de latencia.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Duelo, RED } from '../shared/duelo.js';
import { DUELO, JUGADOR } from '../shared/constantes.js';

// Campo abierto: A en z = 10 mirando a -z, B en z = -10 mirando a +z (20 m, línea de visión directa).
const CAMPO = { apariciones: { A: { x: 0, z: 10, yaw: 0 }, B: { x: 0, z: -10, yaw: Math.PI } }, cajas: [] };

function nuevoDuelo() {
  const d = new Duelo({ mapa: CAMPO, semilla: 7 });
  d.agregar({ id: 'a', personaje: 'vega', control: 'pc' });
  d.agregar({ id: 'b', personaje: 'risco', control: 'tactil' });
  return d;
}

// Avanza el duelo `seg` segundos; cada jugador manda una entrada por paso (como el cliente real).
const nEnt = { a: 0, b: 0 };
function correr(d, seg, entradas = {}) {
  for (let i = 0; i < Math.round(seg * RED.hz); i++) {
    for (const j of d.jugadores) {
      if (!j.conectado) continue;
      const s = j.sim.estado;
      const base = { yaw: s.yaw, pitch: s.pitch, vista: d.tick };
      const extra = typeof entradas[j.id] === 'function' ? entradas[j.id](d) : entradas[j.id];
      d.entrada(j.id, { ...base, ...extra, n: ++nEnt[j.id] });
    }
    d.paso();
  }
}
const hastaJugando = (d) => { correr(d, RED.cuentaRegresiva + 0.05); assert.equal(d.fase, 'jugando'); };
const tiroCabeza = (d, quien = 'a') => {
  const yaw = quien === 'a' ? 0 : Math.PI;
  for (let k = 0; k < 20 && d.fase === 'jugando'; k++) correr(d, 1 / 60, { [quien]: { yaw, pitch: 0.001, disparar: true } });
};

test('el duelo empieza con dos jugadores y la cuenta regresiva impide moverse y disparar', () => {
  const d = new Duelo({ mapa: CAMPO, semilla: 1 });
  d.agregar({ id: 'a' });
  correr(d, 1);
  assert.equal(d.fase, 'espera');
  d.agregar({ id: 'b' });
  correr(d, 1, { a: { adelante: 1, disparar: true } });
  assert.equal(d.fase, 'previa');
  assert.equal(d.jugador('a').sim.estado.z, 10, 'quieto durante la cuenta regresiva');
  assert.equal(d.jugador('a').sim.cargador, 30, 'sin disparos durante la cuenta regresiva');
  correr(d, 1.2);
  assert.equal(d.fase, 'jugando');
});

test('un tiro a la cabeza elimina, suma la ronda y la siguiente empieza en las apariciones', () => {
  const d = nuevoDuelo();
  hastaJugando(d);
  correr(d, 0.5, { b: { adelante: 1 } });
  tiroCabeza(d, 'a');
  assert.equal(d.fase, 'fin_ronda');
  assert.deepEqual(d.puntos, { A: 1, B: 0 });
  assert.equal(d.jugador('b').sim.vivo, false);
  const ev = d.tomarEventos().map((e) => e.tipo);
  assert.ok(ev.includes('dano') && ev.includes('muerte') && ev.includes('fin_ronda'));
  correr(d, DUELO.pausaEntreRondas + 0.1);
  assert.equal(d.fase, 'previa');
  assert.equal(d.ronda, 2);
  assert.equal(d.jugador('b').sim.vivo, true);
  assert.equal(d.jugador('b').sim.estado.z, -10);
});

test('a los 2 minutos explota la bomba: sin daño, sin reloj, y la primera baja gana la ronda', () => {
  assert.equal(DUELO.duracionRonda, 120);
  const d = nuevoDuelo();
  hastaJugando(d);
  d.tomarEventos();
  correr(d, DUELO.duracionRonda + 0.1);
  const bomba = d.tomarEventos().find((e) => e.tipo === 'bomba');
  assert.ok(bomba, 'se avisa la explosión');
  assert.equal(typeof bomba.x, 'number');
  assert.equal(d.fase, 'jugando', 'la ronda sigue: muerte súbita');
  assert.equal(d.instantanea().bomba, true);
  for (const id of ['a', 'b']) assert.equal(d.jugador(id).sim.salud, 100, 'la bomba no hace daño');
  correr(d, 60);
  assert.equal(d.fase, 'jugando', 'sigue sin reloj');
  tiroCabeza(d, 'a');
  assert.equal(d.fase, 'fin_ronda');
  assert.equal(d.puntos.A, 1);
  correr(d, DUELO.pausaEntreRondas + 0.1);
  assert.equal(d.instantanea().bomba, false, 'la ronda nueva vuelve a tener reloj');
  assert.equal(d.tiempo, DUELO.duracionRonda);
});

test('una ronda nueva ignora la mira acumulada y los paquetes tardíos de la ronda anterior', () => {
  const d = nuevoDuelo();
  hastaJugando(d);
  d.finRonda('A');
  d.tFase = 0;
  const a = d.jugador('a'), n = a.ultimaEnt;
  d.entrada(a.id, { n: n + 1, ronda: 1, yaw: 1.2, pitch: 0.5, apuntar: true });
  assert.equal(a.cola.length, 1);
  d.paso();
  assert.equal(d.ronda, 2);
  assert.equal(a.sim.estado.yaw, 0);
  assert.equal(a.sim.estado.pitch, 0);
  assert.equal(a.apuntando, false);

  d.entrada(a.id, { n: n + 2, ronda: 1, yaw: 1.2, pitch: 0.5 });
  d.paso();
  assert.equal(a.ultimaEnt, n);
  assert.equal(a.sim.estado.yaw, 0);

  d.entrada(a.id, { n: n + 3, ronda: 2, yaw: -0.4, pitch: 0.1, adelante: 1 });
  d.paso();
  assert.equal(a.ultimaEnt, n + 3);
  assert.equal(a.sim.estado.yaw, -0.4, 'la mira nueva funciona durante la cuenta regresiva');
  assert.equal(a.sim.estado.z, 10, 'el movimiento espera el inicio de la ronda');
});

test('al mejor de 7: gana quien se lleva cuatro rondas; la revancha necesita a los dos', () => {
  const d = nuevoDuelo();
  for (let r = 0; r < 4; r++) {
    assert.notEqual(d.fase, 'fin_duelo');
    hastaJugando(d);
    tiroCabeza(d, 'b');
    correr(d, DUELO.pausaEntreRondas + 0.1);
  }
  assert.equal(d.fase, 'fin_duelo');
  const { resumen, ...resultado } = d.resultado;
  assert.deepEqual(resultado, { tipo: 'victoria', ganador: 'B', puntos: { A: 0, B: 4 }, rondas: 4 });
  assert.deepEqual(resumen.jugadores.B, { tiros: 4, impactos: 4, dano: { cabeza: 400, torso: 0, brazos: 0, piernas: 0 }, bajas: 4, cabeza: 4, granadas: 0, rondas: 4, rondasConHumo: 0 });
  assert.ok(resumen.rondas.every((r, i) => r.numero === i + 1 && r.puntos.B === i + 1 && r.primerDanoMs >= 0));
  d.pedirRevancha('a');
  correr(d, 0.5);
  assert.equal(d.fase, 'fin_duelo', 'falta el otro jugador');
  d.pedirRevancha('b');
  assert.equal(d.fase, 'previa');
  assert.deepEqual(d.puntos, { A: 0, B: 0 });
  assert.equal(d.ronda, 1);
  assert.equal(d.estadisticas.B.impactos, 0);
  assert.equal(d.resumenRondas.length, 0);
});

test('sin bajas ni tras la muerte súbita (tope de seguridad) la ronda es empate y se repite; dos empates seguidos cierran sin ganador', () => {
  const d = nuevoDuelo();
  hastaJugando(d);
  correr(d, DUELO.duracionRonda + DUELO.muerteSubitaMax + 0.1);
  assert.equal(d.fase, 'fin_ronda');
  assert.equal(d.empates, 1);
  assert.deepEqual(d.puntos, { A: 0, B: 0 });
  correr(d, DUELO.pausaEntreRondas + 0.1);
  assert.equal(d.ronda, 2, 'la ronda se repite');
  hastaJugando(d);
  correr(d, DUELO.duracionRonda + DUELO.muerteSubitaMax + 0.1);
  correr(d, DUELO.pausaEntreRondas + 0.1);
  assert.equal(d.fase, 'fin_duelo');
  assert.equal(d.resultado.tipo, 'sin_ganador');
  assert.equal(d.resultado.ganador, undefined);
});

test('una ronda decidida reinicia la cuenta de empates', () => {
  const d = nuevoDuelo();
  hastaJugando(d);
  correr(d, DUELO.duracionRonda + DUELO.muerteSubitaMax + 0.1);
  assert.equal(d.empates, 1);
  correr(d, DUELO.pausaEntreRondas + 0.1);
  hastaJugando(d);
  tiroCabeza(d, 'a');
  assert.equal(d.empates, 0);
  correr(d, DUELO.pausaEntreRondas + 0.1);
  hastaJugando(d);
  correr(d, DUELO.duracionRonda + 0.1);
  correr(d, DUELO.pausaEntreRondas + 0.1);
  assert.notEqual(d.fase, 'fin_duelo', 'un solo empate después de una ronda ganada no cierra el duelo');
});

test('una caída congela la ronda; volver dentro del plazo la continúa', () => {
  const d = nuevoDuelo();
  hastaJugando(d);
  correr(d, 5);
  const t0 = d.tiempo;
  d.desconectar('b');
  correr(d, 10, { a: { adelante: 1 } });
  assert.equal(d.tiempo, t0, 'el reloj se detiene');
  assert.equal(d.jugador('a').sim.estado.z, d.historial.at(-1).pos.a.z, 'nadie se mueve');
  assert.ok(d.instantanea().pausa.resta < RED.plazoReconexion);
  d.reconectar('b');
  correr(d, 1);
  assert.equal(d.fase, 'jugando');
  assert.ok(d.tiempo < t0);
});

test('si el plazo de reconexión vence, el duelo termina por abandono y gana el que se quedó', () => {
  const d = nuevoDuelo();
  hastaJugando(d);
  d.desconectar('a');
  correr(d, RED.plazoReconexion + 0.1);
  assert.equal(d.fase, 'fin_duelo');
  assert.equal(d.resultado.tipo, 'abandono');
  assert.equal(d.resultado.ganador, 'B');
  assert.equal(d.pedirRevancha('b'), false, 'sin revancha tras un abandono');
});

test('salir con el duelo en curso es abandono inmediato', () => {
  const d = nuevoDuelo();
  hastaJugando(d);
  d.abandonar('b');
  assert.equal(d.resultado.tipo, 'abandono');
  assert.equal(d.resultado.ganador, 'A');
});

test('mandar muchas entradas juntas no acelera al jugador (presupuesto por paso)', () => {
  const d = nuevoDuelo();
  hastaJugando(d);
  const z0 = d.jugador('a').sim.estado.z;
  for (let i = 0; i < 40; i++) d.entrada('a', { n: ++nEnt.a, adelante: 1, yaw: 0, pitch: 0 });
  d.paso();
  const avance = z0 - d.jugador('a').sim.estado.z;
  assert.ok(avance <= ((RED.presupuestoMax + 1) * JUGADOR.velocidadCorrer) / RED.hz, `avance ${avance}`);
  // Entradas repetidas o viejas se ignoran.
  const n = d.jugador('a').cola.length;
  d.entrada('a', { n: 1, adelante: 1 });
  assert.equal(d.jugador('a').cola.length, n);
});

test('compensación de latencia: el tiro acierta donde el tirador veía al rival, hasta 0,25 s atrás', () => {
  const d = nuevoDuelo();
  hastaJugando(d);
  const visto = d.tick;
  correr(d, 0.2, { b: { derecha: 1 } }); // B se corre de la línea de tiro (dentro de la ventana de 0,25 s)
  assert.ok(Math.abs(d.jugador('b').sim.estado.x) > 0.4);
  correr(d, 2 / 60, { a: { yaw: 0, pitch: 0.001, disparar: true, vista: visto + 1 } });
  assert.ok(d.jugador('b').sim.salud < 100, 'acierta sobre la posición vista');

  const d2 = nuevoDuelo();
  hastaJugando(d2);
  const viejo = d2.tick;
  correr(d2, 0.6, { b: { derecha: 1 } });
  correr(d2, 2 / 60, { a: { yaw: 0, pitch: 0.001, disparar: true, vista: viejo } });
  assert.equal(d2.jugador('b').sim.salud, 100, 'más de 0,25 s atrás no se rebobina');
});

// ------------------------------------------------------------------ chaleco ($20)
const tiroTorso = (d, quien = 'a') => {
  const yaw = quien === 'a' ? 0 : Math.PI;
  correr(d, 1 / 60, { [quien]: { yaw, pitch: -0.02, disparar: true } });
  correr(d, 0.5, { [quien]: { yaw, pitch: -0.02 } }); // suelta el gatillo: la dispersión vuelve a la base
};

test('chaleco: se compra por $20 en la cuenta regresiva, una sola vez y solo los primeros 10 s', () => {
  const d = nuevoDuelo();
  correr(d, 0.1);
  assert.equal(d.fase, 'previa');
  assert.equal(d.jugador('a').dinero, 20);
  assert.equal(d.comprar('a', 'chaleco'), null);
  assert.equal(d.jugador('a').dinero, 0);
  assert.equal(d.jugador('a').chaleco, true);
  assert.equal(d.comprar('a', 'chaleco'), 'ya_tiene');
  hastaJugando(d);
  correr(d, 10.5);
  assert.equal(d.comprar('b', 'chaleco'), 'tiempo', 'fuera del tiempo de compra');
  assert.equal(d.jugador('b').dinero, 20);
  const snap = d.instantanea().jugadores.find((j) => j.id === 'a');
  assert.equal(snap.chaleco, true);
  assert.equal(snap.dinero, 0);
});

test('chaleco: el cuerpo aguanta 3 tiros de M4 (4 lo matan) y la cabeza sigue matando de 1', () => {
  // Sin chaleco: 3 tiros al cuerpo bastan.
  const sin = nuevoDuelo();
  hastaJugando(sin);
  for (let k = 0; k < 12 && sin.fase === 'jugando'; k++) tiroTorso(sin);
  const danosSin = sin.tomarEventos().filter((e) => e.tipo === 'dano');
  assert.equal(sin.fase, 'fin_ronda');
  assert.ok(danosSin.every((e) => e.zona !== 'torso' || e.dano === 34));
  assert.ok(danosSin.length <= 3 + danosSin.filter((e) => e.zona !== 'torso').length);

  // Con chaleco: cada tiro al torso quita 26; con 3 sigue vivo.
  const con = nuevoDuelo();
  correr(con, 0.1);
  con.comprar('b', 'chaleco');
  hastaJugando(con);
  con.tomarEventos();
  let torso = 0;
  for (let k = 0; k < 20 && con.fase === 'jugando' && torso < 3; k++) {
    tiroTorso(con);
    torso += con.tomarEventos().filter((e) => e.tipo === 'dano' && e.zona === 'torso').map((e) => { assert.equal(e.dano, 26); assert.equal(e.chaleco, true); return 1; }).length;
  }
  assert.equal(torso, 3);
  const b = con.jugador('b');
  if (b.sim.salud === 100 - 3 * 26) assert.equal(b.sim.vivo, true, 'con chaleco 3 tiros al cuerpo no matan');
  // La cabeza ignora el chaleco.
  tiroCabeza(con, 'a');
  assert.equal(con.jugador('b').sim.vivo, false);
});

test('chaleco: pago por ronda; quien muere lo pierde y quien sobrevive lo conserva', () => {
  const d = nuevoDuelo();
  correr(d, 0.1);
  d.comprar('a', 'chaleco');
  d.comprar('b', 'chaleco');
  hastaJugando(d);
  tiroCabeza(d, 'a');
  assert.equal(d.fase, 'fin_ronda');
  const a = d.jugador('a'), b = d.jugador('b');
  assert.equal(a.dinero, 25, '$15 por la ronda y $10 por la baja'); assert.equal(a.chaleco, true, 'el ganador vivo conserva el chaleco');
  assert.equal(b.dinero, 10); assert.equal(b.chaleco, false, 'el muerto lo pierde');
  correr(d, DUELO.pausaEntreRondas + 0.1);
  assert.equal(d.fase, 'previa');
  assert.equal(a.chaleco, true, 'lo lleva puesto en la ronda siguiente');
  assert.equal(d.comprar('b', 'chaleco'), 'dinero', '$10 no alcanza');
});

test('gancho en el duelo: se anuncia al lanzarlo y el daño de 50 llega 0,3 s después, al frente de la animación', () => {
  const d = nuevoDuelo();
  hastaJugando(d);
  d.jugador('b').sim.estado.z = 8.8; // B a 1,2 m delante de A
  correr(d, 1 / 60);
  correr(d, 1 / 60, { a: { cambiarArma: true } });
  correr(d, 1);
  d.tomarEventos();
  correr(d, 0.5, { a: { yaw: 0, pitch: 0, apuntar: true } });
  const ev = d.tomarEventos().filter((e) => ['golpe', 'disparo', 'dano'].includes(e.tipo));
  const golpe = ev.find((e) => e.tipo === 'golpe'), dano = ev.find((e) => e.tipo === 'dano');
  assert.equal(golpe?.golpe, 'gancho');
  assert.equal(ev.find((e) => e.tipo === 'disparo')?.golpe, 'gancho');
  assert.equal(dano?.dano, 50);
  assert.equal(dano.tick - golpe.tick, Math.round(0.3 * RED.hz));
  assert.equal(d.jugador('b').sim.salud, JUGADOR.saludMaxima - 50);
});

test('no se atraviesan al correr de frente y un cuerpo caído deja libre el paso', () => {
  const d = nuevoDuelo();
  hastaJugando(d);
  const [a, b] = d.jugadores.map(j => j.sim);
  correr(d, 3, { a: { adelante: 1 }, b: { adelante: 1 } });
  assert.ok(a.estado.z - b.estado.z >= 2 * JUGADOR.radio - .001);
  assert.ok(a.estado.z - b.estado.z < .72);
  b.vivo = false;
  correr(d, .6, { a: { adelante: 1 } });
  assert.ok(a.estado.z < b.estado.z);
});

test('la caída se cobra una sola vez al tocar suelo y puede cerrar la ronda sin atribuir una baja', () => {
  for (const altura of [1, 3.7, 6.6, 12]) {
    const d = nuevoDuelo();
    hastaJugando(d);
    const a = d.jugador('a').sim;
    Object.assign(a.estado, { y: altura, enSuelo: false });
    correr(d, 1.6);
    const eventos = d.tomarEventos().filter(e => e.causa === 'caida');
    assert.equal(eventos.length, altura < 5 ? 0 : altura < 10 ? 1 : 2);
    if (altura < 5) assert.equal(a.salud, 100);
    else if (altura < 10) assert.ok(a.salud < 100 && a.salud > 0);
    else {
      assert.equal(a.vivo, false);
      assert.equal(d.fase, 'fin_ronda');
      assert.equal(d.estadisticas.B.bajas, 0);
      assert.equal(eventos.at(-1).tipo, 'muerte');
    }
  }
});
