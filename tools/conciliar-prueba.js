import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { existsSync } from 'node:fs';
import { crearAlmacen } from '../server/almacen.js';
import { Billeteras } from '../server/billetera.js';

const ruta = resolve(process.argv[2] ?? 'datos/dommo.json');
assert.ok(existsSync(ruta), 'Indica un archivo de datos de prueba existente.');
const almacen = crearAlmacen(ruta), datos = almacen.datos;
assert.ok(new Billeteras(almacen).verificarCadena(), 'El historial de prueba tiene una cadena inconsistente.');
const bases = new Map(), reservas = new Map();
const campos = ['recargas', 'ganancias', 'reservado'];
let comisiones = 0;
for (const m of datos.movimientos) {
  if (m.cuenta === 'plataforma') { comisiones += m.cambios.comision ?? 0; continue; }
  const saldo = bases.get(m.cuenta) ?? { recargas: 0, ganancias: 0, reservado: 0 };
  for (const campo of campos) saldo[campo] += m.cambios[campo] ?? 0;
  assert.deepEqual(saldo, m.saldo, `Movimiento ${m.id}: saldo acumulado incorrecto.`);
  bases.set(m.cuenta, saldo);
}
for (const r of Object.values(datos.reservas)) if (r.estado === 'reservada') {
  for (const p of r.partes) reservas.set(p.cuenta, (reservas.get(p.cuenta) ?? 0) + r.aporte);
}
for (const [id, saldo] of Object.entries(datos.billeteras)) {
  for (const campo of campos) assert.equal(saldo[campo], bases.get(id)?.[campo] ?? 0, 'Saldo de cuenta y movimientos no coinciden.');
  assert.equal(saldo.reservado, reservas.get(id) ?? 0, 'Reserva abierta y saldo reservado no coinciden.');
}
assert.equal(comisiones, datos.plataforma.comisiones, 'Comisiones no conciliadas.');
console.log(JSON.stringify({ conciliado: true, cuentas: Object.keys(datos.billeteras).length, movimientos: datos.movimientos.length,
  reservasAbiertas: Object.values(datos.reservas).filter((r) => r.estado === 'reservada').length }));
