// Cuentas (entrega 3): registro, inicio de sesión, recuperación de acceso, perfil público y estadísticas.
// Una persona = una cuenta: correo y alias únicos. La verificación de edad e identidad queda detrás de un
// proveedor (aquí uno simulado) y se aplica unicidad sobre la identidad verificada. El dinero real sigue
// deshabilitado aunque la cuenta esté verificada: requiere revisión legal y autorización de pagos.
import { esImagenPerfil } from '../shared/perfiles.js';
import { scryptSync, randomBytes, randomInt, timingSafeEqual, createHash } from 'node:crypto';
import { HABILIDAD, rangoDe, actualizarPuntajes } from '../shared/habilidad.js';

const SESION_DIAS = 90; // desde la última vez que se usó: quien juega no vuelve a escribir la clave
const PASE_MS = 3600_000;
const RECUPERACION_MIN = 15;
const INTENTOS_MAX = 5;

const normCorreo = (c) => String(c ?? '').trim().toLowerCase();
const normAlias = (a) => String(a ?? '').trim().toLowerCase();
const huellaPase = (p) => createHash('sha256').update(String(p ?? '')).digest('base64');
const correoValido = (c) => /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(c);
const aliasValido = (a) => /^[A-Za-z0-9_áéíóúñÁÉÍÓÚÑ]{3,16}$/.test(a);

function hashClave(clave, sal = randomBytes(16).toString('base64')) {
  return { sal, hash: scryptSync(String(clave), sal, 32).toString('base64') };
}
function claveCorrecta(clave, guardada) {
  const h = scryptSync(String(clave), guardada.sal, 32);
  const g = Buffer.from(guardada.hash, 'base64');
  return g.length === h.length && timingSafeEqual(g, h);
}

export class ErrorCuenta extends Error {
  constructor(motivo, estado = 400) { super(motivo); this.motivo = motivo; this.estado = estado; }
}

export class Cuentas {
  // entregarCodigo(cuenta, codigo): envío del código de recuperación. Sin proveedor de correo configurado
  // se registra en la consola del servidor (modo prueba) y la API puede devolverlo si devolverCodigos = true.
  constructor(almacen, { ahora = () => Date.now(), entregarCodigo = () => {}, pimienta = 'dommo-prueba' } = {}) {
    this.al = almacen;
    this.ahora = ahora;
    this.entregarCodigo = entregarCodigo;
    this.pimienta = pimienta;
    this.pases = new Map(); // huella → { cuenta, token, expira }
  }
  get d() { return this.al.datos; }

  registrar({ alias, correo, clave }) {
    alias = String(alias ?? '').trim();
    const c = normCorreo(correo);
    if (!aliasValido(alias)) throw new ErrorCuenta('alias_invalido');
    if (!correoValido(c)) throw new ErrorCuenta('correo_invalido');
    if (String(clave ?? '').length < 8) throw new ErrorCuenta('clave_corta');
    if (this.d.indice.correo[c]) throw new ErrorCuenta('correo_usado', 409);
    if (this.d.indice.alias[normAlias(alias)]) throw new ErrorCuenta('alias_usado', 409);
    const id = this.al.nuevoId('c');
    this.d.cuentas[id] = {
      id, alias, correo: c, clave: hashClave(clave), creada: this.ahora(),
      puntaje: HABILIDAD.inicial,
      estadisticas: { competitivas: 0, victorias: 0, derrotas: 0, empates: 0, abandonos: 0, privadas: 0 },
      verificacion: { estado: 'no_verificada' },
      fallos: 0, bloqueadaHasta: 0, recuperacion: null,
    };
    this.d.indice.correo[c] = id;
    this.d.indice.alias[normAlias(alias)] = id;
    this.d.billeteras[id] = { recargas: 0, ganancias: 0, reservado: 0 };
    this.al.guardar(true);
    return { token: this.nuevaSesion(id), cuenta: this.privado(id) };
  }

  iniciarSesion({ usuario, clave }) {
    const u = String(usuario ?? '').trim();
    const id = this.d.indice.correo[normCorreo(u)] ?? this.d.indice.alias[normAlias(u)];
    const cuenta = id && this.d.cuentas[id];
    if (!cuenta) throw new ErrorCuenta('credenciales', 401);
    if (cuenta.bloqueadaHasta > this.ahora()) throw new ErrorCuenta('bloqueada', 429);
    if (!claveCorrecta(clave, cuenta.clave)) {
      cuenta.fallos++;
      if (cuenta.fallos >= INTENTOS_MAX) { cuenta.bloqueadaHasta = this.ahora() + 60_000; cuenta.fallos = 0; }
      this.al.guardar();
      throw new ErrorCuenta('credenciales', 401);
    }
    cuenta.fallos = 0;
    return { token: this.nuevaSesion(id), cuenta: this.privado(id) };
  }

  nuevaSesion(id) {
    const token = randomBytes(24).toString('base64url');
    this.d.sesiones[token] = { cuenta: id, expira: this.ahora() + SESION_DIAS * 864e5 };
    this.al.guardar();
    return token;
  }

  // id de la cuenta de una sesión válida, o null.
  sesion(token) {
    const s = token && this.d.sesiones[token];
    if (!s) return null;
    if (s.expira < this.ahora()) { delete this.d.sesiones[token]; return null; }
    if (!this.d.cuentas[s.cuenta]) return null;
    const hasta = this.ahora() + SESION_DIAS * 864e5;
    if (hasta - s.expira > 864e5) { s.expira = hasta; this.al.guardar(); } // se extiende a lo más una vez al día
    return s.cuenta;
  }

  // Pase de un solo uso para que la app agregada al inicio del iPhone abra su propia sesión (client/src/pase.js).
  // Solo en memoria y como huella; cada sesión tiene a lo más uno y muere con ella.
  crearPase(token) {
    const cuenta = this.sesion(token);
    if (!cuenta) throw new ErrorCuenta('sin_sesion', 401);
    this.borrarPases((p) => p.token === token || p.expira < this.ahora());
    const pase = randomBytes(24).toString('base64url');
    this.pases.set(huellaPase(pase), { cuenta, token, expira: this.ahora() + PASE_MS });
    return { pase };
  }

  usarPase(pase) {
    const h = huellaPase(pase), p = this.pases.get(h);
    this.pases.delete(h);
    if (!p || p.expira < this.ahora() || this.sesion(p.token) !== p.cuenta) throw new ErrorCuenta('pase_invalido', 401);
    return { token: this.nuevaSesion(p.cuenta), cuenta: this.privado(p.cuenta) };
  }

  borrarPases(f) { for (const [h, p] of this.pases) if (f(p)) this.pases.delete(h); }

  cerrarSesion(token) { delete this.d.sesiones[token]; this.borrarPases((p) => p.token === token); this.al.guardar(); }

  // Recuperación: siempre responde igual (no revela si el correo existe). El código vale 15 min y 5 intentos.
  pedirRecuperacion(correo) {
    const id = this.d.indice.correo[normCorreo(correo)];
    if (!id) return null;
    const codigo = String(randomInt(0, 1e6)).padStart(6, '0');
    this.d.cuentas[id].recuperacion = { ...hashClave(codigo), expira: this.ahora() + RECUPERACION_MIN * 60_000, intentos: 0 };
    this.al.guardar();
    this.entregarCodigo(this.d.cuentas[id], codigo);
    return codigo;
  }

  restablecer({ correo, codigo, clave }) {
    const id = this.d.indice.correo[normCorreo(correo)];
    const r = id && this.d.cuentas[id].recuperacion;
    if (!r || r.expira < this.ahora() || r.intentos >= INTENTOS_MAX) throw new ErrorCuenta('codigo_invalido', 400);
    if (!claveCorrecta(String(codigo ?? ''), r)) { r.intentos++; this.al.guardar(); throw new ErrorCuenta('codigo_invalido', 400); }
    if (String(clave ?? '').length < 8) throw new ErrorCuenta('clave_corta');
    const cuenta = this.d.cuentas[id];
    cuenta.clave = hashClave(clave);
    cuenta.recuperacion = null;
    cuenta.bloqueadaHasta = 0;
    for (const [t, s] of Object.entries(this.d.sesiones)) if (s.cuenta === id) delete this.d.sesiones[t]; // cierra las sesiones viejas
    this.al.guardar(true);
    return { token: this.nuevaSesion(id), cuenta: this.privado(id) };
  }

  // Verificación de edad e identidad con un proveedor (simulado). El documento se guarda solo como huella
  // (hash con pimienta del servidor) para aplicar unicidad: la misma persona no verifica dos cuentas.
  verificarIdentidad(id, { documento, nacimiento, proveedor = 'simulado' }) {
    const cuenta = this.d.cuentas[id];
    if (!cuenta) throw new ErrorCuenta('cuenta', 404);
    const doc = String(documento ?? '').replace(/[^0-9kK]/g, '').toUpperCase();
    if (doc.length < 7) throw new ErrorCuenta('documento_invalido');
    const n = new Date(String(nacimiento ?? ''));
    if (Number.isNaN(n.getTime())) throw new ErrorCuenta('fecha_invalida');
    const hoy = new Date(this.ahora());
    const edad = hoy.getUTCFullYear() - n.getUTCFullYear() - (hoy < new Date(Date.UTC(hoy.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate())) ? 1 : 0);
    if (edad < 18) throw new ErrorCuenta('menor_de_edad', 403);
    const huella = createHash('sha256').update(`${this.pimienta}:${doc}`).digest('base64url');
    const otra = this.d.indice.identidad[huella];
    if (otra && otra !== id) throw new ErrorCuenta('identidad_usada', 409);
    this.d.indice.identidad[huella] = id;
    cuenta.verificacion = { estado: 'verificada', proveedor, fecha: this.ahora() };
    this.al.guardar(true);
    return cuenta.verificacion;
  }

  // ---------------------------------------------------------------- perfil y estadísticas
  publico(id) {
    const c = this.d.cuentas[id];
    if (!c) return null;
    const e = c.estadisticas;
    return {
      alias: c.alias, rango: rangoDe(c.puntaje, c.progreso?.competitivas ?? e.competitivas), puntaje: c.puntaje,
      competitivas: e.competitivas, victorias: e.victorias, derrotas: e.derrotas, empates: e.empates, abandonos: e.abandonos,
      privadas: e.privadas, desde: c.creada, region: c.regionChile ?? null, imagen: c.imagen ?? null,
    };
  }

  privado(id) {
    const c = this.d.cuentas[id];
    return c && { id, correo: c.correo, verificacion: c.verificacion.estado, perfil: this.publico(id), regionCambio: c.regionCambio ?? null };
  }

  // Imagen de perfil: una de las predeterminadas (no se suben archivos).
  fijarImagen(id, imagen) {
    const c = this.d.cuentas[id];
    if (!c) throw new ErrorCuenta('cuenta', 404);
    if (!esImagenPerfil(imagen)) throw new ErrorCuenta('imagen_invalida');
    c.imagen = imagen;
    this.al.guardar();
    return { imagen };
  }

  porAlias(alias) { return this.d.indice.alias[normAlias(alias)] ?? null; }

  // Resultado de un duelo entre dos cuentas. competitivo: cola pública (mueve el puntaje).
  // resultado: 'A' | 'B' | 'empate'; abandono: lado que abandonó (si aplica).
  registrarDuelo({ A, B, resultado, competitivo, abandono = null }) {
    const ca = this.d.cuentas[A], cb = this.d.cuentas[B];
    if (!ca || !cb || A === B) return null;
    const antes = { A: ca.puntaje, B: cb.puntaje };
    const partidas = (c) => c.progreso?.competitivas ?? c.estadisticas.competitivas; // la calibración vuelve cada temporada
    const rangoAntes = { A: rangoDe(ca.puntaje, partidas(ca)), B: rangoDe(cb.puntaje, partidas(cb)) };
    if (competitivo) {
      const r = resultado === 'A' ? 1 : resultado === 'B' ? 0 : 0.5;
      const n = actualizarPuntajes({ puntaje: ca.puntaje, partidas: partidas(ca) }, { puntaje: cb.puntaje, partidas: partidas(cb) }, r);
      ca.puntaje = n.a; cb.puntaje = n.b;
    }
    for (const [lado, c] of [['A', ca], ['B', cb]]) {
      const e = c.estadisticas;
      if (competitivo) { e.competitivas++; if (c.progreso) c.progreso.competitivas++; } else e.privadas++;
      if (resultado === 'empate') e.empates++;
      else if (resultado === lado) e.victorias++;
      else e.derrotas++;
      if (abandono === lado) e.abandonos++;
    }
    this.al.guardar();
    return { antes, despues: { A: ca.puntaje, B: cb.puntaje }, rangoAntes };
  }
}
