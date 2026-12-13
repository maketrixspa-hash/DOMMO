// Billetera con CLP de prueba (entrega 3). Saldos separados: recargas, ganancias y reservado en duelos activos.
// Cada movimiento queda en un historial que solo se agrega, encadenado con hashes (si alguien edita una fila,
// la cadena deja de cuadrar). Reservas, pagos y liberaciones son idempotentes por duelo: un reintento o una
// desconexión no paga ni devuelve dos veces.
//
// Reglas (ver docs/entregas/entrega-3.md):
// - Recarga de prueba: entre $1.000 y $200.000 por operación, saldo de recargas hasta $1.000.000.
// - Aporte de una apuesta: se toma primero del saldo de recargas y luego del de ganancias; se guarda ese origen.
// - Ganador validado por el servidor: recibe el 92 % del pozo en ganancias; el 8 % va a la plataforma.
// - Duelo anulado o sin ganador: cada aporte vuelve completo, sin comisión, al saldo del que salió.
// - Retiro (simulado): solo desde ganancias, mínimo $1.000; con dinero real exigiría cuenta verificada.
// - Reversión: solo por resolución de una disputa; deshace el pago y devuelve los aportes a su origen.
import { createHash } from 'node:crypto';
import { desglose, aporteValido } from '../shared/apuesta.js';

export const LIMITES = { recargaMin: 1000, recargaMax: 200000, saldoRecargasMax: 1_000_000, retiroMin: 1000 };

export class ErrorBilletera extends Error {
  constructor(motivo, estado = 400) { super(motivo); this.motivo = motivo; this.estado = estado; }
}

export class Billeteras {
  constructor(almacen, { ahora = () => Date.now() } = {}) {
    this.al = almacen;
    this.ahora = ahora;
    this.al.datos.idempotencia ??= {};
  }
  get d() { return this.al.datos; }

  saldo(cuenta) {
    const b = this.d.billeteras[cuenta];
    if (!b) throw new ErrorBilletera('cuenta', 404);
    return { ...b, disponible: b.recargas + b.ganancias };
  }

  mover(cuenta, tipo, cambios, extra = {}) {
    const b = cuenta === 'plataforma' ? null : this.d.billeteras[cuenta];
    if (b) for (const k of ['recargas', 'ganancias', 'reservado']) b[k] += cambios[k] ?? 0;
    else this.d.plataforma.comisiones += cambios.comision ?? 0;
    const previo = this.d.movimientos.at(-1)?.hash ?? 'inicio';
    const mov = {
      id: this.d.movimientos.length + 1, fecha: this.ahora(), cuenta, tipo,
      cambios: Object.fromEntries(Object.entries(cambios).filter(([, v]) => v)),
      saldo: b ? { ...b } : { comisiones: this.d.plataforma.comisiones }, ...extra,
    };
    mov.hash = createHash('sha256').update(previo + JSON.stringify(mov)).digest('hex');
    this.d.movimientos.push(mov);
    return mov;
  }

  verificarCadena() {
    let previo = 'inicio';
    for (const m of this.d.movimientos) {
      const { hash, ...resto } = m;
      if (createHash('sha256').update(previo + JSON.stringify(resto)).digest('hex') !== hash) return false;
      previo = hash;
    }
    return true;
  }

  historial(cuenta, limite = 100) {
    return this.d.movimientos.filter((m) => m.cuenta === cuenta).slice(-limite).reverse();
  }

  recargarPrueba(cuenta, monto, clave = null) {
    if (clave && this.d.idempotencia[`recarga:${cuenta}:${clave}`]) return this.d.movimientos[this.d.idempotencia[`recarga:${cuenta}:${clave}`] - 1];
    const b = this.saldo(cuenta);
    if (!Number.isSafeInteger(monto) || monto < LIMITES.recargaMin || monto > LIMITES.recargaMax) throw new ErrorBilletera('monto_invalido');
    if (b.recargas + monto > LIMITES.saldoRecargasMax) throw new ErrorBilletera('tope_recargas');
    const mov = this.mover(cuenta, 'recarga_prueba', { recargas: monto });
    if (clave) this.d.idempotencia[`recarga:${cuenta}:${clave}`] = mov.id;
    this.al.guardar(true);
    return mov;
  }

  retirarPrueba(cuenta, monto) {
    const b = this.saldo(cuenta);
    if (!Number.isSafeInteger(monto) || monto < LIMITES.retiroMin) throw new ErrorBilletera('monto_invalido');
    if (monto > b.ganancias) throw new ErrorBilletera('saldo_insuficiente');
    const mov = this.mover(cuenta, 'retiro_simulado', { ganancias: -monto });
    this.al.guardar(true);
    return mov;
  }

  // Reserva los dos aportes antes de iniciar el duelo. Todo o nada; repetirla con el mismo duelo no hace nada.
  reservar(duelo, cuentas, aporte) {
    const existente = this.d.reservas[duelo];
    if (existente) return existente;
    if (!aporteValido(aporte)) throw new ErrorBilletera('monto_invalido');
    if (cuentas.length !== 2 || cuentas[0] === cuentas[1]) throw new ErrorBilletera('participantes');
    for (const c of cuentas) if (this.saldo(c).disponible < aporte) throw new ErrorBilletera('saldo_insuficiente', 402);
    const partes = cuentas.map((cuenta) => {
      const b = this.d.billeteras[cuenta];
      const deRecargas = Math.min(b.recargas, aporte), deGanancias = aporte - deRecargas;
      this.mover(cuenta, 'reserva_apuesta', { recargas: -deRecargas, ganancias: -deGanancias, reservado: aporte }, { duelo });
      return { cuenta, deRecargas, deGanancias };
    });
    const reserva = { duelo, aporte, partes, estado: 'reservada', creada: this.ahora(), ...desglose(aporte) };
    this.d.reservas[duelo] = reserva;
    this.al.guardar(true);
    return reserva;
  }

  // Pago al ganador validado por el servidor. Idempotente: un segundo llamado devuelve la misma liquidación.
  pagar(duelo, ganador) {
    const r = this.d.reservas[duelo];
    if (!r) throw new ErrorBilletera('sin_reserva', 404);
    if (r.estado !== 'reservada') return r;
    if (!r.partes.some((p) => p.cuenta === ganador)) throw new ErrorBilletera('ganador_ajeno');
    for (const p of r.partes) this.mover(p.cuenta, 'aporte_apuesta', { reservado: -r.aporte }, { duelo });
    this.mover(ganador, 'premio_apuesta', { ganancias: r.pago }, { duelo, detalle: { pozo: r.pozo, comision: r.comision } });
    this.mover('plataforma', 'comision', { comision: r.comision }, { duelo });
    Object.assign(r, { estado: 'pagada', ganador, liquidada: this.ahora() });
    this.al.guardar(true);
    return r;
  }

  // Duelo anulado o sin ganador: cada aporte vuelve, sin comisión, al saldo de donde salió.
  liberar(duelo, motivo) {
    const r = this.d.reservas[duelo];
    if (!r || r.estado !== 'reservada') return r ?? null;
    for (const p of r.partes) {
      this.mover(p.cuenta, 'liberacion_apuesta', { recargas: p.deRecargas, ganancias: p.deGanancias, reservado: -r.aporte }, { duelo, motivo });
    }
    Object.assign(r, { estado: 'liberada', motivo, liquidada: this.ahora() });
    this.al.guardar(true);
    return r;
  }

  // Al arrancar: reservas que quedaron abiertas porque el servidor se cayó → duelo anulado, aportes devueltos.
  liberarPendientes(motivo = 'servidor_reiniciado') {
    const abiertas = Object.values(this.d.reservas).filter((r) => r.estado === 'reservada');
    for (const r of abiertas) this.liberar(r.duelo, motivo);
    return abiertas.length;
  }

  // Disputa desde el historial del duelo: queda abierta para revisión; no mueve dinero por sí sola.
  reportarDisputa(cuenta, duelo, motivo) {
    const r = this.d.reservas[duelo];
    const participo = r?.partes.some((p) => p.cuenta === cuenta) || this.d.duelos?.[duelo]?.cuentas?.includes(cuenta);
    if (!participo) throw new ErrorBilletera('duelo_ajeno', 403);
    if (this.d.disputas.some((x) => x.duelo === duelo && x.cuenta === cuenta)) throw new ErrorBilletera('ya_reportada', 409);
    const texto = String(motivo ?? '').trim().slice(0, 500);
    if (texto.length < 5) throw new ErrorBilletera('motivo_corto');
    const disputa = { id: this.d.disputas.length + 1, duelo, cuenta, motivo: texto, estado: 'abierta', fecha: this.ahora() };
    this.d.disputas.push(disputa);
    this.al.guardar(true);
    return disputa;
  }

  // Resolución de una disputa a favor de anular el duelo (acción de administración).
  revertir(duelo, motivo = 'disputa_resuelta') {
    const r = this.d.reservas[duelo];
    if (!r || r.estado !== 'pagada') throw new ErrorBilletera('no_revertible', 409);
    const g = this.d.billeteras[r.ganador];
    if (g.ganancias < r.pago) throw new ErrorBilletera('ganancias_insuficientes', 409);
    this.mover(r.ganador, 'reversion_premio', { ganancias: -r.pago }, { duelo, motivo });
    this.mover('plataforma', 'reversion_comision', { comision: -r.comision }, { duelo, motivo });
    for (const p of r.partes) this.mover(p.cuenta, 'reembolso_aporte', { recargas: p.deRecargas, ganancias: p.deGanancias }, { duelo, motivo });
    Object.assign(r, { estado: 'revertida', motivo });
    for (const x of this.d.disputas) if (x.duelo === duelo && x.estado === 'abierta') x.estado = 'resuelta';
    this.al.guardar(true);
    return r;
  }
}
