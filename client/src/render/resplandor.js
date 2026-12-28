// Resplandor de Ultra: halo alrededor de lámparas, ventanas encendidas y destellos marcados en el canal alfa.
import { Vector2 } from 'three';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

export function crearResplandor() {
  const pase = new UnrealBloomPass(new Vector2(256, 256), .3, .45, 0);
  // En vez de todo lo claro de la imagen, solo lo marcado como luz, y con tope para que un destello no tape la vista.
  pase.materialHighPassFilter.fragmentShader = `
    uniform sampler2D tDiffuse;
    varying vec2 vUv;
    void main() {
      vec4 t = texture2D(tDiffuse, vUv);
      gl_FragColor = vec4(min(t.rgb, vec3(2.0)) * clamp(t.a - 1.0, 0.0, 1.0), 1.0);
    }`;
  // A la mitad del tamaño habitual: el halo es difuso y así cuesta la cuarta parte.
  const ajustar = pase.setSize;
  pase.setSize = function (ancho, alto) { ajustar.call(this, ancho / 2, alto / 2); };
  return pase;
}
