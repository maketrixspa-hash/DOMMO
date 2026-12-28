// Prepara las fotos de superficies y cielos de los mapas básicos (ver client/public/mapas/FUENTES.txt).
//   node tools/superficies-mapas.js <carpeta con originales>
// Superficies: <nombre>.jpeg cuadrada → repetible sin costura, luz pareja, normales sacadas del brillo.
// Cielos: cielo_<nombre>.jpeg panorámica → se funde hacia un color liso arriba para cerrar el cenit.
import { spawnSync } from 'node:child_process';
import { readdirSync, statSync } from 'node:fs';
import { join, parse } from 'node:path';
import { fileURLToPath } from 'node:url';

const PUBLICO = fileURLToPath(new URL('../client/public/', import.meta.url));
// cruce: metros de imagen (fracción) que se funden en cada eje; las hiladas y tablas no se funden a lo alto.
const RECETA = {
  granito: { x: .16, y: .16, fuerza: 5 }, pasto: { x: .16, y: .16, fuerza: 5 }, tierra: { x: .16, y: .16, fuerza: 4 },
  nieve: { x: .2, y: .2, fuerza: 3 }, hormigon: { x: .1, y: .1, fuerza: 3 }, estuco: { x: .16, y: .16, fuerza: 3 },
  madera: { x: .1, y: 0, fuerza: 4 }, bloques: { x: 0, y: 0, fuerza: 4 },
};

function ffmpeg(args, input) {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...args], { input, maxBuffer: 1 << 28 });
  if (r.status) throw new Error(String(r.stderr));
  return r.stdout;
}
const leer = (archivo, w, h) => ffmpeg(['-i', archivo, '-vf', `scale=${w}:${h}:flags=lanczos`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']);
function guardar(datos, w, h, salida, calidad, ancho) {
  ffmpeg(['-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${w}x${h}`, '-i', '-', '-vf', `scale=${ancho}:-1:flags=lanczos`, '-c:v', 'libwebp', '-quality', String(calidad), join(PUBLICO, salida)], datos);
  return Math.round(statSync(join(PUBLICO, salida)).size / 1024) + ' KB';
}
const suave = (t) => t * t * (3 - 2 * t);

// Funde el borde final con el inicial: el resultado se repite sin costura en ese eje.
function repetible(o, n, bx, by) {
  const m = { x: Math.round(n * bx), y: Math.round(n * by) }, w = n - m.x, h = n - m.y, s = new Float32Array(w * h * 3);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const fx = x < m.x ? suave(x / m.x) : 1, fy = y < m.y ? suave(y / m.y) : 1;
    for (let c = 0; c < 3; c++) {
      const p = (a, b) => o[(b * n + a) * 3 + c];
      const arriba = fx < 1 ? p(x + w, y) * (1 - fx) + p(x, y) * fx : p(x, y);
      const abajo = fy < 1 ? (fx < 1 ? p(x + w, y + h) * (1 - fx) + p(x, y + h) * fx : p(x, y + h)) : 0;
      s[(y * w + x) * 3 + c] = fy < 1 ? abajo * (1 - fy) + arriba * fy : arriba;
    }
  }
  return { s, w, h };
}

// Promedio en ventana, dando la vuelta por los bordes.
function desenfoque(a, w, h, r) {
  const paso = (src, n, m, i) => {
    const out = new Float32Array(src.length);
    for (let k = 0; k < m; k++) {
      let suma = 0;
      for (let j = -r; j <= r; j++) suma += src[i(k, (j + n * 9) % n)];
      for (let j = 0; j < n; j++) { out[i(k, j)] = suma / (2 * r + 1); suma += src[i(k, (j + r + 1) % n)] - src[i(k, (j - r + n * 9) % n)]; }
    }
    return out;
  };
  return paso(paso(a, w, h, (k, j) => k * w + j), h, w, (k, j) => j * w + k);
}

function superficie(archivo, nombre) {
  const n = 1024, q = RECETA[nombre], { s, w, h } = repetible(leer(archivo, n, n), n, q.x, q.y);
  const brillo = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) brillo[i] = s[i * 3] * .3 + s[i * 3 + 1] * .59 + s[i * 3 + 2] * .11;
  // Quita manchas grandes de luz: son lo que delata la repetición.
  const base = desenfoque(desenfoque(brillo, w, h, 90), w, h, 90), media = brillo.reduce((a, b) => a + b) / brillo.length;
  const color = Buffer.alloc(w * h * 3), alto = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const k = 1 + (media / Math.max(20, base[i]) - 1) * .8;
    for (let c = 0; c < 3; c++) color[i * 3 + c] = Math.max(0, Math.min(255, s[i * 3 + c] * k));
    alto[i] = brillo[i] * k / 255;
  }
  const a1 = desenfoque(alto, w, h, 1), a2 = desenfoque(alto, w, h, 5), normal = Buffer.alloc(w * h * 3);
  const H = (x, y) => { const i = ((y + h) % h) * w + (x + w) % w; return a1[i] * .55 + a2[i] * 1.6; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (H(x - 1, y) - H(x + 1, y)) * q.fuerza, dy = (H(x, y + 1) - H(x, y - 1)) * q.fuerza, l = Math.hypot(dx, dy, 1), i = (y * w + x) * 3;
    normal[i] = (dx / l * .5 + .5) * 255; normal[i + 1] = (dy / l * .5 + .5) * 255; normal[i + 2] = (1 / l * .5 + .5) * 255;
  }
  const media3 = [0, 1, 2].map((c) => { let t = 0; for (let i = c; i < color.length; i += 3) t += color[i]; return Math.round(t / (w * h)); });
  console.log(nombre.padEnd(10), 'color medio', media3.join(','), '|', guardar(color, w, h, `mapas/${nombre}_diff.webp`, 80, 1024), guardar(normal, w, h, `mapas/${nombre}_nor_gl.webp`, 72, 1024),
    '| liviana', guardar(color, w, h, `ahorro/${nombre}_diff.webp`, 74, 512), guardar(normal, w, h, `ahorro/${nombre}_nor_gl.webp`, 62, 512));
}

function cielo(archivo, nombre) {
  const w = 1536, h = 658, o = Buffer.from(leer(archivo, w, h)), arriba = [0, 1, 2].map((c) => {
    let t = 0; for (let i = 0; i < w * 40; i++) t += o[i * 3 + c]; return t / (w * 40);
  });
  for (let y = 0; y < h * .3; y++) {
    const f = suave(Math.min(1, y / (h * .3)));
    for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) { const i = (y * w + x) * 3 + c; o[i] = arriba[c] * (1 - f) + o[i] * f; }
  }
  console.log(nombre.padEnd(14), guardar(o, w, h, `mapas/${nombre}.webp`, 80, 1536), '| liviana', guardar(o, w, h, `ahorro/${nombre}.webp`, 72, 768));
}

const carpeta = process.argv[2];
for (const f of readdirSync(carpeta)) {
  const { name } = parse(f);
  if (RECETA[name]) superficie(join(carpeta, f), name);
  else if (name.startsWith('cielo_')) cielo(join(carpeta, f), name);
}
