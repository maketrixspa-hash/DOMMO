import { once } from 'node:events';

async function salud(base) {
  const respuesta = await fetch(base + '/salud', { signal: AbortSignal.timeout(8000) });
  if (!respuesta.ok || !(await respuesta.json()).ok) throw Error('Sin respuesta válida en ' + base);
}

try {
  await salud('http://127.0.0.1:' + (process.env.PUERTO || 8790));
  const metricas = await fetch('http://127.0.0.1:20241/metrics', { signal: AbortSignal.timeout(3000) });
  const url = (await metricas.text()).match(/userHostname="(https:\/\/[a-z0-9-]+\.trycloudflare\.com)"/)?.[1];
  if (!url) throw Error('No se encontró el enlace temporal de Cloudflare.');
  await salud(url);
  const ws = new WebSocket(url.replace('https:', 'wss:') + '/ws');
  try {
    await Promise.race([once(ws, 'open'), once(ws, 'error').then(() => { throw Error('Falló la conexión de partidas'); }), once(AbortSignal.timeout(8000), 'abort').then(() => { throw Error('Tiempo agotado'); })]);
    console.log('Servidor local, túnel y WebSocket activos. Enlace de juego:', url);
  } finally { ws.close(); }
} catch (error) {
  console.error('No se pudo verificar DOMMO:', error.message, error.cause?.message ?? '');
  process.exitCode = 1;
}
