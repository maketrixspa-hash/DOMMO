# Entrega 2 (duelo en línea): dónde quedó el trabajo

> Este documento conserva el punto de partida. La implementación y su verificación actual se registran en [Entrega 2 · Duelo privado en línea](entrega-2.md).

Fecha: 11-12-2026. La entrega 1 y la revisión visual (cuerpos de Blender, ropa, clavícula de apoyo) están terminadas: ver `revision-visual-1.md`.
La entrega 2 del brief es la partida privada en línea, con código de sala y servidor autoritativo. Está a medio camino.

## Hecho y probado

| Archivo | Qué hace | Estado |
|---|---|---|
| `shared/jugador.js` | Paso de simulación de un jugador: movimiento, recarga, cadencia, disparo y dispersión. Incluye el azar con semilla. Lo usan el servidor y el cliente (predicción). | Listo |
| `shared/duelo.js` | Reglas autoritativas: sala de espera, cuenta regresiva de 2 s, rondas de 60 s, gana quien llega a 3, empate que repite la ronda, 2 empates seguidos = sin ganador, revancha de ambos, pausa por caída con plazo de 30 s, abandono, límite de entradas (anti-aceleración), compensación de latencia de hasta 0,25 s, instantáneas y eventos. | Listo · `tests/duelo.test.js`: **10/10 pasan** |
| `server/ws.js` | WebSocket mínimo sobre `node:http`, sin dependencias nuevas. | Escrito |
| `server/servidor.js` | Salas con código de 5 letras, simulación a 60 Hz, instantáneas a 20 Hz, reconexión con token (`volver`), `sala_inexistente` cuando el servidor se reinicia, cierre ordenado (`cierre: servidor_detenido`) y servicio de `dist/`. | Escrito |
| `tests/servidor.test.js` | Integración con dos clientes WebSocket reales: crear y unirse, sala llena, movimiento, ping, reconexión, sala inexistente y cierre. | **Falla por tiempo agotado: revisar primero** (ver abajo) |
| `package.json` | Scripts nuevos: `npm run servidor` y `npm run jugar` (compila y sirve). | Listo |
| `vite.config.js` | Proxy `/ws` → `ws://localhost:8787`. | Listo |

### Protocolo (JSON por WebSocket en `/ws`)

- **Cliente → servidor:**
  - `{t:'crear', nombre, personaje, control}`
  - `{t:'unir', codigo, …}`
  - `{t:'volver', codigo, token}`
  - `{t:'ent', e:[{n, adelante, derecha, saltar, agachar, caminar, yaw, pitch, disparar, apuntar, recargar, vista}]}`. `n` es correlativo. `vista` es el tick del servidor en que el cliente dibuja al rival.
  - `{t:'revancha'}`, `{t:'salir'}` y `{t:'ping', c}`.
- **Servidor → cliente:**
  - `{t:'sala', codigo, token, id, lado, red}`
  - `{t:'estado', …instantanea}`
  - `{t:'eventos', e:[…]}`. Tipos: entra, sale, inicio_duelo, ronda, adelante, recarga, disparo, dano, muerte, fin_ronda, fin_duelo, desconexion, reconexion, revancha.
  - `{t:'pong', c, tick}`, `{t:'error', motivo}` y `{t:'cierre', motivo}`.

## Lo primero que hay que hacer: `tests/servidor.test.js` se queda colgado

`node --test tests/servidor.test.js` se cuelga hasta que se agota el tiempo. Con `--test-timeout=15000` falla así: las dos primeras pruebas agotan el tiempo, y la tercera falla en 4 ms con un `ErrorEvent` al abrir la conexión. Por lo tanto, el cliente WebSocket de Node **no logra completar el handshake** con `server/ws.js`. Hipótesis, en orden:

1. **El cliente WebSocket de Node 26 pide compresión** (`permessage-deflate`) o la respuesta 101 no le sirve. Para comprobarlo, agrega un `console.log` en `aceptarWebSocket` y en `Conexion.recibir`. La respuesta 101 no debe aceptar extensiones; si llegan tramas con el bit RSV1 activado, están comprimidas.
2. **`srv.cerrar()` no termina** porque quedan sockets abiertos. Usar `http.closeAllConnections()` y destruir los sockets que hicieron upgrade, guardándolos en un `Set`.
3. **El `setInterval` de 4 ms mantiene vivo el proceso** si una prueba falla antes de `cerrar()`. Usar `bucle.unref()`.

Para depurar paso a paso:

```powershell
node --test --test-timeout=15000 tests/servidor.test.js
```

## Pendiente (en este orden)

1. **Cliente en línea: crear `client/src/red.js`.**
   - Se conecta a `${ws|wss}://${location.host}/ws`.
   - Envía `ping` cada segundo para medir la latencia y estimar el tick del servidor.
   - Si se corta, reintenta con `volver` durante 30 s. Guarda el token en `sessionStorage` para sobrevivir a una recarga de página.
   - Mensajes según el caso:
     - `sala_inexistente` o 30 s sin servidor: «Se perdió el servidor: duelo anulado sin ganador».
     - `cierre`: «Servidor detenido: duelo anulado».
2. **Cliente en línea: crear `client/src/juegoEnLinea.js`, que extiende `Juego` de `juego.js`.**
   - **Predicción:** cada paso de 1/60 s llama a `pasoSim` (de `shared/jugador.js`) con la entrada, la guarda en una lista de pendientes y la envía en lotes de `{t:'ent'}`. Ojo: el `yaw`/`pitch` enviado incluye el retroceso (`patada`).
   - **Reconciliación:** con cada `estado`, toma el jugador propio con `copiarSim(...)`, descarta las pendientes con `n <= ultimaEnt` y vuelve a simular el resto.
   - **Rival:** se interpola entre instantáneas unos 6 ticks (100 ms) atrás. Usa el `personaje` real del rival: `Juego.iniciar` hoy asume que es el otro personaje, así que hay que agregarle un parámetro `personajeRival`.
   - **Efectos y HUD:**
     - El fogonazo, el sonido y el retroceso propios son locales e inmediatos.
     - Los agujeros, la sangre, el marcador de impacto (`hud.golpe`), el daño recibido (`hud.dano()`), la muerte y las rondas salen de los eventos del servidor.
     - El marcador se muestra con el propio primero.
     - Pausa por caída del rival: «Rival desconectado: esperando (27 s)».
   - **Muerte propia:** la cámara baja, los brazos se ocultan y se ignora la entrada.
   - Esc o el botón II no pausan el duelo: abren «Continuar / Abandonar duelo».
3. **Menú (`client/index.html` y `main.js`).**
   - Modo «Práctica» (lo actual) o «Duelo en línea». En línea pide un alias y ofrece «Crear sala» o «Unirse» con un código.
   - Pantalla de sala: código grande, jugadores con personaje y tipo de control (PC o celular), y «Cancelar».
   - El juego arranca con el evento `inicio_duelo`. El bloqueo del puntero requiere un clic, así que hay que mostrar «Haz clic para jugar».
   - Pantalla final: según el resultado (`victoria`, `sin_ganador`, `abandono` o anulado), con «Pedir revancha» y «esperando al rival…».
4. **Prueba real entre PC y celular** en la misma red:
   1. En el PC, ejecutar `npm run jugar`.
   2. Abrir `http://<ip-del-pc>:8787` en los dos dispositivos. Windows puede pedir permiso de firewall para Node.
   3. Verificar el marcador, la revancha, la desconexión (activar el modo avión unos segundos) y la caída del servidor (Ctrl+C en el servidor).
5. **Documento `docs/entregas/entrega-2.md`.** Debe incluir:
   - cómo ejecutar el juego y una lista de las pruebas realizadas;
   - la propuesta de motor: la web actual con three.js, empaquetada con Capacitor para Android e iOS y con Electron o Tauri para Windows, más el servidor Node.
   - una nota: las colas públicas agrupadas por tipo de control quedan para la entrega 3 (emparejamiento).

## Cómo retomar con Claude Code

Pídele: «Lee `docs/entregas/entrega-2-estado.md` y sigue con la entrega 2 desde "Lo primero que hay que hacer"». Antes de seguir, comprueba que `npm test` pase: las pruebas antiguas y `duelo.test.js` ya pasan.
