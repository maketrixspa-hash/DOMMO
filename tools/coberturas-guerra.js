// Propone dónde poner muros de sacos de arena (shared/mapas/guerra.js) en un mapa: sitios despejados, lejos de las bases, de
// las puertas y del paso de cada ruta, y con espacio para rodearlos. Imprime la lista para pegarla en SACOS.
//   node tools/coberturas-guerra.js <mapa,mapa…> [cuántos por lado] [auto|muralla]     (huecos para un auto quemado, AUTOS, o una muralla, MURALLAS)
import { MAPAS } from '../shared/mapas/index.js';
import { construirRejilla, celdaDe } from '../shared/nav.js';
import { alturaTerreno } from '../shared/terreno.js';

const [lista, cuantos, modo] = process.argv.slice(2), medio = { auto: 1.95, muralla: 1.15 }[modo] ?? 1.25;
for (const id of lista ? lista.split(',') : Object.keys(MAPAS)) {
  const mapa = MAPAS[id], r = construirRejilla(mapa), t = mapa.cajas.terreno, { limites: l, apariciones: a } = mapa;
  const despejado = (x, z) => { const i = celdaDe(r, x, z); return i >= 0 && r.libre[i] && Math.abs(r.altura[i] - Math.max(0, alturaTerreno(t, x, z))) < .05 && alturaTerreno(t, x, z) > -.02; };
  const bajoTecho = (x, z) => mapa.cajas.some((b) => b.y0 > 1 && Math.abs(b.cx - x) < b.hw + 1 && Math.abs(b.cz - z) < b.hd + 1 && b.y0 < 4.5 && b.y1 - b.y0 < 1)
    || (mapa.edificios ?? []).some((e) => Math.abs(e.x - x) < e.w / 2 + 1 && Math.abs(e.z - z) < e.d / 2 + 1);
  const cabe = (x, z, largo, rot) => {
    for (let u = -largo / 2 - .9; u <= largo / 2 + .91; u += .3) for (let v = -medio; v <= medio + .01; v += .3) {
      const px = x + Math.cos(rot) * u + Math.sin(rot) * v, pz = z - Math.sin(rot) * u + Math.cos(rot) * v;
      if (!despejado(px, pz) || !despejado(-px, -pz)) return false;
    }
    return true;
  };
  // Recorridos que deben quedar despejados: calles de los barrios, casas del puerto y el minijuego del patio.
  const lineas = mapa.rutas.filter((q) => q.puntos).map((q) => q.puntos);
  if (id === 'cerro_portuario') for (const [px, za, zb] of [...mapa.rutas.map((q) => [q.paso[0], 21, -20]), ...mapa.cajas.filter((b) => b.abierta && b.id.startsWith('fachada_')).map((b) => [b.cx, b.cz + b.hd + 1, b.cz - b.hd - 1])]) lineas.push([[px, za], [px, zb]]);
  if (id === 'patio_ferroviario') lineas.push([[-8.5, 34], [-8.5, 27.5], [-12, 26], [-15.5, 20], [-18, 16.6], [-17.5, 0], [-18, -16.6], [-12, -17.5], [-3, -19], [0, -11], [4, -14], [12, -17], [18, -16.6], [17.2, 0]], [[-11, 0], [-11, -12]]); // el del minijuego
  const lejosDeLinea = (x, z, m) => lineas.every((l) => l.slice(1).every(([bx, bz], i) => {
    const [ax, az] = l[i], dx = bx - ax, dz = bz - az, k = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(ax + dx * k - x, az + dz * k - z) > m;
  }));
  const area = (l.maxX - l.minX) * (l.maxZ - l.minZ), n = Number(cuantos) || Math.max(1, Math.min(4, Math.round(area / 900)));
  const sitios = [];
  for (let x = l.minX + 2; x <= l.maxX - 2; x += .5) for (let z = 0; z <= l.maxZ - 5; z += .5) {
    if (Object.values(a).some((p) => Math.hypot(p.x - x, p.z - z) < 5)) continue;
    if (mapa.rutas.some((q) => [1, -1].some((s) => Math.hypot(q.paso[0] * s - x, q.paso[1] * s - z) < 2.4))) continue;
    if (mapa.cajas.some((b) => b.puerta && Math.hypot(b.cx - x, b.cz - z) < 3) || Math.hypot(x, z) < 2.5 || bajoTecho(x, z)) continue;
    const giro = ((Math.round(x * 7 + z * 13) % 5) - 2) * .12;
    for (const rot of modo === 'muralla' ? [giro, giro + Math.PI / 2] : [giro]) for (const largo of modo === 'auto' ? [4.9] : modo ? [5, 3.4] : [4, 2]) if (cabe(x, z, largo, rot)) {
      if (![x, -x].every((px, i) => lejosDeLinea(px, i ? -z : z, largo / 2 + .7))) continue;
      sitios.push([x, z, largo, +rot.toFixed(2)]); break;
    }
  }
  const elegidos = [];
  while (elegidos.length < n && sitios.length) {
    const puestos = [...elegidos, ...elegidos.map(([x, z]) => [-x, -z])];
    const valor = ([x, z, largo]) => Math.min(9, ...puestos.map((p) => Math.hypot(p[0] - x, p[1] - z))) + (largo > 2 ? 1 : 0)
      + Math.min(1.5, Math.min(...mapa.cajas.filter((b) => b.colision && b.y1 > .5 && b.y0 < 1).map((b) => Math.hypot(Math.max(0, Math.abs(b.cx - x) - b.hw), Math.max(0, Math.abs(b.cz - z) - b.hd)))) / 3) - Math.abs(z) / l.maxZ;
    sitios.sort((p, q) => valor(q) - valor(p));
    const mejor = sitios.shift();
    if (puestos.some((p) => Math.hypot(p[0] - mejor[0], p[1] - mejor[1]) < 4.5)) break;
    elegidos.push(mejor);
  }
  console.log(`  ${id}: ${JSON.stringify(elegidos).replaceAll(',', ', ')},`);
}
process.exit(0);
