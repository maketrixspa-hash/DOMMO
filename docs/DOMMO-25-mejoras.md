# DOMMO · Pruebas de calidad y jugabilidad

La opción **Automática** conserva el detalle cercano y ajusta la resolución cuando el rendimiento cae. Seleccionar **Lite** manualmente prioriza la fluidez y reduce la nitidez. Los topes de FPS son límites de presentación. La simulación conserva su ritmo.

| Área | Qué comprobar |
| --- | --- |
| 1. Visibilidad | El motor descarta sectores fuera de cámara y evalúa la oclusión de personajes e interiores ante un mismo obstáculo opaco. Las ventanas permanecen abiertas. |
| 2. Distancia | Alejarse de un personaje y de las casas. Cambian los triángulos de los personajes y el detalle de interiores y telas. |
| 3. Carga | Los barrios internacionales cargan primero colores y cielo. El relieve se incorpora en segundo plano. |
| 4. Memoria | Salir al menú y abrir otro mapa. El juego libera geometrías, texturas, esqueletos y recursos de posprocesado del contexto anterior. |
| 5. Perfiles | Lite tiene un límite de 24 FPS y Ahorro de 30. Automática usa Ahorro si el navegador informa 4 GB o menos. Ultra prioriza el detalle. |
| 6. Medidor | Activar el contador de Gráficos. En línea también debe indicar latencia y variación en milisegundos. |
| 7–9. Movimiento | Observar el pecho en reposo, la anticipación de la cabeza al girar y los ciclos direccionales de carrera. |
| 10–12. Contacto | Ver los pies en las escaleras de ITALY, la dirección de caída junto a muros y los gestos de tensión al recibir daño. Las caídas son animaciones adaptadas al entorno. |
| 13. Fatiga | Correr varios segundos y parar para escuchar cómo se recupera la respiración. |
| 14–16. Entorno | Con lluvia hay charcos y pavimento húmedo. Valpo y los cuatro barrios internacionales tienen telas y muebles decorativos. Los corredores deben seguir libres. |
| 17. Cristales | Probar en Mall, Calle Volcada o Muelle de Vidrio. Los cristales destructibles existentes producen fragmentos y sonido. |
| 18–19. Iluminación y aire | Revisar la luz cálida de los interiores de noche. Las hojas y papeles se mueven con el viento. El polvo ambiental requiere efectos activos. |
| 20–22. Sonido | Comparar el eco en exteriores, casas y pasajes, los pasos por superficie y el ambiente sintetizado de cada mapa. |
| 23. Temporadas | En Progreso se muestran las insignias exclusivas de rango obtenidas en el sistema existente, con la temporada correspondiente. |
| 24. Historial 3D | Completar una práctica o duelo. Abrir la repetición desde el resultado o la sección de gráficos. Se guardan los últimos cinco duelos de ese navegador y origen. El visor reconstruye poses y cambios del mapa en tres vistas. No reproduce una grabación exacta de efectos ni de audio. |
| 25. Revancha | En partidas en línea fuera de torneos, cada jugador puede votar por otro mapa al aceptar. Mayoría absoluta para cambiar, empate para repetir. El servidor conserva los puestos y espera la carga del nuevo mapa. |

## Validación pendiente en dispositivos

Probar cada perfil en el equipo físico de 4 GB y en teléfonos con WebGL 2. Comparar la misma vista durante una partida larga, con el medidor activo y sin otras aplicaciones pesadas. La memoria estimada de las texturas de una escena representa solo una parte del consumo del navegador.

