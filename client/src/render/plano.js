// Plano 2D cenital de un mapa: lo usan el mapa de calor del fin de partida y el editor de mapas.
// Devuelve la función que pasa de metros del mapa a píxeles del lienzo.
export function dibujarPlano(g, mapa, ancho, alto, { margen = 3, fondo = '#141a16' } = {}) {
  const L = mapa.limites;
  const escala = Math.min(ancho / (L.maxX - L.minX + 2 * margen), alto / (L.maxZ - L.minZ + 2 * margen));
  const ox = ancho / 2 - ((L.maxX + L.minX) / 2) * escala, oz = alto / 2 - ((L.maxZ + L.minZ) / 2) * escala;
  g.fillStyle = fondo;
  g.fillRect(0, 0, ancho, alto);
  g.fillStyle = '#26302a';
  g.fillRect(ox + L.minX * escala, oz + L.minZ * escala, (L.maxX - L.minX) * escala, (L.maxZ - L.minZ) * escala);
  for (const a of mapa.agua ?? []) {
    g.fillStyle = '#23465a';
    g.fillRect(ox + (a.x - a.hw) * escala, oz + (a.z - a.hd) * escala, 2 * a.hw * escala, 2 * a.hd * escala);
  }
  for (const c of mapa.cajas) {
    if (!c.colision && !c.puerta) continue;
    if (c.y0 > 1.5 || c.y1 < .4) {
      if (c.tipo !== 'entrepiso') continue;
    }
    g.save();
    g.translate(ox + c.cx * escala, oz + c.cz * escala);
    g.rotate(-c.rot);
    g.fillStyle = c.puerta ? '#8a6a3c' : c.tipo === 'baranda' ? '#b79a3a' : c.tipo === 'entrepiso' ? 'rgba(120,130,150,.45)' : c.opaca === false ? '#5d8fa3' : c.y1 > 1.6 ? '#5f685f' : '#3d4a44';
    g.fillRect(-c.hw * escala, -c.hd * escala, 2 * c.hw * escala, 2 * c.hd * escala);
    g.restore();
  }
  const a = (x, z) => [ox + x * escala, oz + z * escala];
  a.escala = escala;
  a.inversa = (px, pz) => [(px - ox) / escala, (pz - oz) / escala];
  return a;
}

// Mapa de calor del duelo: recorrido propio (más opaco donde pasaste más), dónde caíste (X roja) con una línea
// desde donde te dispararon, y dónde eliminaste al rival (círculo verde).
export function dibujarCalor(lienzo, mapa, calor) {
  const dpr = globalThis.devicePixelRatio || 1;
  const ancho = (lienzo.width = (lienzo.clientWidth || 320) * dpr), alto = (lienzo.height = (lienzo.clientHeight || 240) * dpr);
  const g = lienzo.getContext('2d');
  const a = dibujarPlano(g, mapa, ancho, alto);
  g.globalCompositeOperation = 'lighter';
  for (const [x, z] of calor.ruta) {
    const [px, pz] = a(x, z);
    const grad = g.createRadialGradient(px, pz, 0, px, pz, 2.2 * a.escala);
    grad.addColorStop(0, 'rgba(255,170,60,.16)');
    grad.addColorStop(1, 'rgba(255,170,60,0)');
    g.fillStyle = grad;
    g.fillRect(px - 2.2 * a.escala, pz - 2.2 * a.escala, 4.4 * a.escala, 4.4 * a.escala);
  }
  g.globalCompositeOperation = 'source-over';
  const r = 5 * dpr;
  for (const m of calor.muertes) {
    const [px, pz] = a(m.x, m.z);
    if (m.desde) {
      const [dx, dz] = a(m.desde.x, m.desde.z);
      g.strokeStyle = 'rgba(255,90,80,.55)'; g.lineWidth = 1.5 * dpr; g.setLineDash([4 * dpr, 3 * dpr]);
      g.beginPath(); g.moveTo(dx, dz); g.lineTo(px, pz); g.stroke(); g.setLineDash([]);
      g.fillStyle = '#ff7b6e'; g.beginPath(); g.arc(dx, dz, 3 * dpr, 0, Math.PI * 2); g.fill();
    }
    g.strokeStyle = '#ff4d40'; g.lineWidth = 2.5 * dpr;
    g.beginPath(); g.moveTo(px - r, pz - r); g.lineTo(px + r, pz + r); g.moveTo(px + r, pz - r); g.lineTo(px - r, pz + r); g.stroke();
  }
  for (const b of calor.bajas) {
    const [px, pz] = a(b.x, b.z);
    g.strokeStyle = '#6fe08a'; g.lineWidth = 2.5 * dpr;
    g.beginPath(); g.arc(px, pz, r, 0, Math.PI * 2); g.stroke();
  }
}
