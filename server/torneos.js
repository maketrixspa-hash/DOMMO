import { randomBytes } from 'node:crypto';
import { ErrorCuenta } from './cuentas.js';
import { esArma } from '../shared/constantes.js';
import { MAPAS } from '../shared/mapas/index.js';
import { semanaDe, DESFASE_CHILE } from '../shared/progreso.js';

const CUPOS = 8;
const ETAPAS = ['Cuartos', 'Semifinal', 'Final'];
const ESPERA_AUSENCIA = 15 * 60e3;

export class Torneos {
  constructor(almacen, ahora = () => Date.now()) {
    this.almacen = almacen;
    this.ahora = ahora;
    this.torneos = (almacen.datos.torneos ??= {});
  }

  crear(cuenta, { nombre, arma, mapa, horario }) {
    const titulo = typeof nombre === 'string' ? nombre.trim().slice(0, 48) : '';
    if (titulo.length < 3 || !esArma(arma) || !Object.hasOwn(MAPAS, mapa) || !MAPAS[mapa].habilitado) throw new ErrorCuenta('torneo_datos');
    arma = MAPAS[mapa].soloArma ?? arma; // mapas de francotirador: el arma la fija el mapa
    const programado = horario == null ? null : Number(horario);
    if (programado !== null && (!Number.isFinite(programado) || programado < this.ahora() || programado > this.ahora() + 30 * 86400e3)) throw new ErrorCuenta('torneo_horario');
    if (Object.values(this.torneos).some((t) => t.creador === cuenta && !t.ganador && this.ahora() - t.creado < 24 * 3600e3)) {
      throw new ErrorCuenta('torneo_pendiente', 409);
    }
    let codigo;
    do { codigo = randomBytes(4).toString('hex').toUpperCase(); } while (this.torneos[codigo]);
    this.torneos[codigo] = { codigo, nombre: titulo, arma, mapa, horario: programado, creador: cuenta, creado: this.ahora(), participantes: [cuenta], cruces: [], ganador: null };
    this.almacen.guardar(true);
    return this.detalle(codigo, cuenta);
  }

  // Copa semanal automática: una por semana, sábado 18:00 (hora de Chile), arma y mapa rotan cada semana.
  // Inscripción abierta hasta llenar los 8 cupos; el campeón queda en la tabla pública de campeones.
  semanal() {
    // Lunes 30-11-2026 00:00 de Chile + semana*7 + 5 días + 18 h = sábado 18:00 de esa semana.
    const lunes = Date.UTC(2026, 10, 30) - DESFASE_CHILE;
    const sabado = (n) => lunes + (n * 7 + 5) * 864e5 + 18 * 3600e3;
    // Si el sábado de esta semana ya pasó (con 3 h de margen para jugarla), se muestra la del próximo sábado.
    let semana = semanaDe(this.ahora());
    if (sabado(semana) + 3 * 3600e3 < this.ahora()) semana++;
    const codigo = ('C' + semana.toString(16).padStart(7, '0')).toUpperCase();
    if (!this.torneos[codigo]) {
      const mapas = Object.values(MAPAS).filter((m) => m.habilitado && !m.soloArma).map((m) => m.id);
      const armas = ['m4a1', 'ak47', 'subfusil', 'escopeta', 'pistola', 'sniper'].filter(esArma);
      this.torneos[codigo] = { codigo, nombre: `Copa semanal ${semana + 1}`, arma: armas[semana % armas.length], mapa: mapas[semana % mapas.length],
        horario: sabado(semana), creador: null, semanal: semana, creado: this.ahora(), participantes: [], cruces: [], ganador: null };
      this.almacen.guardar(true);
    }
    return codigo;
  }

  // Tabla pública: campeones y finalistas de las copas semanales (y cuántas ganó cada uno).
  campeones() {
    const alias = (id) => (id ? this.almacen.datos.cuentas[id]?.alias ?? 'Jugador' : null);
    const copas = Object.values(this.torneos).filter((t) => t.semanal !== undefined && t.ganador).sort((a, b) => b.semanal - a.semanal);
    const conteo = {};
    for (const t of copas) conteo[t.ganador] = (conteo[t.ganador] ?? 0) + 1;
    return {
      ultimas: copas.slice(0, 10).map((t) => {
        const final = t.cruces[6];
        return { nombre: t.nombre, campeon: alias(t.ganador), finalista: alias(final?.jugadores.find((j) => j && j !== t.ganador)) };
      }),
      ranking: Object.entries(conteo).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([id, copasGanadas]) => ({ alias: alias(id), copas: copasGanadas })),
    };
  }

  obtener(codigo) {
    const clave = String(codigo ?? '').trim().toUpperCase();
    if (!/^[0-9A-F]{8}$/.test(clave) || !this.torneos[clave]) throw new ErrorCuenta('torneo_inexistente', 404);
    return this.torneos[clave];
  }

  inscribir(codigo, cuenta) {
    const t = this.obtener(codigo);
    if (t.participantes.includes(cuenta)) return this.detalle(t.codigo, cuenta);
    if (t.participantes.length >= CUPOS) throw new ErrorCuenta('torneo_lleno', 409);
    t.participantes.push(cuenta);
    if (t.participantes.length === CUPOS) {
      t.cruces = Array.from({ length: 7 }, (_, i) => ({
        numero: i, etapa: i < 4 ? 0 : i < 6 ? 1 : 2,
        jugadores: i < 4 ? t.participantes.slice(i * 2, i * 2 + 2) : [null, null], ganador: null,
        presencia: [], desde: i < 4 && t.horario ? Math.max(t.horario, this.ahora()) : null,
      }));
    }
    this.almacen.guardar(true);
    return this.detalle(t.codigo, cuenta);
  }

  cruce(codigo, numero, cuenta) {
    const t = this.obtener(codigo), cruce = Number.isInteger(numero) ? t.cruces[numero] : null;
    if (!cruce || cruce.ganador || cruce.jugadores.some((j) => !j) || !cruce.jugadores.includes(cuenta)) throw new ErrorCuenta('torneo_cruce', 403);
    return [t, cruce];
  }

  confirmar(codigo, numero, cuenta) {
    const [t, cruce] = this.cruce(codigo, numero, cuenta);
    if (!t.horario || !cruce.desde || this.ahora() < cruce.desde || this.ahora() > cruce.desde + ESPERA_AUSENCIA) throw new ErrorCuenta('torneo_presencia', 409);
    if (!cruce.presencia.includes(cuenta)) { cruce.presencia.push(cuenta); this.almacen.guardar(true); }
    return this.detalle(t.codigo, cuenta);
  }

  ausencia(codigo, numero, cuenta) {
    const [t, cruce] = this.cruce(codigo, numero, cuenta);
    if (!this.puedeReclamar(cruce, cuenta)) throw new ErrorCuenta('torneo_ausencia', 409);
    this.avanzar({ codigo: t.codigo, numero }, cuenta, 'ausencia');
    return this.detalle(t.codigo, cuenta);
  }

  puedeReclamar(cruce, cuenta) {
    return !cruce.ganador && cruce.desde && this.ahora() > cruce.desde + ESPERA_AUSENCIA && cruce.presencia?.length === 1 && cruce.presencia[0] === cuenta;
  }

  preparar(codigo, numero, cuenta) {
    const [t, cruce] = this.cruce(codigo, numero, cuenta);
    if (t.horario && cruce.presencia?.length !== 2) throw new ErrorCuenta('torneo_presencia', 409);
    return { codigo: t.codigo, numero, arma: t.arma, mapa: t.mapa };
  }

  avanzar({ codigo, numero }, ganador, por = 'duelo') {
    const t = this.obtener(codigo), cruce = t.cruces[numero];
    if (!ganador || !cruce || cruce.ganador || !cruce.jugadores.includes(ganador)) return;
    cruce.ganador = ganador;
    cruce.por = por;
    const siguiente = numero < 4 ? 4 + Math.floor(numero / 2) : numero < 6 ? 6 : null;
    if (siguiente === null) t.ganador = ganador;
    else {
      const destino = t.cruces[siguiente];
      destino.jugadores[numero % 2] = ganador;
      if (t.horario && destino.jugadores.every(Boolean)) destino.desde = this.ahora();
    }
    this.almacen.guardar(true);
  }

  detalle(codigo, cuenta) {
    const t = this.obtener(codigo);
    const alias = (id) => id ? this.almacen.datos.cuentas[id]?.alias ?? 'Jugador' : null;
    return {
      codigo: t.codigo, nombre: t.nombre, arma: t.arma, mapa: t.mapa, inscritos: t.participantes.length, cupos: CUPOS,
      inscrito: t.participantes.includes(cuenta), ganador: alias(t.ganador), horario: t.horario ?? null,
      cruces: t.cruces.map((c) => ({ numero: c.numero, etapa: ETAPAS[c.etapa], jugadores: c.jugadores.map(alias),
        ganador: alias(c.ganador), por: c.por ?? null, desde: c.desde ?? null,
        confirmar: !c.ganador && !!c.desde && this.ahora() >= c.desde && this.ahora() <= c.desde + ESPERA_AUSENCIA
          && c.jugadores.includes(cuenta) && !c.presencia?.includes(cuenta),
        reclamar: !!this.puedeReclamar(c, cuenta),
        disponible: !c.ganador && c.jugadores.every(Boolean) && c.jugadores.includes(cuenta) && (!t.horario || c.presencia?.length === 2) })),
    };
  }
}
