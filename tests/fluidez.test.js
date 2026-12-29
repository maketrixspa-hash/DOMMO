// Fluidez: resolución automática, luces apagadas sin costo y movimiento intermedio del rival.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ShaderChunk } from 'three';
import { crearFluidez, hzDePantalla, poseSuave, ESCALAS } from '../client/src/calidades.js';
import '../client/src/render/luces.js';
import { medidasVideo } from '../client/src/clip.js';

// Equipo simulado: base + relleno × escala² ms por cuadro, con el techo de la pantalla.
function jugar(f, segundos, { base = 2, relleno = 10, techo = 60 }, t = { v: 0 }) {
  let cuadros = 0; const fin = t.v + segundos * 1000, vistas = [];
  while (t.v < fin) {
    t.v += Math.max(1000 / techo, base + relleno * f.escala ** 2);
    f.cuadro(t.v); cuadros++;
    if (vistas.at(-1) !== f.escala) vistas.push(f.escala);
  }
  return { fps: cuadros / segundos, vistas, t };
}

test('un equipo que llega a la pantalla conserva la imagen completa', () => {
  const f = crearFluidez();
  assert.deepEqual(jugar(f, 60, { relleno: 10 }).vistas, [1]);
});

test('uno lento baja hasta alcanzar 60 y no más', () => {
  const f = crearFluidez();
  jugar(f, 12, { relleno: 24 });
  assert.equal(f.escala, .72);
  assert.ok(jugar(f, 5, { relleno: 24 }).fps > 54);
});

test('en una pantalla de 120 Hz apunta a 120', () => {
  const f = crearFluidez({ hz: 120 });
  const r = jugar(f, 40, { relleno: 11, techo: 120 });
  assert.ok(f.escala < 1);
  assert.ok(jugar(f, 5, { relleno: 11, techo: 120 }, r.t).fps > 105);
});

test('si el límite no es la imagen, devuelve la nitidez y no insiste', () => {
  const f = crearFluidez();
  const r = jugar(f, 30, { relleno: 5, techo: 30 }); // ahorro de batería: 30 fijos
  assert.equal(f.escala, 1);
  assert.deepEqual(jugar(f, 60, { relleno: 5, techo: 30 }, r.t).vistas, [1]);
});

test('no oscila: las pruebas de subida se espacian', () => {
  const f = crearFluidez({ inicial: .72 });
  const { vistas } = jugar(f, 300, { relleno: 24 });
  assert.ok(vistas.length < 16, `${vistas.length} cambios en cinco minutos`);
  assert.ok(vistas.every((e) => ESCALAS.includes(e)));
});

test('reconoce la pantalla aunque se pierdan avisos', () => {
  const con = (ms, k) => Array.from({ length: 60 }, (_, i) => ms * (i % 3 < k ? 1 : 2) + (i % 2 ? .2 : -.2));
  assert.equal(hzDePantalla(con(1000 / 60, 3)), 60);
  assert.equal(hzDePantalla(con(1000 / 60, 1)), 60);
  assert.equal(hzDePantalla(con(1000 / 120, 1)), 120);
  assert.equal(hzDePantalla(con(1000 / 144, 2)), 120, 'más rápida que el tope');
  assert.equal(hzDePantalla(con(1000 / 90, 2)), 90);
  assert.equal(hzDePantalla(Array(60).fill(33.3)), 0, 'a 30 no se sabe');
});

test('el rival se dibuja entre dos pasos y gira por el lado corto', () => {
  const v = poseSuave({ x: 1, y: .4, z: 0, yaw: -3.1 }, { x: .9, y: .2, z: 0, yaw: 3.1 }, .5);
  assert.ok(Math.abs(v.x - .95) < 1e-9 && Math.abs(v.y - .3) < 1e-9);
  assert.ok(Math.abs(Math.abs(v.yaw) - Math.PI) < .01);
  const lejos = { x: 9, y: 0, z: 9, yaw: 0 };
  assert.equal(poseSuave(lejos, { x: 0, y: 0, z: 0, yaw: 0 }, .5), lejos, 'al reaparecer no se arrastra');
});

test('three.js salta las luces puntuales y focos apagados, y el sol queda igual', () => {
  const c = ShaderChunk.lights_fragment_begin;
  assert.equal(c.split('if ( directLight.visible ) { RE_Direct(').length - 1, 2);
  assert.equal(c.split('RE_Direct( directLight').length - 1, 3);
  const sol = c.slice(c.indexOf('NUM_DIR_LIGHTS > 0'));
  assert.ok(!sol.includes('if ( directLight.visible ) { RE_Direct('));
});

test('el video del clip conserva la forma de la pantalla, en chico y con medidas pares', () => {
  assert.deepEqual(medidasVideo(1920, 1080, 540), { ancho: 960, alto: 540 });
  assert.deepEqual(medidasVideo(390, 844, 540), { ancho: 390, alto: 844 });
  const { ancho, alto } = medidasVideo(1367, 771, 540);
  assert.ok(ancho % 2 === 0 && alto % 2 === 0 && Math.abs(ancho / alto - 1367 / 771) < .01);
});

test('la resolución cambia antes de dibujar el cuadro, nunca después (dejaría la pantalla en negro)', () => {
  const codigo = readFileSync(new URL('../client/src/juego.js', import.meta.url), 'utf8');
  const bucle = codigo.slice(codigo.indexOf('const bucle = (t)'), codigo.indexOf('this.frame = requestAnimationFrame(bucle);\n  }'));
  assert.ok(bucle.indexOf('this.cuidarFluidez(t)') > 0 && bucle.indexOf('this.cuidarFluidez(t)') < bucle.indexOf('this.cuadro(dt)'));
});

test('los efectos se preparan en la carga y queda una muestra viva de cada uno', () => {
  const codigo = readFileSync(new URL('../client/src/juego.js', import.meta.url), 'utf8');
  const llamada = codigo.indexOf('this.prepararEfectos();');
  assert.ok(llamada > 0 && llamada < codigo.indexOf('const bucle = (t)'), 'antes del primer cuadro');
  const metodo = codigo.slice(codigo.indexOf('  prepararEfectos() {'), codigo.indexOf('  dibujarMuerte(dt, aspecto) {'));
  assert.ok(metodo.includes('for (const m of muestras) m.visible = false;'));
  assert.ok(!metodo.includes('dispose('), 'botar la muestra obliga a preparar todo de nuevo');
});
