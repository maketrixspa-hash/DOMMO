export const PERFILES = {
  vega: {
    id: 'vega',
    nombre: 'Vega',
    rol: 'Terroristas · Chaleco de lona',
    piel: '#a46440', sombraPiel: 'rgba(110,60,40,0.35)', pelo: '#4a2e1e', labios: '#a8665a',
    paleta: { 'Camiseta': '#393431', 'Chaleco de lona': '#59412d', 'Pantalón cargo': '#48432d', 'Botas': '#39291d', 'Piel': '#a46440' },
  },
  risco: {
    id: 'risco',
    nombre: 'Risco',
    rol: 'Terroristas · Pañuelo ocre',
    piel: '#b07d5c', sombraPiel: 'rgba(90,50,30,0.4)', pelo: '#2e2018', labios: '#8a5444',
    paleta: { 'Chaqueta': '#5c3b25', 'Camisa': '#a89a7a', 'Pantalón cargo': '#7a6a42', 'Pañuelo ocre': '#c8952e', 'Botas': '#4a3524', 'Piel': '#b07d5c', 'Pelo y barba': '#2e2018' },
  },
  andes: {
    id: 'andes', nombre: 'Andes', rol: 'Militares · Casco y gafas',
    piel: '#ad7657', pelo: '#29201d',
    paleta: { Uniforme: '#485c77', Chaleco: '#272f3c', Casco: '#394453', Parche: '#92b6d5' },
  },
  condor: {
    id: 'condor', nombre: 'Cóndor', rol: 'Militares · Boina y auricular',
    piel: '#c49478', pelo: '#392720',
    paleta: { Uniforme: '#546982', Chaleco: '#272f3c', Boina: '#29374e', Parche: '#92b6d5' },
  },
};

export const rivalPractica = id => ({ vega: 'andes', risco: 'condor', andes: 'vega', condor: 'risco' })[id] ?? 'vega';
