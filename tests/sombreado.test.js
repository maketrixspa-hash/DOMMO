import test from 'node:test';
import assert from 'node:assert/strict';
import { MeshStandardMaterial, MeshBasicMaterial, ShaderLib } from 'three';
import { ampliarSombreador, conLuzBorde, conResplandor, conRugosidad, fijarLuzBorde, LUZ_BORDE } from '../client/src/render/sombreado.js';

function compilar(mat, tipo = 'physical') {
  const { vertexShader, fragmentShader } = ShaderLib[tipo];
  const shader = { uniforms: {}, vertexShader, fragmentShader };
  mat.onBeforeCompile(shader, null);
  return shader;
}

test('los añadidos se encadenan con el sombreador propio y no se repiten', () => {
  const mat = new MeshStandardMaterial();
  mat.onBeforeCompile = (s) => { s.fragmentShader = '// propio\n' + s.fragmentShader; };
  mat.customProgramCacheKey = () => 'tela';
  conLuzBorde(mat); conLuzBorde(mat); conResplandor(mat);
  const { fragmentShader } = compilar(mat);
  assert.match(fragmentShader, /\/\/ propio/);
  assert.equal(fragmentShader.split('outgoingLight += vec3').length, 2);
  assert.match(fragmentShader, /gl_FragColor\.a = 2\.000/);
  assert.equal(mat.customProgramCacheKey(), 'tela|borde|brillo1');
});

test('la luz de borde es la misma para todos y baja de noche', () => {
  const a = compilar(conLuzBorde(new MeshStandardMaterial())), b = compilar(conLuzBorde(new MeshStandardMaterial()));
  assert.equal(a.uniforms.fuerzaBorde, b.uniforms.fuerzaBorde);
  fijarLuzBorde('noche');
  assert.equal(a.uniforms.fuerzaBorde.value, LUZ_BORDE.noche);
  assert.ok(LUZ_BORDE.noche < LUZ_BORDE.atardecer && LUZ_BORDE.atardecer < LUZ_BORDE.dia);
  fijarLuzBorde(undefined);
  assert.equal(a.uniforms.fuerzaBorde.value, LUZ_BORDE.dia);
});

test('la rugosidad se calcula antes de iluminar y cada material conserva sus tonos', () => {
  const m = conRugosidad(new MeshStandardMaterial(), [.1, .3, .9, .5]), otro = conRugosidad(new MeshStandardMaterial(), [.2, .4, .8, .6]);
  const s = compilar(m), f = s.fragmentShader;
  assert.ok(f.indexOf('roughnessFactor = mix(tonosRugosidad') < f.indexOf('#include <lights_physical_fragment>'));
  assert.ok(f.indexOf('roughnessFactor = mix(tonosRugosidad') > f.indexOf('#include <map_fragment>'));
  assert.deepEqual(s.uniforms.tonosRugosidad.value.toArray(), [.1, .3, .9, .5]);
  assert.deepEqual(compilar(otro).uniforms.tonosRugosidad.value.toArray(), [.2, .4, .8, .6]);
  assert.equal(m.clone().roughness, .7);
});

test('una lámpara sin sombreado también se marca como luz', () => {
  const { fragmentShader } = compilar(conResplandor(new MeshBasicMaterial(), .5), 'basic');
  assert.match(fragmentShader, /gl_FragColor\.a = 1\.500/);
  assert.equal(typeof ampliarSombreador, 'function');
});
