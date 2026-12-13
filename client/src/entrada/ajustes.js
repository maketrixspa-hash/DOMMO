import { ACCIONES_REASIGNABLES, teclasLibres } from './teclado.js';

// Teclas de combate reasignables. Los botones táctiles se editan en configuracion.js.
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
}
