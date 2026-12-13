import { ACCIONES_REASIGNABLES, teclasLibres } from './teclado.js';
import { BOTONES_POR_DEFECTO } from './tactil.js';

export function conectarAjustesEntrada(opciones, guardar) {
  const porId = (id) => document.getElementById(id);
  const lista = porId('ajustes-teclas');
  const opcionesPC = Object.entries(ACCIONES_REASIGNABLES);
  for (const [accion, [nombre, teclaInicial]] of opcionesPC) {
    const etiqueta = document.createElement('label');
    etiqueta.className = 'opcion';
    etiqueta.textContent = nombre;
    const select = document.createElement('select');
    select.dataset.accion = accion;
    for (const tecla of [teclaInicial, ...teclasLibres]) select.add(new Option(tecla === 'Space' ? 'Espacio' : tecla.slice(3), tecla));
    select.value = opciones.teclas?.[accion] ?? teclaInicial;
    select.onchange = () => {
      const teclas = (opciones.teclas ??= {});
      const usada = opcionesPC.find(([otra]) => otra !== accion && teclas[otra] === select.value);
      if (usada) {
        delete teclas[usada[0]];
        lista.querySelector(`[data-accion="${usada[0]}"]`).value = usada[1][1];
      }
      teclas[accion] = select.value;
      guardar();
    };
    etiqueta.append(select);
    lista.append(etiqueta);
  }

  const boton = porId('boton-tactil-editar');
  for (const [accion, def] of Object.entries(BOTONES_POR_DEFECTO)) boton.add(new Option(def.texto, accion));
  const ejes = { x: porId('tactil-x'), y: porId('tactil-y') };
  const previsualizar = document.querySelector('.previsualizar-tactil i');
  function actualizarPosicion() {
    const posicion = { ...BOTONES_POR_DEFECTO[boton.value], ...opciones.botones?.[boton.value] };
    for (const [eje, input] of Object.entries(ejes)) {
      const valor = Math.round(posicion[eje] * 100);
      input.value = valor;
      input.nextElementSibling.textContent = `${valor} %`;
      previsualizar.style.setProperty(`--${eje}`, `${valor}%`);
    }
  }
  boton.onchange = actualizarPosicion;
  for (const [eje, input] of Object.entries(ejes)) input.oninput = () => {
    const botones = (opciones.botones ??= {});
    const posicion = (botones[boton.value] ??= {});
    posicion[eje] = input.valueAsNumber / 100;
    actualizarPosicion();
    guardar();
  };
  porId('restaurar-tactil').onclick = () => { delete opciones.botones; actualizarPosicion(); guardar(); };
  actualizarPosicion();
}
