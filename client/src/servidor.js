// El túnel del PC sirve la página, la API y las partidas desde el mismo origen.
// Ignorar la antigua configuración de Render aunque siga definida en el alojamiento.
const destino = String(import.meta.env?.VITE_SERVIDOR ?? '').trim().replace(/\/+$/, '');
const BASE = /\.onrender\.com(?=[:/]|$)/i.test(destino) ? '' : destino;
export const urlServidor = (ruta) => `${BASE}${ruta}`;

export function urlWebSocket() {
  if (BASE) return `${BASE.replace(/^http/i, 'ws')}/ws`;
  const protocolo = location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocolo}//${location.host}/ws`;
}
