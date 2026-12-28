// Fondos de la portada: cambian cada vez que se pasa de una pantalla a otra del menú.
// Para sumar uno basta con dejar el .webp en client/public/portada/ y agregarlo a esta lista.
// `pos` encuadra en horizontal; `vertical`, en el celular de pie, donde solo se ve una franja.
export const FONDOS = [
  { archivo: '/portada/domo-atacama.webp', pos: '72% 22%', vertical: '73% 20%' },
  { archivo: '/portada/domo-patagonia.webp', pos: '70% 25%', vertical: '69% 20%' },
  { archivo: '/portada/domo-puerto.webp', pos: '70% 25%', vertical: '68% 20%' },
];

export const indiceSiguiente = (actual, total) => (total > 1 ? (actual + 1) % total : 0);

let actual = 0;
let pedido = 0;
const listos = new Set([0]); // el primero viene en el CSS

function cargar(i) {
  if (listos.has(i)) return Promise.resolve(true);
  return new Promise((resolver) => {
    const imagen = new Image();
    imagen.onload = () => { listos.add(i); resolver(true); };
    imagen.onerror = () => resolver(false);
    imagen.src = FONDOS[i].archivo;
  });
}

// Con internet lento se mantiene el fondo anterior hasta que el nuevo esté descargado: nunca queda en negro.
export async function cambiarFondo(menu) {
  if (FONDOS.length < 2) return;
  const este = ++pedido, i = indiceSiguiente(actual, FONDOS.length);
  if (!await cargar(i) || este !== pedido) return;
  actual = i;
  const { archivo, pos, vertical } = FONDOS[i];
  menu.style.setProperty('--fondo-portada', `url('${archivo}')`);
  menu.style.setProperty('--fondo-pos', pos);
  menu.style.setProperty('--fondo-pos-vertical', vertical);
  const capa = menu.querySelector('.menu-imagen');
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) capa.animate?.([{ opacity: .35 }, { opacity: 1 }], { duration: 380, easing: 'ease-out' });
  void cargar(indiceSiguiente(i, FONDOS.length));
}
