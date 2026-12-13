const parametros = new URLSearchParams(location.search);
const botonesDiseno = [...document.querySelectorAll('[data-diseno]')];
const botonesModo = [...document.querySelectorAll('[data-modo]')];
const confirmacion = document.querySelector('#confirmacion');
const mapas = { patio: 'Patio Sur', central: 'Central Invernal' };
const modos = {
  competitivo: ['Competitivo · 1 vs. 1', 'Entra al duelo', 'Elige tu arma. Tu rival juega con la misma.', 'Buscar rival'],
  privada: ['Privada · 1 vs. 1', 'Reúne a tu rival', 'Elige arena y arma para compartir una sala.', 'Preparar sala'],
  practica: ['Academia · Práctica', 'Entrena en la arena', 'Prueba tu arma antes de competir.', 'Empezar práctica'],
};

function seleccionarDiseno(id) {
  document.body.dataset.panel = id;
  for (const boton of botonesDiseno) boton.setAttribute('aria-pressed', boton.dataset.diseno === id);
}

const panel = parametros.get('panel');
if (parametros.has('captura')) document.querySelector('.comparador').hidden = true;
seleccionarDiseno(['1', '2', '3', '4', '5'].includes(panel) ? panel : '1');
for (const boton of botonesDiseno) boton.onclick = () => seleccionarDiseno(boton.dataset.diseno);

for (const boton of botonesModo) boton.onclick = () => {
  const [tipo, titulo, texto, accion] = modos[boton.dataset.modo];
  for (const otro of botonesModo) otro.setAttribute('aria-pressed', otro === boton);
  for (const [id, valor] of [['tipo', tipo], ['titulo', titulo], ['bajada', texto], ['confirmar span', accion]]) {
    document.querySelector(`#${id}`).textContent = valor;
  }
  confirmacion.hidden = true;
};

document.querySelector('.equipo').addEventListener('change', ({ target }) => {
  if (target.name === 'mapa') {
    document.body.dataset.mapa = target.value;
    document.querySelector('#mapa-actual').textContent = mapas[target.value];
  } else if (target.name === 'arma') document.querySelector('#arma-actual').textContent = target.value;
  confirmacion.hidden = true;
});

document.querySelector('#confirmar').onclick = () => {
  const arma = document.querySelector('#arma-actual').textContent;
  confirmacion.textContent = `Vista previa · ${mapas[document.body.dataset.mapa]} · ${arma}`;
  confirmacion.hidden = false;
};
