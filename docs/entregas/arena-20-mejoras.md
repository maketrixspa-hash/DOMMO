# DOMO · Arena y mejoras de la segunda auditoría

12 de diciembre de 2026

La opción elegida fue **5 · Arena**. DOMO usa Arial Black en titulares, Trebuchet MS en controles, fondo ciruela y coral para la acción principal. La barra de preparación está fija en escritorio y celular. El jugador puede abrir **Editar equipamiento** desde cualquiera de los modos de duelo.

[Auditoría que define las 20 mejoras](segunda-auditoria-y-paneles.md)

## Seguimiento

| N.º | Implementación en la versión Arena | Validación adicional |
|---:|---|---|
| 1 | Una hoja compartida aplica Arena a portada, preparación, cuenta, apuestas de prueba, sala, carga, pausa, cierre, fichas y planos. | Probar combinaciones de tamaños de texto y pantalla en equipo físico. |
| 2 | La misma acción real se mueve a la barra inferior de cada panel y conserva el formulario correspondiente. La barra considera las áreas seguras. | Probar toque y teclado virtual en el teléfono del jugador. |
| 3 | Se preseleccionan la última arma y el último personaje. El resumen muestra los datos de la partida y el invitado puede entrar con alias predeterminado. | Medir tiempo real del primer uso con participantes. |
| 4 | Teclado y celular tienen secciones e inversión vertical separadas. Hay contornos de foco, hit areas mayores y restauración de desplazamiento. | Completar un recorrido de accesibilidad con lector de pantalla y uso a una mano. |
| 5 | Sala y carga muestran arma, nombre y estado de ambos jugadores. El cliente informa descarga, preparación y error. El servidor solo inicia cuando ambos están listos. | Simular descargas fallidas en redes físicas. |
| 6 | El primer intercambio pide mirar, impactar, recargar y volver a cobertura. Registra duración y resultado. | Medir tiempos con personas que nunca han jugado DOMO. |
| 7 | Referencias de puntería reproducibles y últimos 15 intentos por arma y control. El panel muestra cambios de precisión, reacción y centrado. | Observar si la mejora se sostiene entre sesiones. |
| 8 | Frenada y disparo, asomo y retirada, y un ejercicio de ráfagas con las cuatro armas. Registra exposición y tiros en movimiento. | Calibrar umbrales con jugadores de distinto nivel. |
| 9 | El rival reactivo puede empezar en esquina, entrada o retirada. Cada resultado se compara con el intento anterior del mismo escenario, arma, nivel y tipo de control. | Comparar dificultad percibida en los tres niveles. |
| 10 | El resultado muestra precisión, daño recibido, último impacto, origen del primer contacto y daño dado y recibido por ronda. Conserva revancha, repetición y acceso a práctica. | Validar comprensión del informe tras jugar varios duelos. |
| 11 | El servidor agrega primeros impactos, rondas sin contacto, rutas y victorias por lado. Las salas privadas gratuitas pueden ensayar apariciones 2 m más próximas. | Comparar ambas variantes con una muestra de duelos humanos. |
| 12 | Señales in situ identifican bodegas, andenes, vagón, pasarelas y sala de turbinas. | Comprobar legibilidad en cada entrada y con cada perfil gráfico. |
| 13 | El pañuelo de Risco gana cobertura frontal. Se ajustan apoyo agachado, zancada y oscilación de la tela. La zona de impacto sigue compartida. Fichas permite fijar frente, perfil o espalda. | Revisar las poses y transiciones completas desde frente y perfil con ambos personajes. |
| 14 | El control de ráfaga usa la cadencia, cargador y retroceso de cada arma. Fichas permite elegir arma, apuntar y recargar. El HUD avisa al vaciar el cargador y muestra el progreso de recarga. | Comparar encuadre, manos y recarga de las cuatro armas en dispositivos físicos. |
| 15 | Munición en un área estable del borde inferior, marcador compacto, recarga fuera del centro y control principal táctil reposicionado. | Leer la munición mientras se dispara con pulgares reales. |
| 16 | Mezcla independiente para radio y efectos. Secuencia reproducible de pasos sobre tierra despejada, hormigón detrás del muro y metal de entrepiso. | Escuchar con auriculares y ajustar niveles por oído. |
| 17 | Ajustes muestran carga, transferencia, FPS, p95 y memoria JS cuando el navegador la expone. El perfil mínimo simplifica el cielo, la iluminación y los elementos decorativos exteriores. | Medir caché fría y caliente en teléfonos y PC de referencia. |
| 18 | Se reducen los campos del rival en las instantáneas y se añade una simulación local de retardo, fluctuación y pérdida. | Medir desviación entre predicción y movimiento visto con dos usuarios en redes distintas. |
| 19 | Tabla trimestral por arma y control. En copas con fecha, ambos confirman presencia y una ausencia se puede reclamar tras el plazo. | Copa piloto con ocho personas. |
| 20 | Métricas agregadas de cola, inicio, cierre, revancha y carga. Herramienta de carga sostenida, conciliación de CLP de prueba y procedimiento de recuperación. | Ensayar recuperación de versión en un entorno de staging con tráfico sostenido. |

## Verificación reproducible de beta

- La barra Arena se comprobó en los seis modos principales en Chrome de 1440 × 900, 390 × 844 y 844 × 390. En horizontal, el borde del botón principal queda en el píxel 381 de 390. [Captura de escritorio](../capturas/arena-panel-competitivo-pc.png) · [Captura móvil](../capturas/arena-panel-competitivo-movil.png)
- Una sala de navegador con Vega y Risco entró en la ronda 1 con M4A1 y calidad mínima. Los dos clientes mostraron el estado de carga de ambos perfiles. El primer intercambio de Academia se completó con entrada simulada en el cliente táctil.
- El visor cargó los dos personajes, cambió las cuatro armas y comprobó la existencia de la malla del pañuelo con Risco en perfil. En ambos mapas, las apariciones experimentales quedan libres de colisiones y conservan bloqueada la visión directa entre sí.
- Los tres perfiles gráficos guardaron mediciones. En Chrome con renderizado por software SwiftShader, el perfil mínimo en Patio Ferroviario registró una primera imagen en 7,1 s y 12,7 MB de transferencia en la carga inicial. Con caché caliente registró 4,9 s y 2,7 kB. Los primeros tramos midieron 1,0 y 5,6 FPS, respectivamente. La prueba de rendimiento en GPU física queda pendiente.
- Pasaron 94 pruebas automáticas, incluidas referencia de Academia, datos de carga, tabla estacional, ritmo de mapas y una copa con asistencia programada.

- `npm test` y `npm run build` para verificar la lógica y la compilación.
- La carga local de 60 salas y 120 clientes duró 45 segundos. El cliente más lento recibió 20 estados por segundo y la latencia local de ida y vuelta fue de 8,1 ms en el percentil 95. Ejecutar `node tools/probar-escala.js 60 45` para repetir.
- Con 16 clientes, 55 ms de demora por tramo, 22 ms de fluctuación y 5 % de omisiones configuradas, el mínimo fue de 18,1 estados por segundo y el percentil 95 de ida y vuelta fue de 166,2 ms. La prueba duró 15 segundos. Ejecutar `node tools/probar-escala.js 8 15 55 22 0.05` para repetir.
- `node tools/conciliar-prueba.js datos/dommo.json` contrasta saldos, reservas y comisiones con el historial. El archivo de este PC se concilió sin movimientos. Las pruebas automáticas de billetera usan movimientos simulados.
- Consultar `/api/beta/metricas` para observar cola, partidas, revanchas, errores de carga y estados omitidos. Las cifras se reinician con el proceso.
- Consultar **Torneos → Clasificación de temporada y ritmo de mapas** para ver resultados agrupados y datos de rutas por arena.

## Recuperación de versión en beta

1. Guardar por versión el código de `server/`, `shared/`, el directorio compilado `dist/`, los manifiestos npm y la fecha del respaldo. Tomar una copia del almacén de prueba cuando el servidor haya terminado de guardar.
2. Probar una copia de la última versión estable en otro puerto y con un archivo `DOMMO_DATOS` separado. Confirmar portada, salud, creación de sala y conciliación.
3. En una reversión real, detener la admisión de nuevas partidas, dejar terminar la actividad y guardar una copia del estado actual antes de desplegar el paquete estable. Mantener los datos vigentes cuando el formato sea compatible. Cambiar de respaldo exige revisar desde qué hora podrían faltar partidas y movimientos.
4. Comprobar la ruta `/salud`, abrir una sala con dos perfiles y volver a correr la conciliación de CLP de prueba. Registrar el resultado y la versión a la que se volvió.
