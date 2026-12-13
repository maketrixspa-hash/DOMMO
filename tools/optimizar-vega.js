import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Cambia solo las texturas. Los vértices, pesos, huesos y accesores conservan sus datos.
const original = new URL('../docs/modelos/Vega-nuevo.glb', import.meta.url);
const salida = new URL('../client/public/modelos/vega-nuevo-ligero.glb', import.meta.url);
const archivo = readFileSync(original);
const longitudJson = archivo.readUInt32LE(12);
const modelo = JSON.parse(archivo.subarray(20, 20 + longitudJson));
const binario = archivo.subarray(28 + longitudJson);
const vistasImagen = new Map(modelo.images.map((imagen) => [imagen.bufferView, imagen]));
const temporal = mkdtempSync(join(tmpdir(), 'domo-texturas-'));
const partes = [];
let offset = 0;

try {
  for (const [i, vista] of modelo.bufferViews.entries()) {
    const inicio = vista.byteOffset ?? 0;
    let datos = binario.subarray(inicio, inicio + vista.byteLength);
    const imagen = vistasImagen.get(i);
    if (imagen?.mimeType === 'image/png') {
      const entrada = join(temporal, 'entrada.png'), destino = join(temporal, 'salida.png');
      const resolucion = /rostro|poros|orejas/i.test(imagen.name ?? '') ? 512 : 256;
      writeFileSync(entrada, datos);
      execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', entrada, '-frames:v', '1',
        '-vf', `scale=w='min(iw,${resolucion})':h='min(ih,${resolucion})':force_original_aspect_ratio=decrease:flags=lanczos`,
        '-threads', '1', destino], { windowsHide: true });
      datos = readFileSync(destino);
    }
    vista.byteOffset = offset;
    vista.byteLength = datos.length;
    const relleno = (4 - datos.length % 4) % 4;
    partes.push(datos, Buffer.alloc(relleno));
    offset += datos.length + relleno;
  }

  modelo.buffers[0].byteLength = offset;
  const json = Buffer.from(JSON.stringify(modelo));
  const metadatos = Buffer.concat([json, Buffer.alloc((4 - json.length % 4) % 4, 0x20)]);
  const cabecera = Buffer.alloc(20);
  cabecera.write('glTF');
  cabecera.writeUInt32LE(2, 4);
  cabecera.writeUInt32LE(28 + metadatos.length + offset, 8);
  cabecera.writeUInt32LE(metadatos.length, 12);
  cabecera.write('JSON', 16);
  const trozoBinario = Buffer.alloc(8);
  trozoBinario.writeUInt32LE(offset);
  trozoBinario.write('BIN\0', 4);
  writeFileSync(salida, Buffer.concat([cabecera, metadatos, trozoBinario, ...partes]));
  console.log(`Vega ligero: ${cabecera.readUInt32LE(8)} bytes (original: ${archivo.length})`);
} finally {
  // Solo se generaron estos archivos en el directorio temporal propio.
  for (const nombre of ['entrada.png', 'salida.png']) rmSync(join(temporal, nombre), { force: true });
  rmdirSync(temporal);
}
