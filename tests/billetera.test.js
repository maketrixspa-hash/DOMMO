// Entrega 3: billetera simulada en CLP y apuesta entre los dos participantes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { crearAlmacen } from '../server/almacen.js';
import { Cuentas } from '../server/cuentas.js';
import { Billeteras } from '../server/billetera.js';
import { desglose, aporteValido } from '../shared/apuesta.js';

function montar() {
  const al = crearAlmacen();
  const cuentas = new Cuentas(al);
  const b = new Billeteras(al);
  const A = cuentas.registrar({ alias: 'Ana', correo: 'a@correo.cl', clave: 'secreta123' }).cuenta.id;
  const B = cuentas.registrar({ alias: 'Beto', correo: 'b@correo.cl', clave: 'secreta123' }).cuenta.id;
  return { al, b, A, B };
}
const motivo = (fn) => { try { fn(); } catch (e) { return e.motivo; } return null; };
const total = (al) => Object.values(al.datos.billeteras).reduce((s, x) => s + x.recargas + x.ganancias + x.reservado, 0) + al.datos.plataforma.comisiones;

test('desglose: pesos enteros, 8 % de comisión redondeado hacia abajo, pago + comisión = pozo', () => {
  assert.deepEqual(desglose(100), { aporte: 100, pozo: 200, comision: 16, pago: 184, porcentaje: 8 });
  assert.deepEqual(desglose(20000), { aporte: 20000, pozo: 40000, comision: 3200, pago: 36800, porcentaje: 8 });
  const d = desglose(101);
  assert.equal(d.comision, 16); // 16,16 → 16
  for (let a = 100; a <= 20000; a += 37) { const x = desglose(a); assert.equal(x.pago + x.comision, x.pozo); assert.ok(Number.isInteger(x.comision)); }
  assert.equal(aporteValido(99), false);
  assert.equal(aporteValido(20001), false);
  assert.equal(aporteValido(150.5), false);
  assert.equal(desglose(50), null);
});

test('recarga de prueba con límites e idempotencia', () => {
  const { b, A } = montar();
  b.recargarPrueba(A, 5000, 'op-1');
  b.recargarPrueba(A, 5000, 'op-1'); // reintento: no duplica
  assert.equal(b.saldo(A).recargas, 5000);
  assert.equal(motivo(() => b.recargarPrueba(A, 500)), 'monto_invalido');
  assert.equal(motivo(() => b.recargarPrueba(A, 250000)), 'monto_invalido');
});

test('apuesta con ganador: reserva antes de iniciar, 92 % al ganador, 8 % a la plataforma, sin pagos dobles', () => {
  const { al, b, A, B } = montar();
  b.recargarPrueba(A, 3000); b.recargarPrueba(B, 3000);
  const antes = total(al);
  const r = b.reservar('d1', [A, B], 1000);
  assert.equal(r.estado, 'reservada');
  assert.deepEqual([b.saldo(A).recargas, b.saldo(A).reservado], [2000, 1000]);
  b.reservar('d1', [A, B], 1000); // reintento
  assert.equal(b.saldo(A).reservado, 1000);
  b.pagar('d1', A);
  b.pagar('d1', A); // reintento tras una desconexión
  b.liberar('d1', 'tarde'); // ya pagada: no hace nada
  assert.deepEqual(b.saldo(A), { recargas: 2000, ganancias: 1840, reservado: 0, disponible: 3840 });
  assert.deepEqual(b.saldo(B), { recargas: 2000, ganancias: 0, reservado: 0, disponible: 2000 });
  assert.equal(al.datos.plataforma.comisiones, 160);
  assert.equal(total(al), antes, 'el dinero se conserva');
  assert.ok(b.verificarCadena());
});

test('sin ganador o anulado: cada aporte vuelve a su origen y sin comisión', () => {
  const { al, b, A, B } = montar();
  b.recargarPrueba(A, 1000); b.recargarPrueba(B, 5000);
  b.reservar('d0', [A, B], 1000); b.pagar('d0', A); // A gana 1840 en ganancias
  b.recargarPrueba(A, 1000);
  b.reservar('d2', [A, B], 1500); // A: 1000 de recargas + 500 de ganancias
  assert.deepEqual(al.datos.reservas.d2.partes[0], { cuenta: A, deRecargas: 1000, deGanancias: 500 });
  b.liberar('d2', 'sin_ganador');
  assert.deepEqual(b.saldo(A), { recargas: 1000, ganancias: 1840, reservado: 0, disponible: 2840 });
  assert.equal(al.datos.plataforma.comisiones, 160, 'la anulación no cobra comisión');
});

test('saldo insuficiente: no se reserva nada; caída del servidor libera lo pendiente', () => {
  const { al, b, A, B } = montar();
  b.recargarPrueba(A, 5000); b.recargarPrueba(B, 1000);
  assert.equal(motivo(() => b.reservar('d3', [A, B], 2000)), 'saldo_insuficiente');
  assert.equal(b.saldo(A).reservado, 0);
  b.reservar('d4', [A, B], 1000);
  // Servidor nuevo sobre el mismo almacén:
  const otra = new Billeteras(al);
  assert.equal(otra.liberarPendientes(), 1);
  assert.equal(al.datos.reservas.d4.motivo, 'servidor_reiniciado');
  assert.deepEqual([otra.saldo(A).recargas, otra.saldo(B).recargas], [5000, 1000]);
});

test('historial auditable, disputa y reversión', () => {
  const { al, b, A, B } = montar();
  b.recargarPrueba(A, 2000); b.recargarPrueba(B, 2000);
  b.reservar('d5', [A, B], 500); b.pagar('d5', B);
  assert.deepEqual(b.historial(B).map((m) => m.tipo), ['premio_apuesta', 'aporte_apuesta', 'reserva_apuesta', 'recarga_prueba']);
  assert.equal(motivo(() => b.reportarDisputa('cX', 'd5', 'no estuve')), 'duelo_ajeno');
  const d = b.reportarDisputa(A, 'd5', 'El rival usó un programa de puntería');
  assert.equal(d.estado, 'abierta');
  assert.equal(motivo(() => b.reportarDisputa(A, 'd5', 'otra vez lo mismo')), 'ya_reportada');
  b.revertir('d5');
  assert.deepEqual([b.saldo(A).recargas, b.saldo(B).recargas, b.saldo(B).ganancias], [2000, 2000, 0]);
  assert.equal(al.datos.plataforma.comisiones, 0);
  assert.ok(b.verificarCadena());
  al.datos.movimientos[1].cambios.recargas = 999999; // alguien edita una fila
  assert.equal(b.verificarCadena(), false);
});

test('retiro simulado: solo desde ganancias', () => {
  const { b, A, B } = montar();
  b.recargarPrueba(A, 5000); b.recargarPrueba(B, 5000);
  assert.equal(motivo(() => b.retirarPrueba(A, 1000)), 'saldo_insuficiente');
  b.reservar('d6', [A, B], 2000); b.pagar('d6', A);
  b.retirarPrueba(A, 3000);
  assert.equal(b.saldo(A).ganancias, 680);
});
