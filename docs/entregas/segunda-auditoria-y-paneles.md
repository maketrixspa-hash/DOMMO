# DOMO · Revisión integral y cinco propuestas de panel

12 de diciembre de 2026

**La prioridad es acortar el camino desde la portada hasta el primer duelo y conectar mejor la Academia con la competición.** DOMO ya tiene una base jugable de 1 vs. 1 con arma compartida, dos mapas, tres perfiles gráficos, reconexión, Academia, retos semanales y una copa de ocho cuentas. Los paneles todavía presentan muchas decisiones juntas. El entrenamiento guarda la última marca y el récord, pero todavía ofrece poca evidencia de progreso sostenido o de transferencia al duelo.

Revisé la versión servida, su interfaz y el código de carga, combate, personajes, audio, controles, mapas, red, Academia, rango, torneos y billetera de prueba. Pasaron 90 pruebas automáticas en esta revisión. Las propuestas siguientes se pueden implementar en el cliente y el servidor de DOMO. La validación con jugadores, hardware físico y redes reales requiere sesiones de prueba.

En la ventana de Chrome de 844 × 390, con el panel arriba del todo, el borde inferior de **Buscar rival** quedó en el píxel 647 y el de **Crear sala** en el 731. Los botones de inicio de Academia y Torneos también quedaron por debajo del primer alto de pantalla. En escritorio esas acciones quedaron dentro de 900 píxeles de alto. Las cinco maquetas mantienen la acción flotante visible a 390 × 844 y a 844 × 390, sin desplazamiento horizontal. Esto mide la interfaz en navegador y deja pendiente la prueba táctil en un dispositivo físico.

## 20 mejoras posibles

| N.º | Mejora | Implementación y criterio para aprobarla |
|---:|---|---|
| 1 | **Rediseñar la familia de paneles** | Un sistema de títulos, controles y acciones compartido por preparación, sala, carga, ajustes y resultados. Distinguir acciones, estado y navegación por posición y peso. Aprobar si cada panel tiene un siguiente paso reconocible. |
| 2 | **Acción principal al alcance en móvil** | Fijar Buscar rival, Crear sala o Entrenar al borde inferior con margen para áreas seguras, y permitir acceso directo al formulario. Aprobar con el botón visible en horizontal a 844 × 390 y en teléfonos de referencia. |
| 3 | **Preparación rápida con la última configuración** | Entrar con el último personaje y arma, con edición opcional en un panel breve. Mantener el resumen visible antes de confirmar. Medir clics, tiempo hasta la cola y errores de selección en el primer uso. |
| 4 | **Navegación y accesibilidad unificadas** | Separar teclado/mouse de táctil en Ajustes, mejorar foco, contraste, orden de tabulación y objetivos de toque. Recordar la posición al volver de un subpanel. Completar los flujos principales con teclado y con una mano en móvil. |
| 5 | **Sala y carga legibles por jugador** | Mostrar nombre, arma y estado de ambos. Distinguir descarga, preparación y espera del rival. Probar si el jugador entiende qué ocurre y recupera el flujo cuando la descarga de uno falla. |
| 6 | **Primer minuto guiado** | Ofrecer un ejercicio corto de mirar, disparar, recargar y volver a cobertura usando los controles activos. Guardar el progreso. Medir cuánto tarda un jugador nuevo en completar su primer intercambio. |
| 7 | **Academia con mediciones comparables** | Añadir una prueba de referencia con las mismas dianas y guardar un historial por arma y tipo de control. Mostrar tendencia de precisión, reacción y centrado. Comprobar que varios intentos entre sesiones se comparan sobre el mismo ejercicio. |
| 8 | **Ejercicios tácticos por habilidad** | Añadir blancos con penalización por disparar en movimiento, salidas laterales desde cobertura y ráfagas por arma. Medir precisión tras detenerse, exposición y recuperación de la mira. Mostrar un objetivo por ejercicio. |
| 9 | **Bot de entrenamiento con escenarios** | Reutilizar su respuesta, percepción y rutas para ensayar esquinas, defensa de posición y retirada. Definir situaciones repetibles con niveles distintos de reacción y precisión. Verificar que el jugador pueda repetir el mismo reto y comparar el tiempo bajo presión. |
| 10 | **Informe inmediato y accionable** | Mostrar marcador, precisión y un factor decisivo a primera vista. Ampliar la línea temporal con daño recibido y eventos de intercambio. Conservar Revancha y Practicar este ejercicio accesibles. Contrastar el informe con el registro del servidor. |
| 11 | **Medir el ritmo por mapa y lado** | Registrar tiempo al primer daño, rondas sin contacto y rutas de encuentro. Usar esos datos para probar variantes privadas de aparición y desempate. Aceptar cambios si reducen esperas y mantienen resultados equilibrados entre lados. |
| 12 | **Señales visuales para leer las arenas** | Usar materiales y referencias de color para distinguir cruces, coberturas, aleros y entradas desde la perspectiva de combate. Capturar puntos equivalentes en ambos lados y pedir a jugadores que reconozcan cada ruta. |
| 13 | **Personajes y prendas en todo el ciclo** | Revisar apoyos de pie y manos al caminar, correr, girar, agacharse y recargar. Validar desde frente y perfil que las cicatrices de Vega sigan legibles y el pañuelo de Risco cubra nariz y boca. Mantener las zonas de impacto compartidas. |
| 14 | **Un pase de consistencia para las cuatro armas** | Comparar alineación de miras, oclusión de pantalla, transiciones de recarga, avisos de munición y lectura del cambio a cuchillo en PC y táctil. Aprobar cada arma con una prueba corta de disparo, precisión y recarga. |
| 15 | **HUD de combate más despejado** | Ordenar salud, munición, marcador y recarga en áreas estables. Comprimir los avisos de red y mover controles táctiles fuera de la mira y de los valores críticos. Validar que se pueda leer munición mientras se mantiene presionado Disparar. |
| 16 | **Audio comprobado por superficie y altura** | Crear una secuencia reproducible detrás de muros, bajo aleros y en entrepisos. Ajustar niveles independientes de radio y efectos. Hacer una prueba de escucha con auriculares para localizar lado, distancia aproximada y superficie. |
| 17 | **Rendimiento medido en cada perfil gráfico** | Registrar tiempo por cuadro, memoria, tamaño descargado y tiempo hasta el primer control en mínima, media y completa. Medir caché fría y caliente. Ajustar primero resolución, sombras, reflejos y texturas antes de tocar siluetas. |
| 18 | **Red competitiva más consistente** | Simular latencia, fluctuación y pérdida. Medir confirmaciones, reconexión y desviación del rival. Revisar qué campos de estado necesita cada cliente y publicar un resumen de resultados por escenario sin datos de las cuentas. |
| 19 | **Camino verificable hacia ligas** | Usar el rango y la copa existente para crear una clasificación de temporada por arma y control, con horarios, confirmación de presencia y reglas de ausencia. Probar un ciclo de copa con personas y comprobar que el cuadro sigue funcionando ante un abandono. |
| 20 | **Preparar una beta recuperable** | Añadir métricas de errores, cola, primera partida y revancha. Ejecutar pruebas de carga sostenida, documentar recuperación de versión y revisar persistencia y conciliación de la billetera de prueba por separado. |

**Orden prioritario para trabajar.** Primero 1, 2 y 5, porque se ven en cada sesión y reducen fricción. Después 7, 8 y 10, para conectar el entrenamiento con el duelo. En paralelo, preparar 17 y 18 para que las mediciones en móvil y red guíen el resto. Los cambios visuales se pueden revisar en el mismo mapa y con la misma arma para comparar resultados.

## Cinco diseños para comparar

Las cinco imágenes muestran el mismo panel de preparación con la misma arma, la misma información y arte del proyecto. Las arenas se pueden previsualizar en el comparador. El botón principal muestra una confirmación de ejemplo dentro de la maqueta.

| Opción | Tipografía | Dirección visual | Imagen |
|---|---|---|---|
| **1 · Ámbar** | **Bahnschrift** | Sala de operaciones industrial. Imagen a la izquierda, equipo a la derecha, controles rectos y ámbar. | [Abrir PNG](../diseno/paneles/1-ambar.png) |
| **2 · Hielo** | **Segoe UI** | Interfaz azul de líneas limpias. Panorama ancho, controles separados por función y texto fácil de escanear. | [Abrir PNG](../diseno/paneles/2-hielo.png) |
| **3 · Expediente** | **Georgia** | Informe de misión en papel. Fotografía de archivo, grandes titulares serif y tinta roja para la acción. | [Abrir PNG](../diseno/paneles/3-expediente.png) |
| **4 · Frecuencia** | **Consolas** | Consola de radio táctica. Retícula de fondo, pantalla de campo y formularios monoespaciados en verde. | [Abrir PNG](../diseno/paneles/4-frecuencia.png) |
| **5 · Arena** | **Arial Black y Trebuchet MS** | Torneo y transmisión. Titular pesado, coral, composición panorámica y franja inferior de equipo. | [Abrir PNG](../diseno/paneles/5-arena.png) |

Me inclino por **2 · Hielo** para extenderlo a salas, Academia y resultados. Mantiene el título, la configuración y el botón principal en zonas fáciles de reconocer. **1 · Ámbar** encaja si la prioridad visual es el carácter industrial de Patio Sur.

[Abrir comparador interactivo](../diseno/paneles/index.html)

## Rastros de implementación

- Paneles, estados de interfaz y acciones actuales. [HTML](../../client/index.html) · [Menú y carga](../../client/src/main.js) · [Controles táctiles](../../client/src/entrada/tactil.js)
- Medición de Academia y retroceso, perfiles gráficos y audio. [Academia](../../client/src/academia.js) · [Minijuegos](../../shared/minijuegos.js) · [Gráficos](../../client/src/calidades.js) · [Audio](../../client/src/audio.js)
- Duelo, cola, torneo y persistencia de prueba. [Reglas de duelo](../../shared/duelo.js) · [Emparejamiento](../../shared/emparejamiento.js) · [Torneo](../../server/torneos.js) · [Almacén](../../server/almacen.js)
