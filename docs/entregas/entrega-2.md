# Entrega 2 · Duelo privado en línea

Dos jugadores pueden crear y compartir una sala privada para jugar en Patio Ferroviario. El menú de práctica sigue disponible. El servidor decide el movimiento, los impactos, las rondas y el resultado. El cliente predice el movimiento propio e interpola al rival usando las instantáneas del servidor.

## Jugar en la misma red

Inicia el juego desde el PC que alojará la sala.

```powershell
npm run jugar
```

El servidor compila el cliente y muestra la dirección de la red local. Abre `http://localhost:8787` en ese PC y la dirección `http://<IP-del-PC>:8787` en el otro dispositivo. Ambos dispositivos deben estar en la misma red y alcanzar el puerto 8787.

1. Elige **Duelo en línea**, un personaje y un alias.
2. Pulsa **Crear sala** y comparte el código de cinco caracteres. El segundo jugador escribe el código y pulsa **Unirse**.
3. En PC, pulsa **Haz clic para jugar** para activar el ratón. En celular, empieza con los controles táctiles en horizontal.
4. Al terminar, ambos jugadores pueden pedir **Revancha**. Durante el duelo, el menú de opciones permite continuar o abandonar, mientras el reloj del servidor sigue avanzando.

Para trabajar con Vite, usa `npm run servidor` en una terminal y `npm run dev` en otra. Vite reenvía la conexión `/ws` al servidor local.

## Conexión y resultado

- Gana quien se lleva tres rondas. Un empate repite la ronda. Dos empates consecutivos cierran el duelo sin ganador.
- Si se cae la conexión de un jugador, el servidor pausa el duelo hasta 30 segundos. El navegador conserva la sesión al recargar la misma pestaña. Si vence el plazo con el rival conectado, el rival gana por abandono.
- Si se reinicia el servidor y desaparece la sala, el duelo se anula sin ganador. Un cierre ordenado muestra el aviso de servidor detenido.

## Verificación

- `npm test` pasó 29 pruebas de física, impactos, rondas, revancha, límites de entradas, compensación de latencia y conexiones WebSocket reales.
- `npm run build` produce el cliente que sirve el proceso Node.
- Dos clientes de Chrome, uno con controles de PC y otro con emulación táctil, comprobaron la sala, el movimiento con el joystick, la reconexión, la recarga de pestaña, el marcador, la revancha y el aviso de cierre. Para probar la pantalla final se adelantó el resultado desde el servidor de prueba.
- Una prueba entre un PC y un teléfono físico por Wi-Fi queda pendiente.

## Propuesta de empaquetado

La base es el cliente web con Three.js y el servidor autoritativo Node. Para Android e iOS, la propuesta es empaquetar el cliente con Capacitor y conectarlo al mismo servidor. [Documentación de Capacitor](https://capacitorjs.com/docs)

Para Windows, Electron permite distribuir el cliente con Chromium y Tauri permite empaquetarlo con la vista web del sistema. La elección se puede validar con pruebas de WebGL, bloqueo del ratón y rendimiento en los equipos de destino. [Electron](https://www.electronjs.org/docs/latest/) · [Tauri](https://v2.tauri.app/)

Las colas públicas agrupadas por tipo de control quedan para la entrega 3.
