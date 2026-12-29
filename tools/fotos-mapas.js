// Fotos de los mapas (client/public/portada/): fondo de la pantalla de carga y miniatura al escoger. Se sacan con el
// propio juego, desde las poses de abajo. Repetir cuando un mapa cambie de aspecto:
//   npm run build && node tools/fotos-mapas.js <mapa,mapa…>
//   node tools/fotos-mapas.js <mapa,mapa…> --prueba <carpeta>     (solo candidatas, para escoger la pose)
// OJO: las fotos publicadas son estas capturas mejoradas después con Nano Banana 3 (ver docs/entregas/entrega-3.md).
// Repetir una la reemplaza por la captura sin mejorar; por eso hay que nombrar los mapas.
// Usa Chrome sin ventana y un servidor propio con datos temporales; no toca el servidor del PC.
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crearServidor } from '../server/servidor.js';
import { eventoActivo } from '../shared/eventos.js';
import { MAPAS } from '../shared/mapas/index.js';
import { alturaTerreno } from '../shared/terreno.js';

// Ojo [x, alto sobre el suelo, z], punto al que mira [x, alto, z] y campo visual.
const POSES = {
  patio_ferroviario: [[-13, 1.8, 18], [5, 2, -40], 68],
  central_invernal: [[-1, 2.2, 30], [0, 3.2, 0], 64],
  torres_del_paine: [[-17.2, 3, -14], [6.4, 2.2, 14], 66],
  rapa_nui: [[-11, 3.2, 18], [3, 1.2, -18], 62],
  calle_volcada: [[2, 2, 17], [9, 1.4, 2], 72],
  egipto: [[18, 3.2, -9.5], [2, 2.6, 12], 72],
  cerro_portuario: [[17, 5, 20.4], [-4, 0, -4.8], 66],
  napoles: [[0, 9, 27.5], [0, 0, -2.9], 65],
  dubai: [[29, 5, 18], [-7, 0, -4.2], 70],
  el_cairo: [[0, 9, 21.8], [0, 0, -2.3], 65],
  sidney: [[0, 2.2, 2], [1.5, 1.8, -20], 75],
  mall: [[-16.8, 3, -13], [6.3, 1.5, 13], 72],
  entre_dos_casas: [[-12.8, 3, -10.5], [4.8, 1.8, 10.5], 72],
  torre_de_agua: [[-12, 3, -10], [4.5, 2.4, 10], 74],
  muelle_de_vidrio: [[12, 5, 19], [-3.6, .5, -5], 68],
  valle_del_glaciar: [[-10, 2.4, 26], [2, 3.4, -55], 66],
  costa_larga: [[3, 4.6, 8], [-1, 1, -60], 46],
};
const RAIZ = fileURLToPath(new URL('..', import.meta.url));
const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const archivoDe = (id) => (id === 'patio_ferroviario' ? 'patio-sur' : id.replaceAll('_', '-'));
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

const [lista, , carpeta] = process.argv.slice(2);
if (!lista) { console.error('Falta el mapa: node tools/fotos-mapas.js <mapa,mapa…>. Reemplaza la foto mejorada por una captura.'); process.exit(1); }
const mapas = lista.split(',');
const [ancho, alto, calidad] = carpeta ? [640, 360, 'media'] : [1280, 720, 'ultra'];

// Vistas de sondeo repartidas por el mapa, para escoger.
function candidatas({ limites: l }) {
  const w = (l.maxX - l.minX) / 2, h = (l.maxZ - l.minZ) / 2;
  return [
    [[0, 1.7, h * .8], [0, 1.7, 0], 75],
    [[w * .85, 5, h * .85], [-w * .2, 0, -h * .2], 70],
    [[-w * .5, 1.8, h * .45], [w * .2, 2, -h], 75],
    [[w * .5, 1.8, -h * .1], [-w * .6, 2.5, -h], 75],
    [[0, 9, h * .95], [0, 0, -h * .1], 65],
    [[-w * .8, 3, -h * .5], [w * .3, 1.5, h * .5], 75],
  ];
}

// Los eventos cambian su mapa por unos días (noche y fuegos en Año Nuevo): la página cree estar en el primer día sin evento.
let adelanto = 0;
while (eventoActivo(Date.now() + adelanto)) adelanto += 864e5;

const temporal = mkdtempSync(join(tmpdir(), 'dommo-fotos-'));
const srv = crearServidor({ puerto: 0, estaticos: process.env.DIST ?? join(RAIZ, 'dist'), datos: join(temporal, 'datos.json'), devolverCodigos: false, origenes: ['*'], registro: () => {} });
const puerto = await srv.escuchar();
const U = `http://localhost:${puerto}/`;
const cuenta = await (await fetch(`${U}api/registro`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ alias: 'Camara', correo: 'camara@ejemplo.cl', clave: `clave-${Date.now()}` }) })).json();

const puertoChrome = 9700 + (process.pid % 250);
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${puertoChrome}`, `--user-data-dir=${join(temporal, 'chrome')}`, '--no-first-run',
  '--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', 'about:blank'], { stdio: 'ignore' });
let pagina;
for (let i = 0; i < 80 && !pagina; i++) {
  await esperar(250);
  pagina = await fetch(`http://127.0.0.1:${puertoChrome}/json/list`).then((r) => r.json()).then((l) => l.find((p) => p.type === 'page')).catch(() => null);
}
const ws = new WebSocket(pagina.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
const espera = new Map(), errores = [];
let n = 0;
ws.onmessage = ({ data }) => {
  const m = JSON.parse(data);
  if (m.method === 'Runtime.exceptionThrown' && !/about:blank/.test(m.params.exceptionDetails.url ?? '')) errores.push(m.params.exceptionDetails.exception?.description?.slice(0, 300));
  espera.get(m.id)?.(m.result ?? {});
  espera.delete(m.id);
};
const cdp = (method, params = {}) => new Promise((r) => { espera.set(++n, r); ws.send(JSON.stringify({ id: n, method, params })); });
const js = async (codigo) => {
  const r = await cdp('Runtime.evaluate', { expression: `(async()=>{${codigo}})()`, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description);
  return r.result?.value;
};
async function hasta(condicion, segundos) {
  for (let i = 0; i < segundos * 5; i++) { if (await js(`return !!(${condicion})`).catch(() => false)) return; await esperar(200); }
  throw new Error(`No llegó: ${condicion}`);
}

try {
  await cdp('Page.enable');
  await cdp('Runtime.enable');
  await cdp('Emulation.setDeviceMetricsOverride', { width: ancho, height: alto, deviceScaleFactor: 1, mobile: false });
  await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `{const ahora=Date.now;Date.now=()=>ahora()+${adelanto}}if(location.protocol==='http:'){localStorage.setItem('dommo.cuenta.v1',${JSON.stringify(cuenta.token)});localStorage.setItem('domo.intro2030','vista')}` });
  if (carpeta) mkdirSync(carpeta, { recursive: true });
  for (const id of mapas) {
    const mapa = MAPAS[id], terreno = mapa.cajas.terreno;
    const suelo = ([x, y, z]) => [x, y + (terreno ? alturaTerreno(terreno, x, z) : 0), z];
    await cdp('Page.navigate', { url: `${U}?calidad=${calidad}&modo=practica&arma=m4a1&hora=dia&clima=despejado&mapa=${id}` });
    await hasta("document.querySelector('#jugar')?.onclick", 20);
    await js("document.querySelector('#jugar').click()");
    await hasta('window.__dommo?.brazos && __dommo.corriendo', 90);
    // La cámara queda fija en `__pose`; sin manos, rival ni resolución automática.
    await js(`const j = __dommo; j.modoRival = 'quieto'; j.brazos.escena.visible = false; j.modeloRival.grupo.scale.setScalar(1e-4);
      j.fluidez = null; j.opciones.escalaResolucion = 1; j.aplicarImagen(); j.renderer.toneMappingExposure *= 1.15;
      j.mirarCompanero = () => { const p = window.__pose; if (!p) return null; const c = j.camara;
        c.position.set(...p[0]); c.up.set(0, 1, 0); c.lookAt(...p[1]); c.fov = p[2]; c.updateProjectionMatrix(); return null; };`);
    await esperar(carpeta ? 1500 : 4000); // el horizonte nítido llega después de empezar
    const poses = carpeta ? candidatas(mapa) : [POSES[id]];
    for (const [i, [ojo, mira, fov]] of poses.entries()) {
      await js(`window.__pose = ${JSON.stringify([suelo(ojo), suelo(mira), fov])}`);
      await esperar(carpeta ? 500 : 1500);
      let png = '';
      for (let k = 0; k < 12 && png.length < 40000; k++) png = await js("return await new Promise((r) => requestAnimationFrame(() => r(document.querySelector('#lienzo-juego').toDataURL('image/png'))))") ?? '';
      const datos = Buffer.from(png.split(',')[1] ?? '', 'base64');
      if (carpeta) { writeFileSync(join(carpeta, `${id}-${i}.png`), datos); continue; }
      const destino = join(RAIZ, 'client/public/portada', `${archivoDe(id)}.webp`);
      const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', '-', '-c:v', 'libwebp', '-quality', '78', '-compression_level', '6', destino], { input: datos });
      if (r.status !== 0) throw new Error(String(r.stderr));
    }
    console.log(id, 'listo');
  }
  if (errores.length) console.log('Errores en la página:', errores);
} finally {
  await Promise.race([cdp('Browser.close'), esperar(1500)]);
  chrome.kill();
  await srv.cerrar();
  await esperar(500);
  try { rmSync(temporal, { recursive: true, force: true }); } catch { /* Chrome tarda en soltar su carpeta */ }
}
process.exit(0);
