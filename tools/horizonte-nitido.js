// Agranda 4 veces la franja del horizonte de un cielo panorámico para que se vea nítida por la mira del francotirador.
//   node tools/horizonte-nitido.js <cielo_nombre.jpeg> <desde> <hasta>     (franja, en fracción de la foto desde arriba)
// El detalle que falta se saca de la misma foto: cerros, roca y pasto repiten su forma a distintas escalas. En dos pasos
// de ×2, para cada trozo de la foto agrandada se busca otro parecido en la foto desenfocada en la misma medida y se le
// agrega el detalle fino que ese trozo tiene en la original. Cada paso, reducido, sigue siendo exactamente la misma foto.
import { spawnSync } from 'node:child_process';
import { statSync } from 'node:fs';
import { join, parse } from 'node:path';
import { fileURLToPath } from 'node:url';

const T = 7, PASO = 3, VUELTAS = 6; // lado del trozo, separación entre trozos y pasadas de búsqueda
const PUBLICO = fileURLToPath(new URL('../client/public/', import.meta.url));
const [archivo, desde, hasta, prueba] = process.argv.slice(2);
const { name } = parse(archivo);

function ffmpeg(args, input) {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...args], { input, maxBuffer: 1 << 29 });
  if (r.status) throw new Error(String(r.stderr));
  return r.stdout;
}
const crudo = (w, h) => ['-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${w}x${h}`, '-i', '-'];
const escalar = (d, w, h, W, H, modo = 'bicubic') => ffmpeg([...crudo(w, h), '-vf', `scale=${W}:${H}:flags=${modo}`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], d);
const gris = (d) => { const g = new Float32Array(d.length / 3); for (let i = 0; i < g.length; i++) g[i] = d[i * 3] * .3 + d[i * 3 + 1] * .59 + d[i * 3 + 2] * .11; return g; };
// Color sin brillo: evita poner pasto sobre la roca.
const tonoA = (d, i) => d[i * 3] - d[i * 3 + 1], tonoB = (d, i) => d[i * 3 + 2] - d[i * 3 + 1];
let semilla = 7; const azar = () => ((semilla = (semilla * 1664525 + 1013904223) >>> 0) / 4294967296);

const w = 1536, h = 656;
const foto = ffmpeg(['-i', archivo, '-vf', `scale=${w}:${h}:flags=lanczos`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']);
const turbia = escalar(escalar(foto, w, h, w / 2, h / 2, 'area'), w / 2, h / 2, w, h);
const gF = gris(foto), gB = gris(turbia);

// Duplica una imagen de w0×h0; arriba y aumento dicen a qué altura de la foto corresponde cada fila.
function duplicar(chica, w0, h0, arriba, aumento) {
  const W = w0 * 2, H = h0 * 2, grande = escalar(chica, w0, h0, W, H), gU = gris(grande);
  const nx = Math.floor((W - T) / PASO) + 1, ny = Math.floor((H - T) / PASO) + 1, maxX = w - T - 1, maxY = h - T - 1;
  const mejorX = new Int16Array(nx * ny), mejorY = new Int16Array(nx * ny), costo = new Float32Array(nx * ny).fill(Infinity), q = new Float32Array(T * T);
  let mq = 0, ta = 0, tb = 0, yq = 0;
  const cargar = (px, py) => {
    mq = 0;
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) mq += q[y * T + x] = gU[(py + y) * W + px + x];
    mq /= T * T; const i = (py + (T >> 1)) * W + px + (T >> 1); ta = tonoA(grande, i); tb = tonoB(grande, i); yq = arriba + py / aumento;
  };
  const probar = (k, x, y) => {
    if (x < 0 || y < 0 || x > maxX || y > maxY) return;
    let m = 0;
    for (let j = 0; j < T; j++) { const b = (y + j) * w + x; for (let i = 0; i < T; i++) m += gB[b + i]; }
    m /= T * T;
    const c = (y + (T >> 1)) * w + x + (T >> 1), tope = costo[k];
    let d = (m - mq) ** 2 * 3 + ((tonoA(turbia, c) - ta) ** 2 + (tonoB(turbia, c) - tb) ** 2) * 9 + (y - yq) ** 2 * .02;
    for (let j = 0; j < T && d < tope; j++) { const b = (y + j) * w + x; for (let i = 0; i < T; i++) { const e = gB[b + i] - m - q[j * T + i] + mq; d += e * e; } }
    if (d < tope) { costo[k] = d; mejorX[k] = x; mejorY[k] = y; }
  };
  for (let v = 0; v < VUELTAS; v++) {
    const s = v % 2 ? -1 : 1;
    for (let a = 0; a < ny; a++) for (let b = 0; b < nx; b++) {
      const cy = s > 0 ? a : ny - 1 - a, cx = s > 0 ? b : nx - 1 - b, k = cy * nx + cx;
      cargar(cx * PASO, cy * PASO);
      if (!v) { // arranque: el mismo lugar de la foto y varios al azar cerca de su altura
        probar(k, Math.round(cx * PASO / aumento), Math.round(yq));
        for (let n = 0; n < 8; n++) probar(k, Math.floor(azar() * maxX), Math.max(0, Math.min(maxY, Math.round(yq + (azar() - .5) * 160))));
      }
      if (cx - s >= 0 && cx - s < nx) probar(k, mejorX[k - s] + s * PASO, mejorY[k - s]);
      if (cy - s >= 0 && cy - s < ny) probar(k, mejorX[k - s * nx], mejorY[k - s * nx] + s * PASO);
      for (let r = 400; r >= 2; r /= 3) probar(k, Math.round(mejorX[k] + (azar() * 2 - 1) * r), Math.round(mejorY[k] + (azar() * 2 - 1) * r * .5));
    }
  }
  // Suma del detalle fino, fundiendo los trozos que se traslapan.
  const detalle = new Float32Array(W * H), peso = new Float32Array(W * H), cae = Array.from({ length: T }, (_, i) => Math.sin((i + .5) / T * Math.PI) ** 2);
  for (let cy = 0; cy < ny; cy++) for (let cx = 0; cx < nx; cx++) {
    const k = cy * nx + cx, o0 = mejorY[k] * w + mejorX[k], p0 = cy * PASO * W + cx * PASO;
    let a = 0, b = 0, ma = 0, mb = 0;
    for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) { ma += gU[p0 + j * W + i]; mb += gB[o0 + j * w + i]; }
    ma /= T * T; mb /= T * T;
    for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) { a += (gU[p0 + j * W + i] - ma) ** 2; b += (gB[o0 + j * w + i] - mb) ** 2; }
    const g = Math.max(.6, Math.min(1.25, Math.sqrt((a + 20) / (b + 20)))); // más contraste donde el trozo lo tiene
    for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) {
      const p = p0 + j * W + i, o = o0 + j * w + i, f = cae[i] * cae[j];
      detalle[p] += (gF[o] - gB[o]) * g * f; peso[p] += f;
    }
  }
  const sal = new Float32Array(W * H * 3), falta = new Float32Array(w0 * h0 * 3);
  for (let i = 0; i < W * H; i++) { const d = peso[i] ? detalle[i] / peso[i] * 1.1 : 0; for (let c = 0; c < 3; c++) sal[i * 3 + c] = grande[i * 3 + c] + d; }
  // Reducida debe ser la imagen de partida: se reparte la diferencia de cada bloque.
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let c = 0; c < 3; c++) falta[((y >> 1) * w0 + (x >> 1)) * 3 + c] += sal[(y * W + x) * 3 + c] / 4;
  for (let i = 0; i < falta.length; i++) falta[i] = chica[i] - falta[i];
  const fin = Buffer.alloc(W * H * 3);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const fx = Math.max(0, Math.min(w0 - 1.001, (x + .5) / 2 - .5)), fy = Math.max(0, Math.min(h0 - 1.001, (y + .5) / 2 - .5)), ix = fx | 0, iy = fy | 0, u = fx - ix, v = fy - iy, i = (iy * w0 + ix) * 3;
    for (let c = 0; c < 3; c++) {
      const e = (falta[i + c] * (1 - u) + falta[i + 3 + c] * u) * (1 - v) + (falta[i + w0 * 3 + c] * (1 - u) + falta[i + w0 * 3 + 3 + c] * u) * v;
      fin[(y * W + x) * 3 + c] = Math.max(0, Math.min(255, sal[(y * W + x) * 3 + c] + e));
    }
  }
  return fin;
}

const t0 = Date.now(), y0 = Math.round(h * +desde), y1 = Math.round(h * +hasta), alto = y1 - y0;
const x2 = duplicar(foto.subarray(y0 * w * 3, y1 * w * 3), w, alto, y0, 2);
const x4 = duplicar(x2, w * 2, alto * 2, y0, 4), W = w * 4, H = alto * 4;
if (prueba) ffmpeg([...crudo(W, H), join(prueba, name + '_nitido.png')], x4);
// La liviana queda en 4096 de ancho, el máximo de los celulares más antiguos.
else for (const [carpeta, ancho, calidad] of [['mapas', W, 78], ['ahorro', 4096, 66]]) {
  const f = join(PUBLICO, carpeta, name + '_lejos.webp');
  ffmpeg([...crudo(W, H), '-vf', `scale=${ancho}:-2:flags=lanczos`, '-c:v', 'libwebp', '-quality', String(calidad), f], x4);
  console.log(carpeta, Math.round(statSync(f).size / 1024) + ' KB');
}
console.log(name, `franja: [${(y0 / h).toFixed(4)}, ${(y1 / h).toFixed(4)}]`, W + '×' + H, ((Date.now() - t0) / 1000).toFixed(0) + ' s');
