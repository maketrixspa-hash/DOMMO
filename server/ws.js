// WebSocket mínimo (RFC 6455) sobre node:http, sin dependencias: mensajes de texto, ping/pong y cierre.
// Alcanza para mensajes JSON pequeños del duelo; no implementa extensiones (compresión).
import { createHash } from 'node:crypto';
import { EventEmitter } from 'node:events';

const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const MAX_MENSAJE = 64 * 1024;

export function aceptarWebSocket(req, socket) {
  const clave = req.headers['sec-websocket-key'];
  if (!clave || (req.headers.upgrade || '').toLowerCase() !== 'websocket') {
    socket.end('HTTP/1.1 400 Bad Request\r\n\r\n');
    return null;
  }
  const acepta = createHash('sha1').update(clave + GUID).digest('base64');
  socket.write(['HTTP/1.1 101 Switching Protocols', 'Upgrade: websocket', 'Connection: Upgrade', `Sec-WebSocket-Accept: ${acepta}`, '', ''].join('\r\n'));
  socket.setNoDelay(true);
  return new Conexion(socket);
}

export class Conexion extends EventEmitter {
  constructor(socket) {
    super();
    this.socket = socket;
    this.abierta = true;
    this.buffer = Buffer.alloc(0);
    this.fragmentos = [];
    this.largoFragmentos = 0;
    socket.on('data', (d) => this.recibir(d));
    socket.once('close', () => {
      this.abierta = false;
      this.emit('cierre');
    });
    socket.on('error', () => socket.destroy());
  }

  recibir(datos) {
    if (!this.abierta) return;
    this.buffer = Buffer.concat([this.buffer, datos]);
    while (this.abierta) {
      if (this.buffer.length < 2) return;
      const b0 = this.buffer[0], b1 = this.buffer[1];
      const fin = (b0 & 0x80) !== 0, op = b0 & 0x0f, enmascarado = (b1 & 0x80) !== 0;
      let largo = b1 & 0x7f, pos = 2;
      if (largo === 126) { if (this.buffer.length < 4) return; largo = this.buffer.readUInt16BE(2); pos = 4; }
      else if (largo === 127) { if (this.buffer.length < 10) return; largo = Number(this.buffer.readBigUInt64BE(2)); pos = 10; }
      if ((b0 & 0x70) || !enmascarado || ((op & 8) && (!fin || largo > 125))) { this.cerrar(1002); return; }
      if (largo > MAX_MENSAJE) { this.cerrar(1009); return; }
      if (this.buffer.length < pos + 4 + largo) return;
      const mascara = this.buffer.subarray(pos, pos + 4);
      const carga = Buffer.from(this.buffer.subarray(pos + 4, pos + 4 + largo));
      for (let i = 0; i < carga.length; i++) carga[i] ^= mascara[i & 3];
      this.buffer = this.buffer.subarray(pos + 4 + largo);

      if (op === 0x8) { this.cerrar(1000); return; }
      if (op === 0x9) { this.trama(0xa, carga); continue; }
      if (op === 0xa) continue;
      if (op === 0x1 || op === 0x0) {
        if ((op === 0x0) !== (this.fragmentos.length > 0)) { this.cerrar(1002); return; }
        this.largoFragmentos += carga.length;
        if (this.largoFragmentos > MAX_MENSAJE) { this.cerrar(1009); return; }
        this.fragmentos.push(carga);
        if (fin) {
          const texto = Buffer.concat(this.fragmentos, this.largoFragmentos).toString('utf8');
          this.fragmentos = [];
          this.largoFragmentos = 0;
          this.emit('mensaje', texto);
        }
      } else {
        this.cerrar(op === 0x2 ? 1003 : 1002);
        return;
      }
    }
  }

  trama(op, carga) {
    if (!this.abierta) return;
    const n = carga.length;
    const cab = n < 126 ? Buffer.from([0x80 | op, n]) : n < 65536 ? Buffer.from([0x80 | op, 126, n >> 8, n & 255]) : (() => {
      const b = Buffer.alloc(10); b[0] = 0x80 | op; b[1] = 127; b.writeBigUInt64BE(BigInt(n), 2); return b;
    })();
    this.socket.write(Buffer.concat([cab, carga]));
  }

  enviar(obj) { this.trama(0x1, Buffer.from(typeof obj === 'string' ? obj : JSON.stringify(obj))); }

  cerrar(codigo = 1000) {
    if (!this.abierta) return;
    const c = Buffer.alloc(2); c.writeUInt16BE(codigo);
    this.trama(0x8, c);
    this.abierta = false;
    const limite = setTimeout(() => this.socket.destroy(), 500).unref();
    this.socket.once('close', () => clearTimeout(limite));
    this.socket.destroySoon();
  }
}
