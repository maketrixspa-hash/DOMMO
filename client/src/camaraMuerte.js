// El instante final usa las dos poses que resolvió la simulación, incluso
// cuando la última actualización visual aún estaba interpolando el movimiento.
export function prepararRepeticion(cuadros, disparos, ultimo, evento) {
  const id = evento.de;
  if (!ultimo.otros[id]) return null;
  Object.assign(ultimo.yo, evento.victima);
  Object.assign(ultimo.otros[id], evento.autor, { arma: evento.arma });
  const lista = cuadros.filter(f => f.otros[id] && f.t < ultimo.t && ultimo.t - f.t <= 2.45);
  lista.push(ultimo);
  const acciones = disparos.filter(d => d.id === id && d.t >= lista[0].t && d.t <= ultimo.t);
  const reciente = acciones.at(-1);
  // Sincronizar el último gesto con la caída, también si ambos eventos
  // llegaron en un solo paquete o se perdió un cuadro.
  if (reciente && ultimo.t - reciente.t < .07 && reciente.arma === evento.arma) acciones.pop();
  acciones.push({ t: ultimo.t, arma: evento.arma, golpe: reciente?.golpe });
  return { id, lista, acciones, inicio: lista[0].t, fin: ultimo.t };
}

function interpolar(a, b, k) {
  if (!a || k >= 1) return b;
  const p = { ...a };
  for (const n of ['x', 'y', 'z', 'pitch', 'inclinacion', 'vx', 'vz', 'barrida']) {
    p[n] = (a[n] ?? 0) * (1 - k) + (b[n] ?? 0) * k;
  }
  const giro = b.yaw - a.yaw;
  p.yaw += Math.atan2(Math.sin(giro), Math.cos(giro)) * k;
  return p;
}

export function cuadroRepeticion(c, ahora, restante) {
  if (c.desde == null) {
    c.desde = ahora + .12;
    // Reservar el final de la pausa para ver la caída antes del cambio de ronda.
    c.inicio = Math.max(c.inicio, c.fin - Math.max(0, restante - 1.25));
    c.acciones = c.acciones.filter(d => d.t >= c.inicio);
  }
  if (ahora < c.desde) return null;
  const t = Math.min(c.fin, c.inicio + (ahora - c.desde));
  const i = c.lista.findIndex(f => f.t >= t);
  const b = c.lista[i], a = c.lista[Math.max(0, i - 1)];
  const k = b.t > a.t ? (t - a.t) / (b.t - a.t) : 1;
  const otros = {};
  for (const [id, p] of Object.entries(b.otros)) otros[id] = interpolar(a.otros[id], p, k);
  let accion;
  while (c.acciones.length && c.acciones[0].t <= t) accion = c.acciones.shift();
  return { yo: interpolar(a.yo, b.yo, k), otros, rival: otros[c.id], accion, final: t >= c.fin };
}
