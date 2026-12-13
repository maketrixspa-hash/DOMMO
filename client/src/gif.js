// Exportación sin códecs del navegador. Paleta RGB 3:3:2 y bloques LZW de longitud fija.
const palabra = (n) => [n & 255, n >> 8 & 255];
const color = (r, g, b) => (r & 224) | ((g & 224) >> 3) | (b >> 6);
const COLOR = new Uint8Array(256 * 3);
for (let i = 0; i < 256; i++) {
  COLOR[i * 3] = Math.round((i >> 5) * 255 / 7);
  COLOR[i * 3 + 1] = Math.round((i >> 2 & 7) * 255 / 7);
  COLOR[i * 3 + 2] = (i & 3) * 85;
}

function comprimir(pixeles) {
  const codigos = pixeles.length + Math.ceil(pixeles.length / 240) + 1;
  const salida = new Uint8Array(Math.ceil(codigos * 9 / 8));
  let n = 0, bits = 0, acumulado = 0;
  function agregar(codigo) {
    acumulado |= codigo << bits;
    bits += 9;
    while (bits >= 8) { salida[n++] = acumulado & 255; acumulado >>>= 8; bits -= 8; }
  }
  // Limpiar antes de que el diccionario alcance 512 códigos conserva códigos de 9 bits.
  for (let i = 0; i < pixeles.length; i++) {
    if (i % 240 === 0) agregar(256);
    agregar(pixeles[i]);
  }
  agregar(257);
  if (bits) salida[n++] = acumulado;
  return salida.subarray(0, n);
}

export function crearGif(ancho, alto, cuadros) {
  const bytes = (...valores) => Uint8Array.from(valores);
  const bucle = bytes(0x21, 0xff, 11, ...new TextEncoder().encode('NETSCAPE2.0'), 3, 1, 0, 0, 0);
  const partes = ['GIF89a', bytes(...palabra(ancho), ...palabra(alto), 0xf7, 0, 0), COLOR, bucle];
  const convertido = new Uint8Array(ancho * alto);
  for (const { rgba, centesimas } of cuadros) {
    for (let i = 0; i < convertido.length; i++) convertido[i] = color(rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]);
    partes.push(bytes(0x21, 0xf9, 4, 0, ...palabra(centesimas), 0, 0),
      bytes(0x2c, 0, 0, 0, 0, ...palabra(ancho), ...palabra(alto), 0, 8));
    const datos = comprimir(convertido);
    for (let i = 0; i < datos.length; i += 255) {
      const bloque = datos.subarray(i, i + 255);
      partes.push(bytes(bloque.length), bloque);
    }
    partes.push(bytes(0));
  }
  return new Blob([...partes, bytes(0x3b)], { type: 'image/gif' });
}
