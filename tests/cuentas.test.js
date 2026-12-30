// Entrega 3: cuentas, recuperación de acceso, verificación de identidad, puntaje, rangos y emparejamiento.
import test from 'node:test';
import assert from 'node:assert/strict';
import { crearAlmacen } from '../server/almacen.js';
import { Cuentas } from '../server/cuentas.js';
import { rangoDe, actualizarPuntajes, HABILIDAD, RANGOS, MEDALLAS_POR_RANGO, puntajeDeMedalla, medallasTotales } from '../shared/habilidad.js';
import { costo, elegirRival, etapaDeBusqueda, margenes } from '../shared/emparejamiento.js';

function nuevas() {
  let t = Date.UTC(2026, 0, 1);
  const enviados = [];
  const c = new Cuentas(crearAlmacen(), { ahora: () => t, entregarCodigo: (cuenta, codigo) => enviados.push({ alias: cuenta.alias, codigo }) });
  return { c, enviados, avanzar: (ms) => { t += ms; } };
}
const motivo = (fn) => { try { fn(); } catch (e) { return e.motivo; } return null; };

test('registro: una cuenta por correo y por alias; la clave nunca se guarda en claro', () => {
  const { c } = nuevas();
  const r = c.registrar({ alias: 'Vega_1', correo: 'Ana@Correo.cl', clave: 'secreta123' });
  assert.ok(r.token);
  assert.equal(r.cuenta.correo, 'ana@correo.cl');
  assert.equal(motivo(() => c.registrar({ alias: 'Otro', correo: 'ana@correo.cl', clave: 'secreta123' })), 'correo_usado');
  assert.equal(motivo(() => c.registrar({ alias: 'vega_1', correo: 'b@correo.cl', clave: 'secreta123' })), 'alias_usado');
  assert.equal(motivo(() => c.registrar({ alias: 'ab', correo: 'c@correo.cl', clave: 'secreta123' })), 'alias_invalido');
  assert.equal(motivo(() => c.registrar({ alias: 'Bueno', correo: 'c@correo.cl', clave: 'corta' })), 'clave_corta');
  assert.ok(!JSON.stringify(c.d.cuentas).includes('secreta123'));
});

test('inicio de sesión con correo o alias; 5 fallos bloquean un minuto', () => {
  const { c, avanzar } = nuevas();
  c.registrar({ alias: 'Risco', correo: 'r@correo.cl', clave: 'secreta123' });
  assert.ok(c.sesion(c.iniciarSesion({ usuario: 'RISCO', clave: 'secreta123' }).token));
  assert.ok(c.iniciarSesion({ usuario: 'r@correo.cl', clave: 'secreta123' }).token);
  for (let i = 0; i < 5; i++) assert.equal(motivo(() => c.iniciarSesion({ usuario: 'Risco', clave: 'mala-clave' })), 'credenciales');
  assert.equal(motivo(() => c.iniciarSesion({ usuario: 'Risco', clave: 'secreta123' })), 'bloqueada');
  avanzar(61_000);
  assert.ok(c.iniciarSesion({ usuario: 'Risco', clave: 'secreta123' }).token);
});

test('recuperación: código de 6 dígitos, 15 minutos, cierra sesiones viejas', () => {
  const { c, enviados, avanzar } = nuevas();
  const { token } = c.registrar({ alias: 'Ana', correo: 'ana@correo.cl', clave: 'secreta123' });
  assert.equal(c.pedirRecuperacion('nadie@correo.cl'), null);
  c.pedirRecuperacion('ana@correo.cl');
  const { codigo } = enviados.at(-1);
  assert.match(codigo, /^\d{6}$/);
  assert.equal(motivo(() => c.restablecer({ correo: 'ana@correo.cl', codigo: '000000' === codigo ? '111111' : '000000', clave: 'nueva-clave' })), 'codigo_invalido');
  const r = c.restablecer({ correo: 'ana@correo.cl', codigo, clave: 'nueva-clave' });
  assert.equal(c.sesion(token), null, 'la sesión anterior se cerró');
  assert.ok(c.sesion(r.token));
  assert.ok(c.iniciarSesion({ usuario: 'Ana', clave: 'nueva-clave' }));
  c.pedirRecuperacion('ana@correo.cl');
  avanzar(16 * 60_000);
  assert.equal(motivo(() => c.restablecer({ correo: 'ana@correo.cl', codigo: enviados.at(-1).codigo, clave: 'otra-clave1' })), 'codigo_invalido');
});

test('verificación de identidad: mayor de edad y una identidad para una sola cuenta', () => {
  const { c } = nuevas();
  const a = c.registrar({ alias: 'Ana', correo: 'a@correo.cl', clave: 'secreta123' }).cuenta.id;
  const b = c.registrar({ alias: 'Beto', correo: 'b@correo.cl', clave: 'secreta123' }).cuenta.id;
  assert.equal(motivo(() => c.verificarIdentidad(a, { documento: '12.345.678-5', nacimiento: '2010-05-01' })), 'menor_de_edad');
  assert.equal(c.verificarIdentidad(a, { documento: '12.345.678-5', nacimiento: '1990-05-01' }).estado, 'verificada');
  assert.equal(motivo(() => c.verificarIdentidad(b, { documento: '12345678-5', nacimiento: '1990-05-01' })), 'identidad_usada');
  assert.ok(!JSON.stringify(c.d).includes('12345678'), 'el documento solo se guarda como huella');
});

test('perfil público: solo alias y datos competitivos; antigüedad y partidas como estadística', () => {
  const { c } = nuevas();
  const id = c.registrar({ alias: 'Ana', correo: 'a@correo.cl', clave: 'secreta123' }).cuenta.id;
  const p = c.publico(id);
  // region: la región de Chile que el jugador elige mostrar para el ranking regional (opcional, null si no eligió).
  // imagen: una de las imágenes de perfil predeterminadas (null si no eligió).
  assert.deepEqual(Object.keys(p).sort(), ['abandonos', 'alias', 'competitivas', 'derrotas', 'desde', 'empates', 'imagen', 'privadas', 'puntaje', 'rango', 'region', 'victorias']);
  assert.equal(p.region, null);
  assert.equal(p.rango.id, 'calibrando');
  assert.ok(!JSON.stringify(p).includes('a@correo.cl'));
});

test('puntaje: calibración en las 10 primeras partidas, luego ocho rangos de Cobre a Leyenda', () => {
  assert.equal(HABILIDAD.partidasCalibracion, 10);
  assert.deepEqual([rangoDe(1400, 9).id, rangoDe(1400, 9).jugadas, rangoDe(1400, 9).nombre], ['calibrando', 9, 'Calibrando (9/10)']);
  assert.equal(rangoDe(1400, 10).id, 'leyenda');
  assert.deepEqual(RANGOS.map((r) => r.nombre), ['Cobre', 'Plata', 'Oro', 'Diamante', 'Maestro', 'Élite', 'Titán', 'Leyenda']);
  assert.deepEqual([900, 1000, 1050, 1150, 1200, 1300, 1390, 1400].map((p) => rangoDe(p, 10).nombre), RANGOS.map((r) => r.nombre));
  const cal = actualizarPuntajes({ puntaje: 1000, partidas: 0 }, { puntaje: 1000, partidas: 20 }, 1);
  assert.equal(cal.a - 1000, HABILIDAD.kCalibracion / 2, 'quien calibra se mueve el doble');
  assert.equal(1000 - cal.b, HABILIDAD.kNormal / 2);
  const empate = actualizarPuntajes({ puntaje: 1200, partidas: 12 }, { puntaje: 1000, partidas: 12 }, 0.5);
  assert.ok(empate.a < 1200 && empate.b > 1000, 'empatar con alguien peor baja');
});

test('medallas: cada rango tiene cinco y la quinta sube al siguiente', () => {
  RANGOS.forEach((r, i) => {
    for (let n = 0; n < MEDALLAS_POR_RANGO; n++) {
      const x = rangoDe(puntajeDeMedalla(r, n), 10);
      assert.deepEqual([x.id, x.medallas], [r.id, n]);
      assert.equal(medallasTotales(x), i * MEDALLAS_POR_RANGO + n);
    }
    const quinta = rangoDe(puntajeDeMedalla(r, 5), 10);
    if (i < RANGOS.length - 1) assert.deepEqual([quinta.id, quinta.medallas], [RANGOS[i + 1].id, 0]);
    else assert.deepEqual([quinta.id, quinta.medallas, quinta.faltan, quinta.siguiente], ['leyenda', 5, null, null]);
    const justoAntes = rangoDe(puntajeDeMedalla(r, 5) - 1, 10);
    assert.deepEqual([justoAntes.id, justoAntes.medallas, justoAntes.faltan], [r.id, 4, 1]);
  });
  const abajo = rangoDe(700, 10);
  assert.deepEqual([abajo.id, abajo.medallas, abajo.faltan], ['cobre', 0, 190]);
  assert.equal(rangoDe(5000, 10).medallas, 5);
  assert.equal(rangoDe(1000, 0).medallas, 0, 'calibrando todavía no hay medallas');
});

test('registrar duelos: competitivo mueve puntaje; privado solo suma estadísticas', () => {
  const { c } = nuevas();
  const A = c.registrar({ alias: 'Ana', correo: 'a@correo.cl', clave: 'secreta123' }).cuenta.id;
  const B = c.registrar({ alias: 'Beto', correo: 'b@correo.cl', clave: 'secreta123' }).cuenta.id;
  c.registrarDuelo({ A, B, resultado: 'A', competitivo: false });
  assert.equal(c.publico(A).puntaje, 1000);
  assert.equal(c.publico(A).privadas, 1);
  for (const id of [A, B]) { c.d.cuentas[id].estadisticas.competitivas = 12; c.d.cuentas[id].puntaje = 1013; }
  const cambio = c.registrarDuelo({ A, B, resultado: 'B', competitivo: true, abandono: 'A' });
  assert.deepEqual([cambio.rangoAntes.B.id, cambio.rangoAntes.B.medallas], ['plata', 4]);
  assert.deepEqual([c.publico(B).rango.id, c.publico(B).rango.medallas], ['oro', 0], 'la quinta medalla de Plata sube a Oro');
  assert.ok(c.publico(B).puntaje > 1000);
  assert.equal(c.publico(A).abandonos, 1);
  assert.equal(c.publico(A).derrotas, 1);
  assert.equal(c.publico(A).victorias, 1);
});

test('emparejamiento: mismo control primero, cruzado solo si ambos aceptan, márgenes que crecen con la espera', () => {
  const t0 = 1_000_000;
  const pc = (puntaje, extra = {}) => ({ control: 'pc', cruzado: false, puntaje, latencia: 40, desde: t0, ...extra });
  assert.equal(costo(pc(1000), pc(1000, { control: 'tactil' }), t0), null);
  assert.equal(costo(pc(1000, { cruzado: true }), pc(1000, { control: 'tactil' }), t0), null);
  assert.notEqual(costo(pc(1000, { cruzado: true }), pc(1000, { control: 'tactil', cruzado: true }), t0), null);
  assert.equal(costo(pc(1000), pc(1400), t0), null, 'muy distintos al empezar');
  assert.equal(costo(pc(1000), pc(1101), t0 + 29_000), null, 'los primeros 30 s, solo del mismo rango');
  assert.notEqual(costo(pc(1090), pc(1110), t0), null, 'justo en el límite entre dos rangos sí se encuentran');
  assert.notEqual(costo(pc(1000), pc(1101), t0 + 30_000), null, 'después se amplía a rangos cercanos');
  assert.notEqual(costo(pc(1000), pc(1400), t0 + 45_000), null, 'y con más espera, a los demás');
  assert.deepEqual([0, 29, 30, 62, 63, 200].map(etapaDeBusqueda), ['rango', 'rango', 'cercanos', 'cercanos', 'todos', 'todos']);
  assert.equal(costo(pc(1000), pc(1000, { latencia: 300 }), t0), null, 'latencia muy distinta');
  assert.ok(margenes(600_000).habilidad <= 800);
  const yo = pc(1000);
  const elegido = elegirRival(yo, [pc(1090), pc(1010), pc(1000, { control: 'tactil', cruzado: true })], t0 + 1000);
  assert.equal(elegido.puntaje, 1010);
});
