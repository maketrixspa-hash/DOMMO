// Añadidos pequeños a los sombreadores de three.js: luz de borde, rugosidad según el dibujo y marca de brillo.
import * as T from 'three';

// Encadena un cambio de sombreador sin perder el que ya tenga el material. Cada nombre se aplica una sola vez.
const aplicados = new WeakMap();
export function ampliarSombreador(mat, nombre, cambiar) {
  const previos = aplicados.get(mat) ?? new Set();
  if (previos.has(nombre)) return mat;
  previos.add(nombre);
  aplicados.set(mat, previos);
  const antes = mat.onBeforeCompile;
  const clave = Object.hasOwn(mat, 'customProgramCacheKey') ? mat.customProgramCacheKey()
    : Object.hasOwn(mat, 'onBeforeCompile') ? antes.toString() : '';
  mat.onBeforeCompile = function (shader, renderer) {
    antes.call(this, shader, renderer);
    cambiar(shader);
  };
  mat.customProgramCacheKey = () => `${clave}|${nombre}`;
  mat.needsUpdate = true;
  return mat;
}

// ------------------------------------------------------------------ luz de borde
// Contorno claro en los personajes, igual en todas las calidades para que nadie tenga ventaja. Solo cambia con la
// hora: de noche baja para que el rival no brille en la oscuridad. La niebla se aplica encima.
export const LUZ_BORDE = { dia: .42, atardecer: .32, noche: .08 };
const borde = { value: LUZ_BORDE.dia };
export function fijarLuzBorde(hora) { borde.value = LUZ_BORDE[hora] ?? LUZ_BORDE.dia; }

export function conLuzBorde(mat) {
  if (!mat?.isMeshStandardMaterial) return mat;
  return ampliarSombreador(mat, 'borde', (shader) => {
    shader.uniforms.fuerzaBorde = borde;
    shader.fragmentShader = 'uniform float fuerzaBorde;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `{
      // Normal sin el microrrelieve: un contorno continuo, más fuerte donde llega la luz del cielo.
      float canto = 1.0 - saturate(dot(nonPerturbedNormal, normalize(vViewPosition)));
      float cielo = .6 + .4 * dot(nonPerturbedNormal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz));
      outgoingLight += vec3(.80, .90, 1.0) * (fuerzaBorde * cielo * canto * canto * canto);
    }
    #include <opaque_fragment>`);
  });
}

// ------------------------------------------------------------------ rugosidad
// Rugosidad por píxel sacada del dibujo de la superficie, sin otra imagen que descargar: entre los tonos (lineales)
// `oscuro` y `claro` pasa de `enOscuro` a `enClaro`. Las juntas quedan opacas y las caras gastadas brillan más.
export function conRugosidad(mat, [oscuro, claro, enOscuro, enClaro]) {
  mat.roughness = (enOscuro + enClaro) / 2; // respaldo de los clones, que no copian el sombreador
  return ampliarSombreador(mat, 'rugosidad', (shader) => {
    shader.uniforms.tonosRugosidad = { value: new T.Vector4(oscuro, claro, enOscuro, enClaro) };
    shader.fragmentShader = 'uniform vec4 tonosRugosidad;\n' + shader.fragmentShader.replace('#include <roughnessmap_fragment>',
      `#include <roughnessmap_fragment>
      roughnessFactor = mix(tonosRugosidad.z, tonosRugosidad.w, smoothstep(tonosRugosidad.x, tonosRugosidad.y,
        dot(sampledDiffuseColor.rgb, vec3(.2126, .7152, .0722))));`);
  });
}

// ------------------------------------------------------------------ resplandor
// Las luces se marcan en el canal alfa (más de 1) del cuadro de Ultra; así no resplandecen el cielo ni los muros
// blancos. Los destellos aditivos también pasan de 1 al sumarse. En las demás calidades la marca no se ve.
export function conResplandor(mat, fuerza = 1) {
  return ampliarSombreador(mat, `brillo${fuerza}`, (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <dithering_fragment>',
      `#include <dithering_fragment>\n gl_FragColor.a = ${(1 + fuerza).toFixed(3)};`);
  });
}
