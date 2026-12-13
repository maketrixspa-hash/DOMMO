// Almacén persistente simple: un archivo JSON con escritura atómica (archivo temporal + renombrar).
// Suficiente para la etapa de prueba; para producción se reemplaza por una base de datos con transacciones.
// Sin ruta, vive solo en memoria (pruebas).
import { readFileSync, writeFileSync, renameSync, mkdirSync, existsSync } from 'node:fs';
import { dirname } from 'node:path';

const VACIO = () => ({
  version: 1,
  secuencia: 1,
  cuentas: {}, // id → cuenta
  indice: { correo: {}, alias: {}, identidad: {} }, // valor normalizado → id de cuenta
  sesiones: {}, // token → { cuenta, expira }
  billeteras: {}, // id de cuenta → { recargas, ganancias, reservado }
  movimientos: [], // historial auditable, solo se agrega
  reservas: {}, // id de duelo → reserva de la apuesta
  disputas: [],
  plataforma: { comisiones: 0 },
  clasificaciones: { punteria: {}, recorrido: {} }, // minijuego → id de cuenta → mejor resultado
  desafios: {}, // id → desafío de minijuego
});

export function crearAlmacen(ruta = null) {
  let datos = VACIO();
  if (ruta && existsSync(ruta)) datos = { ...VACIO(), ...JSON.parse(readFileSync(ruta, 'utf8')) };
  let pendiente = null;

  function guardarYa() {
    if (pendiente) { clearTimeout(pendiente); pendiente = null; }
    if (!ruta) return;
    mkdirSync(dirname(ruta), { recursive: true });
    const tmp = `${ruta}.tmp`;
    writeFileSync(tmp, JSON.stringify(datos));
    renameSync(tmp, ruta);
  }

  return {
    get datos() { return datos; },
    nuevoId(prefijo) { return `${prefijo}${(datos.secuencia++).toString(36)}`; },
    // Los cambios de dinero se guardan al tiempo; el resto se agrupa para no escribir en cada mensaje.
    guardar(inmediato = false) {
      if (!ruta) return;
      if (inmediato) return guardarYa();
      pendiente ??= setTimeout(guardarYa, 300);
      pendiente.unref?.();
    },
    guardarYa,
  };
}
