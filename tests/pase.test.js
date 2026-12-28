import test from 'node:test';
import assert from 'node:assert/strict';
import { crearAlmacen } from '../server/almacen.js';
import { Cuentas } from '../server/cuentas.js';
import { manifiestoConPase, paseValido } from '../client/src/pase.js';

function entorno() {
  let ahora = Date.UTC(2026, 11, 27);
  const c = new Cuentas(crearAlmacen(), { ahora: () => ahora });
  const { token, cuenta } = c.registrar({ alias: 'Inicio', correo: 'inicio@ejemplo.cl', clave: 'clave-larga-1' });
  return { c, token, id: cuenta.id, avanzar: (ms) => { ahora += ms; } };
}
const HORA = 3600_000, DIA = 864e5;

test('el pase abre otra sesión de la misma cuenta y sirve una sola vez', () => {
  const { c, token, id } = entorno();
  const { pase } = c.crearPase(token);
  assert.ok(paseValido(pase));
  const nueva = c.usarPase(pase);
  assert.notEqual(nueva.token, token);
  assert.equal(c.sesion(nueva.token), id);
  assert.throws(() => c.usarPase(pase), /pase_invalido/);
  c.cerrarSesion(token);
  assert.equal(c.sesion(nueva.token), id, 'cerrar Safari no saca a la app');
});

test('el pase vence en una hora, se reemplaza al pedir otro y muere con la sesión', () => {
  const { c, token, avanzar } = entorno();
  assert.throws(() => c.crearPase('falso'), /sin_sesion/);
  const viejo = c.crearPase(token).pase, vigente = c.crearPase(token).pase;
  assert.throws(() => c.usarPase(viejo), /pase_invalido/);
  avanzar(HORA + 1);
  assert.throws(() => c.usarPase(vigente), /pase_invalido/);
  const otro = c.crearPase(token).pase;
  c.cerrarSesion(token);
  assert.throws(() => c.usarPase(otro), /pase_invalido/);
  for (const malo of [undefined, null, '', {}, 'x']) assert.throws(() => c.usarPase(malo), /pase_invalido/);
});

test('cambiar la clave anula el pase pendiente', () => {
  const { c, token } = entorno();
  const { pase } = c.crearPase(token);
  const codigo = c.pedirRecuperacion('inicio@ejemplo.cl');
  c.restablecer({ correo: 'inicio@ejemplo.cl', codigo, clave: 'clave-nueva-2' });
  assert.throws(() => c.usarPase(pase), /pase_invalido/);
});

test('la sesión se extiende al usarla y vence tras 90 días sin entrar', () => {
  const { c, token, id, avanzar } = entorno();
  for (let i = 0; i < 6; i++) { avanzar(60 * DIA); assert.equal(c.sesion(token), id); }
  avanzar(91 * DIA);
  assert.equal(c.sesion(token), null);
});

test('el manifiesto con pase usa direcciones completas y conserva lo demás', () => {
  const base = { name: 'DOMO', id: './', scope: './', start_url: './?app=1', icons: [{ src: 'iconos/a.png', sizes: '192x192' }] };
  const m = manifiestoConPase(base, 'abc', 'https://ejemplo.cl/');
  assert.equal(m.start_url, 'https://ejemplo.cl/?app=1&pase=abc');
  assert.equal(m.icons[0].src, 'https://ejemplo.cl/iconos/a.png');
  assert.equal(m.icons[0].sizes, '192x192');
  assert.equal(m.id, 'https://ejemplo.cl/');
  assert.equal(base.start_url, './?app=1');
});
