// Complemento de Vite (solo en desarrollo): guarda capturas del motor en docs/capturas/.
// El cliente envía un PNG en base64 a POST /__captura?nombre=...
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

export function capturas(raiz) {
  const dir = join(raiz, 'docs', 'capturas');
  return {
    name: 'dommo-capturas',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__captura', (req, res) => {
        if (req.method !== 'POST') { res.statusCode = 405; return res.end(); }
        const url = new URL(req.url, 'http://x');
        const nombre = (url.searchParams.get('nombre') || `captura-${Date.now()}`).replace(/[^a-z0-9_-]/gi, '_');
        const trozos = [];
        req.on('data', (c) => trozos.push(c));
        req.on('end', () => {
          const texto = Buffer.concat(trozos).toString();
          const datos = texto.replace(/^data:image\/png;base64,/, '');
          mkdirSync(dir, { recursive: true });
          const archivo = join(dir, `${nombre}.png`);
          writeFileSync(archivo, Buffer.from(datos, 'base64'));
          res.setHeader('content-type', 'application/json');
          res.end(JSON.stringify({ ok: true, archivo: `docs/capturas/${nombre}.png` }));
        });
      });
    },
  };
}
