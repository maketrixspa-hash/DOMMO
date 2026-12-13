# Ajustes: bodegas abiertas, chaleco de $20 y sonido por distancia

## Bodegas laterales abiertas (Patio Ferroviario)

Las cuatro bodegas laterales (dos en la Bodega Sur y dos en la Norte, simétricas) ya no son bloques macizos.

- **Portón abierto** hacia el patio: 4 m de ancho por 2,8 m de alto. Se entra caminando; la cortina queda enrollada arriba.
- **Puerta lateral abierta** hacia la bahía de aparición: 1,2 × 2,4 m.
- **Entrepiso a 3 m** con baranda y escalera de 12 peldaños junto al muro exterior.
  - Desde el entrepiso se dispara por las dos ventanas del frente, que ahora no tienen vidrio.
  - Se dispara de pie o agachado.
  - No se cabe por las ventanas: ni saltando ni agachado se sale al patio.
- **Ventanas laterales:** siguen cerradas y con vidrio, que ahora también se ve desde adentro.
- **Pila de cajas frente a cada bahía**, 5 m delante de la aparición. Sin ella, desde las ventanas del entrepiso rival se veía la aparición propia al otro lado del patio (64 m). Se rodea por los dos lados.

**Dónde está:**
- Medidas en `BODEGA_ABIERTA` (`shared/mapas/patioFerroviario.js`). Colisión y dibujo salen de los mismos números.
- Dibujo en `client/src/render/props.js` (`caraBodega` con `abierta`, `entrepiso`, `peldanoBodega`) y en `escenario.js`.

## Chaleco antibalas: $20

**Regla de daño:**
- Sin chaleco, el M4 mata con 1 tiro a la cabeza o 3 al cuerpo (34 por tiro al torso).
- Con chaleco, el torso recibe el 75 % (26 por tiro), así que hacen falta 4 tiros al cuerpo.
- La cabeza sigue matando de un tiro. Brazos y piernas no cambian.

**Plata del duelo** (pesos ficticios del juego, no la billetera de la entrega 3):

| Momento | Dinero |
|---|---|
| Inicio del duelo | $20 |
| Ganar una ronda | +$15 |
| Perder o empatar una ronda | +$10 |
| Tope | $60 |

**Compra:**
- Se compra en la cuenta regresiva y durante los primeros 10 s de la ronda.
- PC: tecla **B**. Celular: botón **Chaleco $20**, que solo aparece mientras se puede comprar.
- En línea la compra la valida el servidor (fase, tiempo, dinero, que no lo tengas ya). El estado informa `dinero` y `chaleco` de cada jugador.

**Duración:**
- Quien muere pierde el chaleco.
- Quien sobrevive la ronda lo conserva en la siguiente.

**Práctica:** el rival de práctica se compra chaleco cuando le alcanza, para probar los 4 tiros al cuerpo.

**Dónde está:**
- Reglas compartidas en `shared/economia.js`.
- Duelo autoritativo: `Duelo.comprar` en `shared/duelo.js`, mensaje `comprar` en `server/servidor.js`.

## Sonido por distancia

Cada tipo de sonido tiene su propia curva (`ALCANCE` en `client/src/audio.js`). El patio mide unos 48 × 60 m.

- **Pasos:**
  - A volumen completo hasta 2 m, luego bajan con curva (a 5 m ~70 %, a 12 m ~35 %) y se dejan de oír a los 22 m.
  - Pierden los agudos con la distancia.
  - Caminar con Shift sigue sin hacer ruido.
- **Disparos:** se oyen en todo el mapa. Bajan suave con la distancia (a 75 m ~9 %) y suenan más apagados, sin agudos, mientras más lejos.
- **Impactos en paredes:** se oyen hasta unos 35 m. **Cuchillo:** hasta 12 m.
- **En línea:** la distancia incluye la altura, así los pasos en el entrepiso suenan según dónde está el otro.
- **Paneo:** muy cerca el sonido suena centrado; al alejarse se va a la izquierda o a la derecha.

## Verificación

- `npm test`: 46 pruebas, 0 fallas. Nuevas:
  - `tests/bodega.test.js`: entrar, subir, ver por la ventana, no caber, Norte = Sur girada, sin vista a la aparición rival.
  - Chaleco en `tests/duelo.test.js` (compra, 4 tiros, pago por ronda) y en `tests/servidor.test.js` (compra por el socket).
  - `tests/audio.test.js`: curvas de pasos y disparos.
- `npm run build`: sin errores.
- Navegador:
  - Capturas `docs/capturas/bodega-abierta-*.png`.
  - Compra en práctica con la tecla B y con el botón táctil en pantalla de celular (844 × 390).
  - Sonidos sin errores en la consola.
- **Pendiente:** probar el sonido de oído en un duelo real entre dos equipos. Las curvas están medidas, pero el volumen final conviene ajustarlo escuchando.
