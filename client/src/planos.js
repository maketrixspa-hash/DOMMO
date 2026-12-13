import { MAPAS } from '../../shared/mapas/index.js';

const contenedor = document.querySelector('.planos');
for (const mapa of Object.values(MAPAS)) {
  const figura = document.createElement('figure');
  const imagen = document.createElement('img');
  const nombre = document.createElement('figcaption');
  imagen.src = `${import.meta.env.BASE_URL}planos/${mapa.id.replaceAll('_', '-')}.svg`;
  imagen.alt = `Plano de ${mapa.nombre} con apariciones y rutas`;
  imagen.loading = 'lazy';
  nombre.textContent = mapa.nombre;
  figura.append(imagen, nombre);
  contenedor.append(figura);
}
