// Dibuja las medallas de rango y las imágenes de perfil del juego (arte original en SVG).
// node tools/dibujarInsignias.js  → client/public/rangos/*.svg (emblemas de rango y sus cinco medallas) y client/public/perfiles/*.svg
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const publico = resolve(import.meta.dirname, '../client/public');
const guardar = (carpeta, id, svg) => { mkdirSync(`${publico}/${carpeta}`, { recursive: true }); writeFileSync(`${publico}/${carpeta}/${id}.svg`, svg.replace(/\n\s*/g, '') + '\n'); };
const estrella = (x, y, r, f, d = '') => {
  const p = Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? r * .42 : r; return `${(x + Math.cos(a) * k).toFixed(1)},${(y + Math.sin(a) * k).toFixed(1)}`; });
  return `<polygon points="${p.join(' ')}" fill="${f}" ${d}/>`;
};

// ------------------------------------------------------------ medallas: placa blindada con galones
const METAL = {
  calibrando: { luz: '#a5a996', base: '#6d725f', sombra: '#3b3f33', campo: '#23271d', campo2: '#32372a' },
  cobre: { luz: '#ffc09a', base: '#c4653a', sombra: '#64280f', campo: '#30160d', campo2: '#532716' },
  plata: { luz: '#ffffff', base: '#a9b2b8', sombra: '#566067', campo: '#232b30', campo2: '#3a464d' },
  oro: { luz: '#fff0ac', base: '#dfa52c', sombra: '#80540f', campo: '#33240a', campo2: '#573d10' },
  diamante: { luz: '#f2fdff', base: '#5fc3e6', sombra: '#1b5f80', campo: '#0c2633', campo2: '#17506a' },
  maestro: { luz: '#f2e0ff', base: '#a06bd8', sombra: '#4a2378', campo: '#1f1033', campo2: '#40215f' },
  elite: { luz: '#ffd3c4', base: '#d8443a', sombra: '#6d1414', campo: '#2b0b0d', campo2: '#591619' },
  titan: { luz: '#dcfff0', base: '#3fae86', sombra: '#0f4a3b', campo: '#0a211c', campo2: '#154a3d' },
  leyenda: { luz: '#fffbe2', base: '#f3b94a', sombra: '#a02f63', campo: '#2a0f33', campo2: '#6a2456' },
};
const PLACA = 'M128 22 206 48 216 128 194 184 128 236 62 184 40 128 50 48Z';
const CAMPO = 'M128 42 190 62 198 127 179 173 128 212 77 173 58 127 66 62Z';
const galon = (y) => `<path d="M80 ${y} 128 ${y - 26} 176 ${y}V${y + 17}L128 ${y - 9} 80 ${y + 17}Z" fill="url(#m)" stroke="var(--s)" stroke-width="2"/>`;
const hoja = (x, y, a) => `<path d="M0 0C9-7 21-7 29 0 20 8 9 8 0 0Z" transform="translate(${x} ${y}) rotate(${a})" fill="url(#m)" stroke="var(--s)" stroke-width="1.5"/>`;
const ramas = [[60, 216, 200], [42, 193, 222], [30, 166, 240], [23, 137, 254], [22, 108, 268]].map(([x, y, a]) => hoja(x, y, a) + hoja(256 - x, y, 180 - a)).join('');
const alas = [0, 1, 2].map((i) => { const y = 78 + i * 25, l = 50 - i * 11; return `<path d="M52 ${y}L${52 - l} ${y - 20}l7 21L55 ${y + 17}Z" fill="url(#m)" stroke="var(--s)" stroke-width="2"/><path d="M204 ${y}L${204 + l} ${y - 20}l-7 21L201 ${y + 17}Z" fill="url(#m)" stroke="var(--s)" stroke-width="2"/>`; }).join('');
function medalla(id, atras, dentro) {
  const c = METAL[id];
  guardar('rangos', id, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" style="--s:${c.sombra}">
    <defs><linearGradient id="m" x1="0" y1="0" x2=".7" y2="1"><stop offset="0" stop-color="${c.luz}"/><stop offset=".48" stop-color="${c.base}"/><stop offset="1" stop-color="${c.sombra}"/></linearGradient>
    <linearGradient id="c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.campo2}"/><stop offset="1" stop-color="${c.campo}"/></linearGradient></defs>
    ${atras}<path d="${PLACA}" fill="url(#m)" stroke="${c.sombra}" stroke-width="4" stroke-linejoin="round"/>
    <path d="M128 22 206 48 198 62 128 42 66 62 50 48Z" fill="${c.luz}" opacity=".5"/>
    <path d="${CAMPO}" fill="url(#c)" stroke="${c.sombra}" stroke-width="3"/>
    <path d="M128 42 190 62 128 128 66 62Z" fill="#fff" opacity=".06"/>
    ${[[62, 60], [194, 60], [52, 126], [204, 126]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4" fill="${c.sombra}"/><circle cx="${x - 1}" cy="${y - 1}" r="1.7" fill="${c.luz}"/>`).join('')}
    ${dentro}</svg>`);
}
medalla('calibrando', '', `<g fill="none" stroke="url(#m)" stroke-width="8"><circle cx="128" cy="126" r="42" stroke-dasharray="40 26" stroke-dashoffset="20"/><path d="M128 66v32M128 154v32M68 126h32M156 126h32"/></g><circle cx="128" cy="126" r="7" fill="url(#m)"/>`);
const canto = 'stroke="var(--s)" stroke-width="3" stroke-linejoin="round"';
const reflejo = '<path d="M128 62V120L144 97ZM184 102 128 120 154 129ZM163 168 128 120 128 144ZM93 168 128 120 101 129ZM72 102 128 120 112 97Z" fill="#fff" opacity=".38"/>';
const gema = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})" stroke-linejoin="round"><path d="M-40-34H40L62-8 0 60-62-8Z" fill="url(#m)" ${canto}/><path d="M-40-34-24-8H-62ZM40-34 62-8H24ZM0-34 24-8H-24Z" fill="#fff" opacity=".55"/><path d="M-24-8H24L0 60Z" fill="#fff" opacity=".22"/><path d="M24-8H62L0 60Z" fill="var(--s)" opacity=".35"/></g>`;
const sable = (giro) => `<g transform="rotate(${giro} 128 124)" ${canto}><path d="M121 162V66l7-20 7 20v96Z" fill="url(#m)"/><path d="M128 50v110" stroke="#fff" stroke-width="2" opacity=".6"/><path d="M106 160h44v9h-44Z" fill="url(#m)"/><path d="M123 169h10v24h-10Z" fill="url(#m)"/></g>`;
const corona = (y, k = 1) => `<path transform="translate(128 ${y}) scale(${k})" d="M-44 18-50-20-24-2 0-32 24-2 50-20 44 18Z" fill="url(#m)" ${canto}/>`;
const yelmo = `<path d="M128 58c38 0 56 26 56 60v34l-24 36-16-10v-34h22l6-20-44-8-44 8 6 20h22v34l-16 10-24-36v-34c0-34 18-60 56-60Z" fill="url(#m)" ${canto}/><path d="M128 46l11 20v44l-11 8-11-8V66Z" fill="url(#m)" ${canto}/><path d="M92 82c8-9 16-13 24-15M88 100l-3 22" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".5"/>`;
const llamas = [[128, -50, 1.05], [84, -40, .85], [172, -40, .85], [46, -8, .7], [210, -8, .7]].map(([x, y, k]) => `<path transform="translate(${x} ${y + 74}) scale(${k})" d="M0-22C16-2 24 12 17 32H-17C-24 12-10 4 0-22Z" fill="url(#m)" stroke="var(--s)" stroke-width="2"/>`).join('');
medalla('cobre', '', galon(134));
medalla('plata', '', galon(118) + galon(150));
medalla('oro', ramas, estrella(128, 88, 27, 'url(#m)', 'stroke="var(--s)" stroke-width="2"') + galon(143) + galon(170));
medalla('diamante', ramas, gema(128, 116, .92));
medalla('maestro', ramas, sable(38) + sable(-38) + estrella(128, 84, 20, 'url(#m)', canto));
medalla('elite', alas + ramas, estrella(128, 120, 58, 'url(#m)', canto) + reflejo);
medalla('titan', alas + ramas, yelmo);
medalla('leyenda', llamas + alas + ramas, corona(84, .8) + estrella(128, 146, 48, 'url(#m)', canto) + '<path d="M128 98v48l13-19ZM174 131l-46 15 22 7ZM156 185l-28-39v20ZM100 185l28-39-22 7ZM82 131l46 15-13-19Z" fill="#fff" opacity=".45"/>');

// ------------------------------------------------------------ las cinco medallas de cada rango: cinta con los colores
// del rango y una pieza que gana forma con cada una (disco, escudo, hexágono, estrella y estrella con laureles).
const poligono = (n, r, r2 = r, giro = -Math.PI / 2) => Array.from({ length: n * (r2 === r ? 1 : 2) }, (_, i, a = giro + i * Math.PI * 2 / (n * (r2 === r ? 1 : 2)), k = i % 2 ? r2 : r) => `${(64 + Math.cos(a) * k).toFixed(1)} ${(92 + Math.sin(a) * k).toFixed(1)}`).join(' ');
const PIEZA = [
  (r) => `<circle cx="64" cy="92" r="${r}"`,
  (r) => `<path transform="translate(64 92) scale(${r / 34})" d="M0-35 31-25V4C31 20 18 31 0 37-18 31-31 20-31 4V-25Z"`,
  (r) => `<polygon points="${poligono(6, r * 1.06)}"`,
  (r) => `<polygon points="${poligono(8, r * 1.16, r * .88)}"`,
  (r) => `<polygon points="${poligono(12, r * 1.18, r * .92)}"`,
];
// Números romanos dibujados: así no dependen de la letra que tenga cada equipo.
const palo = (x) => `M${x - 3.5} 78h7v28h-7Z`, uve = (x) => `M${x - 12} 78h8l4 17 4-17h8l-8 28h-8Z`;
const ROMANO = [palo(64), palo(58) + palo(70), palo(52) + palo(64) + palo(76), palo(51) + uve(70), uve(64)];
const laurel = [[-29, 27, 205], [-40, 12, 235], [-42, -6, 262]].map(([x, y, a]) => [[64 + x, a], [64 - x, 180 - a]].map(([px, g]) => `<path d="M0-1C6-8 15-8 21-1 14 6 6 6 0-1Z" transform="translate(${px} ${92 + y}) rotate(${g})" fill="url(#m)" stroke="var(--s)" stroke-width="1.5"/>`).join('')).join('');
for (const [id, c] of Object.entries(METAL)) if (id !== 'calibrando') for (let n = 1; n <= 5; n++) {
  guardar('rangos', `${id}-${n}`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 144" style="--s:${c.sombra}">
    <defs><linearGradient id="m" x1="0" y1="0" x2=".7" y2="1"><stop offset="0" stop-color="${c.luz}"/><stop offset=".48" stop-color="${c.base}"/><stop offset="1" stop-color="${c.sombra}"/></linearGradient></defs>
    <path d="M38 6h52v38L64 60 38 44Z" fill="${c.campo2}"/><path d="M45 6h9v48l-9-6ZM74 6h9v42l-9 6Z" fill="${c.base}"/><path d="M61 6h6v52l-3 2-3-2Z" fill="${c.luz}"/><path d="M34 3h60v9H34Z" fill="url(#m)" stroke="var(--s)" stroke-width="2"/>
    ${n === 5 ? laurel : ''}<circle cx="64" cy="55" r="6" fill="none" stroke="url(#m)" stroke-width="4"/>
    ${PIEZA[n - 1](36)} fill="url(#m)" stroke="var(--s)" stroke-width="2.5" stroke-linejoin="round"/>${PIEZA[n - 1](27)} fill="${c.campo}" stroke="${c.luz}" stroke-width="1.5" stroke-opacity=".6"/>
    <path d="${ROMANO[n - 1]}" fill="${c.luz}"/></svg>`);
}

// ------------------------------------------------------------ perfiles: escenas de los mapas y del equipo
const cielo = (a, b) => `<defs><linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="256" height="256" fill="url(#f)"/>`;
const perfil = (id, dibujo) => guardar('perfiles', id, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">${dibujo}</svg>`);
perfil('casco', cielo('#d08a3c', '#7b3f1e') + `<path d="M0 206C60 188 190 188 256 206V256H0Z" fill="#33251a"/><path d="M76 176c8 44 96 44 104 0l-6-30H82Z" fill="#b57b52"/><path d="M128 150v58c28 0 48-12 52-32l-6-26Z" fill="#8a5636"/>
  <path d="M44 142C40 78 84 46 130 46s88 34 84 96c-30-12-140-12-170 0Z" fill="#6b7046"/><path d="M130 46c46 0 88 34 84 96-16-6-44-9-72-9 14-30 12-62-12-87Z" fill="#474b2d"/><path d="M36 143c40-18 144-18 184 0l4 15c-46-16-146-16-192 0Z" fill="#34381f"/>
  <path d="M74 96c8-16 20-25 36-30" fill="none" stroke="#a3a874" stroke-width="7" stroke-linecap="round"/><path d="M86 166h84l-7 22H93Z" fill="#1c2019"/><path d="M92 169h30l-3 11H95ZM136 169h28l-5 11h-20Z" fill="#e8a53d"/>`);
perfil('mira', cielo('#38402c', '#171a12') + `<circle cx="128" cy="128" r="86" fill="#c8562d"/><circle cx="128" cy="128" r="86" fill="none" stroke="#0e100b" stroke-width="16"/><path d="M42 146c30-22 52-10 78-24 30-16 58 4 92-8v40c-20 40-60 58-92 58s-68-24-78-66Z" fill="#6a2a1b"/>
  <path d="M128 30v72M128 154v72M30 128h72M154 128h72" stroke="#0e100b" stroke-width="6"/><circle cx="128" cy="128" r="6" fill="#ffdf9c"/><path d="M74 74a76 76 0 0 1 60-24" fill="none" stroke="#ffcf9a" stroke-width="6" stroke-linecap="round" opacity=".7"/>`);
perfil('torres', cielo('#5b7f98', '#e2b88a') + `<path d="M0 190 60 120 100 160 150 100 256 196V256H0Z" fill="#8b98a0"/><path d="M66 208 84 74 100 60 116 78 124 208ZM120 208 132 44 148 32 166 52 176 208ZM168 208 180 92 192 82 208 98 220 208Z" fill="#4a525a"/>
  <path d="M100 60 116 78 124 208H104ZM148 32 166 52 176 208H154ZM192 82 208 98 220 208H198Z" fill="#2c3239"/><path d="M84 74 100 60 108 69 96 92ZM132 44 148 32 157 42 146 70ZM180 92 192 82 200 90 190 110Z" fill="#f4efe4"/><path d="M0 206C70 188 176 192 256 208V256H0Z" fill="#26352a"/>`);
perfil('moai', cielo('#e59a55', '#5b3446') + `<circle cx="196" cy="66" r="26" fill="#ffe0a0"/><path d="M0 200c80-16 180-16 256 0v56H0Z" fill="#3c3a22"/><path d="M78 214 84 118C80 76 96 40 132 38c38-2 54 26 52 60l-6 116Z" fill="#7d7264"/><path d="M132 38c38-2 54 26 52 60l-6 116h-36l6-90Z" fill="#544a41"/>
  <path d="M82 92c20-10 70-12 100-2l-1 14c-30-8-76-8-98 0Z" fill="#40372f"/><path d="M122 100h22l8 52-14 10h-18l-10-10Z" fill="#94887a"/><path d="M134 100h10l8 52-14 10Z" fill="#6a5f53"/><path d="M104 178h52v8h-52Z" fill="#332b25"/>`);
perfil('domo', cielo('#2a2440', '#c56a43') + `<g fill="#fff3d2">${[[40, 40], [86, 24], [150, 46], [214, 30], [228, 84], [30, 92]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${2 + i % 3}"/>`).join('')}</g><path d="M0 200 70 150 130 186 200 140 256 178V256H0Z" fill="#4b2b2c"/>
  <path d="M62 192a66 66 0 0 1 132 0Z" fill="#e9e0cf"/><path d="M136 127a66 66 0 0 1 58 65h-40c0-28-4-48-18-65Z" fill="#a99c89"/><path d="M112 128c8-2 20-2 28 0l8 64h-34Z" fill="#241f2c"/><path d="M56 192h144v34H56Z" fill="#b8a992"/><path d="M150 192h50v34h-50Z" fill="#857762"/><path d="M116 176 176 74l10 6-52 100Z" fill="#6d6257"/>`);
perfil('ancla', cielo('#2f6f7c', '#123038') + `<path d="M0 196c32-14 52 14 86 0s52 14 86 0 52 12 84 0v60H0Z" fill="#0c2027"/><g fill="none" stroke="#0a181d" stroke-width="30" stroke-linecap="round"><path d="M128 84v124M90 112h76M60 150c4 40 34 60 68 60s64-20 68-60"/><circle cx="128" cy="60" r="20"/></g>
  <g fill="none" stroke="#e8a53d" stroke-width="16" stroke-linecap="round"><path d="M128 84v124M90 112h76M60 150c4 40 34 60 68 60s64-20 68-60"/><circle cx="128" cy="60" r="20"/></g><path d="M44 158 60 132l22 22ZM212 158l-16-26-22 22Z" fill="#e8a53d"/>`);
perfil('paracaidas', cielo('#f0b765', '#b2542f') + `<path d="M0 216c70-26 180-26 256 0v40H0Z" fill="#4c2a1d"/><path d="M36 122C38 66 82 36 128 36s90 30 92 86c-14-12-30-12-46 0-14-12-32-12-46 0-14-12-32-12-46 0-16-12-32-12-46 0Z" fill="#5c6340"/><path d="M128 36c46 0 90 30 92 86-14-12-30-12-46 0 0-36-14-66-46-86Z" fill="#3c4229"/><path d="M128 36c-32 20-46 50-46 86 14-12 32-12 46 0Z" fill="#7f885a"/>
  <path d="M36 122 122 186M82 122l42 62M128 122v60M174 122l-42 62M220 122 134 186" stroke="#2a1a12" stroke-width="3"/><circle cx="128" cy="186" r="9" fill="#2a1a12"/><path d="M116 196h24l4 26h-9l-5 16h-6l-3-16h-9Z" fill="#2a1a12"/>`);
perfil('ave', cielo('#87a9b8', '#e9d3ae') + `<path d="M0 212 60 164 110 200 176 150 256 208V256H0Z" fill="#6c6a5c"/><path d="M128 116C96 84 54 74 12 84l16 12-14 4 20 10-12 8 24 6-8 10 30-2c20 2 36 8 46 20l14 46 14-46c10-12 26-18 46-20l30 2-8-10 24-6-12-8 20-10-14-4 16-12c-42-10-84 0-116 32Z" fill="#1d1b1a"/>
  <path d="M60 104c24 0 46 8 62 26M196 104c-24 0-46 8-62 26" stroke="#e9e4d8" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M116 118c4-7 20-7 24 0l-4 12h-16Z" fill="#f2eee4"/><path d="M121 110c0-15 14-15 14 0l-7 12Z" fill="#c0482f"/>`);

// ------------------------------------------------------------ camuflaje del fondo de los menús (mosaico que calza en los bordes)
const mancha = (x, y, r, giro, f) => {
  const p = Array.from({ length: 9 }, (_, i) => { const a = i / 9 * Math.PI * 2 + giro, k = r * (.62 + .38 * Math.abs(Math.sin(i * 2.4 + giro * 3))); return [x + Math.cos(a) * k * 1.5, y + Math.sin(a) * k * .8]; });
  const m = p.map(([a, b], i) => { const [c, d] = p[(i + 1) % 9]; return [(a + c) / 2, (b + d) / 2]; });
  const d = `M${m[8].map(Math.round)}${p.map((q, i) => `Q${q.map(Math.round)} ${m[i].map(Math.round)}`).join('')}Z`;
  return [-480, 0, 480].flatMap((dx) => [-360, 0, 360].map((dy) => [dx, dy])).filter(([dx, dy]) => x + dx > -150 && x + dx < 630 && y + dy > -90 && y + dy < 450)
    .map(([dx, dy]) => `<path d="${d}"${dx || dy ? ` transform="translate(${dx} ${dy})"` : ''} fill="${f}"/>`).join('');
};
guardar('portada', 'camuflaje', `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360" viewBox="0 0 480 360"><rect width="480" height="360" fill="#191d13"/>
  ${[[70, 60, 74, .4], [300, 40, 66, 1.7], [190, 170, 80, 2.6], [420, 190, 72, .9], [60, 260, 62, 3.4], [320, 300, 78, 5.1]].map((v) => mancha(...v, '#20261a')).join('')}
  ${[[180, 60, 44, 1.1], [400, 90, 40, 2.9], [70, 160, 42, 4.4], [300, 200, 46, .2], [200, 290, 48, 2.1], [440, 310, 38, 5.6]].map((v) => mancha(...v, '#12150e')).join('')}
  ${[[250, 110, 26, 3.1], [20, 110, 24, .8], [130, 230, 28, 1.9], [380, 250, 26, 4.8], [120, 330, 22, 2.4], [350, 20, 20, 5.9]].map((v) => mancha(...v, '#282f20')).join('')}</svg>`);
