// La franja nítida del horizonte existe en las dos calidades y calza con la foto que reemplaza.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FRANJAS } from '../client/src/render/fotos.js';

const arenas = readFileSync(new URL('../client/src/render/arenas.js', import.meta.url), 'utf8');
const escenario = readFileSync(new URL('../client/src/render/escenario.js', import.meta.url), 'utf8');

function medidas(ruta) {
  const b = readFileSync(new URL('../client/public/' + ruta, import.meta.url));
  assert.equal(b.toString('ascii', 8, 16), 'WEBPVP8 ', ruta);
  return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff };
}

test('cada cielo con foto tiene su franja nítida, sin deformarla', () => {
  const usados = new Set([...(arenas + escenario).matchAll(/panorama: \{ nombre: '(\w+)', horizonte: ([\d.]+)/g)].map((m) => m[1] + ' ' + m[2]));
  assert.ok(usados.size >= 4);
  for (const uso of usados) {
    const [nombre, horizonte] = uso.split(' '), [arriba, abajo] = FRANJAS[nombre];
    assert.ok(arriba < horizonte && horizonte < abajo, `${nombre}: el horizonte ${horizonte} queda dentro de la franja`);
  }
  for (const [nombre, [arriba, abajo]] of Object.entries(FRANJAS)) for (const carpeta of ['mapas', 'ahorro']) {
    const foto = medidas(`${carpeta}/${nombre}.webp`), lejos = medidas(`${carpeta}/${nombre}_lejos.webp`);
    assert.ok(lejos.w >= foto.w * 4 && lejos.w >= 4096, `${carpeta}/${nombre}: ancho ${lejos.w}`);
    if (carpeta === 'ahorro') assert.ok(lejos.w <= 4096, 'cabe en los celulares');
    const alto = lejos.h / lejos.w * foto.w / foto.h;
    assert.ok(Math.abs(alto - (abajo - arriba)) < .005, `${carpeta}/${nombre}: cubre ${alto.toFixed(4)} de la foto`);
  }
});
