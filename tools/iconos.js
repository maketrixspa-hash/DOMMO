// Genera los íconos del juego instalable (PNG) sin dependencias: fondo de la portada y la marca de DOMO
// (dos paralelogramos ámbar, uno lleno y uno de contorno: el duelo 1 vs. 1). Se dibujan con 4×4 muestras por
// píxel para que los bordes queden suaves.
//   node tools/iconos.js   → client/public/iconos/
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { join } from 'node:path';

const SALIDA = join(import.meta.dirname, '..', 'client', 'public', 'iconos');
const FONDO = [27, 19, 35]; // #1b1323, el color de la barra del navegador
const BRILLO = [58, 36, 52];
const AMBAR = [239, 181, 72]; // #efb548
const INCLINACION = Math.tan(20 * Math.PI / 180);

// ¿El punto (x, y), en unidades del ícono (0..1), cae dentro de la marca? escala < 1 deja margen (maskable).
function marca(x, y, escala) {
  const u = (x - 0.5) / escala, v = (y - 0.5) / escala; // centrado
  const alto = 0.46, ancho = 0.17, separacion = 0.22, grosor = 0.045;
  const dentro = (cx, w, h) => {
    const sx = u - cx + v * INCLINACION; // inclinado como el logo de la portada
    return Math.abs(sx) <= w / 2 && Math.abs(v) <= h / 2;
  };
  if (dentro(-separacion / 2 - 0.02, ancho, alto)) return true; // lleno
  const cx = separacion / 2 + 0.02;
  return dentro(cx, ancho, alto) && !dentro(cx, ancho - grosor * 2, alto - grosor * 2); // contorno
}

function dibujar(tam, { escala = 1, redondeo = 0 } = {}) {
  const filas = [];
  const n = 4;
  for (let py = 0; py < tam; py++) {
    const fila = Buffer.alloc(1 + tam * 4);
    for (let px = 0; px < tam; px++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < n; sy++) for (let sx = 0; sx < n; sx++) {
        const x = (px + (sx + 0.5) / n) / tam, y = (py + (sy + 0.5) / n) / tam;
        // Esquinas redondeadas (solo el ícono "any"; el maskable ocupa todo el cuadro).
        if (redondeo) {
          const qx = Math.max(0, Math.abs(x - 0.5) - (0.5 - redondeo)), qy = Math.max(0, Math.abs(y - 0.5) - (0.5 - redondeo));
          if (qx * qx + qy * qy > redondeo * redondeo) continue;
        }
        const d = Math.min(1, Math.hypot(x - 0.5, y - 0.38) / 0.75);
        let c = FONDO.map((f, i) => f + (BRILLO[i] - f) * (1 - d) ** 2);
        if (marca(x, y, escala)) c = AMBAR;
        r += c[0]; g += c[1]; b += c[2]; a += 255;
      }
      const m = n * n;
      fila.set([Math.round(r / m), Math.round(g / m), Math.round(b / m), Math.round(a / m)], 1 + px * 4);
      // El color de los bordes transparentes se toma de las muestras que sí cayeron dentro.
      if (a && a < 255 * m) fila.set([Math.round(r * 255 / a), Math.round(g * 255 / a), Math.round(b * 255 / a)], 1 + px * 4);
    }
    filas.push(fila);
  }
  return png(tam, tam, Buffer.concat(filas));
}

// PNG RGBA de 8 bits (cada fila ya trae su byte de filtro 0).
function png(ancho, alto, datos) {
  const tabla = new Int32Array(256).map((_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c;
  });
  const crc = (buf) => { let c = -1; for (const x of buf) c = tabla[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
  const trozo = (tipo, cuerpo) => {
    const largo = Buffer.alloc(4); largo.writeUInt32BE(cuerpo.length);
    const tc = Buffer.concat([Buffer.from(tipo, 'ascii'), cuerpo]);
    const c = Buffer.alloc(4); c.writeUInt32BE(crc(tc));
    return Buffer.concat([largo, tc, c]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(ancho, 0); ihdr.writeUInt32BE(alto, 4);
  ihdr.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), trozo('IHDR', ihdr), trozo('IDAT', deflateSync(datos, { level: 9 })), trozo('IEND', Buffer.alloc(0))]);
}

mkdirSync(SALIDA, { recursive: true });
const archivos = {
  'icono-192.png': dibujar(192, { redondeo: 0.18 }),
  'icono-512.png': dibujar(512, { redondeo: 0.18 }),
  'icono-maskable-512.png': dibujar(512, { escala: 0.72 }), // la zona segura del maskable es el 80 % central
  'apple-touch-icon.png': dibujar(180), // iOS redondea solo
  'favicon-32.png': dibujar(32, { redondeo: 0.18 }),
};
for (const [nombre, datos] of Object.entries(archivos)) {
  writeFileSync(join(SALIDA, nombre), datos);
  console.log(`${nombre}: ${datos.length} bytes`);
}
// iOS busca primero /apple-touch-icon.png en la raíz del sitio: sin él, la pantalla de inicio muestra una letra.
writeFileSync(join(SALIDA, '..', 'apple-touch-icon.png'), archivos['apple-touch-icon.png']);
writeFileSync(join(SALIDA, '..', 'apple-touch-icon-precomposed.png'), archivos['apple-touch-icon.png']);
