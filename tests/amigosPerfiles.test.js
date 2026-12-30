import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { IMAGENES_PERFIL, esImagenPerfil, imagenDe } from '../shared/perfiles.js';
import { RANGOS, MEDALLAS_POR_RANGO } from '../shared/habilidad.js';
import { crearServidor } from '../server/servidor.js';

const publico = join(import.meta.dirname, '../client/public');

test('cada imagen de perfil y cada medalla de rango tiene su archivo', () => {
  for (const x of IMAGENES_PERFIL) assert.ok(existsSync(join(publico, x.archivo)), x.archivo);
  for (const id of ['calibrando', ...RANGOS.map((r) => r.id)]) assert.ok(existsSync(join(publico, `rangos/${id}.svg`)), id);
  for (const r of RANGOS) for (let n = 1; n <= MEDALLAS_POR_RANGO; n++) assert.ok(existsSync(join(publico, `rangos/${r.id}-${n}.svg`)), `${r.id}-${n}`);
  assert.equal(new Set(IMAGENES_PERFIL.map((x) => x.id)).size, IMAGENES_PERFIL.length);
});

test('sin elegir, cada alias tiene siempre la misma imagen; la elegida manda y una inventada no', () => {
  assert.equal(imagenDe('Nico'), imagenDe('nico'));
  assert.equal(imagenDe('Nico', 'moai').id, 'moai');
  assert.equal(imagenDe('Nico', '../clave'), imagenDe('Nico'));
  assert.ok(imagenDe(undefined).archivo);
  assert.equal(esImagenPerfil('__proto__'), false);
});

test('guerra.css queda junto a arena.css en las mismas páginas, para aplicarse al final también compilado', () => {
  for (const p of ['index', 'fichas', 'planos']) {
    const h = readFileSync(join(import.meta.dirname, `../client/${p}.html`), 'utf8');
    assert.ok(h.indexOf('guerra.css" />') > h.indexOf('arena.css" />') && h.includes('arena.css" />'), p);
  }
});

test('la imagen elegida se guarda en la cuenta y la ven los amigos, también en las solicitudes', async () => {
  const s = crearServidor({ puerto: 0, estaticos: null, datos: join(mkdtempSync(join(tmpdir(), 'domo-')), 'd.json'), registro: () => {} });
  await s.escuchar();
  const { port } = s.http.address();
  const pedir = async (ruta, cuerpo, token) => {
    const r = await fetch(`http://127.0.0.1:${port}/api/${ruta}`, { method: cuerpo ? 'POST' : 'GET', headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: cuerpo && JSON.stringify(cuerpo) });
    return { estado: r.status, ...(await r.json()) };
  };
  try {
    const [ana, beto] = await Promise.all(['Ana', 'Beto'].map((alias) => pedir('registro', { alias, correo: `${alias}@ejemplo.cl`, clave: 'clave-larga-1' })));
    assert.equal((await pedir('perfil/imagen', { imagen: 'moai' })).estado, 401, 'sin sesión no se puede');
    assert.equal((await pedir('perfil/imagen', { imagen: '../x' }, ana.token)).error, 'imagen_invalida');
    assert.equal((await pedir('perfil/imagen', { imagen: 'moai' }, ana.token)).imagen, 'moai');
    assert.equal((await pedir('yo', undefined, ana.token)).cuenta.perfil.imagen, 'moai');
    await pedir('amigos/pedir', { alias: 'Beto' }, ana.token);
    assert.deepEqual((await pedir('amigos', undefined, beto.token)).imagenes, { Ana: 'moai' });
    assert.equal((await pedir('amigos/aceptar', { alias: 'Ana' }, beto.token)).amigos[0].imagen, 'moai');
  } finally { await s.cerrar(); }
});
