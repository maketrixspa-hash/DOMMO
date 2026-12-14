// Las 16 regiones de Chile, de norte a sur, para el ranking regional. La región la elige cada jugador en su
// cuenta (es opcional y no se deduce de la ubicación). No tiene que ver con la "región de red" del
// emparejamiento, que solo mide cercanía para la latencia.
export const REGIONES_CHILE = [
  { id: 'ap', nombre: 'Arica y Parinacota' },
  { id: 'ta', nombre: 'Tarapacá' },
  { id: 'an', nombre: 'Antofagasta' },
  { id: 'at', nombre: 'Atacama' },
  { id: 'co', nombre: 'Coquimbo' },
  { id: 'va', nombre: 'Valparaíso' },
  { id: 'rm', nombre: 'Metropolitana' },
  { id: 'oh', nombre: "O'Higgins" },
  { id: 'ml', nombre: 'Maule' },
  { id: 'nb', nombre: 'Ñuble' },
  { id: 'bi', nombre: 'Biobío' },
  { id: 'ar', nombre: 'La Araucanía' },
  { id: 'lr', nombre: 'Los Ríos' },
  { id: 'll', nombre: 'Los Lagos' },
  { id: 'ay', nombre: 'Aysén' },
  { id: 'ma', nombre: 'Magallanes' },
];
export const regionChile = (id) => REGIONES_CHILE.find((r) => r.id === id) ?? null;
export const CAMBIO_REGION_DIAS = 30; // se puede cambiar una vez al mes (evita saltar a la tabla más fácil)
