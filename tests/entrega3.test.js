// Entrega 3 de punta a punta con el servidor real: API de cuentas y billetera, apuesta en sala privada
// (desglose, confirmación, reserva antes de empezar, pago 92/8 al ganador validado), duelo anulado con
// devolución, cola competitiva por tipo de control y minijuego validado por el servidor.
import test from 'node:test';
import assert from 'node:assert/strict';
import { crearServidor } from '../server/servidor.js';
import { dianasDe, miraRegistro, ojoTirador, ticksPunteria } from '../shared/minijuegos.js';
import { patioFerroviario } from '../shared/mapas/patioFerroviario.js';

class Cliente {
  constructor(puerto) {
    this.ws = new WebSocket(`ws://127.0.0.1:${puerto}/ws`);
    this.mensajes = []; this.esperas = [];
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
      const timeout = new Error('tiempo agotado esperando mensaje');
      const t = setTimeout(() => mal(timeout), ms);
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

test('sala privada 2 vs 2 con tres jugadores: parte cuando inicia quien la creó y queda en el historial', async () => {
  const { srv, puerto, api } = await montar();
  const clientes = [];
  try {
    const fichas = [], cuentas = [];
    for (let i = 0; i < 3; i++) {
      cuentas.push((await api('registro', { alias: 'Trio' + i, correo: 'trio' + i + '@prueba.cl', clave: 'clave-prueba-123' })).token);
      const c = new Cliente(puerto);
      clientes.push(c);
      await c.abierto;
      const datos = { mapa: 'napoles', sesion: cuentas[i], carga: true };
      c.enviar(i ? { ...datos, t: 'unir', codigo: fichas[0].codigo } : { ...datos, t: 'crear', equipos: true });
      fichas.push(await c.esperar(m => m.t === 'sala'));
    }
    const { codigo } = fichas[0], { duelo } = srv.salas.get(codigo);
    clientes[1].enviar({ t: 'iniciar' });
    clientes[1].enviar({ t: 'ping', c: 1 });
    await clientes[1].esperar(m => m.t === 'pong');
    assert.equal(duelo.cupo, 4);
    clientes[0].enviar({ t: 'iniciar' });
    await clientes[2].esperar(m => m.t === 'estado' && m.cupo === 3);
    const tarde = new Cliente(puerto);
    clientes.push(tarde);
    await tarde.abierto;
    tarde.enviar({ t: 'unir', codigo });
    await tarde.esperar(m => m.t === 'error' && m.motivo === 'sala_llena');
    for (const [i, rival] of [1, 0, 1].entries()) clientes[i].enviar({ t: 'listo', rival: fichas[rival].id });
    await Promise.all(clientes.slice(0, 3).map(c => c.esperar(m => m.t === 'estado' && m.fase === 'jugando', 6000)));
    duelo.terminar({ tipo: 'victoria', ganador: 'B' });
    await clientes[0].esperar(m => m.t === 'estado' && m.fase === 'fin_duelo');
    const solo = (await api('duelos', undefined, cuentas[1])).duelos[0], par = (await api('duelos', undefined, cuentas[0])).duelos[0];
    assert.equal(solo.rival, 'Trio0 + Trio2');
    assert.equal(solo.resultado, 'victoria');
    assert.equal(par.rival, 'Trio1');
    assert.equal(par.resultado, 'derrota');
  } finally {
    await Promise.all(clientes.map(c => c.cerrar()));
    await srv.cerrar();
  }
});

test('sala privada 2 vs 2: cuatro conexiones, bajas por equipo e historial sin premios ni apuestas', async () => {
  const { srv, puerto, api } = await montar();
  const clientes = [];
  try {
    const fichas = [], cuentas = [];
    for (let i = 0; i < 4; i++) {
      const cuenta = await api('registro', { alias: 'Equipo' + i, correo: 'grupo' + i + '@prueba.cl', clave: 'clave-prueba-123' });
      assert.equal(cuenta.estado, 200);
      cuentas.push(cuenta.token);
      const cliente = new Cliente(puerto);
      clientes.push(cliente);
      await cliente.abierto;
      const datos = { mapa: 'napoles', sesion: cuenta.token, carga: true, personaje: ['vega', 'risco', 'condor', 'andes'][i] };
      if (i === 0) {
        cliente.enviar({ ...datos, t: 'crear', mapa: 'torre_de_agua', equipos: true });
        await cliente.esperar(m => m.t === 'error' && m.motivo === 'mapa_equipos');
        cliente.enviar({ ...datos, t: 'crear', equipos: true, apuesta: 100 });
        await cliente.esperar(m => m.t === 'error' && m.motivo === 'apuesta_equipos');
        cliente.enviar({ ...datos, t: 'crear', equipos: true });
      } else {
        if (i === 3) {
          await api('amigos/pedir', { alias: 'Equipo3' }, cuentas[0]);
          await api('amigos/aceptar', { alias: 'Equipo0' }, cuentas[3]);
          const inv = await api('amigos/invitar', { alias: 'Equipo3', codigo: fichas[0].codigo }, cuentas[0]);
          assert.equal(inv.ok, true);
          const { invitaciones } = await api('amigos', undefined, cuentas[3]);
          assert.equal(invitaciones[0].codigo, fichas[0].codigo);
          assert.equal(invitaciones[0].equipos, true);
        }
        cliente.enviar({ ...datos, t: 'unir', codigo: fichas[0].codigo });
      }
      const ficha = await cliente.esperar(m => m.t === 'sala');
      assert.equal(ficha.cupo, 4);
      assert.equal(ficha.equipos, true);
      assert.equal(ficha.competitivo, false);
      assert.equal(ficha.apuesta, null);
      fichas.push(ficha);
    }
    const { codigo } = fichas[0];
    assert.deepEqual(fichas.map(f => f.lado + f.puesto), ['A0', 'B0', 'A1', 'B1']);
    const extra = new Cliente(puerto);
    clientes.push(extra);
    await extra.abierto;
    extra.enviar({ t: 'unir', codigo });
    await extra.esperar(m => m.t === 'error' && m.motivo === 'sala_llena');
    assert.deepEqual((await api('amigos', undefined, cuentas[3])).invitaciones, []);
    extra.enviar({ t: 'mirar', codigo });
    const mira = await extra.esperar(m => m.t === 'espectador');
    assert.equal(mira.equipos, true);
    assert.equal(mira.cupo, 4);
    const publico = await extra.esperar(m => m.t === 'estado');
    assert.equal(publico.jugadores.length, 4);
    assert.ok(publico.jugadores.every(j => j.dinero === undefined && j.granadas === undefined));
    for (let i = 0; i < 3; i++) clientes[i].enviar({ t: 'listo', rival: fichas[i ^ 1].id });
    const espera = await clientes[0].esperar(m => m.t === 'estado' && m.jugadores.filter(j => j.listo).length === 3);
    assert.equal(espera.fase, 'espera');
    assert.deepEqual(espera.jugadores.map(j => j.personaje), ['vega', 'risco', 'condor', 'andes']);
    clientes[3].enviar({ t: 'listo', rival: fichas[2].id });
    clientes[0].enviar({ t: 'voz', d: { mensaje: 'equipo' } });
    await clientes[2].esperar(m => m.t === 'voz');
    const ronda = await Promise.all(clientes.slice(0, 4).map(c => c.esperar(m => m.t === 'estado' && m.fase === 'jugando', 6000)));
    for (const [i, m] of ronda.entries()) {
      assert.deepEqual(m.jugadores.map(j => j.equipo), ['A', 'B', 'A', 'B']);
      assert.deepEqual(m.jugadores.filter(j => j.dinero !== undefined).map(j => j.id), [fichas[i].id]);
    }
    assert.ok(!clientes[1].mensajes.some(m => m.t === 'voz'));
    assert.ok(!clientes[3].mensajes.some(m => m.t === 'voz'));
    assert.ok(!extra.mensajes.some(m => m.t === 'voz'));
    const cuarto = clientes[3], id = fichas[3].id;
    cuarto.enviar({ t: 'comprar', articulo: 'humo' });
    cuarto.enviar({ t: 'ent', e: [{ n: 1, ronda: 1, preparar: 'humo' }] });
    const enMano = await cuarto.esperar(m => m.t === 'estado' && m.jugadores.some(j => j.id === id && j.preparacion?.tipo === 'humo'));
    assert.ok(enMano.jugadores.find(j => j.id === id).preparacion.t > 0);
    cuarto.enviar({ t: 'ent', e: [{ n: 2, ronda: 1, lanzar: 'humo' }] });
    await extra.esperar(m => m.t === 'eventos' && m.e.some(e => e.tipo === 'granada' && e.id === id));
    assert.ok(extra.mensajes.filter(m => m.t === 'estado').every(m => m.jugadores.every(j => j.preparacion === undefined)));
    assert.ok(!extra.mensajes.some(m => m.t === 'eventos' && m.e.some(e => e.tipo === 'compra')));
    cuarto.enviar({ t: 'ent', e: Array.from({ length: 20 }, (_, i) =>
      ({ n: i + 3, ronda: 1, adelante: 1, arrastrarse: i === 19 })) });
    await extra.esperar(m => m.t === 'estado' && m.jugadores.some(j => j.id === id && j.estado.barrida > 0));
    // Situamos a los cuatro al final de una partida para probar las dos bajas
    // por separado y la difusión del resultado, sin esperar otras dos rondas.
    const duelo = srv.salas.get(codigo).duelo;
    duelo.puntos.A = 2;
    for (const j of duelo.jugadores) {
      duelo.colocar(j);
      Object.assign(j.sim.estado, { x: j.puesto ? 1 : -1, z: j.lado === 'A' ? 1.5 : -1.5 });
    }
    const enviar = c => c.enviar({ t: 'ent', e: [{ ronda: 1, n: 1, yaw: 0, pitch: 0, disparar: true }] });
    enviar(clientes[0]);
    await clientes[1].esperar(m => m.t === 'estado' && m.fase === 'jugando' && m.jugadores.filter(j => j.vivo).length === 3);
    enviar(clientes[2]);
    await clientes[3].esperar(m => m.t === 'estado' && m.fase === 'fin_ronda' && m.puntos.A === 3);
    duelo.tFase = 0;
    for (const c of clientes) {
      const fin = await c.esperar(m => m.t === 'estado' && m.fase === 'fin_duelo');
      assert.equal(fin.resultado.ganador, 'A');
      assert.ok(!c.mensajes.some(m => m.t === 'liquidacion'));
    }
    for (const [i, cuenta] of cuentas.entries()) {
      const { duelos } = await api('duelos', undefined, cuenta);
      assert.equal(duelos.length, 1);
      assert.equal(duelos[0].resultado, i % 2 ? 'derrota' : 'victoria');
      assert.equal(duelos[0].rival, i % 2 ? 'Equipo0 + Equipo2' : 'Equipo1 + Equipo3');
      assert.equal(duelos[0].puntaje, null);
      assert.equal(duelos[0].apuesta, null);
    }
    assert.deepEqual((await api('rivalidad?alias=Equipo2', undefined, cuentas[0])).ultimos, []);
  } finally {
    await Promise.all(clientes.map(c => c.cerrar()));
    await srv.cerrar();
  }
});

test('API: registro, sesión, recuperación, perfil público y billetera de prueba', async () => {
  const { srv, api } = await montar();
  try {
    const r = await api('registro', { alias: 'Ana', correo: 'ana@prueba.cl', clave: 'clave-segura-1' });
    assert.equal(r.estado, 200);
    assert.ok(r.token);
    assert.equal((await api('registro', { alias: 'Otra', correo: 'ANA@prueba.cl', clave: 'clave-segura-2' })).error, 'correo_usado');
    assert.equal((await api('sesion', { usuario: 'ana', clave: 'mala' })).error, 'credenciales');
    const s = await api('sesion', { usuario: 'Ana', clave: 'clave-segura-1' });
    assert.ok(s.token);
    const yo = await api('yo', undefined, s.token);
    assert.equal(yo.cuenta.perfil.alias, 'Ana');
    assert.deepEqual([yo.billetera.recargas, yo.billetera.ganancias, yo.billetera.reservado], [0, 0, 0]);
    assert.equal((await api('yo')).estado, 401);

    const rec = await api('recuperar', { correo: 'ana@prueba.cl' });
    assert.match(rec.codigoPrueba, /^\d{6}$/);
    assert.equal((await api('recuperar', { correo: 'nadie@prueba.cl' })).codigoPrueba, undefined);
    assert.equal((await api('restablecer', { correo: 'ana@prueba.cl', codigo: rec.codigoPrueba, clave: 'nueva-clave-99' })).estado, 200);
    assert.equal((await api('yo', undefined, s.token)).estado, 401); // las sesiones viejas se cierran
    const s2 = await api('sesion', { usuario: 'ana@prueba.cl', clave: 'nueva-clave-99' });

    const perfil = await api('perfil?alias=ana');
    assert.equal(perfil.alias, 'Ana');
    assert.equal(perfil.correo, undefined);
    assert.equal(perfil.rango.id, 'calibrando');

    const carga = await api('billetera/recargar', { monto: 5000, clave: 'k1' }, s2.token);
    assert.equal(carga.saldo.recargas, 5000);
    await api('billetera/recargar', { monto: 5000, clave: 'k1' }, s2.token); // reintento: no duplica
    const b = await api('billetera', undefined, s2.token);
    assert.equal(b.saldo.recargas, 5000);
    assert.equal(b.historial.length, 1);
    assert.equal(b.reglas.dineroReal, false);
    assert.equal((await api('billetera/retirar', { monto: 1000 }, s2.token)).error, 'saldo_insuficiente'); // solo ganancias
  } finally { await srv.cerrar(); }
});

async function conCuenta(api, alias) {
  const r = await api('registro', { alias, correo: `${alias}@prueba.cl`, clave: 'clave-segura-1' });
  await api('billetera/recargar', { monto: 10000, clave: 'inicial' }, r.token);
  return r.token;
}

test('reto semanal: se repite la semilla, se conserva la mejor marca y se concede una insignia', async () => {
  let ahora = Date.UTC(1970, 0, 12);
  const { srv, api } = await montar({ ahoraApi: () => ahora });
  try {
    const { token } = await api('registro', { alias: 'Semanal', correo: 'semana@prueba.cl', clave: 'clave-segura-1' });
    const d = await api('minijuego/semanal', {}, token);
    const repetir = await api('minijuego/semanal', {}, token);
    assert.equal(d.tipo, 'punteria');
    assert.equal(d.semilla, repetir.semilla);
    const dianas = dianasDe(d.semilla, patioFerroviario);
    const ojo = ojoTirador();
    let yaw = 0, pitch = 0;
    const disparos = [];
    const mira = Array.from({ length: ticksPunteria() }, (_, k) => {
      const diana = dianas.find((x) => k >= x.t0 && k <= x.t0 + 9);
      if (diana) {
        const dx = diana.x - ojo[0], dz = diana.z - ojo[2];
        const objetivoYaw = Math.atan2(-dx, -dz), objetivoPitch = Math.atan2(diana.y - ojo[1], Math.hypot(dx, dz));
        yaw += Math.max(-.3, Math.min(.3, objetivoYaw - yaw));
        pitch += Math.max(-.3, Math.min(.3, objetivoPitch - pitch));
        if (k === diana.t0 + 9) disparos.push(k);
      }
      return miraRegistro(yaw, pitch);
    });
    const bueno = await api('minijuego/resultado', { id: d.id, participante: d.participante, registro: { mira, disparos } });
    assert.equal(bueno.insignia, true);
    const malo = await api('minijuego/resultado', { id: repetir.id, participante: repetir.participante, registro: { mira, disparos: [] } });
    assert.equal(malo.mejora, false);
    const tabla = await api('minijuego/semanal', undefined, token);
    assert.equal(tabla.tabla[0].resultado.puntaje, bueno.resultado.puntaje);
    assert.equal(tabla.insignia, true);
    ahora = tabla.vence;
    assert.deepEqual((await api('minijuego/semanal')).tabla, []);
  } finally { await srv.cerrar(); }
});

test('torneo gratuito: ocho cuentas pasan de cuartos a final usando resultados del servidor', async () => {
  const { srv, puerto, api } = await montar();
  try {
    const jugadores = await Promise.all(Array.from({ length: 9 }, async (_, i) => {
      const alias = `Copa${i + 1}`;
      const r = await api('registro', { alias, correo: `${alias}@prueba.cl`, clave: 'clave-segura-1' });
      assert.ok(r.token);
      return { alias, token: r.token };
    }));
    const creado = await api('torneo/crear', { nombre: 'Copa de prueba', arma: 'm4a1', mapa: 'patio_ferroviario' }, jugadores[0].token);
    assert.equal(creado.inscritos, 1);
    const { codigo } = creado;
    for (let i = 1; i < 8; i++) assert.equal((await api('torneo/inscribir', { codigo }, jugadores[i].token)).inscritos, i + 1);
    assert.equal((await api('torneo/inscribir', { codigo }, jugadores[8].token)).error, 'torneo_lleno');

    const intruso = new Cliente(puerto);
    await intruso.abierto;
    intruso.enviar({ t: 'torneo', codigo, cruce: 0, sesion: jugadores[8].token });
    assert.equal((await intruso.esperar((m) => m.t === 'error')).motivo, 'torneo_cruce');
    await intruso.cerrar();

    const ganadores = [];
    for (let i = 0; i < 7; i++) {
      const cuadro = await api('torneo/ver', { codigo });
      const [primero, segundo] = cuadro.cruces[i].jugadores.map((alias) => jugadores.find((j) => j.alias === alias));
      assert.ok(primero && segundo);
      const a = new Cliente(puerto), b = new Cliente(puerto);
      await Promise.all([a.abierto, b.abierto]);
      a.enviar({ t: 'torneo', codigo, cruce: i, sesion: primero.token, arma: 'sniper' });
      const sala = await a.esperar((m) => m.t === 'sala');
      assert.equal(sala.arma, 'm4a1');
      b.enviar({ t: 'torneo', codigo, cruce: i, sesion: segundo.token });
      await a.esperar((m) => m.t === 'estado' && m.fase === 'previa');
      b.enviar({ t: 'salir' });
      await a.esperar((m) => m.t === 'estado' && m.fase === 'fin_duelo');
      ganadores.push(primero.alias);
      await Promise.all([a.cerrar(), b.cerrar()]);
    }
    const cuadro = await api('torneo/ver', { codigo });
    assert.deepEqual(cuadro.cruces.map((c) => c.ganador), ganadores);
    assert.equal(cuadro.ganador, ganadores.at(-1));
  } finally { await srv.cerrar(); }
});

test('apuesta: desglose, ambos confirman, se reserva antes de empezar y el ganador recibe el 92 %', async () => {
  const { srv, puerto, api } = await montar();
  try {
    const ta = await conCuenta(api, 'Ana'), tb = await conCuenta(api, 'Beto');
    const a = new Cliente(puerto), b = new Cliente(puerto);
    await a.abierto; await b.abierto;

    const invitado = new Cliente(puerto); await invitado.abierto;
    invitado.enviar({ t: 'crear', nombre: 'X', personaje: 'vega', control: 'pc', apuesta: 1000 });
    assert.equal((await invitado.esperar((m) => m.t === 'error')).motivo, 'apuesta_sin_cuenta');
    await invitado.cerrar();

    a.enviar({ t: 'crear', nombre: 'Ana', personaje: 'vega', control: 'pc', apuesta: 1000, sesion: ta });
    const sa = await a.esperar((m) => m.t === 'sala');
    assert.deepEqual(sa.apuesta && [sa.apuesta.aporte, sa.apuesta.pozo, sa.apuesta.comision, sa.apuesta.pago], [1000, 2000, 160, 1840]);
    b.enviar({ t: 'unir', codigo: sa.codigo, nombre: 'Beto', personaje: 'risco', control: 'pc', sesion: tb });
    const sb = await b.esperar((m) => m.t === 'sala');
    assert.equal(sb.apuesta.confirmados, 1);

    // Sin la confirmación de Beto el duelo no empieza y no se reserva nada.
    await new Promise((r) => setTimeout(r, 300));
    assert.equal(srv.salas.get(sa.codigo).duelo.fase, 'espera');
    assert.equal((await api('yo', undefined, tb)).billetera.reservado, 0);

    b.enviar({ t: 'apuesta', acepto: true, aporte: 1000 });
    await a.esperar((m) => m.t === 'apuesta' && m.estado === 'reservada');
    await a.esperar((m) => m.t === 'estado' && m.fase !== 'espera');
    const ya = (await api('yo', undefined, ta)).billetera;
    assert.deepEqual([ya.recargas, ya.reservado], [9000, 1000]);

    // Beto abandona en pleno duelo: el servidor valida a Ana como ganadora.
    await a.esperar((m) => m.t === 'estado' && m.fase === 'jugando', 5000);
    b.enviar({ t: 'salir' });
    const liq = await a.esperar((m) => m.t === 'liquidacion');
    assert.deepEqual([liq.apuesta.estado, liq.apuesta.pago, liq.apuesta.gane], ['pagada', 1840, true]);
    const fa = (await api('yo', undefined, ta)).billetera, fb = (await api('yo', undefined, tb)).billetera;
    assert.deepEqual([fa.recargas, fa.ganancias, fa.reservado], [9000, 1840, 0]);
    assert.deepEqual([fb.recargas, fb.ganancias, fb.reservado], [9000, 0, 0]);
    assert.equal(srv.almacen.datos.plataforma.comisiones, 160);

    // Historial del duelo con la apuesta, y disputa desde ahí (Beto).
    const hb = await api('duelos', undefined, tb);
    assert.equal(hb.duelos[0].resultado, 'derrota');
    assert.equal(hb.duelos[0].apuesta.pago, 1840);
    const disp = await api('disputa', { duelo: hb.duelos[0].id, motivo: 'Me desconecté sin querer' }, tb);
    assert.equal(disp.disputa.estado, 'abierta');
    assert.equal((await api('duelos', undefined, tb)).duelos[0].disputa, 'abierta');
    // Privada: no cambia el puntaje, sí las estadísticas.
    const pa = await api('perfil?alias=Ana');
    assert.equal(pa.puntaje, 1000);
    assert.equal(pa.privadas, 1);
    await a.cerrar(); await b.cerrar();
  } finally { await srv.cerrar(); }
});

test('apuesta: si el servidor se detiene con el duelo en curso, ambos aportes vuelven sin comisión', async () => {
  const { srv, puerto, api } = await montar();
  const ta = await conCuenta(api, 'Ana'), tb = await conCuenta(api, 'Beto');
  const a = new Cliente(puerto), b = new Cliente(puerto);
  await a.abierto; await b.abierto;
  a.enviar({ t: 'crear', nombre: 'Ana', personaje: 'vega', control: 'pc', apuesta: 20000, sesion: ta });
  assert.equal((await a.esperar((m) => m.t === 'error')).motivo, 'saldo_insuficiente');
  a.enviar({ t: 'crear', nombre: 'Ana', personaje: 'vega', control: 'pc', apuesta: 2500, sesion: ta });
  const sa = await a.esperar((m) => m.t === 'sala');
  b.enviar({ t: 'unir', codigo: sa.codigo, nombre: 'Beto', personaje: 'risco', control: 'pc', sesion: tb });
  await b.esperar((m) => m.t === 'sala');
  b.enviar({ t: 'apuesta', acepto: true, aporte: 2500 });
  await a.esperar((m) => m.t === 'apuesta' && m.estado === 'reservada');
  await a.esperar((m) => m.t === 'estado' && m.fase !== 'espera');
  const al = srv.almacen;
  await srv.cerrar();
  const cuentas = Object.values(al.datos.cuentas).map((c) => al.datos.billeteras[c.id]);
  for (const bi of cuentas) assert.deepEqual([bi.recargas, bi.ganancias, bi.reservado], [10000, 0, 0]);
  assert.equal(al.datos.plataforma.comisiones, 0);
  assert.equal(Object.values(al.datos.duelos)[0].resultado.tipo, 'anulado');
});

test('cola competitiva: agrupa por control; el juego cruzado solo si ambos lo aceptan', async () => {
  const { srv, puerto, api } = await montar();
  try {
    const ta = await conCuenta(api, 'Ana');
    const pc = new Cliente(puerto), cel = new Cliente(puerto);
    await pc.abierto; await cel.abierto;
    pc.enviar({ t: 'buscar', nombre: 'Ana', personaje: 'vega', control: 'pc', sesion: ta, latencia: 30 });
    await pc.esperar((m) => m.t === 'cola');
    cel.enviar({ t: 'buscar', nombre: 'Beto', personaje: 'risco', control: 'tactil', cruzado: true, latencia: 40 });
    await cel.esperar((m) => m.t === 'cola');
    await new Promise((r) => setTimeout(r, 1300));
    assert.equal(pc.mensajes.some((m) => m.t === 'sala'), false); // Ana no aceptó juego cruzado

    const pc2 = new Cliente(puerto); await pc2.abierto;
    pc2.enviar({ t: 'buscar', nombre: 'Caro', personaje: 'risco', control: 'pc', latencia: 50 });
    const s1 = await pc.esperar((m) => m.t === 'sala');
    const s2 = await pc2.esperar((m) => m.t === 'sala');
    assert.equal(s1.codigo, s2.codigo);
    assert.equal(s1.competitivo, true);

    const cel2 = new Cliente(puerto); await cel2.abierto;
    cel2.enviar({ t: 'buscar', nombre: 'Dani', personaje: 'vega', control: 'pc', cruzado: true, latencia: 40 });
    const s3 = await cel.esperar((m) => m.t === 'sala');
    assert.equal((await cel2.esperar((m) => m.t === 'sala')).codigo, s3.codigo);
    for (const c of [pc, pc2, cel, cel2]) await c.cerrar();
  } finally { await srv.cerrar(); }
});

test('cola competitiva: solo empareja la misma arma y entrega el arma elegida a los dos jugadores', async () => {
  const { srv, puerto } = await montar();
  try {
    const a = new Cliente(puerto), b = new Cliente(puerto), c = new Cliente(puerto);
    await Promise.all([a.abierto, b.abierto, c.abierto]);
    const buscar = (cliente, nombre, arma) => cliente.enviar({ t: 'buscar', nombre, arma, control: 'pc', latencia: 30 });
    buscar(a, 'Ana', 'pistola');
    await a.esperar((m) => m.t === 'cola' && m.arma === 'pistola');
    buscar(b, 'Beto', 'ak47');
    await b.esperar((m) => m.t === 'cola' && m.arma === 'ak47');
    buscar(c, 'Caro', 'pistola');
    const [salaA, salaC] = await Promise.all([a, c].map((cliente) => cliente.esperar((m) => m.t === 'sala')));
    assert.equal(salaA.codigo, salaC.codigo);
    assert.equal(salaC.arma, 'pistola');
    assert.equal(b.mensajes.some((m) => m.t === 'sala'), false);
    const estado = await a.esperar((m) => m.t === 'estado' && m.jugadores.length === 2);
    assert.deepEqual(estado.jugadores.map((j) => j.armaPrincipal), ['pistola', 'pistola']);
  } finally { await srv.cerrar(); }
});

test('minijuego: desafío compartido, el servidor valida cada registro y arma la clasificación', async () => {
  const { srv, api } = await montar();
  try {
    const ta = await conCuenta(api, 'Ana');
    const d = await api('minijuego/desafio', { tipo: 'punteria', modo: 'duelo' }, ta);
    assert.match(d.codigo, /^[A-Z2-9]{5}$/);
    const otro = await api('minijuego/unir', { codigo: d.codigo, alias: 'Invitado' });
    assert.equal(otro.semilla, d.semilla); // mismo desafío para ambos
    // Registro trucho: mira que salta 3 rad en un tick.
    const malo = await api('minijuego/resultado', { id: d.id, participante: otro.participante, registro: { mira: [[0, 0], [3, 0]], disparos: [] } });
    assert.equal(malo.error, 'registro_invalido:giro_imposible');
    const mira = Array.from({ length: 120 }, () => [0, 0]);
    const r = await api('minijuego/resultado', { id: d.id, participante: d.participante, registro: { mira, disparos: [] } });
    assert.equal(r.resultado.puntaje, 0);
    assert.equal(r.mejora, true);
    assert.equal(r.desafio.listo, false);
    const r2 = await api('minijuego/resultado', { id: d.id, participante: otro.participante, registro: { mira, disparos: [] } });
    assert.equal(r2.desafio.listo, true);
    assert.equal(r2.desafio.ganador, 'empate');
    const tabla = await api('clasificacion?tipo=punteria');
    assert.deepEqual(tabla.tabla.map((x) => x.alias), ['Ana']); // los invitados no entran a la clasificación
    assert.equal((await api('clasificacion?tipo=recorrido')).tabla.length, 0);
  } finally { await srv.cerrar(); }
});

test('Academia: una referencia por arma mantiene la semilla y sus marcas no entran a la clasificación pública', async () => {
  const { srv, api } = await montar();
  try {
    const token = await conCuenta(api, 'Academia');
    const datos = { tipo: 'punteria', modo: 'solo', referencia: true, arma: 'ak47' };
    const a = await api('minijuego/desafio', datos, token);
    const b = await api('minijuego/desafio', datos, token);
    const c = await api('minijuego/desafio', { ...datos, arma: 'm4a1' }, token);
    assert.equal(a.semilla, b.semilla);
    assert.notEqual(a.semilla, c.semilla);
    assert.equal(a.referencia, true);
    const resultado = await api('minijuego/resultado', { id: a.id, participante: a.participante,
      registro: { mira: Array.from({ length: ticksPunteria() }, () => [0, 0]), disparos: [] } }, token);
    assert.equal(resultado.resultado.completo, true);
    assert.deepEqual((await api('clasificacion?tipo=punteria')).tabla, []);
  } finally { await srv.cerrar(); }
});
