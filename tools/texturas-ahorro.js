// Ejecutar con node tools/texturas-ahorro.js al actualizar los originales.
// FFmpeg solo se necesita para regenerar estos recursos, nunca durante el juego.
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';

const raiz = resolve(import.meta.dirname, '../client/public');
const destino = resolve(raiz, 'ahorro');
mkdirSync(destino, { recursive: true });

function reducir(datos, ancho, formato = 'webp') {
  const opciones = {
    webp: ['-c:v', 'libwebp', '-quality', '86'],
    jpeg: ['-c:v', 'mjpeg', '-q:v', '3'],
    png: ['-c:v', 'png'],
  };
  return execFileSync('ffmpeg', ['-loglevel', 'error', '-i', 'pipe:0', '-frames:v', '1',
    '-vf', `scale=${ancho}:-1:flags=lanczos`, ...opciones[formato], '-f', 'image2pipe', 'pipe:1'],
  { input: datos, windowsHide: true, maxBuffer: 8 << 20 });
}

for (const archivo of readdirSync(resolve(raiz, 'barrios')).filter(n => n.endsWith('.webp'))) {
  const ancho = archivo === 'cielo.webp' ? 1024 : archivo.endsWith('_nor_gl.webp') ? 256 : 512;
  writeFileSync(resolve(destino, archivo), reducir(readFileSync(resolve(raiz, 'barrios', archivo)), ancho));
}
for (const id of ['chaleco', 'rostros']) {
  writeFileSync(resolve(destino, id + '.webp'), reducir(readFileSync(resolve(raiz, 'modelos', id + '.png')), 512));
}

// El GLB conserva toda la geometría y las UV. Sustituir solo las imágenes incrustadas.
const glb = readFileSync(resolve(raiz, 'modelos/dommo-base.glb'));
const fin = 20 + glb.readUInt32LE(12);
const modelo = JSON.parse(glb.subarray(20, fin));
const bin = glb.subarray(fin + 8);
assert.equal(modelo.buffers.length, 1);
const bloques = [];
let largo = 0;
for (const [i, vista] of modelo.bufferViews.entries()) {
  const offset = vista.byteOffset ?? 0;
  let datos = bin.subarray(offset, offset + vista.byteLength);
  const imagen = modelo.images.find(img => img.bufferView === i);
  if (imagen) datos = reducir(datos, 512, imagen.mimeType.split('/')[1]);
  vista.byteOffset = largo;
  vista.byteLength = datos.length;
  const relleno = (4 - datos.length % 4) % 4;
  bloques.push(datos, Buffer.alloc(relleno));
  largo += datos.length + relleno;
}
modelo.buffers[0].byteLength = largo;
const json = Buffer.from(JSON.stringify(modelo));
const texto = Buffer.concat([json, Buffer.alloc((4 - json.length % 4) % 4, 32)]);
const cabecera = Buffer.from(glb.subarray(0, 20));
cabecera.writeUInt32LE(28 + texto.length + largo, 8);
cabecera.writeUInt32LE(texto.length, 12);
const datosBin = Buffer.from(glb.subarray(fin, fin + 8));
datosBin.writeUInt32LE(largo);
writeFileSync(resolve(destino, 'dommo-base.glb'), Buffer.concat([cabecera, texto, datosBin, ...bloques]));
