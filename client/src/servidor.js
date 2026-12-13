// Dirección del servidor autoritativo. Por defecto es el mismo origen de la página (npm run jugar, npm run dev).
// Si la página se publica aparte (Vercel) y el servidor en otro lado (Render), se compila con
// VITE_SERVIDOR=https://mi-servidor.onrender.com y la API, /salud y el WebSocket van a esa dirección.
const BASE = String(import.meta.env?.VITE_SERVIDOR ?? '').trim().replace(/\/+$/, '');

export const urlServidor = (ruta) => `${BASE}${ruta}`;

export function urlWebSocket() {
  if (BASE) return `${BASE.replace(/^http/i, 'ws')}/ws`;
  const protocolo = location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocolo}//${location.host}/ws`;
}
