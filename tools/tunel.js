// Jugar en línea desde este PC con baja latencia: levanta el servidor de DOMMO (sirve dist/) y abre un túnel
// gratuito de Cloudflare (sin cuenta) que le da una dirección https pública. Uso: npm run tunel
// Puerto: PUERTO (por defecto 8790). Datos de prueba aparte: datos/tunel.json. Ctrl+C cierra todo.
// Si el servidor se cierra (por un error o para cargar cambios) se levanta de nuevo sin perder la dirección del túnel.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = resolve(fileURLToPath(import.meta.url), '../..');
const puerto = process.env.PUERTO || '8790';
const candidatos = [process.env.CLOUDFLARED, 'C:/Program Files (x86)/cloudflared/cloudflared.exe', 'C:/Program Files/cloudflared/cloudflared.exe']
  .filter(Boolean);
const cloudflared = candidatos.find((r) => existsSync(r)) ?? 'cloudflared';

if (!existsSync(join(raiz, 'dist', 'index.html'))) {
  console.error('Falta compilar el juego: ejecuta "npm run build" y vuelve a intentar.');
  process.exit(1);
}
const env = { ...process.env, PUERTO: puerto, DOMMO_DATOS: process.env.DOMMO_DATOS || join(raiz, 'datos', 'tunel.json') };
delete env.VITE_SERVIDOR;
let servidor, cerrando = false, caidas = [];
function levantar() {
  servidor = spawn(process.execPath, [join(raiz, 'server', 'servidor.js')], { env, stdio: ['ignore', 'inherit', 'inherit'] });
  servidor.on('exit', (codigo) => {
    if (cerrando) return;
    const ahora = Date.now();
    caidas = [...caidas.filter((t) => ahora - t < 60_000), ahora];
    if (caidas.length > 4) { console.error('El servidor se cierra una y otra vez: se cierra también el túnel.'); cerrando = true; tunel.kill(); process.exit(codigo || 1); }
    console.log('  El servidor se cerró: se levanta de nuevo con la misma dirección.');
    setTimeout(levantar, 1000);
  });
}
levantar();
const tunel = spawn(cloudflared, ['tunnel', '--no-autoupdate', '--url', `http://localhost:${puerto}`], { stdio: ['ignore', 'pipe', 'pipe'] });

let avisado = false;
const leer = (trozo) => {
  const texto = String(trozo);
  const url = texto.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/)?.[0];
  if (url && !avisado) {
    avisado = true;
    console.log(`\n  Juego en línea: ${url}\n  Compártelo con tu rival. Los dos entran por esa dirección (puede tardar unos segundos en responder).\n`);
  }
  const lugar = texto.match(/location=([a-z0-9]+)/)?.[1];
  if (lugar) console.log(`  Túnel conectado (${lugar})`);
  if (/ERR|failed/i.test(texto)) process.stderr.write(texto);
};
tunel.stdout.on('data', leer);
tunel.stderr.on('data', leer);
tunel.on('error', () => {
  console.error('No se encontró cloudflared. Instálalo con: winget install --id Cloudflare.cloudflared -e');
  cerrando = true;
  servidor.kill();
  process.exit(1);
});
const cerrar = () => { cerrando = true; tunel.kill(); servidor.kill(); process.exit(0); };
process.on('SIGINT', cerrar);
process.on('SIGTERM', cerrar);
tunel.on('exit', (codigo) => { if (cerrando) return; cerrando = true; servidor.kill(); process.exit(codigo ?? 0); });
