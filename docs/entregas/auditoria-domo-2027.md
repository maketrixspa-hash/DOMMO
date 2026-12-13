# DOMO 2027 · Auditoría y prioridades

11 de diciembre de 2026

**La mejor oportunidad de DOMO es el duelo táctico 1 contra 1 con el mismo arma.** El jugador elige el arma antes de entrar, reconoce por dónde le pueden disputar el mapa y puede aprender de cada ronda. Hoy existe la base competitiva, pero la primera impresión es la de un prototipo con opciones, y la práctica enseña a disparar a un blanco antes que a ganarle a alguien que responde.

## Lo que encontré en DOMO

| Observación | Consecuencia desde el punto de vista del jugador |
|---|---|
| El menú junta modo, mapa, personaje, arma, aparición, rival y opciones. En Chrome, a 1440 × 900, el botón **Jugar práctica** empieza en el píxel 875. | La acción principal compite con un formulario. En una pantalla más pequeña es fácil que quede por debajo del primer desplazamiento. |
| La precarga arranca desde el menú. Los archivos que pide esa función suman 30,0 MB, incluyendo tres GLB de la Vega anterior, dos techos, el M4A1 y 13,5 MB del nuevo Vega. | Bajar texturas en memoria ayuda al dibujo, pero esos recursos todavía se descargan. Conté el tamaño de los archivos, no cronometré un teléfono físico. |
| El rival de práctica se queda quieto o patrulla y hace ruido de pasos. Su rutina de patrulla no dispara. | Se puede practicar puntería. Falta ensayar la presión de recibir fuego, volver a cobertura y reaccionar a un flanqueo. |
| Patio Ferroviario y Central Invernal son jugables. El duelo va al primero que gana tres rondas y admite empates por tiempo. | El siguiente dato para decidir el ritmo es cuánto tardan realmente en encontrarse los jugadores por mapa, ruta y lado. Un final con un objetivo temporal merece una prueba antes de aplicarlo al modo principal. |
| Hay servidor autoritativo, compensación de latencia, reconexión, calibración de rango y salas privadas. La cola mantiene la misma arma y prioriza el mismo tipo de control. | Es una base que vale la pena conservar. Las cuatro armas y los controles pueden dispersar una comunidad pequeña. La pantalla necesita explicar qué condiciones está buscando. |
| El juego comunica disparos, pasos, impacto, aviso de inicio y headshot. El cierre informa el resultado. | El mayor salto de calidad está en que el audio ayude a ubicar al rival y el cierre explique el intercambio con datos de juego. |

Evidencia local. [Captura del menú](../capturas/auditoria-domo-menu.png) · [Carga de recursos](../../client/src/render/modelos.js) · [Práctica](../../client/src/juego.js) · [Mapas](../../shared/mapas/index.js) · [Duelo](../../shared/duelo.js) · [Cola](../../shared/emparejamiento.js) · [Audio](../../client/src/audio.js)

## Referencias y adaptación

| Shooter | Qué estudié | Qué construiría en DOMO |
|---|---|---|
| **Call of Duty · Gunfight** | Combates cortos en mapas pequeños, equipo idéntico y una zona de desempate si ambos equipos siguen vivos. | Un desempate de 10 segundos por una zona neutral, primero en la práctica. Mediría si reduce las rondas sin contacto y si ambos lados llegan en condiciones comparables. [Guía oficial de Gunfight](https://www.callofduty.com/guides/blackops6/modes/call-of-duty-guides-black-ops-6-multiplayer-mode-guide-gunfight) |
| **Counter-Strike 2** | Premier vincula rango y elección de mapa. Valve dedica tecnología al momento exacto de disparar y moverse. | Poner primero la consistencia de impactos y movimiento. Instrumentar tiempo de cuadro y confirmación de impactos. Mantener las zonas de impacto validadas por el servidor y comparar los perfiles gráficos. [Valve](https://www.counter-strike.net/cs2?status=1188&type=status) |
| **VALORANT** | Inicio y lobby en una vista, práctica mientras se busca partida, e informe de rendimiento al terminar. Riot también documenta cómo mide el juego en red. | Una portada que lleve al 1 contra 1 y permita practicar en la cola. Al terminar, mostrar daño dado y recibido por zona, precisión y el evento que definió la ronda. [Actualización 13.06](https://playvalorant.com/en-us/news/game-updates/valorant-patch-notes-13-06/) · [Red de VALORANT](https://www.riotgames.com/en/news/peeking-valorants-netcode) |
| **Rainbow Six Siege X** | Audio pensado para que el jugador infiera la posición del rival y su entorno. | Distinguir tierra, chapa y hormigón, y atenuar los pasos según muros y aleros. Probar si alguien llega a identificar la dirección y el piso antes de ver al rival. [Ubisoft](https://news.ubisoft.com/en-gb/article/55e9bGaVCdO52trbclOhpf/rainbow-six-siege-x-showcase--everything-you-need-to-know) |
| **Apex Legends** | Campo de tiro con blancos que se mueven y estadísticas durante la práctica. | Aprovechar Puntería, Recorrido y las rutas del bot para crear una instrucción breve de movimiento, uso de cobertura y control del retroceso. Añadir un bot que responda y una marca personal que se pueda superar. [EA](https://forums.ea.com/blog/apex-legends-game-info-hub-en/revelry-patch-notes/9466007) |
| **THE FINALS** | Una presentación con identidad de espectáculo y acceso repetible al tutorial y a la práctica. | Una entrada de transmisión táctica con recursos originales de Vega, Risco y los mapas. Reservar la celebración grande para el punto decisivo del duelo. [Embark](https://id.embark.games/uk/the-finals/support/faq/52-welcome-to-the-show) |

## La primera partida que construiría

1. **Entrada 2030.** Una apertura de cuatro segundos, saltable, mezcla cámaras de seguridad del mapa, una ráfaga breve de radio y planos de Vega y Risco. Las siguientes sesiones pueden abrir directamente en el menú. La versión ligera usa las mismas imágenes y texto con transiciones estáticas.
2. **Portada.** **Jugar 1 vs. 1**, **Sala privada** y **Entrenar** se ven sin desplazarse en escritorio y celular en horizontal. La tarjeta del mapa muestra el lugar y la del arma confirma qué eligió el jugador. La cuenta se solicita para guardar rango, desde el punto en que aporta una función.
3. **Carga de mapa.** Mostrar la portada de Patio Ferroviario o Central Invernal mientras se preparan los recursos del encuentro. El estado avanza según la carga real. El servidor arranca la cuenta regresiva cuando los dos clientes confirman que están listos. Reducir descargas en la primera visita y dejar el mapa siguiente en caché cuando haya margen.
4. **Ronda.** Marcador fácil de leer, cuenta atrás, radio, sonido, impacto y control inmediato. La respuesta al disparo se siente al instante en el cliente. El aviso de headshot y el resultado de la ronda se basan en el evento confirmado. Un mapa legible y un contrincante visible hacen más por el combate que llenar el centro de efectos.
5. **Resultado.** Un cierre corto con daño, precisión, distancia y momento decisivo. El jugador puede pedir revancha en un paso o consultar una repetición opcional después. Empezaría por guardar los eventos de la última jugada y reconstruir una cámara corta con los estados del servidor. La repetición completa puede esperar a que el formato corto funcione bien.

La motivación para volver vendría de ganar una ronda justa, entender una derrota, batir una marca o mejorar con el arma elegida. Las recompensas de progreso pueden ser marcas personales, insignias por habilidad y cosméticos de logro. Las pantallas de saldo y de liquidación tienen una función informativa.

Patio Ferroviario sería la arena de entrada. Sus contenedores, tren y aleros sirven para enseñar líneas de visión y sonido sobre tierra, acero y hormigón. Central Invernal daría una segunda lectura con la turbina y las pasarelas como referencias. Usaría esos elementos en las portadas y en el briefing. Probaría apariciones más cercanas en una sala de prueba si los datos muestran rondas que se consumen buscando al rival.

## Qué sacaría de la experiencia principal

- Movería **Fichas**, **Planos**, lado de aparición, medición y ajustes técnicos a entrenamiento o ajustes avanzados. Puntería y Recorrido pasan a **Entrenar**.
- Sacaría el formulario de cuenta y el bloque de saldo de la portada. La sala privada pide el código en el momento de unirse. El competitivo recomienda un arma destacada para concentrar jugadores, con selección voluntaria y el mismo arma para ambos.
- Recortaría animaciones obligatorias entre rondas, mensajes que repiten el marcador y efectos que tapen la cara o la silueta del rival. Priorizaría dos mapas legibles y cuatro armas bien afinadas antes de sumar otro modo o mapa.

## 16 entregas y cómo comprobarlas

### Entrada y combate

| Entrega | Qué construiría | Prueba de salida |
|---|---|---|
| **01 · Apertura 2030 y portada** | Intro saltable de cuatro segundos hecha con cámaras de Patio Sur, una firma sonora original y planos de Vega y Risco. Portada con **Jugar 1 vs. 1**, **Sala privada** y **Entrenar**, y transiciones adaptadas a movimiento reducido. | Las tres opciones son visibles y accesibles con teclado y tacto sin desplazarse en PC y celular horizontal. Saltar la intro lleva al mismo punto que verla. |
| **02 · Selección y carga de mapas** | Tarjetas de Patio Ferroviario y Central Invernal con capturas originales, descarga de recursos por mapa y calidad, caché y carga con progreso real. Cuenta regresiva coordinada por el servidor al confirmar ambos clientes. | Dos clientes con velocidades de carga distintas reciben la orden de inicio en la misma ronda. Una carga fallida ofrece reintento. Medimos los bytes y el tiempo hasta el primer control en caché fría y caliente. |
| **03 · Arsenal y respuesta al disparo** | Ajustes propios de mira, retroceso visual, recarga y encuadre para M4A1, AK-47, pistola y francotirador. Afinar el cambio a cuchillo con Q y botón táctil. Diferenciar la respuesta local del disparo de la confirmación de impacto del servidor. | Cada arma tiene una mira utilizable. Las cuatro se pueden equipar, disparar y recargar en PC y táctil. Solo los impactos confirmados aparecen como daño en el cierre de ronda. |
| **04 · Vega, Risco y animaciones** | Caminar, correr, agacharse, saltar, recargar y caer con mejores transiciones. Ajustar apoyo de pies, manos sobre los agarres y movimiento secundario de prendas. Conservar las cicatrices de Vega y el pañuelo de Risco sobre la nariz y la boca durante esas poses. | Grabar a ambos en Patio Sur, de frente y perfil. Revisar apoyos, agarres e identidad visual bajo el sol y bajo aleros. Comprobar las zonas de impacto compartidas en las mismas pruebas de duelo. |
| **05 · Audio táctico y radio** | Pasos diferenciados en tierra, hormigón y metal. Atenuación según muros y aleros, mezcla por distancia y altura. Integrar los avisos de radio «Let's Move» y «Headshot» en el momento de juego correspondiente. | Desde una misma posición, un oyente puede distinguir izquierda y derecha y el cambio de superficie. Una eliminación a la cabeza confirmada reproduce el aviso una vez. |
| **06 · Controles y accesibilidad** | Sensibilidad y zonas muertas ajustables, botones táctiles recolocables, teclas reasignables, modos de pulsar o mantener y ajustes de contraste de mira. Guardar perfiles por dispositivo y usar 50° como valor inicial de cámara. | Completar una ronda con teclado y con interfaz táctil, reiniciar y recuperar los ajustes sin que cambie el control del otro dispositivo. |

### Arenas, práctica y duelo

| Entrega | Qué construiría | Prueba de salida |
|---|---|---|
| **07 · Patio Ferroviario y Central Invernal** | Dar a cada mapa lectura y carácter propios. Patio Sur con acero, tierra y sombras de aleros. Central Invernal con turbina, nieve y pasarelas como referencias. Afinar señalización, materiales y contraste del rival dentro de las rutas actuales. | Recorrer las rutas y escaleras de ambos mapas y comprobar las colisiones. Comparar capturas equivalentes de visibilidad a media distancia en sol y sombra. |
| **08 · Rendimiento y tres niveles gráficos** | Presupuestos por nivel para texturas, reflejos y sombras. Menos trabajo repetido al generar materiales, mallas agrupadas y descargas optimizadas. Las siluetas de personajes y manos son la referencia al comparar perfiles. | Medir percentiles de tiempo de cuadro, memoria y carga en mínima, media y completa. Fijar objetivos de FPS por dispositivo después de medir la línea base en hardware de referencia. |
| **09 · Academia y bot reactivo** | Entrenamiento breve de mira, retroceso y movimiento. Un bot que vea, escuche, responda y vuelva a cobertura con dificultad ajustable. Integrar Puntería y Recorrido como ejercicios con marca personal. | Un jugador nuevo puede empezar y repetir cada ejercicio. En escenarios reproducibles, el bot responde cuando ve al jugador y la dificultad cambia su reacción y precisión. |
| **10 · Duelo rápido, sala privada y desempate** | Invitación por enlace o código, arma visible antes de confirmar y revancha en un paso. Probar una zona neutral de desempate al final de una ronda como regla opcional. | Dos invitados completan, repiten y abandonan una sala correctamente. El servidor resuelve captura, eliminación y vencimiento del desempate en pruebas separadas. |
| **11 · Red e integridad competitiva** | Mostrar ping y variación de latencia, ajustar interpolación según mediciones, consolidar reconexión y registrar eventos autoritativos para revisar reportes. Limitar la información de partida que recibe cada cliente a la que necesita la experiencia. | Simular latencia y pérdida de paquetes. Verificar impacto, puntuación y reconexión con eventos del servidor. Comprobar que una desconexión y el retorno del jugador producen un resultado consistente. |

### Competitivo, comunidad y beta

| Entrega | Qué construiría | Prueba de salida |
|---|---|---|
| **12 · Cola, rango y progreso** | Mostrar arma y control elegidos, estado de búsqueda y un arma destacada voluntaria para concentrar jugadores. Permitir entrenar en la espera. Explicar la calibración y el cambio de rango después de cada duelo. | Dos jugadores con armas distintas no se emparejan. PC y táctil usan juego cruzado cuando ambos lo aceptan. El cambio de rango de un duelo coincide con el cálculo del servidor. |
| **13 · Debrief, repeticiones y clips** | Daño por zona, precisión, tiempo hasta el primer intercambio y marcador de cada ronda. Repetición corta opcional desde estados del servidor y exportación de un clip del momento decisivo. | Daño, tiempo y resultado coinciden con el registro autoritativo. Ver u omitir la repetición permite pedir revancha en el mismo punto del flujo. |
| **14 · Torneos y retos gratuitos** | Cuadro eliminatorio pequeño, inscripción, invitación y resultados. Retos semanales de Puntería o Recorrido con insignias cosméticas por logro. | Un torneo de ocho participantes avanza hasta la final con resultados validados. Un desafío puede repetirse y la tabla conserva la mejor marca válida. |
| **15 · Billetera de prueba desde $100 CLP** | Flujo separado del duelo gratuito, monto y comisión visibles, confirmación de ambos, reserva, devolución y comprobante. Migrar el registro a almacenamiento transaccional y parametrizar los topes del entorno de prueba. | Probar $100, importes fuera del límite, doble confirmación, desconexión, empate y devolución. Cada movimiento concilia con el saldo. Mantener los fondos reales sujetos a la revisión descrita en la sección de apuestas. |
| **16 · Beta y criterios de lanzamiento** | Sesiones de prueba en PC y celular, métricas de primera partida, arranque, abandono y revancha. Panel de fallos y errores de red. Versiones recuperables para que una actualización pueda revertirse. | Publicar una matriz con dispositivos, calidad, FPS, tiempos de carga y fallos. Conservar un registro reproducible del flujo completo desde portada hasta revancha y practicar un retroceso de versión. |

### Segunda revisión técnica · 12 de diciembre de 2026

| Entrega | Resultado de esta revisión | Pendiente para darla por cerrada |
|---|---|---|
| 01 · Entrada 2030 | Portada original, intro saltable, firma sonora en la repetición y respeto a movimiento reducido. Cero peticiones GLB antes de entrar a jugar. | Completar la secuencia con planos animados de ambos personajes y verificar la navegación completa con teclado físico y teléfono. |
| 02 · Carga | Dos clientes de Chromium iniciaron juntos en Patio Sur aunque la descarga de Vega se bloqueó temporalmente en uno. La prueba HTTP confirma que un modelo sin cambios reutiliza el caché. | Medir caché fría y caliente por mapa, y probar un error de carga en la red del teléfono. |
| 03 · Arsenal | M4A1 con visor réflex centrado, confirmación de daño del servidor y cambio a cuchillo comprobado en línea. Chromium verificó mira, disparo y recarga en AK-47, pistola y francotirador con perfiles PC y táctil. | Repetir la comparación de armas y retículas en teléfonos físicos y distintas relaciones de aspecto. |
| 04 · Personajes | Antebrazo de Vega reforzado y GLB ligero con malla y esqueleto preservados. Las pruebas de las zonas de impacto compartidas pasan. | Revisar el movimiento de prendas, apoyos y pañuelo en carrera, recarga y caída desde varios ángulos. |
| 05 · Audio | Mezcla espacial por superficie, distancia y cobertura. Voces de inicio y headshot integradas. | Escucha comparativa con auriculares en PC y celular, incluyendo aleros y diferencias de altura. |
| 06 · Controles | Dos sensibilidades, zona muerta, contraste, pulsar o mantener, teclas de combate y botones táctiles reposicionables. | Validar guardado y accesibilidad en un teléfono físico, con los botones grandes y en posiciones extremas. |
| 07 · Arenas | Ambas arenas bloquean visión entre apariciones, con diferencias máximas entre rutas equivalentes de 0,2 m y 0,6 m. Las pruebas cubren barreras, entradas y entrepisos. | Capturar los mismos puntos en sol y sombra de ambos mapas y revisar la lectura del rival y el detalle de iluminación. |
| 08 · Gráficos | Los perfiles mínima y media cargan un Vega un 40 % más liviano. El perfil mínimo se probó sin sombras. | Medir FPS, memoria y tiempo de carga de los tres perfiles en equipos de referencia. |
| 09 · Academia | Puntería y reacción, M4A1 a 12 m, recorrido con parciales y rival reactivo en tres niveles. La prueba táctil completó el cargador y guardó la marca. | Sesiones repetidas de jugadores para calibrar metas y asegurar que los tres niveles del bot se distinguen con claridad. |
| 10 · Salas | Invitación por enlace, carga coordinada y desempate privado probado en simulación. La captura requiere control exclusivo de la zona. | Secuencia de abandono, reconexión y revancha completa en PC y celular físico. |
| 11 · Red | Latencia y variación visibles, interpolación ajustada y límite de cola para instantáneas salientes. Reconexión probada. | Matriz de fluctuación y pérdida sobre redes reales. Revisar qué datos necesita recibir el cliente remoto. |
| 12 · Competitivo | Calibración visible, cambio de rango informado y práctica durante la cola. La elección de arma separa el emparejamiento. | Verificar con participantes reales los tiempos de espera, cruces voluntarios y comportamiento en horas de baja demanda. |
| 13 · Cierre | El servidor calcula precisión, daño, primer intercambio y marcador. Chromium exportó un GIF animado desde instantáneas de la partida. | Validar lectura de resultados y descarga en un duelo completo con los dispositivos objetivo. |
| 14 · Torneos y retos | Prueba de ocho cuentas, siete cruces y campeón. Una prueba semanal verifica semilla compartida, mejor marca e insignia. | Copa piloto con personas, administración de ausencias y verificación móvil de la tabla semanal. |
| 15 · Billetera de prueba | Las pruebas cubren reservas, liquidación, devoluciones y reintentos. Los importes siguen en CLP de prueba. | Migración a almacenamiento transaccional y revisión operativa de saldos antes de la beta pública. |
| 16 · Beta | Compilación y 90 pruebas. Carga local de 60 salas y 120 clientes, con al menos 20 instantáneas por segundo durante 5,5 s. | Prueba de carga sostenida, matriz de dispositivos y red, monitoreo de primera partida y ensayo de recuperación de versión. |

La mayor mejora pendiente para competir es comprobar que lo aprendido en la Academia se traslada al duelo. Medir en varias sesiones la precisión, la reacción y los parciales por dispositivo. Comparar esas marcas con precisión confirmada, primer intercambio y victorias frente a rivales equivalentes. Estas señales permiten ajustar la dificultad con resultados observados y fijar criterios de acceso a ligas. Las metas actuales son puntos de partida de entrenamiento.

La [entrega jugable](entrega-3.md) contiene los enlaces vigentes, las capturas y el detalle de la validación.

## Apuestas desde $100 CLP

El prototipo ya admite aportes de **$100 a $20.000 CLP por jugador**, con comisión del **8%**, recargas y retiros simulados, reserva, confirmación de ambos, devolución y registro de disputas. A un aporte de $100 por persona, el pozo de prueba es $200, la comisión $16 y el pago $184. La persistencia actual usa un archivo JSON. [Reglas de aportes](../../shared/apuesta.js) · [Billetera](../../server/billetera.js) · [Almacén](../../server/almacen.js)

**Mantendría las apuestas en simulación durante esta etapa y descartaría montos ilimitados.** La SCJ sostiene que la explotación comercial de plataformas de apuestas en línea es ilegal en Chile. El Senado registra el boletín 14.838-03 en segundo trámite. Esas fuentes no determinan la clasificación específica de DOMO como duelo de habilidad con aportes y comisión. Para activar dinero real se necesita una revisión jurídica chilena de ese formato y autorización del proveedor de pagos. [SCJ](https://www.scj.gob.cl/preguntas-frecuentes-p/) · [Estado del boletín](https://tramitacion.senado.cl/appsenado/index.php?ac=datos_proy&mo=tramitacion&nboletin=14838-03)

Puedo construir el flujo separado de saldo de prueba, topes configurables, confirmación del importe, conciliación auditable y una base de datos transaccional. La verificación de identidad y edad, las reglas de retiro, la prevención de colusión y las protecciones para los jugadores se definen antes de cualquier operación con fondos reales. Las revanchas gratuitas y las pruebas de habilidad pueden seguir disponibles para el resto de la experiencia.

## Alcance de la revisión

Inspeccioné el menú en Chrome, el código de carga, combate, cola, audio, mapas, cuenta y billetera, y la captura del nuevo Vega en Patio Sur. Verifiqué la compilación, las 85 pruebas automatizadas y la caminata y carrera del rival en una sala privada con un navegador en perfil táctil mínimo. La demanda, la latencia pública y el rendimiento en un teléfono físico quedan por medir en las entregas propuestas. [Vega caminando y corriendo dentro del motor](../capturas/vega-patio-sur-movimiento.mp4)
