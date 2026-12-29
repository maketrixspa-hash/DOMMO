// Prepara para la web lo que deja tools/blender/guerra.py: mallas cuantizadas (KHR_mesh_quantization) y texturas webp.
//   node tools/modelos-guerra.js <carpeta de salida de Blender>
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ORIGEN = process.argv[2], PUBLICO = fileURLToPath(new URL('../client/public/', import.meta.url));
for (const c of ['guerra', 'ahorro']) mkdirSync(join(PUBLICO, c), { recursive: true });

function leerGLB(archivo) {
  const b = readFileSync(archivo), largo = b.readUInt32LE(12), g = JSON.parse(b.toString('utf8', 20, 20 + largo)), bin = b.subarray(28 + largo);
  const leer = (i) => {
    const a = g.accessors[i], v = g.bufferViews[a.bufferView], n = { SCALAR: 1, VEC2: 2, VEC3: 3 }[a.type];
    const T = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array }[a.componentType];
    const o = (v.byteOffset ?? 0) + (a.byteOffset ?? 0), copia = bin.subarray(o, o + a.count * n * T.BYTES_PER_ELEMENT);
    return new T(copia.buffer.slice(copia.byteOffset, copia.byteOffset + copia.byteLength));
  };
  const p = g.meshes[0].primitives[0];
  if (g.meshes.length !== 1 || g.meshes[0].primitives.length !== 1) throw new Error('una sola malla: ' + archivo);
  return { pos: leer(p.attributes.POSITION), nor: leer(p.attributes.NORMAL), uv: leer(p.attributes.TEXCOORD_0), idx: leer(p.indices) };
}

// Posición en 16 bits (escala en el nodo), normal en 8 y UV en 16: la mitad de los bytes con error menor a 0,1 mm.
function escribirGLB({ pos, nor, uv, idx }, salida) {
  const n = pos.length / 3, tope = pos.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  const P = new Int16Array(n * 4), N = new Int8Array(n * 4), U = new Uint16Array(n * 2), min = [9e9, 9e9, 9e9], max = [-9e9, -9e9, -9e9];
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) {
      const q = P[i * 4 + k] = Math.round(pos[i * 3 + k] / tope * 32767);
      min[k] = Math.min(min[k], q); max[k] = Math.max(max[k], q);
      N[i * 4 + k] = Math.round(nor[i * 3 + k] * 127);
    }
    for (let k = 0; k < 2; k++) U[i * 2 + k] = Math.round(Math.max(0, Math.min(1, uv[i * 2 + k])) * 65535);
  }
  const I = n > 65535 ? Uint32Array.from(idx) : Uint16Array.from(idx), partes = [P, N, U, I].map((a) => Buffer.from(a.buffer));
  let o = 0;
  const vistas = partes.map((b, i) => { const v = { buffer: 0, byteOffset: o, byteLength: b.length, target: i < 3 ? 34962 : 34963, ...(i < 2 ? { byteStride: i ? 4 : 8 } : {}) }; o += Math.ceil(b.length / 4) * 4; return v; });
  const bin = Buffer.alloc(o); partes.forEach((b, i) => b.copy(bin, vistas[i].byteOffset));
  let json = Buffer.from(JSON.stringify({
    asset: { version: '2.0', generator: 'dommo' }, extensionsUsed: ['KHR_mesh_quantization'], extensionsRequired: ['KHR_mesh_quantization'],
    scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0, scale: [tope, tope, tope] }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2 }, indices: 3 }] }],
    accessors: [
      { bufferView: 0, componentType: 5122, normalized: true, count: n, type: 'VEC3', min, max },
      { bufferView: 1, componentType: 5120, normalized: true, count: n, type: 'VEC3' },
      { bufferView: 2, componentType: 5123, normalized: true, count: n, type: 'VEC2' },
      { bufferView: 3, componentType: n > 65535 ? 5125 : 5123, count: idx.length, type: 'SCALAR' }],
    bufferViews: vistas, buffers: [{ byteLength: bin.length }],
  }));
  json = Buffer.concat([json, Buffer.alloc((4 - json.length % 4) % 4, 0x20)]);
  const cab = Buffer.alloc(20), cb = Buffer.alloc(8);
  cab.write('glTF', 0); cab.writeUInt32LE(2, 4); cab.writeUInt32LE(28 + json.length + bin.length, 8); cab.writeUInt32LE(json.length, 12); cab.write('JSON', 16);
  cb.writeUInt32LE(bin.length, 0); cb.writeUInt32LE(0x004e4942, 4);
  writeFileSync(salida, Buffer.concat([cab, json, cb, bin]));
}

const kb = (f) => Math.round(statSync(f).size / 1024);
function webp(origen, salida, lado, calidad) {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', origen, '-vf', `scale=${lado}:-1:flags=lanczos`, '-c:v', 'libwebp', '-quality', String(calidad), salida]);
  if (r.status) throw new Error(String(r.stderr));
  return kb(salida);
}
for (const f of readdirSync(ORIGEN)) {
  const e = join(ORIGEN, f);
  if (f.endsWith('.glb')) {
    const liviano = f.includes('_ligero'), salida = join(PUBLICO, liviano ? 'ahorro' : 'guerra', f.replace('_ligero', ''));
    escribirGLB(leerGLB(e), salida);
    console.log(f, kb(e), '→', kb(salida), 'KB');
  } else if (/_(diff|nor|orm|nor_gl)\.png$/.test(f)) {
    const n = f.replace('.png', '.webp'), color = f.includes('_diff'), chica = /^(sacos|escombros|jeroglifos)/.test(f);
    console.log(n, webp(e, join(PUBLICO, 'guerra', n), color && !chica ? 2048 : 1024, color ? 80 : 84), webp(e, join(PUBLICO, 'ahorro', n), 512, 76), 'KB');
  }
}
if (!existsSync(join(PUBLICO, 'guerra', 'sedan.glb'))) console.log('faltan modelos: corre antes tools/blender/guerra.py');
