// Envía el contenido de un lienzo WebGL al servidor de desarrollo, que lo guarda en docs/capturas/.
// Llamar justo después de renderer.render() en el mismo cuadro.
export async function enviarCaptura(lienzo, nombre) {
  const datos = lienzo.toDataURL('image/png');
  const r = await fetch(`/__captura?nombre=${encodeURIComponent(nombre)}`, { method: 'POST', body: datos });
  return r.json();
}
