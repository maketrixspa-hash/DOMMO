// Balas que pasan junto a la cabeza sin dar: a qué distancia y por qué lado, para que suenen en ese oído.
export const RADIO_BALA = 2.2; // metros hasta la cabeza; más lejos no se oye
const MINIMO = 4; // si disparan a menos de esto, el propio disparo lo tapa todo
const TRAMO = 2.5; // metros de vuelo antes y después del punto más cercano

// origen y fin de la bala, ojos de quien escucha y hacia dónde mira.
// Devuelve null o { cerca: 0…1, pan: [al llegar, al pasar, al alejarse] } con −1 izquierda y 1 derecha.
export function balaCerca(origen, fin, ojos, yaw) {
  const v = fin.map((x, i) => x - origen[i]), largo = Math.hypot(...v);
  if (!largo) return null;
  const u = v.map((x) => x / largo), hasta = u.reduce((s, x, i) => s + x * (ojos[i] - origen[i]), 0);
  if (hasta < MINIMO || hasta >= largo) return null; // disparó encima, va hacia otro lado o chocó antes de llegar
  const lado = (a) => {
    const [x, y, z] = origen.map((o, i) => o + u[i] * (hasta + a) - ojos[i]);
    return (x * Math.cos(yaw) - z * Math.sin(yaw)) / Math.max(.25, Math.hypot(x, y, z));
  };
  const d = Math.hypot(...origen.map((o, i) => o + u[i] * hasta - ojos[i]));
  return d < RADIO_BALA ? { cerca: 1 - d / RADIO_BALA, pan: [lado(-TRAMO), lado(0), lado(TRAMO)] } : null;
}
