// La portada prioriza las acciones de juego. El catálogo, los torneos y la lista
// completa de amigos siguen disponibles desde la barra lateral.
import { cuentaActual, alCambiarCuenta } from './cuenta.js';
import { cuentaMedallas, htmlMedalla, htmlPerfil } from './insignias.js';

export function conectarInicio({ abrirProgreso, abrirAmigos, abrirCuenta }) {
  const perfil = document.getElementById('perfil-inicio');
  const amigos = document.getElementById('amigos-inicio');
  const pintarPerfil = () => {
    const p = cuentaActual()?.cuenta?.perfil;
    const nombre = p?.alias || 'Invitado';
    perfil.querySelector('.avatar-inicio').innerHTML = htmlPerfil(nombre, p?.imagen);
    perfil.querySelector('.nombre-inicio').textContent = nombre;
    perfil.querySelector('.rango-inicio').textContent = (p?.rango?.nombre && [p.rango.nombre, cuentaMedallas(p.rango).replace(' medallas', '')].filter(Boolean).join(' · ')) || (p ? 'Ver perfil' : 'Entrar');
    if (p?.rango) perfil.querySelector('.rango-inicio').insertAdjacentHTML('afterbegin', htmlMedalla(p.rango.id));
    perfil.title = p ? 'Ver perfil' : 'Iniciar sesión';
    if (!p) amigos.hidden = true;
  };
  perfil.onclick = () => cuentaActual() ? abrirProgreso('perfil') : abrirCuenta();
  amigos.onclick = () => abrirAmigos();
  document.addEventListener('domo:amigos', ({ detail }) => {
    const n = (detail?.amigos ?? []).filter(a => a.estado !== 'desconectado').length;
    amigos.hidden = !cuentaActual() || n === 0;
    amigos.textContent = n === 1 ? '1 amigo en línea' : n + ' amigos en línea';
  });
  alCambiarCuenta(pintarPerfil);
  pintarPerfil();
}
