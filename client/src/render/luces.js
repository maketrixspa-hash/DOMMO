// Las luces apagadas o fuera de alcance no cuestan. three.js calcula cada luz puntual en cada punto de la pantalla aunque
// no aporte nada, y el fogonazo y las granadas tienen la suya siempre puesta (prenderla y quitarla obligaría a recompilar
// los materiales en plena pelea). La imagen es exactamente la misma. Se importa antes de compilar cualquier material.
import { ShaderChunk } from 'three';

const LLAMADA = 'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );';
export function saltarLucesApagadas(codigo) {
  // Las dos primeras apariciones son las luces puntuales y los focos; la del sol queda igual.
  let n = 0;
  return codigo.replaceAll(LLAMADA, (x) => (n++ < 2 ? `if ( directLight.visible ) { ${x} }` : x));
}
if (!ShaderChunk.lights_fragment_begin.includes('if ( directLight.visible ) {')) {
  ShaderChunk.lights_fragment_begin = saltarLucesApagadas(ShaderChunk.lights_fragment_begin);
}
