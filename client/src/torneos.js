import { api, textoError } from './cuenta.js';
import { ARMAS } from '../../shared/constantes.js';
import { MAPAS } from '../../shared/mapas/index.js';

const MENSAJES = {
  torneo_datos: 'Escribe un nombre de al menos tres letras y elige un mapa y un arma.',
  torneo_pendiente: 'Ya tienes una copa abierta. Usa su código para retomarla.',
  torneo_inexistente: 'Comprueba el código de la copa.',
  torneo_lleno: 'Los ocho cupos ya están ocupados.',
  torneo_horario: 'El inicio debe estar en los próximos 30 días.',
  torneo_presencia: 'La confirmación abre al inicio del cruce y dura 15 minutos.',
  torneo_ausencia: 'El plazo debe vencer con solo tu presencia confirmada.',
};

export function conectarTorneos(opciones, entrar) {
  const porId = (id) => document.getElementById(id);
  const campo = porId('codigo-torneo'), lista = porId('cuadro-torneo'), estado = porId('estado-torneo');
  const inscribir = porId('inscribir-torneo');
  let peticion = 0;

  async function actualizar(accion = 'ver', datos = { codigo: campo.value }) {
    const n = ++peticion;
    estado.textContent = 'Cargando cuadro…';
    try {
      const torneo = await api(`torneo/${accion}`, datos);
      if (n !== peticion) return;
      campo.value = torneo.codigo;
      inscribir.disabled = torneo.inscrito || torneo.inscritos >= torneo.cupos;
      estado.textContent = `${torneo.nombre} · ${ARMAS[torneo.arma].nombre} · ${MAPAS[torneo.mapa].nombre} · ${torneo.inscritos}/${torneo.cupos} inscritos${torneo.horario ? ` · ${new Date(torneo.horario).toLocaleString('es-CL')}` : ''}${torneo.ganador ? ` · Campeón ${torneo.ganador}` : ''}`;
      lista.replaceChildren(...torneo.cruces.map((cruce) => {
        const fila = document.createElement('li');
        fila.textContent = `${cruce.etapa} · ${cruce.jugadores.map((j) => j ?? 'Por definir').join(' vs. ')}${cruce.ganador ? ` · Avanza ${cruce.ganador}${cruce.por === 'ausencia' ? ' por ausencia' : ''}` : cruce.desde ? ` · ${new Date(cruce.desde).toLocaleString('es-CL')}` : ''}`;
        for (const [condicion, texto, ruta] of [[cruce.confirmar, 'Confirmar presencia', 'presencia'], [cruce.reclamar, 'Reclamar ausencia', 'ausencia']]) {
          if (!condicion) continue;
          const boton = Object.assign(document.createElement('button'), { type: 'button', textContent: texto });
          boton.onclick = () => actualizar(ruta, { codigo: torneo.codigo, cruce: cruce.numero });
          fila.append(' ', boton);
        }
        if (cruce.disponible) {
          const boton = document.createElement('button');
          boton.type = 'button';
          boton.textContent = 'Jugar cruce';
          boton.onclick = () => entrar(torneo.codigo, cruce.numero);
          fila.append(' ', boton);
        }
        return fila;
      }));
    } catch (e) {
      if (n !== peticion) return;
      estado.textContent = MENSAJES[e.message] ?? textoError(e.message);
    }
  }

  campo.oninput = () => { peticion++; lista.replaceChildren(); inscribir.disabled = false; };
  porId('crear-torneo').onclick = () => {
    const inicio = porId('horario-torneo').value;
    return actualizar('crear', { nombre: porId('nombre-torneo').value, arma: opciones.arma, mapa: opciones.mapa,
      horario: inicio ? new Date(inicio).getTime() : null });
  };
  porId('ver-torneo').onclick = () => actualizar();
  // Copa semanal: se carga su cuadro en el panel de abajo y se muestra la tabla de campeones.
  porId('ver-copa-semanal').onclick = async () => {
    const caja = porId('estado-copa-semanal');
    caja.textContent = 'Cargando la copa…';
    try {
      const copa = await api('torneo/semanal');
      caja.textContent = `${copa.nombre} · ${ARMAS[copa.arma].nombre} · ${MAPAS[copa.mapa].nombre} · ${new Date(copa.horario).toLocaleString('es-CL', { weekday: 'long', hour: '2-digit', minute: '2-digit' })} · ${copa.inscritos}/${copa.cupos} inscritos`;
      const filas = [
        ...copa.campeones.ranking.map((r, i) => `${i + 1}. ${r.alias} · ${r.copas} copa${r.copas > 1 ? 's' : ''}`),
        ...copa.campeones.ultimas.map((u) => `${u.nombre}: campeón ${u.campeon}${u.finalista ? `, finalista ${u.finalista}` : ''}`),
      ];
      porId('campeones-semanales').replaceChildren(...(filas.length ? filas : ['Todavía no hay campeones: ¡sé el primero!']).map((t) => Object.assign(document.createElement('li'), { textContent: t })));
      campo.value = copa.codigo;
      void actualizar();
    } catch (e) { caja.textContent = MENSAJES[e.message] ?? textoError(e.message); }
  };
  inscribir.onclick = () => actualizar('inscribir');
  return (codigo) => {
    if (codigo) campo.value = codigo;
    if (campo.value) void actualizar();
  };
}
