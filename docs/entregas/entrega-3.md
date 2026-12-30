# DOMMO · Entrega 3 (y etapa 5): cuentas, rangos, billetera de prueba, Central Invernal y minijuegos


## Actualización jugable 2030 · 12 de diciembre de 2026

Al cerrar cada entrega, actualizar aquí los cambios, las pruebas, los enlaces vigentes y la validación pendiente. La matriz de las 16 entregas vive en la [hoja de ruta](auditoria-domo-2027.md).

### Calibración de 10 partidas · 30 de diciembre de 2026

Publicado el 30 de diciembre de 2026 (`eff286a`) en GitHub, Vercel y el servidor del PC, reiniciado sin nadie jugando, con la misma dirección y las cuentas intactas. Los dos sitios y el servidor ya usan 10 partidas. Desde el sitio publicado empezó una sala privada entre PC y celular simulado, sin errores. No se jugó un duelo competitivo ahí, para no mover puntajes reales. Falta probarlo en teléfonos reales.

- **Regla.** Las primeras 10 partidas competitivas deciden en qué rango queda el jugador; antes eran 5 (`HABILIDAD.partidasCalibracion`). En ellas el puntaje se mueve el doble. También son 10 al empezar cada temporada, y sin completarlas no hay insignia de temporada.
- **Aviso al terminar.** Mientras calibra, el final del duelo competitivo muestra "Partida 4 de 10" con una barra. En la décima dice "Tu rango es…".
- **Textos.** Registro, perfil, pase y panel competitivo leen el número desde la regla, para que no queden desactualizados.
- **Cuentas existentes.** Quien tenía entre 5 y 9 partidas vuelve a calibrar hasta completar 10 y conserva su puntaje.
- **Comprobado.** 323 pruebas. Dos duelos competitivos locales con cuentas de prueba: con 3 partidas muestra "Partida 4 de 10" y con 9, "Tu rango es Oro". Perfil en 390×844 y 844×390, sin desbordes. No se probó en teléfonos reales.

### Ocho rangos con cinco medallas · 29 de diciembre de 2026

Publicado el 30 de diciembre de 2026 (`53e6bc4`) en GitHub, Vercel y el servidor del PC, reiniciado sin nadie jugando y con la misma dirección. Las cuentas quedaron intactas y los 49 dibujos de los dos sitios son idénticos a los del repositorio. Desde el sitio publicado empezó una sala privada entre PC y celular simulado, sin errores. No se jugó un duelo competitivo en el sitio publicado, para no mover puntajes reales. Falta probarlo en teléfonos reales.

- **Rangos.** Cobre, Plata, Oro, Diamante, Maestro, Élite, Titán y Leyenda. Reemplazan a Bronce, Plata, Oro y Élite (`shared/habilidad.js`).
- **Medallas.** Cada rango tiene cinco. Se gana una cada 15 puntos y la quinta sube al rango siguiente; al perder puntos también se pierden. Entre rivales parejos, una victoria da unos 12 puntos. Plata empieza en 950, Oro en 1025, Diamante en 1100, Maestro en 1175, Élite en 1250, Titán en 1325 y Leyenda en 1400.
- **Cuentas existentes.** Conservan su puntaje; el rango y las medallas se calculan de él, sin tocar los datos. Siguen las cinco partidas de calibración, y al cambiar de temporada el puntaje se acerca a 1000 como antes.
- **Búsqueda de rival.** Los rangos son más angostos (75 puntos en vez de 150). Los primeros 30 segundos se busca en el mismo rango o a 50 puntos o menos; después se amplía igual que antes.
- **Dibujos propios.** Ocho emblemas y 40 medallas en SVG (`tools/dibujarInsignias.js`), sin créditos ni fotos.
- **Dónde se ven.** Perfil: las cinco medallas con su puntaje y los ocho rangos, que se pueden tocar para ver sus medallas. Portada y panel competitivo: medallas ganadas y puntos que faltan. Final del duelo competitivo: aviso de medalla ganada o perdida y de subida o bajada de rango. En el perfil, las insignias de temporada, copas y retos ahora se titulan "Placas" para no confundirlas.
- **Comprobado.** 323 pruebas. Perfil en 1280×720, 390×844 y 844×390, sin desbordes ni imágenes rotas. Duelo competitivo local entre dos cuentas de prueba: de 1014 a 1026 puntos, "¡Subiste a Oro!". La bajada de rango se revisó con un aviso simulado. No se probó en teléfonos reales.

### Brazo izquierdo sin corte y armas nuevas · 29 de diciembre de 2026

Publicado el 29 de diciembre de 2026 (`fc98ecd`) en GitHub, Vercel y el servidor del PC, sin reiniciarlo y con la misma dirección. Los 25 iconos y texturas del sitio son idénticos a los del repositorio. Desde el sitio publicado empezó una sala privada con escopeta entre PC y celular simulado, sin errores. Falta probarlo en teléfonos reales.

- **Brazo cortado.** Con la AK-47, el francotirador y la escopeta se veía el final del brazo izquierdo en el aire. Ahora cada arma tiene su propia dirección de codo y el brazo sigue más allá de él (`render/brazos.js`). El puño del guante es redondeado: antes se veía como una tapa plana con la pistola y atravesaba la culata de la AK-47 y la escopeta (`render/manos.js`).
- **Subfusil y escopeta.** Eran cajas armadas en código; ahora son modelos de Blender (`tools/blender/armas.py`). El subfusil es color arena con mira redonda. La escopeta es de corredera, de nogal, con cartuchos al costado, y su culata baja ya no tapa la vista al apuntar.
- **AK-47, pistola y francotirador.** Más piezas: remaches y respiros en la AK-47; corredera con planos, extractor y paneles antideslizantes en la pistola; bípode plegado y carrillera regulable en el francotirador. La palanca del cerrojo es una pieza propia del modelo.
- **Texturas propias.** Calculadas en Blender (`tools/blender/pintar_armas.py`), sin fotos ni créditos: veta de madera, desgaste en los cantos, rayas finas, grano del polímero y sombra en los rincones. Color, relieve y rugosidad/metal; en calidad de ahorro se baja solo el color. Diseños genéricos, sin marcas.
- **Peso.** Cada arma suma entre 0,6 y 1,2 MB en PC y entre 0,2 y 0,75 MB en ahorro; se baja solo la que se usa. Entre 5.000 y 20.000 triángulos por arma.
- **Iconos del menú** de esas cinco armas rehechos con el modelo nuevo (`tools/blender/iconos_armas.py`).
- **Para rehacerlas:** `pintar_armas.py`, luego `iconos_armas.py` y al final `node tools/armas-web.js <carpeta>`, que copia los modelos y pasa las texturas a webp.
- **Comprobado.** 322 pruebas (nueva: `tests/armasModelos.test.js`). Final del brazo revisado con las seis armas en cinco proporciones de pantalla y en todas las posturas: 65.400 puntos por arma, ninguno a la vista. Fotos en primera persona, recarga, mira y cerrojo; en tercera persona, recarga y arma en el suelo; y en calidad de ahorro, sin errores. No se probó en teléfonos reales.

### Mejor de 7, búsqueda por tiempo, caída natural, balas que atraviesan muros y M4A1 nuevo · 29 de diciembre de 2026

Publicado el 29 de diciembre de 2026 (`a482ce7`) en GitHub, Vercel y el servidor del PC, reiniciado sin nadie jugando y con la misma dirección. Desde el sitio publicado empezó una sala privada entre PC y celular simulado, sin errores. Falta probarlo en teléfonos reales.

- **Búsqueda de rival.** Ya no dice cuántos rivales hay. Muestra una cuenta regresiva: 30 segundos con alguien del mismo rango, luego rangos cercanos hasta los 50 y después cualquiera (`shared/emparejamiento.js`).
- **Pegón al verse por primera vez.** La tarjeta gráfica preparaba la sombra del rival recién al verlo: 116 ms de congelamiento. Ahora se prepara en la carga, igual que la linterna ajena de noche y los personajes del 2 vs 2. Medido después en el PC: ningún cuadro pasa de 17,1 ms en Torre de Agua. No se probó en el equipo donde ocurría ni en un teléfono real.
- **Al mejor de 7.** Gana quien llega a 4 rondas (`DUELO.rondasParaGanar`), en línea y en práctica.
- **Caída al morir.** El cuerpo cae con física propia (`render/desplome.js`) según la dirección de la bala, la zona y la fuerza del arma; suelta el arma y queda en el suelo sin atravesar muros. Al revivir vuelve a la postura inicial sin restos de la caída.
- **Francotirador.** Atraviesa madera y murallas de hasta 0,8 m de grosor, hasta tres capas por disparo, con agujero de salida. Cada muralla quita 40 % del daño y cada madera 15 %. Rocas, contenedores, lomas y coberturas macizas sí lo detienen (`ARMAS.sniper.perfora`).
- **Plata por eliminar.** +$10 por enemigo, con aviso y el mismo tope de $60. Los avisos bajaron un poco: el interruptor del micrófono los tapaba.
- **M4A1.** Modelo rehecho (`tools/blender/fusil.py`) con mira redonda de punto rojo. Los costados llevan una foto hecha con Nano Banana 3 de Google, por la cuenta de ElevenLabs, a partir de una imagen de nuestro propio modelo: 1.417 créditos. También cambió su ícono.
- **Comprobado.** 317 pruebas (nueva: `tests/desplome.test.js`, que deja caer cuerpos en los 17 mapas). Partida en línea local entre PC y celular simulado: premio, caída vista por ambos y cámara de muerte, sin errores. Búsqueda en 1280×720 y 390×844. Disparo a un muro de 22 cm, con agujero en las dos caras.
- **Qué falta para terminar el juego y salir en Steam:** lista ordenada en `lo-que-falta.md`, guardada solo en el PC del dueño (nombra puntos débiles y este repositorio es público).

### Fotos de los mapas mejoradas con IA · 29 de diciembre de 2026

Publicado junto con "Mapas en guerra" (`52687fd`). Las 17 fotos del sitio son idénticas a las del repositorio.

- **Qué cambió.** Las 17 fotos de `client/public/portada/` (fondo de carga y miniatura al escoger mapa) son ahora capturas del juego mejoradas con Nano Banana 3, un modelo de Google, desde la cuenta de ElevenLabs del dueño. Gemini está restringido en su cuenta de Google. El dueño autorizó subir esas 17 capturas; no se subió nada más.
- **Instrucción.** Cambiar solo los materiales y la luz, y conservar cámara, colores y cada objeto en su lugar, sin personas, armas ni textos nuevos. Se comparó cada foto con su original.
- **Son más realistas que el mapa jugado.** Diferencias: en Costa Larga los moáis tienen cara más definida; en Patio Ferroviario falta un techo café del fondo; en DUBAI un edificio de la izquierda aparece en ruinas; en la Central no hay nieve bajo techo; en el Mall hay vitrinas quebradas y un rayado chico de más.
- **Costo.** 504 créditos por foto: 8.568 en total, sin repeticiones. Peso: 1,85 MB las 17 (antes 1,56 MB).
- **Al repetir una foto.** `tools/fotos-mapas.js` saca la captura sin mejorar y reemplaza la publicada. Por eso ahora exige nombrar el mapa.
- **Comprobado** en PC (1280×720) y tamaño celular (844×390): selector de Entrenar y pantalla de carga, sin errores. No se probó en un teléfono real.

### Mapas en guerra, Egipto y trincheras · 29 de diciembre de 2026

Publicado en GitHub (`52687fd`) y Vercel (`dpl_D2T7vkfdWqnyDsaknR1PfZrXSCXx`), con el servidor del PC reiniciado sin nadie jugando y la misma dirección del túnel. En el sitio publicado, dos invitados (PC y celular simulado) jugaron en Egipto: uno bajó a la trinchera (1,1 m) y el otro lo vio a la misma altura. Calle Volcada y Mall abren en práctica. Sin errores.

- **Calle Volcada rehecha.** Los autos de cajas se cambiaron por modelos con carrocería, ruedas, vidrios rotos, óxido y pintura quemada (sedán y camioneta: de pie, de lado y volcados). La cuadra quedó bombardeada: fachadas rotas, vitrinas tapiadas, murales quemados, paradero roto, sacos, erizos antitanque y edificios en ruinas alrededor.
- **Rapa Nui con trincheras.** Dos trincheras iguales por bando, de 1,1 m: de pie se dispara por encima, agachado no lo ven a ras de suelo. Tienen rampas, parapeto de sacos y piso de tablas; también se sale de un salto. La física, las balas, las granadas, los rivales de práctica y los cuerpos usan el mismo suelo hundido (`shared/trincheras.js`, `shared/terreno.js`).
- **Mapa nuevo: Egipto · Templo del Desierto** (`egipto`, en `shared/mapas/arenas.js`). Obelisco al centro, esfinges, sala de columnas, capilla que se cruza por dentro, tanques, trincheras y, afuera, pirámides, pilonos, dunas y palmeras. Tres rutas de largo parejo entre bandos; sirve para 2 vs 2. Ya son 17 mapas contando los barrios. "Gharb Soheil" (`el_cairo`) sigue siendo otro mapa.
- **Todos los mapas en guerra.** Sacos y autos quemados que cubren (`shared/mapas/guerra.js`, iguales para ambos bandos), y adornos que no estorban: humo, fuego, hoyos en los muros, impactos, hollín, alambre de púas, ruinas y tanques fuera del área de juego (`client/src/render/guerra.js`).
- **Trincheras en los mapas naturales.** Además de Rapa Nui y Egipto, ahora las tienen Torres del Paine, Valle del Glaciar, Costa Larga y la Central Invernal. Mismas reglas: 1,1 m, rampas, parapeto de sacos e iguales para los dos bandos.
- **Murallas reventadas por bombas.** 74 trozos de muralla repartidos en los 17 mapas, de 2 a 6 en cada uno (`shared/mapas/muralla.js`, tabla `MURALLAS` en `shared/mapas/guerra.js`). Hay tres formas: brecha que se cruza, boquete por el que se ve y se dispara, y derrumbe a medias. Cubren de verdad: el muro para balas y el hueco las deja pasar. En Sidney solo cupo un par.
- **Impactos de bomba en los muros que siguen en pie.** 155 en total, con ladrillo a la vista, hollín, esquirlas y escombros al pie (`crateres` en `client/src/render/guerra.js`). Son dibujo: no se atraviesan. Los cuatro mapas naturales sin muros altos no los llevan. En Egipto los bloques son de piedra.
- **Puntos de paso.** Se movieron hasta un metro en Torres del Paine, Valle del Glaciar y Costa Larga para que las rutas sigan parejas.
- **Modelos propios.** `tools/blender/guerra.py` y `tools/modelos-guerra.js` los crean con código. No se usó Gemini: su página pide iniciar sesión.
- **Carga más rápida en todos los mapas.** Al cargar se dibujaban varias veces las mismas texturas y se preparaban millones de números que nadie usaba (`materiales.js`). El dibujo es el mismo. Rapa Nui, la primera vez en el PC de desarrollo: de 24 a 12 segundos.
- **Fotos.** Se repitieron las de los 17 mapas, ya con murallas y trincheras. Sidney y Rapa Nui cambiaron de ángulo.
- **Medido** en el PC de desarrollo (1920×1080, Media, 60 Hz): Egipto, Rapa Nui, Torres del Paine, Valle del Glaciar y Central Invernal 60 FPS, ITALY 58, Mall 57 y Calle Volcada 54 (antes de estos cambios, 58). La Central baja a unos 50 en los primeros segundos y después se estabiliza. El juego ajusta solo la resolución para sostenerlo: en esa primera medición la Central quedó en 0,72 (publicada: 0,85).
- **Comprobado.** 313 pruebas (nueva: `tests/guerra.test.js`, que cruza cada brecha y mira por cada boquete). Partidas en línea entre PC y celular simulado en Egipto, Rapa Nui, Torres del Paine, Valle del Glaciar y Central Invernal. Trincheras en calidad Media, Ahorro y Lite, y de noche en Costa Larga. Sin errores. No se probó en un teléfono real.

### Fotos nuevas de los mapas al cargar y al escoger · 28 de diciembre de 2026

Publicado en `52687fd`, ya con las fotos mejoradas que las reemplazaron.

- **Qué cambió.** Once fotos de `client/public/portada/` mostraban los mapas de antes de las superficies y los cielos nuevos y de las lomas: Patio Ferroviario, Central Invernal, Torres del Paine, Rapa Nui, Calle Volcada, Mall, Entre Dos Casas, Torre de Agua, Muelle de Vidrio, Valle del Glaciar y Costa Larga. Ahora son capturas del juego actual en Ultra, a 1280×720. Los cinco barrios (Valpo, ITALY, DUBAI, Gharb Soheil y Kirribilli) no cambiaron de aspecto y conservan la suya.
- **Dónde se ven.** La misma foto es el fondo de la pantalla de carga y la miniatura al escoger mapa, en Entrenar y en la sala privada.
- **Tarjetas de Entrenar.** Un velo oscuro tapaba casi toda la foto. Ahora se ve arriba y el texto queda abajo (`guerra.css`); las tarjetas son un poco más grandes.
- **Herramienta.** `node tools/fotos-mapas.js <mapa>` repite la foto desde la misma pose cuando un mapa cambie. Calle Volcada se fotografía sin el evento de Año Nuevo.
- **Comprobado** en PC (1280×720) y celular (844×390): selector, sala privada y pantalla de carga, sin errores. 305 pruebas.

### Juego más fluido, hasta 120 FPS · 28 de diciembre de 2026

Publicado en GitHub (`d224eab`) y Vercel (`dpl_AocFGyC4DVPMmc2ZGDtBPXzvhLvW`), sin reiniciar el servidor del PC (solo cambia el cliente). En el sitio publicado, una práctica en Torres del Paine (Media, 960×540) pasó por disparo, sangre, humo, cegadora, cuchillo, mira y muerte: ya comenzada la partida, el peor cuadro fue de 52 ms, en la muerte. Sin errores.

- **Límite de la pantalla.** El juego dibuja hasta 120 cuadros por segundo, pero se ven los que muestra la pantalla: en una de 60 Hz, 60. El PC de desarrollo solo admite 48 y 60 Hz. El contador de FPS ahora dice también los Hz de la pantalla.
- **Clips.** El juego grababa la pantalla completa todo el tiempo con VP9, que comprime el procesador. Ahora graba una copia de hasta 540 líneas y prefiere H.264, que suele tener chip propio (`clip.js`).
- **Luces apagadas.** three.js calculaba en cada punto las luces del fogonazo y las granadas aunque estuvieran apagadas. Ahora se saltan; la imagen es la misma (`render/luces.js`).
- **Sombras.** Se rehacen a lo más 40 veces por segundo; de noche, en cada cuadro, por la linterna.
- **Resolución automática (nueva opción por defecto).** Parte al 100 % y baja a 85, 72 o 60 % solo si el equipo no alcanza los cuadros de la pantalla. Si bajar no sirve, devuelve la nitidez. Reemplaza la regla anterior de no tocar la resolución; quien la eligió a mano la conserva. No actúa en Lite ni Ahorro, que siguen en 24 y 30 FPS.
- **Rival de práctica.** Avanzaba a 60 pasos por segundo sin puntos intermedios; ahora se dibuja entre un paso y otro.
- **Congelamientos de la primera vez.** La tarjeta gráfica preparaba cada efecto al verlo por primera vez: el primer disparo congelaba 140 a 225 ms y la primera muerte unos 860 a 890 ms. Ahora todo se prepara en la carga (`prepararEfectos` en `juego.js`) y no queda ningún cuadro de más de 30 ms en esa prueba. A cambio, la carga sube entre 1 y 2 segundos, y entre 1 y 5 la primera vez. Al publicar, con el PC más lento que en la medición inicial, Torres del Paine en Media tardó 18,7 → 23,4 s la primera vez y 10,9 → 12,5 s las siguientes; hubo una carga aislada de 32 s. Acortar la carga queda pendiente.
- **Medido** en el PC de desarrollo (Iris Xe, 1920×1080, calidad Media, pantalla de 60 Hz simulada): Patio Ferroviario de 28 a 59 FPS y Torres del Paine de 46 a 54, con la escala en 72 y 85 %. Sin el techo de la pantalla: Patio 26 → 49 a 53 y Torres 44 → 70 a 83; este equipo no llega a 120 en Media.
- **Comprobado.** 305 pruebas (nueva: `tests/fluidez.test.js`), clip de video, Ultra de noche con linterna y partidas en línea en Costa Larga y Rapa Nui, sin errores.

### Montañas nítidas con la mira del francotirador · 28 de diciembre de 2026

Publicado junto con la mejora de fluidez (`d224eab`), sin reiniciar el servidor del PC. Las cuatro imágenes nuevas del sitio son idénticas a las del repositorio.

- **Causa.** La foto del horizonte reparte 1.536 puntos en media vuelta y la mira la agranda unas 7 veces.
- **Arreglo.** La franja donde están los cerros usa ahora una versión 4 veces más grande (6.144 puntos; 4.096 en la calidad liviana). El detalle fino se saca de la misma foto con `tools/horizonte-nitido.js`, en el equipo y sin servicios externos: busca trozos parecidos de roca, nieve o pasto y copia su textura. Reducida, sigue siendo la misma imagen.
- **Dónde.** Todos los mapas con esos cielos (`cielo_paine`, `cielo_rapanui`). Los barrios y el puerto usan cielos solo con nubes y no cambian. Con neblina o lluvia el velo sigue tapando los cerros.
- **Descarga.** 555 KB y 115 KB más según el cielo (219 KB y 46 KB en la liviana). Mientras llega, se ve la foto de siempre.
- **Comprobado** por la mira en Torres del Paine, Valle del Glaciar, Rapa Nui y Central Invernal, también en calidad liviana, de noche y con neblina, sin errores. 294 pruebas (nueva: `tests/horizonteNitido.test.js`).

### Nadie enterrado en las lomas · 28 de diciembre de 2026

Publicado en GitHub (`427d5a8`) y Vercel (`dpl_4gzoZDa2uVFQpu44wzPQFW1pR7jw`), con el servidor del PC reiniciado y `VITE_SERVIDOR` en la dirección nueva del túnel (`ireland-served-wind-assembly.trycloudflare.com`; la anterior se perdió al cerrarse la aplicación). En el sitio publicado: el rival recorrió Torres del Paine y Valle del Glaciar sin hundirse, y una partida en línea en Rapa Nui funcionó sin errores.

- **Rival de práctica.** Caminaba en línea recta entre puntos lejanos de su ruta y atravesaba las lomas: se hundía hasta 1,7 m o flotaba hasta 1,1 m. Ahora pisa el suelo en cada paso (`seguirSuelo`, `shared/fisica.js`). En línea la altura ya era correcta.
- **Pies.** En lomas de más de 0,37 m los pies se dibujaban hasta 0,36 m bajo el suelo, también en línea (`alturaApoyo`).
- **Cuerpo tendido, deslizándose o caído.** Toma la inclinación de la ladera en vez de quedar horizontal (`apoyarLadera`, `personaje.js`). Las zonas de impacto del jugador tendido siguen la misma ladera, en cliente y servidor.
- **Comprobado** con 293 pruebas (`tests/apoyoSuelo.test.js` recorre las rutas del rival en los 16 mapas), fotos y medidas de cada postura en laderas de 24° (queda bajo el suelo a lo más 7 cm del borde de una bota o de un brazo), unos 200 m de recorrido del rival en cada uno de los cuatro mapas con lomas (0 cm hundido) y una partida en línea en Rapa Nui.

### Mapas con superficies y cielos de Gemini, terreno con lomas y voz real de headshot · 28 de diciembre de 2026

Publicado (`f7c67ed`) en Vercel (dommo-three.vercel.app), con el servidor del PC reiniciado porque el relieve cambia la física que comparten cliente y servidor. En el sitio publicado se jugó una partida entre dos invitados en Valle del Glaciar: uno corrió por las lomas (hasta 1,76 m) y el otro lo vio a la altura correcta (diferencia máxima 4 mm), sin errores.

- **Superficies y cielos.** Ocho superficies (granito, pasto, madera, hormigón, bloques, tierra, nieve y estuco) y dos panorámicas (Torres del Paine y Rapa Nui) creadas en Gemini con la cuenta del dueño, solo con descripciones escritas. `tools/superficies-mapas.js` les quita la costura y saca su relieve. Se usan en los once mapas básicos (el mall solo cambia sus muros) junto con el asfalto y el ladrillo de Poly Haven que ya estaban. Los perfiles livianos bajan una versión de 512 puntos. Mientras la foto carga, o si falla, se ve el dibujo anterior (`client/src/render/fotos.js`).
- **Cielos.** La panorámica se tiñe al atardecer y de noche, y con lluvia o neblina se cubre con un velo. Se refleja a cada lado para que los dos bandos vean lo mismo.
- **Terreno con lomas** en Torres del Paine, Rapa Nui, Valle del Glaciar y Costa Larga: de 1,1 a 1,8 m de alto (`shared/terreno.js`). Se corre por encima sin frenar, tapan la vista, paran balas y las granadas ruedan por ellas. Es igual para los dos bandos y queda plano junto a rocas, muros y bases, así que las coberturas miden lo mismo y no se puede saltar el borde.
- **Detalles.** Rocas redondeadas con grietas, matas de pasto de hojas finas, piedras sueltas y árboles con copa irregular.
- **Error corregido.** En el Muelle de Vidrio las dos vitrinas laterales se dibujaban como cajas de 5×5 m que no chocaban; ahora se ve solo el marco del vidrio.
- **Voz.** `voz-headshot.wav` es ahora una voz grave real (KeenanAXQuinn, Freesound 608804, CC0) en lugar de la generada.
- **Comprobado** con 291 pruebas (seis nuevas en `tests/terreno.test.js`) y navegadores reales: fotos de los once mapas (diez de día y Calle Volcada de noche) y muestras al atardecer, de noche, con neblina, lluvia y tamaño de celular; tres partidas en línea entre PC y tamaño de celular corriendo por las lomas, donde el rival se ve a la altura correcta (diferencia máxima 12 mm).
- **Costo** en el PC de prueba (Intel Iris Xe, 960×540): Torres del Paine pasa de 3,3 a 4,5 ms por cuadro en el perfil más liviano, de 4,6 a 6,8 en ahorro, de 6,0 a 8,8 en media, y queda en unos 22 ms en completa.
- **Falta** escuchar la voz con audífonos y probar en un teléfono real.

### Linterna de noche, voz «headshot» y tope de 120 cuadros · 28 de diciembre de 2026

Publicado (`47b90a4`) en Vercel (dommo-three.vercel.app), con el servidor del PC reiniciado. En el sitio publicado se comprobó una partida de noche entre dos invitados: uno prendió y apagó la linterna y el otro lo vio.

- **Linterna.** En las partidas de noche cada jugador tiene una: F (o L) en PC y el botón «Luz» en el celular, que solo aparece de noche. Parte apagada, queda como se dejó de una ronda a otra y suena un clic. Al comenzar se avisa la tecla (`client/src/render/linterna.js`).
- **Los demás la ven.** El servidor avisa si está prendida: se ve el foco, el haz y lo que alumbra, y de frente encandila un poco. Prenderla ayuda a ver, pero delata. No atraviesa muros. También se ve en la repetición de la muerte y está conectada a la cámara del compañero. El bot la lleva prendida en cerca del 70 % de las rondas.
- **Teclas.** «Animación del rival (práctica)» pasó de F a J. Quien ya había guardado su teclado conserva la F ahí y usa la L para la linterna; todo se cambia en Configuración.
- **Voz.** Al dar en la cabeza un locutor dice «headshot» 0,12 s después del golpe, mate o no, y no se repite antes de 1,1 s (`voz-headshot.wav`, hecha a partir de `radio-headshot.wav`).
- **Tope de 120 cuadros por segundo** en las partidas (`FPS_MAX` en `calidades.js`). Los perfiles livianos conservan su tope de 24 y 30. Los menús no tienen este tope.
- **Comprobado** con 285 pruebas y navegadores reales: dos jugadores en línea de noche (uno en PC y otro en tamaño de celular) prendiendo y apagando y viéndose la luz; fotos en calidad liviana, media y completa; pantalla simulada de 234 Hz → 120,0 cuadros por segundo.
- **Costo.** De noche, en el PC de prueba (Intel Iris Xe, 960×540, calidad media), cada cuadro pasa de unos 13 a 17–20 ms, con las linternas prendidas o apagadas. En calidad mínima casi no se nota.
- **Falta** escuchar la voz con audífonos, probar en un teléfono real y ver la cámara del compañero en un 2 contra 2 de noche.

### Sonido de headshot y sin pitidos al matar · 28 de diciembre de 2026

Publicado en Vercel (dommo-three.vercel.app) y en el servidor del PC.

- **Headshot.** Darle en la cabeza al rival suena a casco, crujido y golpe (`headshot.wav`, mezcla de tres grabaciones CC0, 54 KB). Se oye al frente y no baja con la distancia; es más fuerte si el tiro mata. Llega 0,07 s después del disparo (0,13 s con el francotirador) para que el disparo no lo tape. También suena cuando te dan a ti en la cabeza. Antes, en práctica sonaba igual que un tiro al cuerpo, y en línea se perdía con la distancia.
- **Sin ruido sintético al matar.** Se quitaron los pitidos generados que sonaban al terminar la ronda y al ganar el duelo, en práctica y en línea. Con la baja quedan solo grabaciones: impacto, quejido y caída del cuerpo.
- **Vibración.** El celular vuelve a vibrar al dar en la cabeza, con un pulso más largo si mata.
- **Comprobado** con 280 pruebas y en el navegador: tiros reales al cuerpo, a la cabeza y mortales en práctica, y los mismos avisos del servidor en línea; ningún sonido generado al matar y sin saturar (pico 0,83 junto al francotirador). Falta escucharlo con audífonos.
- `radio-headshot.wav` (voz antigua) ya no se carga; el archivo sigue en el proyecto.

### Balas que pasan cerca, francotirador más potente y cerrojo · 28 de diciembre de 2026

Publicado en Vercel (dommo-three.vercel.app). Cloudflare dio de baja la dirección anterior del túnel a las 12:38 UTC del 28 de diciembre y el juego en línea quedó sin conexión, así que se abrió uno nuevo (`algorithms-hydraulic-composition-accepted.trycloudflare.com`) y se actualizó `VITE_SERVIDOR`. Mientras el túnel sea gratuito y sin cuenta, esto puede repetirse.

- **Balas cercanas.** Una bala rival que pasa a menos de 2,2 m de la cabeza silba en el oído del lado por donde pasa, más fuerte mientras más cerca. No suena si choca antes, si impacta al jugador, si disparan a menos de 4 m ni con balas de compañeros. Funciona en línea y contra el bot (`client/src/balaCerca.js`, `Audio.silbido`).
- **Disparo de francotirador.** Mezcla propia de grabaciones CC0 de rifles de cerrojo (`francotirador.wav`, fuentes en `FUENTES.txt`). Medido en el juego: unos 13 dB sobre la M4 y 11 dB sobre la AK en los primeros 0,3 s, con cola larga y sin saturar (pico 0,58). También se oye más de lejos.
- **Cerrojo.** Tras cada tiro la mano derecha levanta y corre la palanca, salta la vaina y entra la bala nueva (`client/src/cerrojo.js`, `render/arma.js`, `render/brazos.js`). Termina a los 1,04 s, antes del tiro siguiente (1,15 s): no cambia la cadencia ni el daño. El visor baja unos 0,6 s y vuelve solo si se sigue apuntando.
- **Comprobado** con pruebas automáticas, fotos de la animación y navegadores reales en práctica y en línea. Falta escucharlo con audífonos y probarlo en un teléfono.

### Mapa y arma dentro de la sala, e invitar amigos con «+» · 28 de diciembre de 2026

**Publicado el 28 de diciembre de 2026** (`06beab1`) en https://dommo-three.vercel.app, con el servidor del PC reiniciado. En línea se comprobó una sala entre dos invitados sin cuenta: crear, unirse y ver al instante el cambio de mapa y arma. La invitación entre amigos se probó en el servidor local, no en línea, porque necesita dos cuentas.

**La sala**

- El mapa y el arma se eligen adentro de la sala privada, con fotos, junto con el bando y el personaje. Los cambia quien creó la sala; los demás los ven al instante y reciben un aviso. Si esa persona se va, decide quien queda primero.
- Al cambiar el mapa o el arma, los demás vuelven a marcar «Estoy listo» y quedan al menos 12 segundos. El plazo de la sala privada es de 60 segundos; el de competitivo y torneos sigue en 30.
- En competitivo y torneos el mapa y el arma solo se muestran. Con apuesta de fichas se cambian mientras la persona está sola en la sala.
- El 2 vs 2 ofrece solo los mapas que lo admiten. Los mapas de francotirador fijan el arma y, al salir de ellos, vuelve la que estaba elegida.
- El juego recuerda el último mapa (por separado para 1 vs 1 y 2 vs 2), el arma, el personaje y el formato. Entrar a la sala de otra persona no cambia lo propio.
- Para unirse ya no hace falta tener la misma arma. Las páginas abiertas con la versión anterior siguen recibiendo el aviso de arma distinta.
- Fotos nuevas hechas con el propio juego: seis armas (`client/public/armas/`) y los siete mapas que no tenían (`client/public/portada/`).

**Amigos en la sala**

- Arriba a la derecha aparecen hasta tres amigos conectados con su foto y un «+», y un ícono de amigos que abre la lista completa. En celular vertical queda solo el ícono. Reemplaza al botón «Invitar a un amigo».
- Al tocar «+», al amigo le llega un aviso con sonido, mapa, arma y **30 segundos para aceptar**, que corren desde que el aviso le llega. Si no está conectado, la invitación lo espera 2 minutos.
- Quien invita ve la cuenta regresiva sobre la foto, una equis si no aceptó y un visto en la lista si ya entró. Al vencer vuelve el «+».
- Si el amigo está solo en su propia sala, aceptar lo cambia de sala.
- La página consulta las invitaciones cada 3 segundos (antes 5). El aviso aparece solo con el juego abierto: no llega como notificación del teléfono con la app cerrada.

**Pruebas:** pruebas automáticas nuevas de las reglas de la sala, los segundos de la invitación, el rechazo y las fotos. Recorrido con tres jugadores en Chrome (PC, celular horizontal y vertical simulados): crear, cambiar mapa y arma, invitar, rechazar, aceptar desde otra sala, vencer a los 30 segundos, empezar el duelo y volver con lo recordado. Falta probar en teléfonos reales.

### Menús de guerra, menú de amigos con sala de espera, medallas, perfiles, tabla de jugadores y recarga automática · 27 de diciembre de 2026

Pedidos del usuario: «cuando un arma queda en 0 balas que recargue automaticamente», «necesitamos saber cual es el nombre de tu amigo en el equipo, con una tabla…», «Al pasar por encima de el jugador que aparesca el nombre», «la invitacion de los amigos, agregar y todo que tenga su menu para agregar y unirse a una sala de espera en conjunto», «creemos imagenes de medallas de todos los rango en gemini», «que tengan imagenes predeterminadas de perfil» y «que los menus no sean cuadrados… mas de guerra».

- **Recarga automática:** con el cargador en 0 y balas de reserva, el arma recarga sola al terminar el disparo (`shared/jugador.js`, igual en práctica y en línea). El clic en seco suena solo si no queda reserva.
- **Tabla de jugadores:** los dos equipos con nombre, bajas, asistencias y muertes, y la fila propia marcada. En PC se mantiene `Tab` (tecla editable); en el celular hay un botón. También sale al final de cada ronda y del duelo. Una asistencia es haber herido en esa ronda al rival que mató el compañero. El conteo lo lleva el servidor.
- **Nombre al apuntar:** al pasar la mira por un jugador aparece su nombre en pequeño, verde si es amigo y naranja si es rival. No aparece a través de muros ni humo.
- **Menú de amigos** (`client/src/amigos.js`): arriba la sala de espera (crear 1 vs 1 o 2 vs 2, unirse con código, ver los puestos ocupados y libres); abajo, «Mis amigos» y «Agregar y solicitudes». «Invitar» está siempre disponible: si no hay sala, la crea y manda la invitación. Las invitaciones recibidas salen primero. Cuando la sala se completa, pasa sola a elegir bando y personaje.
- **Unirse con otra arma:** si la sala usa un arma distinta, se cambia y se entra sola; antes había que volver a tocar «Unirse».
- **Medallas:** Calibrando, Bronce, Plata, Oro y Élite (`client/public/rangos/*.svg`). Se ven en la portada, el perfil (con la escala completa), los amigos, Competitivo y el ranking por región.
- **Imágenes de perfil:** 12 para elegir en Progreso → Perfil: los 4 personajes y 8 dibujos. Quien no elige recibe siempre la misma según su alias. Se guarda en la cuenta (`POST /api/perfil/imagen`, solo acepta las de la lista). En la sala de espera se ve la imagen elegida de tus amigos; de quien no es tu amigo se ve la de su alias.
- **Menús** (`client/src/guerra.css`): esquinas cortadas, pestañas en diagonal, camuflaje, cinta de peligro, títulos condensados y colores oliva y ámbar en vez de morado y coral. En iPhone, que no tiene `corner-shape`, las esquinas se recortan con `clip-path`. La barra inferior ya no queda debajo del riel.

**Corregido tras publicar:** en la primera versión publicada, la cinta de los paneles desordenaba la pantalla de ingreso y dejaba el botón «Entrar» fuera de la vista. Se arregló y se volvió a publicar; se revisó en PC, dos tamaños de celular horizontal y uno vertical, con y sin `corner-shape`.

**Gemini:** no se pudo usar. Al abrirlo con la sesión del usuario (dos veces, la segunda después de que avisó que funcionaba), Google redirige a la página de la cuenta; la primera vez decía que el servicio está restringido desde el 25 de diciembre. Medallas, perfiles y camuflaje son dibujos propios hechos con `tools/dibujarInsignias.js`; se pueden reemplazar dejando otro archivo en el mismo lugar.

**Comprobado:** pasan las 271 pruebas. Con el juego compilado y sin errores: dos jugadores se agregaron, se invitaron sin sala previa, se vieron en la sala de espera, salieron, probaron un código malo y entraron a un 1 vs 1; una partida de tres con tabla, nombres y pantalla final; y fotos de las pantallas en PC, celular horizontal y vertical, y con las esquinas alternativas de iPhone.

**Límites:** no se probó en teléfonos reales ni con cuatro personas en 2 vs 2. Las esquinas de iPhone se revisaron en Chrome, no en Safari.

**Al publicar:** hay que subir la página y reiniciar el servidor del PC juntos; la recarga automática, la tabla y las imágenes de perfil dependen de los dos.

**Publicado** el 27 de diciembre de 2026 en https://dommo-three.vercel.app (commit `a92416c`), con el servidor del PC reiniciado en la misma dirección y sin nadie jugando.

### Sonidos reales de armas, pasos, balazos y ambientes · 27 de diciembre de 2026

Pedidos del usuario: «necesitamos sonidos reales de armas para integrar tambien, sonidos reales de pasos, de ciudades etc.», «tambien descarga sonido de cuando uno recibe un balazo» y «sonidos de pasos en tierra, casa, metro, pasto, etc».

- **Origen:** grabaciones publicadas en CC0 (uso comercial libre, sin crédito obligatorio) de The Free Firearm Sound Library, BigSoundBank y Freesound. La lista exacta está en `client/public/audio/FUENTES.txt`. La descarga la autorizó el usuario.
- **Armas:** AR-15 (familia de la M4) para la M4A1, AK-47, Walther PPQ de 9 mm para la pistola, Carl Gustav M45 de 9 mm para el subfusil, Benelli Nova de corredera para la escopeta y Tikka T3 .30-06 de cerrojo para el francotirador. Se suman recarga, corredera, cerrojo y casquillos al caer.
- **Pasos:** tierra, pasto, hormigón, madera, baldosa, andén de metro, metal, chapa, grava, nieve, vidrio y agua. Son nuevos pasto (Rapa Nui, Costa Larga, Entre Dos Casas), baldosa (Mall y casas de Italia, Dubái y Gharb Soheil) y andén (Patio Ferroviario). El Muelle de Vidrio pasa a madera, como se ve su piso.
- **Balazos:** golpe en el cuerpo y quejido grabados, golpe distinto si es en la cabeza, cuerpo que cae y silbido de la bala que pasa cerca sin dar (este último solo en línea).
- **Ambientes:** 12 fondos en bucle, uno por tipo de mapa; bajo techo se oyen apagados. Van a bajo volumen para no tapar los pasos del rival y siguen el control de efectos.
- **Peso:** `banco.mp3` (1 MB, todos los sonidos cortos) y 279 KB por ambiente; se baja solo el del mapa que se juega. Si algo no carga, queda el efecto sintetizado de antes.
- **Volumen:** cada sonido se midió en Chrome contra el que reemplaza. Los disparos quedan a menos de 3 dB de los anteriores; los pasos en tierra, pasto y baldosa se oyen algo más que antes. Las distancias a las que se oye cada cosa no cambian, salvo vidrios, puertas y humo, que conservan los agudos y se oyen hasta 42 m (antes 35 m).

**Comprobado:** pasan las 255 pruebas (5 nuevas en `tests/sonidos.test.js`). Con el juego compilado, en seis mapas de práctica y en una partida en línea con dos navegadores, cada acción tocó su grabación, el ambiente correcto cargó y se apagó al salir, sin errores.

**Límites:** los recortes se eligieron midiendo la onda, no escuchándolos; falta que el usuario los apruebe de oído. El fondo de Calle Volcada es una calle de Francia y el de Italia es una plaza de Puglia, no la costa amalfitana. Falta probar en celulares reales.

**Publicado** el 27 de diciembre de 2026 en https://dommo-three.vercel.app (commit `a92416c`), con el servidor del PC reiniciado en la misma dirección y sin nadie jugando.

### Elegir bando y personaje en la sala, y cámara del compañero al morir · 27 de diciembre de 2026

Pedido del usuario: «necesito que cuando se ingrese a una partida se cree un sala para escoger el bando y el personaje. Tambien cuando uno muere que se quede viendo la cama de el amigo vivo».

- **Sala de elección:** antes de cargar la arena se elige bando (Militares: Andes y Cóndor; Terroristas: Vega y Risco) y personaje, con retratos sacados de los modelos del juego (`client/public/personajes/`). Vale para sala privada, cola, 2 vs 2, 2 vs 1 y torneos. La práctica contra la máquina no cambia.
- **Inicio:** el duelo parte cuando todos tocan «Estoy listo» o a los 30 segundos de llenarse la sala, con lo que esté marcado. Quien toca Iniciar con tres jugadores queda listo.
- **Bando completo:** el cambio queda pedido y se hace si alguien del otro bando también toca el contrario; la otra persona ve el aviso. Cambiar de bando pide confirmar de nuevo.
- **Apuesta:** se elige después de que ambos la confirman. **Revancha:** conserva bando y personaje.
- **Servidor:** mensaje `elegir` y `Duelo.elegir()`; el servidor decide lugares y personajes válidos. Quien tenga abierta la versión anterior queda listo de inmediato y no hace esperar. En la cola solo hay elección si ambos tienen la versión nueva.
- **Cámara del compañero:** en 2 vs 2, a los 1,2 segundos de caer se ve por los ojos del compañero vivo, con sus brazos, arma, mira, salud y sonido. Al terminar la ronda sigue la repetición «Así te vio…». Sin compañero vivo queda como antes.
- **Conexión:** si la página se congela al cargar la arena, ese tiempo ya no cuenta como caída. En la primera prueba con tres navegadores esto sacó a un jugador; con el cambio no se repitió.

**Comprobado:** pasan las 250 pruebas (7 nuevas en `tests/eleccion.test.js`). Con el juego compilado y un servidor de prueba: tres navegadores en un 2 vs 1 (cambio de bando, elección, muerte, cámara del compañero, repetición y ronda siguiente) y dos en la cola (entrenar mientras se espera, intercambio de bando, duelo y revancha en otro mapa), sin errores. La sala se revisó en PC y en celular horizontal. Las muertes se provocaron desde el servidor.

**Sin probar en navegador:** elección en torneos y con apuesta, un 2 vs 2 con cuatro personas y celulares reales.

**Publicado** el 27 de diciembre de 2026: confirmación `cc1f400`, despliegue `dpl_F13Bf1dFqqrM9WKLr4UdNzsoFpW9` en https://dommo-three.vercel.app y servidor del PC reiniciado sin nadie jugando, con la misma dirección del túnel. En el servidor real se creó una sala de prueba y se cambió de bando y personaje; no se jugó una partida completa ahí.

### Sala 2 vs 2 con tres jugadores y botón Iniciar · 27 de diciembre de 2026

Pedidos del usuario: «cuando sea una sala privada que tenga un boton de iniciar por si quieren jugar 3 jugadores» y «en el 2vs2 que tambien puedan jugar solo 3».

- **Botón «Iniciar con 3 jugadores»:** lo ve quien creó la sala privada 2 vs 2 (si se va, pasa a quien lleva más tiempo). Está apagado con uno o dos jugadores y se activa con tres. Con cuatro el duelo parte solo, como antes. Las salas 1 vs 1 no cambian.
- **Equipos:** cada uno elige su bando en la sala (ver «Elegir bando y personaje en la sala»). No hay compensación para quien juega solo.
- **Servidor:** mensaje `iniciar` y `Duelo.iniciarConTres()`. Solo se acepta de quien creó la sala, con tres jugadores y antes de empezar. Desde ahí no entra un cuarto. Si alguien sale mientras se prepara la arena, la sala vuelve a tener cuatro puestos.
- **Partida:** el marcador muestra los vivos sobre el tamaño real de cada lado (2/2 y 1/1), la revancha la votan los tres y el duelo queda en el historial, sin ranking ni premios, igual que el 2 vs 2.
- **Celular horizontal:** el código va junto al título y los jugadores en dos columnas; antes los botones tapaban a los demás jugadores y el aviso.

**Comprobado:** pasan las 243 pruebas. Con tres navegadores y tres cuentas en un servidor de prueba, los tres entraron al duelo 2 vs 1, vieron el resultado y partió la revancha. No se ha probado con tres equipos reales.

**Publicado** junto con la elección de bando y personaje (sección anterior).

### La app agregada al inicio del iPhone recuerda la cuenta · 27 de diciembre de 2026

Pedido del usuario: «que cuando se agregue al inicio en el celular que recuerde la cuenta».

- **Causa:** en iPhone, la app agregada al inicio tiene un almacenamiento separado del de Safari y no ve la sesión guardada. En Android con Chrome es el mismo.
- **Pase de un solo uso:** con la cuenta abierta y «Recordarme» marcado, Safari pide al servidor un pase (`POST /api/pase`) que vence en una hora y se renueva mientras el juego está abierto. `client/src/pase.js` lo deja en la dirección de inicio del manifiesto y, como respaldo, en una cookie y en la caché. Al abrirse, la app lo cambia por su propia sesión (`POST /api/pase/usar`).
- **Seguridad:** no viajan la clave ni la sesión de Safari. El servidor guarda solo la huella del pase, en memoria. Se anula al usarlo, al cerrar sesión o al cambiar la clave. Un enlace con pase abierto en el navegador se ignora.
- **Sesión más larga:** dura 90 días desde la última vez que se usó (antes, 30 días fijos desde el ingreso).
- **Túnel:** `tools/tunel.js` vuelve a levantar el servidor si se cierra, sin cambiar la dirección. Probado con el túnel real: se cerró el servidor y volvió solo, con las 10 cuentas.

**Comprobado imitando un iPhone en Chrome, con almacenamientos separados:** la app entra con la cuenta la primera vez y las siguientes; un pase usado no sirve; el respaldo por cookie funciona; cerrar sesión en Safari borra el pase y no saca a la app. Pasan las 241 pruebas. **Falta probarlo en un iPhone real:** Apple no documenta qué toma iOS al agregar la página al inicio.

**Publicado** en https://dommo-three.vercel.app (`d896b0e`, despliegue `dpl_324Aiczzd6rPFAPoy4FX21gNgctw`), con el servidor del PC reiniciado y un túnel nuevo (`banner-marvel-traditional-jewellery.trycloudflare.com`). Comprobado después: el sitio usa la dirección nueva, carga sin errores y el servidor entrega el pase, lo acepta una vez y rechaza el segundo uso.

### Actualizar la app con un toque y fondo corregido en Vercel · 27 de diciembre de 2026

Pedido del usuario: que el juego se actualice solo y pida permiso, para no tener que eliminar la app con cada cambio.

- **Causa:** al volver a la app instalada, el teléfono sigue con la página que tenía en memoria y nada avisaba que había otra versión.
- **Aviso:** `client/src/actualizaciones.js` compara su número de versión con `version.json` al abrir, al volver a la app, al recuperar internet y cada 5 minutos. Si hay una nueva, muestra «Hay una versión nueva de DOMO» con **Actualizar** y **Más tarde** (vuelve a preguntar a los 30 minutos). Al terminar dice «DOMO quedó actualizado».
- **Sin interrumpir:** no aparece durante una partida, una sala, una búsqueda, la carga ni el editor de mapas. El service worker (`tools/vite-sw.js`) espera ese permiso antes de borrar el código anterior.
- **Imágenes, modelos y sonidos:** la primera vez en cada versión se consultan a la red, así un archivo cambiado con el mismo nombre se ve de inmediato. Sin conexión o con internet lento se usa lo guardado.
- **Fondo del inicio:** en la versión compilada `arena.css` queda después de `inicio.css` y le ganaba, por lo que Vercel seguía mostrando `domo-2030.webp`. La regla ahora es `#menu .menu-imagen`.
- **Primera vez:** quien ya tiene la app instalada debe cerrarla por completo y abrirla de nuevo una vez para recibir el aviso en adelante. No hace falta eliminarla.

**Comprobado en un navegador con dos versiones compiladas:** avisa en el menú, se calla durante una partida, respeta «Más tarde», actualiza con un toque, trae una imagen cambiada y abre sin conexión. Los estilos compilados del menú se compararon con los de desarrollo en PC y celular: solo difiere el margen de un título. Pasan las 236 pruebas. No se probó en un teléfono real.

**Publicado en Vercel:** `dpl_CdqV1qemBgdLEKBNABseZhqX9wUt`. En la página publicada el inicio usa la imagen nueva, el número de versión coincide en el código y el service worker, y el servidor en línea responde.

### Portada nueva con fondos que van cambiando · 27 de diciembre de 2026

Pedido del usuario: una imagen como su referencia (soldado con parche de Chile, domo y cordillera al atardecer) de fondo en el inicio, y dos más hechas en Gemini para ir variando al cambiar de pantalla.

- **Imagen nueva:** `client/public/portada/domo-atacama.webp` (1920 px de ancho, 109 KB). Creada con GPT Image 2 desde Higgsfield, solo con una descripción escrita: la referencia no se subió a ningún servicio. Usó los 0,5 créditos gratis que quedaban.
- **Dónde está:** inicio, intro, ingreso y encabezado de los paneles del menú, en lugar de `domo-2030.webp`, que se conserva en la carpeta.
- **Fondos que cambian:** `client/src/fondos.js` pasa al siguiente fondo al abrir un panel, al cambiar de panel o al volver al inicio. Espera a que la imagen esté descargada antes de mostrarla. Para sumar una, se agrega el archivo y una línea en `FONDOS`.
- **Segunda imagen:** `client/public/portada/domo-patagonia.webp` (1344 px de ancho, 77 KB), una soldado en la Patagonia nevada. Creada en Gemini con la cuenta del usuario, solo con una descripción escrita.
- **Tercera imagen:** `client/public/portada/domo-puerto.webp` (1344 px de ancho, 74 KB), un soldado de noche frente a los cerros de un puerto. También creada en Gemini.

**Comprobado:** inicio a 1366×768, 768×1024, 844×390 y 375×812, e intro a 1366×768. Las tres imágenes se revisaron en el inicio, y las de Gemini también en celular de pie y acostado. El fondo cambia en orden al ir y volver entre inicio y paneles. Pasan las 233 pruebas y la compilación. No se probó en un teléfono real.

### Juego en línea encendido otra vez · 27 de diciembre de 2026

Pedido del usuario: «Sí, enciéndelo». El servidor del PC y el túnel anterior estaban apagados.

- **Servidor y túnel:** encendidos por este asistente con `tools/tunel.js`, en el puerto 8790 y con las cuentas de siempre (`datos/tunel.json`). La dirección es `reno-lions-violin-travesti.trycloudflare.com` y el registro queda en `datos/tunel-20261227.log`.
- **Recuperación de clave:** ahora corre con `NODE_ENV=production`. En modo prueba, el servidor le mostraba el código a cualquiera que escribiera el correo de otra persona, y con eso podía cambiarle la clave. Ahora el código sale solo en el registro del servidor, porque no hay envío de correos.
- **Vercel:** `VITE_SERVIDOR` apunta al túnel nuevo. Despliegue `dpl_BudVaL4G1DGP5j456wd8RrCMMZRL`.

**Comprobado:** la página publicada llega al servidor y abre la conexión de partidas; dos invitados entran a una sala privada por el túnel, con 56 ms de ida y vuelta desde este mismo PC; la cuenta de prueba entra y sale; el código de recuperación ya no viaja en la respuesta.

**Límites:** funciona mientras el PC y la aplicación de Claude sigan abiertos. Si el túnel se cierra, la dirección cambia y hay que actualizar la variable y volver a publicar.

### Luz de borde, rugosidad en los barrios y resplandor en Ultra · 27 de diciembre de 2026

Pedido del usuario: «sí, agrega las tres y súbelo a vercel», después de revisar qué efectos de imagen tenía el juego.

- **Luz de borde (`client/src/render/sombreado.js`):** contorno claro en el cuerpo, el rostro y el equipo de los personajes. Usa la misma fuerza en todas las calidades, para que nadie tenga ventaja. Cambia solo con la hora: 0,42 de día, 0,32 al atardecer y 0,08 de noche. La niebla se aplica encima y el arma no lleva contorno.
- **Rugosidad en los cuatro barrios:** piedra, adoquín, asfalto, ladrillo, teja, madera, arena y estuco calculan su brillo por píxel a partir del tono de la textura de color. No hay imágenes nuevas que descargar. Las baldosas pintadas usan un mapa propio, con esmalte liso y juntas ásperas. Cerro Portuario sigue con un valor fijo.
- **Resplandor en Ultra (`client/src/render/resplandor.js`):** halo en faroles, ampolletas, paneles, ventanas encendidas y destellos. Solo resplandece lo marcado como luz, así que el cielo y los muros blancos no brillan. Si el juego quita la oclusión por FPS bajos, también quita el resplandor.

**Comprobado:**
- `npm test`: 231 de 231, con cuatro pruebas nuevas en `tests/sombreado.test.js`. La compilación funciona.
- En el navegador, sin errores de sombreadores: Kirribilli de día y de noche, ITALY, Patio Ferroviario y Cerro Portuario de noche, y Mall, todos en Ultra; Gharb Soheil al atardecer en Media; DUBAI en Lite.
- Costo del resplandor en este PC, a 1280 × 960 y en Kirribilli de noche: 64 y 68 ms por cuadro con él, 65 y 62 ms sin él. La diferencia es parecida a la variación de la medida.

**Pendiente:**
- El juego en línea estaba apagado al publicar esto; se encendió el mismo día (sección de arriba).
- Sin probar: teléfonos y FPS reales durante un duelo.

**Vercel:** commit `349ea95`, despliegue `dpl_BKcATRtanV1aXSymvDE7cgvGcC5S` en dommo-three.vercel.app. El código publicado contiene los tres efectos.

### Publicados los cambios del usuario: calidades, Historial 3D, revancha con otro mapa y muebles con colisión · 21 de diciembre de 2026

Cambios que hizo el usuario y que este asistente solo revisó, subió y publicó (commit `d17500b`). La lista completa de mejoras está en [DOMMO-25-mejoras.md](../DOMMO-25-mejoras.md).
- **Calidades:** perfiles Lite, Ahorro y Ultra, texturas reducidas (`client/public/ahorro/`), menos detalle a distancia, rivales e interiores que no se dibujan si están tapados, y memoria que se libera al salir del duelo.
- **Partida:** Historial 3D con los últimos cinco duelos (`historial.html`), revancha votando otro mapa, efectos de daño, respiración y ambiente sonoro.
- **Muebles con colisión (`shared/mapas/mobiliario.js`):** bancas, troncos, maceteros, mostradores, camas, cocinas y postes de luz bloquean el paso, y las balas los atraviesan. Hay focos en todos los mapas menos en Mall.

**Comprobado:**
- `npm test`: 227 de 227. La compilación funciona.
- En los 16 mapas, los muebles no aíslan zonas y las apariciones siguen conectadas (búsqueda por el suelo con el radio del jugador, sin contar los pisos altos).
- En el navegador: Kirribilli de día en Media, DUBAI de noche en Lite y Patio Ferroviario de noche en Media, sin errores de JavaScript.
- Servidor del PC: lo iniciaron el usuario u otro proceso a las 15:53, después de los últimos cambios en `shared` (15:52). Este asistente no lo tocó.

**Servidor en línea:** `VITE_SERVIDOR` apuntaba a un túnel apagado. Ahora apunta al túnel abierto hoy, `pubs-offering-reform-principles.trycloudflare.com`. Si ese túnel se cierra, hay que cambiar la variable y volver a desplegar.

**Pendiente:**
- Con internet lento, el relieve de muros y suelos no aparece en los barrios internacionales (`textura()` en `materialesBarrios.js` cambia el tamaño de una textura ya subida sin `dispose()`). Comprobado el 20 de diciembre; ese código no ha cambiado.
- «Votar por otro mapa» aparece también al terminar una práctica, donde no hace nada (`.opcion` anula `hidden`).
- Faltan las portadas de siete mapas en `client/public/portada/`, y el marcador dice «1 votos».
- Sin probar: teléfonos, sonido y FPS reales por perfil.

**Vercel:** despliegue `dpl_CvCgM6Z2ykgdyC6L7mXUsL6ZQXYA` en dommo-three.vercel.app.

### Publicada en Vercel la mejora de avisos, rendimiento, caídas, colisiones y ventanas · 15 de diciembre de 2026

El usuario ya había subido a GitHub el commit `548e594` («DOMMO mejora avisos de amigos, rendimiento, caídas, colisiones y ventanas abiertas»), pero no estaba en Vercel. Este asistente solo lo probó y lo publicó.

**Comprobado:**
- `npm test`: 210 de 210. La compilación funciona.
- Vercel: despliegue `dpl_5nK8tSeFgqFqpZFXMmJSNwMdKd4U` en dommo-three.vercel.app.
- Servidor del PC: PID 12604, que no inició este asistente, partió a las 20:46, después de los cambios en `shared` (20:38), así que ya los carga. El túnel responde `/salud`.

**Dónde está Vercel:** cuenta `ss7nicolas-4039`, equipo «ss7nicolas-4039's projects», proyecto `dommo`: https://vercel.com/ss7nicolas-4039s-projects/dommo. Es la misma cuenta que usa la conexión de Vercel de este asistente.

### Publicadas en Vercel las animaciones de locomoción del usuario · 15 de diciembre de 2026

Cambios que hizo el usuario y que este asistente solo revisó, subió y publicó (commit `998f7fa`):
- **Animaciones:** curvas de movimiento sacadas de Blender (`client/src/render/movimientos.json`, unos 27 kB) y su generador (`tools/blender/locomocion.py` y `locomocion.md`). Vienen de tomas de Mixamo; en el repositorio solo quedan las curvas muestreadas, no los archivos FBX.
- **Ajustados:** `locomocion.js`, `personaje.js`, `brazos.js`, las fichas (`fichas.html`, `fichas.js`) y estilos.

**Comprobado:** `npm test` da 200 de 200 y la compilación funciona. Vercel: despliegue `dpl_GhKYUvMRi77vAyyvamJLnDvsQ2eU` en estado READY en dommo-three.vercel.app. Las curvas nuevas están en el código publicado (`personaje-*.js`) y la página sigue apuntando al túnel del PC. El servidor del PC no cambia, porque estos archivos son solo del cliente.

### Publicados en Vercel los cambios del usuario: equipos, cámara de muerte y arte urbano · 15 de diciembre de 2026

Cambios que hizo el usuario y que este asistente solo revisó, subió y publicó (commit `ed9c1bc`):
- **Nuevos:** `shared/equipos.js` (qué mapas admiten equipos), `client/src/camaraMuerte.js` (repetición de la muerte), `client/src/render/arteUrbano.js` y sus pruebas.
- **Ajustados:** pantalla de inicio (Duelo táctico, Competitivo, Sala privada, Entrenar, Tutorial), juego en línea, HUD, locomoción y personajes, granadas, duelo y servidor.

**Comprobado:**
- `npm test`: 198 de 198. La compilación funciona.
- Vercel: despliegue `dpl_2vnUTSG9Nz8tJ4W1Uxmr7FGoVpfS` en estado READY en dommo-three.vercel.app. La página nueva carga y sigue apuntando al túnel `supplemental-instrumental-collector-polls`, que responde `/salud`.
- Servidor del PC: lo reinició otro proceso (PID 28860) a las 15:43, después del último cambio en el servidor y en `shared` (15:33). Por eso ya corre este código y no se tocó.

### Publicados los mapas prototipo del usuario: Cerro Portuario y cuatro barrios · 15 de diciembre de 2026

Pedido del usuario: «publica en vercel los cambios que realice».

**Qué había sin subir.** Cinco mapas nuevos marcados como prototipo (`prototipo: true`, fuera de la rotación competitiva):
- `cerro_portuario` («Valpo»).
- Cuatro barrios internacionales: `napoles`, `dubai`, `el_cairo` y `sidney`.

Código y archivos:
- Mapas: `shared/mapas/cerroPortuario.js` y `shared/mapas/barriosInternacionales.js`.
- Dibujo: `client/src/render/barrios.js`, `callesBarrios.js`, `materialesBarrios.js`, `portuario.js`, `refugiosBarrios.js` y `vegetacionBarrios.js`.
- Texturas WebP (3,2 MB) en `client/public/barrios/`. Son de Poly Haven, licencia CC0; las fuentes están en `FUENTES.txt`.
- Cambios en `escenario.js`, `main.js` y `shared/mapas/index.js`, y pruebas nuevas.

**Revisión antes de publicar.** `npm test`: 188 de 188. Build OK; las texturas quedan en `dist/barrios`. Se subió tal como estaba (commit f4bf651).

**Publicado.** Vercel: despliegue `dpl_H37XecLDoGnjrca1VhAbMot7NS9r` en https://dommo-three.vercel.app.

**Servidor del PC y túnel.** El usuario pidió reiniciar el servidor después de publicar.
- En el puerto 8790 ya corría otro proceso (PID 27728). Este asistente no lo inició: partió a las 10:51, después del último cambio en los mapas (10:49), así que ya los carga. No se tocó. El proceso que había dejado este asistente (14784) ya no existía.
- El túnel rápido anterior (`webmasters-encounter-palace-moreover`) murió por parte de Cloudflare («Tunnel not found»), así que Vercel no llegaba al PC.
- Primer túnel nuevo: Cloudflare nunca activó su dirección (error 1016) y se cerró.
- Segundo túnel: `https://supplemental-instrumental-collector-polls.trycloudflare.com` (protocolo http2) responde `/salud`. Ojo: el DNS del PC demora unos minutos en ver una dirección nueva.
- Se actualizó `VITE_SERVIDOR` en Vercel y se volvió a publicar: despliegue `dpl_E2Hq6noxzBtCEWmNTMXnKVhFNGKV`.

### Sin bordes invisibles, roca central fuera de Costa Larga y todas las teclas del PC editables · 14 de diciembre de 2026

Pedido del usuario: (1) sacar la roca grande del centro (captura con moáis atrás); (2) «estos botones tienen que ser editables y que no se repitan con otro», sobre la lista de teclas de la ayuda; (3) «casi todos los mapas tienen un borde invisible, tienen que tener el contorno lo más cercano al diseño posible», con una captura de balas pegadas en el aire junto a una roca.

**Roca.** La de la captura era el «Ahu central» de Costa Larga (8 × 3,5 m): se comparó la vista en el juego con la de Rapa Nui y coincidía con Costa Larga. Se sacó (`medios: []` en `shared/mapas/arenas.js`). Las rocas de los costados siguen dando cobertura y las apariciones siguen sin verse entre sí.

**Teclas.** Antes solo cinco acciones se podían cambiar, y solo a seis letras fijas.
- Ahora se cambian todas: moverse, disparar, apuntar, arma, recargar, comprar, saltar, agacharse, arrastrarse, caminar, asomarse, granadas, puertas y las de práctica. Cada acción tiene dos casillas en Configuración → Teclado y mouse → Teclas.
- Se toca una casilla y se aprieta la tecla o el botón del mouse (también los laterales). Si otra acción la usaba, las dos se intercambian, y el aviso dice qué cambió: nunca quedan dos acciones con la misma tecla.
- Esc cancela, Retroceso deja la casilla vacía y «Restaurar teclas» vuelve a las de siempre. Esc (pausa), K (micrófono) y F8 (clip) quedan reservadas.
- La lista de la ayuda, la ayuda en partida, el aviso de puerta, los de compra y la primera partida guiada muestran las teclas elegidas.
- La elección vieja (formato de cinco acciones) se respeta.
- Código: `client/src/entrada/teclado.js` (`CONTROLES_PC`, `teclasConfiguradas`, `fijarTeclas`) y `client/src/entrada/ajustes.js`.

**Bordes invisibles.** Se armó una auditoría en el navegador: dispara rayos contra cada caja de colisión, de todos los lados y desde arriba, y compara dónde choca la bala con dónde está el dibujo. Se pasó por los 11 mapas. Problemas encontrados y arreglo:
- *Rocas* (Torres del Paine, Rapa Nui, Valle del Glaciar, Costa Larga): el dibujo es redondeado y se angosta hacia arriba, pero chocaban con la caja entera. Ahora cada roca choca con 4 capas de 5 cajas que siguen su contorno.
- *Autos volcados* (Calle Volcada): chocaban como caja; ahora cuentan carrocería, cabina, techo y ruedas. El utilitario de costado además se dibujaba corrido medio ancho fuera de su colisión: se corrigió el dibujo.
- *Turbinas* (Central Invernal): son cilindros con una carcasa espiral; ahora chocan por capas circulares.
- *Cercos de tablas*, *carro de sopaipillas* (ahora también choca el toldo), *andamio* (solo los tablones; debajo hay aire), *mesa volcada* (la cubierta y las patas), *jardineras*, *techo de las casas* (escalones que siguen las dos aguas), *techo del andén* y el bajo del *vagón*: cada uno choca con su forma.
- *Vagón*: el techo abovedado choca por capas y se dibujaron los tímpanos que cierran el arco en los extremos.
- *Contenedor abierto*: el dintel de las puntas se dibuja tan alto como el que choca.
- *Barandas*: atajan al jugador, pero las balas y la vista pasan entre los barrotes.
- Lo que se rompe o se abre (pallets, vidrios, puertas) sigue siendo una sola caja.
- El cambio es general: `shared/mapas/formas.js` (`ajustarFormas`, lo aplica `definirMapa`) deja la pieza solo como dibujo y agrega las cajas que chocan. Vale igual en el servidor y en el cliente.

**Pruebas.**
- `npm test`: 182 de 182. Nuevo `tests/formasYteclas.test.js` (7 pruebas). Ajustado `tests/centralInvernal.test.js`: la turbina frena en el borde dibujado, a 1,47 m del centro y no a 1,6.
- Build OK.
- En el panel: auditoría sin bordes invisibles en los 11 mapas. Solo quedan diferencias menores a 0,4 m (el rebaje de la puerta de las bodegas, el vidrio del carro) y los peldaños de alto 0 de Central, que no chocan con nada.
- Teclas probadas en el panel: el intercambio Recargar ↔ Saltar funciona, Esc cancela, K se rechaza, se acepta un botón lateral del mouse, no quedan teclas repetidas y la elección se guarda. En partida, Espacio recargó y R saltó.

**Publicado.** Servidor del PC reiniciado con este cambio (puerto 8790, mismo túnel; `/salud` responde en local y por el túnel). Vercel: despliegue `dpl_G66wqdfBAxuhkXfxKpFW3tE8887z` (commit 211e187) listo en https://dommo-three.vercel.app; el paquete trae el editor de teclas y apunta al túnel.

**Pendiente.** Probarlo en un duelo en línea real y en un iPhone.

### Estructuras que se recorren, puertas con Usar, y arreglos del inicio y los controles en iPhone · 14 de diciembre de 2026

Pedido del usuario (con capturas de un iPhone en horizontal): (1) en el inicio, la imagen tapa lo de la derecha: la imagen debe quedar de fondo y los botones delante; (2) al morir aparece y parpadea "Sin munición"; (3) el botón de disparar se mueve en Configuración pero en el iPhone sigue quedando mal; (4) que todas las puertas de los mapas se abran con el botón; (5) que las estructuras estén abiertas (por ejemplo, las tiendas del mall); (6) que el tren se pueda cruzar por dentro, con dos pasadizos que lo atraviesen y dejen ver al otro lado, y lo mismo con lo ancho de los demás mapas.

**Inicio (iPhone en horizontal)**
- `client/src/inicio.css`: la columna del riel derecho (perfil y amigos) suma el margen seguro derecho (`env(safe-area-inset-right)`). Antes la columna medía 54 px y el riel restaba ese margen como relleno, así que en el iPhone (margen de ~47 px por la isla) le quedaban ~7 px: los avatares se cortaban y parecía que la imagen los tapaba. La imagen sigue de fondo (`.menu-imagen`, z-index -1).

**"Sin munición" al morir**
- `client/src/hud.js`: el aviso de recarga o sin munición solo sale con salud > 0. Con la cámara de muerte se enviaba munición 0 y el aviso parpadeaba.

**Botones táctiles en el iPhone**
- `client/src/entrada/tactil.js` y `client/src/estilos.css`: la posición guardada (fracción de 0 a 1) ahora se mide dentro de la zona segura (sin la isla ni las esquinas redondeadas), no de la pantalla entera. Antes, en el iPhone, todo botón cerca de un borde se empujaba hacia adentro y quedaba distinto de lo que mostraba el editor; dos botones cercanos podían montarse.
- `client/src/configuracion.js`: el editor de Configuración → Botones descuenta los mismos márgenes (los mide con una sonda CSS) al dibujar y al arrastrar, así que lo que se ve en el editor es lo que sale al jugar. Si se edita con el celular en vertical, usa el margen de la isla a los costados, como queda al girarlo.
- El botón Arma por defecto pasa a la derecha del panel de munición (x 0,635, y 0,86): antes lo pisaba en pantallas anchas.

**Puertas (Usar / E)**
- `shared/geometria.js` y `shared/dinamicos.js`: una puerta puede empezar abierta cada ronda (`abiertaInicial`) y puede ser cortina que sube (`subir`) en vez de correr. La puerta que empieza abierta ya viene abierta en el mapa (para todo lo que no clona el mundo) y guarda cómo queda cerrada (`colisionCerrada`, `opacaCerrada`).
- `shared/mapas/construir.js`: `muroConVanos` (antes solo en el Patio) pasa a ser común, y el nuevo `recinto` arma un recinto con cuatro muros con vanos, techo y una puerta en cada vano que la pida.
- Patio Ferroviario: las cuatro bodegas tienen cortina metálica en el portón (sube al dintel) y puerta de acero hacia la bahía de aparición; empiezan abiertas, como estaban. Se quitó la hoja fija que se dibujaba abierta.
- Central Invernal: portones corredizos en las cuatro entradas de la Sala de Turbinas (empiezan abiertos).
- Torre de Agua: el portón del callejón ya existía.
- `client/src/render/escenario.js`: las puertas se dibujan en su estado inicial y al reiniciar la ronda vuelven a él; la cortina sube en vez de correr.
- `client/src/render/arenas.js`: hojas nuevas (acero, vidrio, madera de casa, vagón, contenedor, cortina y portón de nave).

**Estructuras que se recorren por dentro**
- **Vagón (Patio Ferroviario)**: dos pasadizos que lo cruzan de lado a lado (z = ±3,6 m), con dos escalones de 0,4 m por lado, piso a 1,2 m y puertas corredizas que empiezan abiertas. Por los pasadizos se ve de un andén al otro; entre ellos el vagón sigue tapando. Tiene una luz adentro. Las medidas están en `VAGON` (`patioFerroviario.js`) y el dibujo nuevo en `vagonAbierto` (`client/src/render/props.js`). El cartel VAGÓN pasó al centro del costado.
- **Mall**: los dos locales son tiendas recorribles, con vitrina de vidrio (se ve y se dispara a través, y se rompe), puerta corrediza de vidrio hacia el atrio, puerta de servicio hacia la galería y un mesón bajo adentro. La isla de información y el acceso siguen macizos: protegen la línea central y la aparición.
- **Entre Dos Casas**: las dos casas se recorren, con puerta adelante y atrás, ventanas sin vidrio a la altura del pecho, techo a dos aguas y una mesa volcada como cobertura.
- **Muelle de Vidrio**: la caseta central se cruza de oeste a este por dos puertas (los frentes siguen cerrados para no abrir el eje entre apariciones). El contenedor con escalera se cruza por puertas en sus costados, y el techo se sigue pisando.
- **Calle Volcada**: el quiosco central pasa a ser un paradero (techo sobre postes, panel central que sigue cortando el eje y bancas); se pasa por debajo a ambos lados. El contenedor de la esquina se cruza de punta a punta.
- **Central Invernal**: las cuatro naves de las casas de máquinas se recorren, con puerta hacia la bahía de aparición y puerta con dos ventanas hacia la explanada; empiezan cerradas.
- Sin cambios: Torres del Paine, Rapa Nui y los dos mapas de francotirador (solo rocas y cercos), y la Torre de Agua (la torre central es el pilar que corta el eje).

**Pruebas**
- `npm test`: 175/175. Nuevo `tests/estructuras.test.js` (9 pruebas), que usa la física real:
  - el vagón se cruza por los dos pasadizos (sube a 1,2 m y baja);
  - se ve por los pasadizos y, cerrando una puerta, ya no;
  - la cortina de la bodega cierra el paso y vuelve a abrir;
  - el local del mall se entra por el vidrio y se sale por la de servicio, y la vitrina deja ver;
  - la casa se entra por la puerta y se dispara por la ventana;
  - la caseta y el contenedor del muelle se cruzan;
  - el contenedor de la calle se cruza y el panel del paradero corta el eje;
  - a las naves se entra desde la bahía, y el portón de la sala tapa al cerrarse;
  - todas las puertas de todos los mapas se abren y se cierran desde ambos lados.
- Navegador (práctica en el panel, 1280×720): se vieron el vagón por fuera (pasadizo con vista al otro andén), por dentro (aviso "E Cerrar puerta") y con la puerta cerrada, además del local del mall, la casa, el paradero, el contenedor de la calle, la caseta del muelle y la nave de la central. A 844×390 con controles táctiles: muerto y con munición 0 ya no aparece "Sin munición". No hay errores de consola (salvo el aviso conocido del service worker).
- Pendiente: probar en un iPhone real. El panel no puede simular los márgenes seguros, así que el inicio y los botones se verificaron con cálculo, no en pantalla.
- **Publicado (con autorización del usuario):**
  - Servidor de juego del PC: reiniciado con esta versión (puerto 8790, `datos/tunel.json`), ahora como proceso aparte con registro en `datos/servidor-8790.log`. `/salud` responde 200 en local y por el túnel, con el mismo enlace. La cuenta ClaudePrueba sigue iniciada.
  - Vercel: producción con el commit a3494b9 (https://dommo-three.vercel.app), en estado READY. `/` y `/plantel.html` responden 200, y el código apunta al mismo túnel.
  - Falta un duelo en línea real entre dos personas con los mapas nuevos, y probarlo en un iPhone.

### Rondas de 2 minutos con bomba y muerte súbita; dos mapas largos solo de francotirador · 14 de diciembre de 2026

Pedido del usuario: rondas de 2 minutos; al terminar el tiempo explota una bomba y, si nadie ha muerto, los jugadores siguen disparando. Además, mapas solo de francotirador con más distancia. Opciones elegidas: la bomba es solo un aviso (no hace daño), con muerte súbita; dos mapas nuevos que juega solo la fila de francotirador.

**Rondas y bomba**
- `DUELO.duracionRonda` pasa de 60 a 120 s (`shared/constantes.js`).
- **Al llegar a 0 sin bajas:**
  - el servidor emite el evento `bomba` con el punto medio del mapa (`puntoBomba` en `shared/mapas/construir.js`);
  - el reloj desaparece y la ronda sigue hasta la primera baja.
- **Tope de seguridad:** si en 3 minutos más (`DUELO.muerteSubitaMax`) nadie cae, la ronda queda empatada como antes. Evita salas eternas si los dos se esconden o dejan el control.
- **La bomba reemplaza la zona neutral de desempate.** Se quitaron la lógica de captura en `shared/duelo.js`, el anillo y el aviso del cliente, y la casilla "Zona neutral…" de la sala privada.
- **En pantalla:**
  - bola de fuego grande y luz que alcanza todo el mapa;
  - columna de humo oscuro solo decorativa, que no tapa la vista ni cuenta como humo de granada;
  - estampido grave que se oye en todo el mapa (`audio.bomba`) y temblor de cámara;
  - aviso "¡BOMBA! Muerte súbita", y el reloj muestra "BOMBA".
- Funciona igual en línea (`juegoEnLinea.js`) y en la práctica sin conexión (`juego.js`).

**Mapas solo de francotirador**
- **Valle del Glaciar** (ambiente Paine): 40 × 110 m, 100 m entre bases, morrena central y bloques de granito escalonados.
- **Costa Larga · Rapa Nui**: 44 × 120 m, 110 m entre bases, ahu central y basaltos.
- **Reglas de los dos mapas** (marcados con `soloArma: 'sniper'`):
  - La fila competitiva de francotirador juega solo estos dos (`rotacionCompetitiva(semana, arma)`), y las demás filas nunca los reciben.
  - La rotación de las demás armas y la copa semanal no cambian, porque excluyen estos mapas.
  - En la práctica, las salas privadas y los torneos, el mapa fija el arma: el servidor la fuerza en `crearSala`. Quien se une entra con francotirador sin el error "la sala usa otra arma".
- **Ajustes en pantalla:**
  - La niebla empieza a 110 m en los mapas largos.
  - La sombra del sol cubre todo el largo (`ambiente.sombra`).
  - El paisaje (mar, moáis y cerros) se ubica según el tamaño del mapa.

**Pruebas**
- `npm test`: 166 de 166 pasan.
  - Nuevas: la bomba a los 120 s no hace daño, la ronda sigue sin reloj y la primera baja la gana.
  - Nuevas: mapas de francotirador de 100 m o más, solo en su fila, y el arma la fija el mapa.
  - Ajustadas: empate tras el tope de seguridad; las arenas abren sala privada, también las de francotirador.
- **En el navegador**, práctica en Valle del Glaciar con la M4A1 guardada:
  - entra con francotirador (5 balas), en Campamento Sur;
  - el reloj parte en 2:00;
  - a los 0 aparece "¡BOMBA! Muerte súbita", el reloj dice "BOMBA", la vida sigue en 100 y la ronda continúa.
- **Sin probar:**
  - La explosión quedó tapada por el refugio de madera que está frente a la salida, así que no la vi.
  - Falta la bomba en una partida en línea, porque el servidor del puerto 8790 del usuario corre el código anterior hasta que se reinicie.
  - Falta un celular real.

### Revisión del commit d28dcab (personajes 3D) y arreglo de Entrenar y Cambiar arma · 14 de diciembre de 2026

El usuario pidió revisar todo lo que hizo (commit `d28dcab`: cuatro personajes 3D, rotación competitiva sin repetir mapa, `npm run estado`, ajuste de `client/src/servidor.js`) y avisó que "Cambiar arma" fallaba.

**Errores encontrados y arreglados (eran del inicio nuevo, no del commit d28dcab)**
- **Entrenar, Jugar y Cambiar arma dejaban el panel fuera de la pantalla.** `#menu .portada-domo` tenía `display: grid`, que le ganaba al atributo `hidden`. Al abrir un panel, la portada seguía ocupando toda la pantalla y empujaba el panel hacia abajo. Arreglo en `client/src/inicio.css`: `#menu .portada-domo[hidden] { display: none; }`.
- **Cambiar arma no mostraba las armas.** Abría el competitivo con "Editar equipamiento" cerrado. Ahora el botón (`#cambiar-arma-portada`) abre el competitivo, despliega el equipamiento y lleva a la fila de armas (`client/src/main.js`).

**Revisión del commit d28dcab**
- `npm test`: 163 de 163 pasan. La compilación funciona.
- El visor `plantel.html` muestra a Vega, Risco, Andes y Cóndor caminando, sin errores en la consola.
- Una práctica con Andes en Patio Ferroviario carga, y se ve la manga azul en primera persona.
- El servidor del puerto 8790 que abrió el usuario usa `datos/tunel.json`: la cuenta ClaudePrueba sigue iniciada.
- **Pendiente (no es un error del código).** Vercel sigue en el commit `16de992` y no tiene a Andes ni a Cóndor. Un jugador de Vercel que se enfrente por el túnel a alguien con Andes o Cóndor recibe un personaje que su versión no conoce, y la partida puede no prepararse. Hay que publicar en Vercel.
- **Observaciones menores, sin arreglar:**
  - `agarreMano` en `personaje.js` ya no se llena, así que el código que ajusta las manos al arma en tercera persona no se ejecuta.
  - `client/src/render/vega.js` y `docs/modelos/Vega-nuevo.glb` ya no se usan.
  - Los celulares descargan unos 12 MB por duelo con militares (`dommo-base.glb` de 5,4 MB, `chaleco.png` de 4,1 MB y `rostros.png` de 2,5 MB).
  - La etiqueta de equipo "Terroristas" recuerda a la de otro juego del género. Conviene un nombre propio.

### Inicio nuevo: riel de íconos, novedades, en vivo, tienda y amigos · 14 de diciembre de 2026

El usuario pidió que el inicio tuviera la distribución de la imagen de referencia que envió. Tomé solo la distribución: los íconos, textos, colores, imágenes y contenido son propios de DOMO.

**Distribución**
- **Riel izquierdo de íconos**, de arriba abajo:
  - el logo, que vuelve al inicio;
  - Jugar (abre el competitivo), Torneos, Progreso (pase y tienda), Amigos e Instalar;
  - Pantalla completa y Configuración;
  - abajo, Cuenta.
  - Son los mismos botones de antes (mismos `id`) con íconos SVG propios; el nombre queda para lectores de pantalla y como globo al pasar el mouse.
- **Columna izquierda en tres bloques de vidrio:**
  - **Novedades:** el cartel del evento y una lista con imagen, fecha, título y resumen de los cambios recientes (escopeta y subfusil, granadas, placas, Año Nuevo, Torre de Agua, Muelle de Vidrio y copa semanal). Cada una abre lo suyo: el modo, la práctica en ese mapa, o el perfil o el evento.
  - **En vivo:** cuántos buscan y juegan ahora, y la copa semanal con día, arma, mapa e inscritos (`GET /api/torneo/semanal`). Al tocar la copa se abre Torneos.
  - **Tienda:** pestañas Tienda, Pase y Evento, con un carrusel de los artículos del catálogo: aspectos de arma (una silueta de rifle propia con su color), tarjetas y títulos, cada uno con su precio en fichas. Un toque abre la tienda del progreso, o el ingreso si no hay cuenta.
- **Centro:** el personaje de la portada en grande, con "Buscar partida" y los botones Cambiar arma, Sala privada y Entrenar abajo a la derecha.
- **Riel derecho:**
  - arriba, tu inicial, que abre el perfil, y tu rango;
  - debajo, cuántos amigos están en línea y la inicial de cada uno con un punto de estado: verde en línea, coral jugando, amarillo buscando;
  - al final, un "+" para agregar amigos.
  - Usa la misma lista que ya pedía `client/src/amigos.js`, que ahora la avisa con el evento `domo:amigos`.

**Tamaños**
- Celular en horizontal (844×390): rieles más angostos y novedades de una línea. "En vivo" ocupa una fila y la tienda muestra tarjetas chicas.
- Celular vertical: primero los amigos, después "Buscar partida" y después la columna.
- El panel de modos y la pantalla de ingreso no cambiaron, salvo que el panel se corre para dejar ver el riel.

**Archivos:** `client/index.html`, `client/src/inicio.js` (nuevo), `client/src/inicio.css` (nuevo, se carga después de `arena.css`), `client/src/main.js` y `client/src/amigos.js`.

**Pruebas**
- En un servidor de prueba (puerto 8791) con una compilación aparte, sin tocar el del túnel. Usé una cuenta de prueba con dos amigos, a 1920×1080, 1366×768, 844×390 y 390×844.
- Revisado:
  - los clics de las novedades (Torre de Agua deja elegida la práctica en ese mapa);
  - las tres pestañas de la tienda (13 artículos a la venta, 5 del pase, 3 del evento);
  - la copa, que abre Torneos;
  - el riel derecho, que abre el perfil y los amigos;
  - un artículo de la tienda, que abre la tienda del progreso;
  - el ▶, que abre el competitivo;
  - el panel, que no queda debajo del riel;
  - la pantalla de ingreso, igual que antes.
- `npm test`: 158 de 158.
- Capturas en `docs/capturas/inicio-nuevo-pc.png` y `docs/capturas/inicio-nuevo-celular.png`, que no se suben a GitHub.
- Pendiente: probarlo en un celular real.

**Publicado** (con la aprobación del usuario)
- Vercel: despliegue `dpl_Dph9NDJuRfLpEcWqJvNAotYXYza2` (commit `16de992`), en estado READY. https://dommo-three.vercel.app ya sirve el inicio nuevo y sigue apuntando al servidor del túnel.
- Servidor del PC: `dist/` recompilado. El puerto 8790 y el enlace del túnel ya muestran el inicio nuevo, sin reiniciar el servidor.
- Comprobado: la copa semanal responde por el túnel desde el origen de Vercel, y las imágenes de las novedades cargan en Vercel.

### Prueba completa con la cuenta ClaudePrueba y arreglo del mapa de noche o al atardecer · 14 de diciembre de 2026

Probé todos los cambios con la cuenta de prueba fija, en el servidor del PC (el mismo que usa Vercel por el túnel), a 844×390 con controles táctiles.

**Fallo encontrado y arreglado: "No se pudo preparar el mapa"**
- Al buscar partida con escopeta, el emparejamiento funcionó, pero la partida no arrancaba: "No se pudo preparar el mapa. Puedes reintentar."
- Causa: la hora del día. En línea sale del código de la sala, y la mitad de las partidas son al atardecer o de noche. Al aplicarla, `aplicarHora` (`client/src/render/ambiente.js`) le cambiaba el color al cielo, pero en los mapas con cielo realista (shader `Sky`) el cielo no tiene color y se caía. Pasaba con cualquier arma, en línea y en práctica, desde que existen la hora del día y el clima.
- Ahora, con cielo realista, al atardecer se baja su sol y de noche se oculta y queda un fondo oscuro.
- Prueba nueva en `tests/mejoras8.test.js`: atardecer y noche con el cielo realista. Falla sin el arreglo y pasa con él. `npm test`: 158 de 158.

**Lo que funcionó**
- Ingreso con la cuenta y portada: "Buscar partida" de un toque, con "Competitivo · Vega con Escopeta" debajo y el contador en vivo.
- Colas por arma en el servidor real: con un jugador de escopeta y uno de subfusil en la cola, nadie se emparejó; al llegar el segundo de cada arma, escopeta jugó con escopeta y subfusil con subfusil, en salas distintas.
- Partida competitiva con escopeta contra un rival de prueba con escopeta: entra, 6 balas, y el disparo baja a 5.
- Partida competitiva con subfusil: entra, 32 balas y 96 en reserva.
- Al cerrar la página en plena partida y volver, el juego reconecta a la misma partida. Cuando el rival no vuelve, dice "El rival no volvió a conectarse a tiempo".
- Asomarse a la derecha: la vista y el arma se corren a ese lado.
- Práctica en Patio Ferroviario de noche: el mapa carga (antes fallaba). Al comprar humo y apretar "Arma", el ciclo es arma → cuchillo → "Humo ×1" → arma. El gatillo lanza el humo y la mano vuelve al rifle con las 30 balas.
- Práctica en Torre de Agua al atardecer: el botón "Puerta" se ve tenue y, lejos de la puerta, avisa "Acércate a una puerta para abrirla o cerrarla".
- Perfil: la vitrina de medallas vacía invita a ganar la primera placa.

**Correcciones a la sección anterior**
- La puerta está en Torre de Agua, no en Patio Ferroviario; ya quedó corregido abajo.

**No probado**
- El botón "Abrir" o "Cerrar" encendido junto a la puerta: no caminé hasta ella.
- Placas con medallas reales en esta cuenta: no tiene ninguna todavía. Las placas con medallas se probaron antes en un servidor de prueba.
- Un celular real.

### Granadas en el cambio de arma, botón de puertas, tiro al asomarse, escopeta y subfusil en competitivo, portada y placas de medallas · 14 de diciembre de 2026

**Granadas en el cambio de arma**
- Antes la granada comprada solo se lanzaba con su propio botón ("Humo", "Ceg.") o con la tecla G o H, y el botón "Arma" solo alternaba entre el arma y el cuchillo.
- Ahora "Arma" (o la tecla de cambiar arma) recorre: arma principal → cuchillo → humo → cegadora → arma principal. Las granadas entran al ciclo solo si se tienen.
- Con la granada en la mano:
  - se ve en primera persona (bote con palanca y anilla, del color de cada tipo);
  - la munición dice "Humo ×1" o "Cegadora ×1";
  - el gatillo la lanza, con el mismo arco del cuchillo. Antes de que empiece la ronda, avisa que todavía no se puede lanzar.
- Al lanzar la última, la mano vuelve al arma principal. El disparo queda bloqueado hasta soltar el gatillo, para no gastar una bala sin querer.
- Los botones "Humo" y "Ceg." siguen funcionando como antes.
- En línea, el lanzamiento viaja como siempre (`lanzar`) y el servidor lo valida. La granada no es un arma de la simulación: el jugador sigue con el cuchillo.
- Archivos: `client/src/juego.js` (`cicloArma`, `gatilloArma`, `granadaPedida`), `client/src/juegoEnLinea.js`, `client/src/render/brazos.js` y `client/src/hud.js`.

**Botón de puertas**
- El botón táctil "Usar" ya existía, pero solo aparecía a 2,3 m de una puerta, así que no se encontraba.
- Ahora, en los mapas con puertas (Torre de Agua y los mapas del editor con portón), el botón se ve siempre:
  - tenue y con el texto "Puerta" cuando no hay ninguna cerca;
  - encendido, con brillo ámbar y el texto "Abrir" o "Cerrar", al llegar a una.
- Si se toca lejos de una puerta, avisa "Acércate a una puerta para abrirla o cerrarla".

**El tiro al asomarse**
- La simulación ya hacía salir la bala 0,36 m hacia el lado de la inclinación, en el servidor y en la práctica. La prueba nueva lo confirma.
- El problema era visual: el arma en primera persona se dibuja con su propia cámara y no se movía, así que parecía que el tiro seguía saliendo del centro.
- Ahora, al asomarse, el arma se corre hacia ese lado y se ladea con la cámara. La trazadora también sale desde ahí.

**Escopeta y subfusil en competitivo**
- Causa: la página publicada en Vercel se conecta al servidor de Render, que quedó en una versión anterior a estas dos armas. Al buscar partida con escopeta o subfusil respondía `arma_invalida`, y el juego mostraba "Elige un arma para entrar.", así que no se podía entrar. Lo comprobé conectándome a los dos servidores: Render rechaza escopeta y subfusil y acepta M4A1 y francotirador; el servidor del túnel acepta todas.
- El código actual ya tenía las dos armas habilitadas: cada arma tiene su propia cola (escopeta con escopeta, subfusil con subfusil) y el rival juega con la misma.
- Primero agregué un cruce entre armas a los 8 s. El usuario aclaró que no lo quería: lo quité y las colas siguen separadas por arma.
- Si un servidor desactualizado rechaza el arma, el aviso ahora dice "El servidor de partidas todavía no tiene Escopeta: hay que actualizarlo. Mientras, elige otra arma." (`client/src/main.js`, `client/src/red.js`).
- El progreso (misiones, arma favorita) cuenta el arma de cada jugador en vez de la de la sala; con colas por arma da lo mismo.

**Inicio más atractivo y más fácil buscar partida**
- Botón grande "Buscar partida": un toque y ya busca rival competitivo con el personaje y el arma guardados, sin pasar por el panel. Debajo dice con qué se va a jugar, por ejemplo "Competitivo · Vega con Escopeta".
- Indicador en vivo "N buscando rival · M jugando ahora", con un punto verde. Viene de la ruta nueva `GET /api/actividad`, que solo entrega números, sin nombres. Si no hay nadie, invita a ser el primero en la cola.
- El logo va junto al título, y el botón tiene un brillo que pasa y un latido suave; los dos se apagan con "reducir movimiento".
- "Cambiar arma", "Sala privada" y "Entrenar" quedaron como botones secundarios.
- En el celular en horizontal se oculta la descripción para que todo quepa.

**Placas de medallas**
- Cada medalla ganada se muestra como una placa metálica con remaches, un emblema grabado y un brillo que pasa. El metal depende de lo que se ganó:
  - insignia de temporada: bronce, plata, oro o élite según el rango;
  - copa semanal ganada: dorada, con una copa;
  - reto semanal de minijuego superado: verde, con una diana.
- Las placas están en el perfil (propio y de otros jugadores) y en la pestaña del pase.
- Un toque abre la placa en grande, con el alias del dueño, y un botón "Compartir" (menú del sistema o copiar el texto con el enlace del perfil).
- El servidor arma la lista en `medallasDe` (`server/api.js`) y la entrega en `GET /api/perfil` y `GET /api/progreso`.
- Placas en `client/src/placas.js`; estilos en `client/src/arena.css`.

**También**
- Al terminar un duelo por desconexión se veía el código "plazo_reconexion". Ahora dice "Se acabó el plazo para volver a conectarte" o "El rival no volvió a conectarse a tiempo".

**Pruebas**
- `tests/mejoras8.test.js`, con 5 pruebas:
  - un duelo con escopeta, donde cada disparo tira 8 perdigones;
  - el origen del disparo con inclinación a la derecha, al centro y a la izquierda, en el servidor;
  - en un servidor real, escopeta con escopeta y subfusil con subfusil, sin mezclarse, y `/api/actividad` cuenta a quienes buscan y juegan;
  - las medallas del perfil y del progreso;
  - las placas escapan el texto.
- `npm test`: 156 de 156. `npm run build`: sin errores.
- En el navegador, a 844×390 con controles táctiles, en un servidor de prueba:
  - comprar humo, pasar al cuchillo, pasar a "Humo ×1", lanzarlo con el gatillo y volver al arma con 30 balas;
  - la granada se ve en la mano;
  - el botón "Puerta" se ve en Torre de Agua;
  - el arma se ladea al asomarse;
  - con escopeta, un rival de prueba con subfusil no se empareja en 12 s; al cambiar a subfusil entra al tiro;
  - "Buscar partida" de un toque con el contador en vivo;
  - las placas en el perfil y abiertas en grande.
- Pendiente: probarlo en un celular real.

**Publicado**
- Vercel: despliegue `dpl_GrCRKyetEh4NkgznkXm8bsaWoR69` (commit `d5901ac`), en estado READY. https://dommo-three.vercel.app ya muestra la portada nueva.
- Las granadas, el botón de puertas, el tiro al asomarse y las placas ya funcionan, porque son del cliente.
- Render ya no se usa y el usuario va a eliminar la cuenta.
- La página de Vercel ahora apunta al servidor del PC por el túnel: `VITE_SERVIDOR=https://webmasters-encounter-palace-moreover.trycloudflare.com` (producción y preview) y despliegue nuevo `dpl_CGkG2Zay2L5czMQLxY5PWgarTyhx` del commit `8cd4d0e`. Así Vercel tiene escopeta, subfusil, medallas y el contador en vivo.
- Ojo: la dirección del túnel rápido cambia cada vez que se reinicia `cloudflared`. Si cambia, hay que actualizar `VITE_SERVIDOR` en Vercel y volver a publicar. Además, el juego en línea de Vercel solo funciona mientras el PC tenga prendidos el servidor (puerto 8790) y el túnel.
- Las cuentas creadas en Render no pasan al servidor del PC: hay que registrarse de nuevo.
- A pedido del usuario, Claude tiene una cuenta de prueba fija en el servidor del PC (alias `ClaudePrueba`) para probar en línea. Sus datos están en `datos/cuenta-prueba-claude.json`, que no se sube a GitHub. Se comprobó el ingreso por el PC y por el túnel.

### Logo, ingreso en horizontal, "Recordarme", cerrar sesión y micrófono antes de la pantalla completa · 14 de diciembre de 2026

Cambios pedidos después de probar en un iPhone.

**Logo**
- Al agregar DOMO a la pantalla de inicio del iPhone aparecía una "D" en vez del ícono.
- iOS busca primero `/apple-touch-icon.png` en la raíz del sitio. Ahora ese archivo existe, junto con `/apple-touch-icon-precomposed.png`, y el enlace apunta a la raíz. `tools/iconos.js` los genera junto con los demás íconos.
- Quien ya agregó el acceso directo tiene que borrarlo y agregarlo otra vez, porque iOS guarda el ícono viejo.
- El mismo logo, los dos paralelogramos ámbar, ahora está:
  - en el encabezado del menú;
  - en la pantalla de ingreso;
  - en el aviso de girar el celular.
- Es un solo `<symbol id="logo-domo">` en SVG dentro de `client/index.html`, con la misma geometría que los íconos.

**Pantalla de ingreso**
- Se arregló un error: los formularios de entrar y de crear cuenta se veían los dos a la vez, porque `.form-cuenta { display: grid }` anulaba el atributo `hidden`.
- Diseño nuevo pensado para el celular en horizontal:
  - a la izquierda, la marca (logo, DOMO, "Duelo táctico 1 vs. 1");
  - a la derecha, un panel compacto con dos pestañas, "Entrar" y "Crear cuenta". "¿Olvidaste la clave?" quedó como enlace.
- Los campos usan textos de ejemplo en vez de etiquetas largas (las etiquetas siguen ahí para los lectores de pantalla).
- Crear cuenta pide solo alias, correo y clave, con un botón "Crear cuenta y jugar".
- La clave tiene un botón "Ver" para mostrarla.
- La letra de los campos es de 16 px para que iOS no acerque la pantalla al escribir.
- Cabe sin desplazarse en 667×375 y en 844×390.
- Con el celular vertical aparece "Gira tu celular a horizontal para jugar", igual que en la partida. En PC no cambia nada.

**Recordarme**
- Va marcado de inicio.
- Marcado: la sesión queda guardada en `localStorage` y el juego recuerda el alias para escribirlo solo la próxima vez.
- Sin marcar: la sesión dura hasta cerrar la pestaña o la app (`sessionStorage`).
- La clave nunca se guarda. Los campos tienen los `autocomplete` correctos para que el llavero del celular ofrezca guardarla.

**Cerrar sesión**
- Hay un botón "Cerrar sesión" en Configuración, que se abre también desde el menú. Se oculta durante un duelo o mientras se está en una sala.
- También hay uno arriba de la pantalla de Cuenta, que antes lo tenía al final.
- Al cerrar sesión se vuelve a la pantalla de ingreso.

**Micrófono antes de la pantalla completa**
- El permiso del micrófono se pedía cuando aparecía el rival, en pleno duelo. El aviso del sistema sacaba al celular de la pantalla completa y no había cómo volver.
- Ahora `Voz.prepararPermiso()` lo pide antes:
  - al tocar "Pantalla completa", primero el micrófono y después la pantalla completa;
  - al tocar "Jugar 1 vs. 1" o "Sala privada".
- No pregunta si el permiso ya está dado o bloqueado, ni si la voz está apagada.
- Si tras el aviso el navegador no acepta ese mismo toque, se pide tocar otra vez.
- Si el sistema quita la pantalla completa sin que el jugador lo pida, aparece por 15 s el botón "⛶ Volver a pantalla completa".

**Pruebas**
- `npm test`: 151 de 151.
- Revisión en el navegador, con un servidor de prueba aparte y una cuenta de prueba:
  - en 844×390 y en 667×375 se ven las dos pestañas y todo cabe;
  - crear la cuenta lleva directo al menú;
  - con "Recordarme" la sesión queda en `localStorage`;
  - cerrar sesión desde Configuración vuelve al ingreso con el alias ya escrito;
  - al entrar sin "Recordarme" la sesión queda solo en la pestaña;
  - en vertical con pantalla táctil aparece el aviso de girar.

**Límites**
- El permiso del micrófono y la pantalla completa no se probaron en un teléfono real.
- iPhone en Safari no tiene pantalla completa: para eso hay que agregar DOMO a la pantalla de inicio.

### Siete mejoras: evento de Año Nuevo, juego instalable, amigos, ranking regional, giroscopio, vibración y cola por control · 14 de diciembre de 2026

Ninguna de estas mejoras vende ventajas y el dinero real sigue apagado.

**1. Evento de Año Nuevo en la Calle Volcada.**
- `shared/eventos.js` define `ano_nuevo_2027`, en hora de Chile (UTC−3): del 22 de diciembre de 2026 al 6 de enero de 2027, con la medianoche del 1 de enero.
- Hay un cartel en la portada:
  - antes del evento, un adelanto 14 días antes;
  - durante el evento, la cuenta regresiva a las 00:00 (en horas el último día) y después "¡Feliz Año Nuevo!".
  - Al tocarlo, deja elegida la Calle Volcada y abre la pestaña Evento del progreso. Sin cuenta, lleva a la práctica.
- Mientras dura el evento, la Calle Volcada se juega de noche y despejada, con fuegos artificiales (`client/src/render/fuegos.js`):
  - cohetes que suben por detrás de las fachadas y estallan sobre la calle;
  - un solo conjunto de puntos (700 en calidad mínima, 1600 en el resto);
  - un destello leve en la luz del cielo con cada estallido.
- Los fuegos no suenan a propósito, para que se oigan los pasos del rival.
- Tres misiones del evento (`server/progreso.js`, `p.eventos`):

| Misión | Meta | Premio |
| --- | --- | --- |
| `an_calle` | Jugar 6 partidas en la Calle Volcada | tarjeta "Fuegos sobre la Calle" + 300 XP |
| `an_cabeza` | 10 bajas a la cabeza | título "Pirotécnico" + 300 XP |
| `an_linea` | Ganar 4 duelos en línea | aspecto de arma "Champaña" + 400 XP |

- La práctica también suma, porque ahora informa el mapa, pero la misión en línea no avanza practicando.
- Los tres premios tienen `precio: null`: no se venden, solo se ganan. La tienda los muestra como "Del evento".
- Para probarlo antes de la fecha:
  - en el cliente, `?evento=ano_nuevo`;
  - en el servidor, `DOMMO_EVENTO=ano_nuevo`.

**2. Juego instalable (PWA).**
- Archivos nuevos:
  - `client/public/manifest.webmanifest`: pantalla completa, horizontal, colores de DOMO.
  - Íconos originales generados sin dependencias por `tools/iconos.js`: dos paralelogramos ámbar.
- El service worker lo genera el plugin `tools/vite-sw.js` en cada compilación.
- Lo que hace el service worker:
  - precarga el HTML, el código y los íconos;
  - la página va primero a la red y, sin conexión, usa la copia guardada;
  - `/assets/` se guarda la primera vez (los modelos y texturas van a un caché aparte que sobrevive a las versiones);
  - nunca intercepta `/api`, `/ws` ni `/salud`.
- Botón "Instalar":
  - en Android y en PC usa el aviso del navegador;
  - en iPhone explica "Compartir → Agregar a inicio".
- Sin conexión, la puerta de ingreso ofrece "Entrenar sin conexión" (práctica contra el bot). Las misiones y el rango no suman.

**3. Amigos.**
- `server/social.js` y `client/src/amigos.js`.
- Solicitudes por alias. Si los dos se piden, quedan como amigos de inmediato.
- Presencia: jugando, en sala, buscando, conectado o desconectado.
- Desde una sala privada propia, el botón "Invitar" (o "Invitar a un amigo" en la sala) manda la invitación:
  - le aparece al amigo como aviso con "Unirme" y "Ahora no";
  - vence a los 2 minutos;
  - hay que esperar 8 s entre una invitación y la siguiente.
- El encabezado muestra solicitudes pendientes y amigos en línea.
- Límites: 100 amigos y 30 solicitudes enviadas.

**4. Ranking por región de Chile.**
- `shared/regiones.js` tiene las 16 regiones.
- Cada jugador elige la suya en Torneos → "Ranking por región":
  - es opcional y se muestra en el perfil público;
  - la primera vez es libre; después se puede cambiar una vez cada 30 días.
- Para cada región se muestra:
  - una tabla con los 20 mejores puntajes, solo de quienes jugaron competitivo;
  - el campeón regional de la semana: más victorias competitivas, desde el lunes en hora de Chile;
  - un resumen de las 16 regiones, con su nivel (promedio de sus 5 mejores puntajes).

**5. Giroscopio.**
- `client/src/entrada/giroscopio.js` tiene tres modos: apagado, solo al apuntar y siempre.
- Sensibilidad propia y la opción de invertir el eje vertical.
- Convierte el giro del teléfono en giro de la vista según la orientación de la pantalla e ignora el temblor de la mano.
- En iPhone pide permiso al primer toque o al elegir el modo.

**6. Vibración.**
- `client/src/entrada/hapticos.js` envuelve el audio y vibra solo con los controles táctiles. Se puede apagar en Configuración.
- Vibra en estos casos:
  - disparo propio (como máximo uno cada 70 ms);
  - cuchillo;
  - impacto, con un patrón distinto si es a la cabeza;
  - daño recibido;
  - baja a la cabeza;
  - pisar grava, vidrio o chapa;
  - granada cercana.
- Los disparos y los pasos del rival no vibran.

**7. Competitivo separado por control.**
- Esto **ya existía**: `shared/emparejamiento.js` agrupa PC con PC y táctil con táctil, y el juego cruzado se juega solo si ambos lo aceptan.
- Lo nuevo:
  - en la cola, cada segundo se ve cuántos esperan con PC y cuántos con táctil;
  - después de 30 s sin rival del mismo control, si hay alguien con el otro, aparece "Aceptar juego cruzado" sin salir de la cola (mensajes `cola_info` y `cruzado`).

**Pruebas**
- `tests/mejoras7.test.js` tiene 12 pruebas:
  - fechas del evento y evento forzado;
  - misiones del evento por mapa, por partida en línea y con la práctica, y que los premios no se pueden comprar;
  - límite de cambio de región, ranking y campeón semanal;
  - flujo de amigos, presencia e invitaciones;
  - giroscopio y patrones de vibración;
  - service worker;
  - cola por WebSocket con `cola_info` y juego cruzado aceptado en espera;
  - API de amigos y regiones con una sala privada real;
  - servidor con `DOMMO_EVENTO`.
- `tests/cuentas.test.js` ahora espera `region` en el perfil público.
- `npm test`: 151 de 151.

**Revisión en el navegador** (servidor de prueba aparte en el puerto 8791, con cuentas de prueba):
- se ven el cartel, la noche y los estallidos en la Calle Volcada;
- la lista de amigos muestra estado y región;
- la invitación llega como aviso y "Unirme" entra al duelo;
- funcionan el ranking regional y los controles de giroscopio y vibración;
- en Edge:
  - el service worker se activa y la página es instalable, sin errores de manifiesto;
  - sin red, la página carga y la práctica contra el bot arranca.
- El panel de navegador integrado no permite registrar service workers, por eso la parte instalable se probó en Edge.

**Límites**
- iPhone no vibra: Safari no ofrece `navigator.vibrate`.
- El giroscopio y la instalación no se probaron en un teléfono real; la conversión de ejes está cubierta por pruebas.
- Sin conexión solo se puede practicar, y únicamente después de haber abierto el juego una vez con internet (así quedan guardados los modelos).
- La presencia de amigos se actualiza consultando cada 20 s, no al instante.
- Los fuegos son solo visuales y no tienen sonido.

### Quince mejoras de mapas · 14 de diciembre de 2026

Los cambios de esta sección son de mapa y presentación: no se compran ventajas y el dinero real sigue apagado.

**1. Pasada de arte.**
- Torre de Agua: tambores, cañería, manchas de aceite y edificios de fondo.
- Muelle de Vidrio: tablas del muelle, botes de pescadores afuera, boyas y faroles.
- Central Invernal: tenía la decoración exterior vacía. Ahora tiene un bosque nevado, la cordillera, chimeneas de ladrillo, torres de alta tensión y montículos de nieve.
- Todo queda fuera del área de juego y no tiene colisión.

**2. Vidrio que se rompe.**
- Las vitrinas del Muelle (`vida: 45`) se rompen con dos balas, sueltan esquirlas y luego se pueden cruzar.
- El servidor decide la rotura (`shared/dinamicos.js`, `danarCajas`) y la manda en la instantánea (`dinamicos.rotas`).
- Al empezar cada ronda, todo vuelve a su estado inicial.

**3. Puertas.**
- Portón corredizo en el callejón este de Torre de Agua, con su gemela en el otro lado.
- Se usa con E en PC o con el botón "Usar" en celular, que aparece solo junto a una puerta.
- No se cierra encima de un jugador.
- La navegación la cuenta como paso libre, así que el bot de práctica la abre.

**4. Zonas ruidosas.**
- `mapa.ruidosas` se refleja al lado B.
- En esas zonas también suena caminar (agachado no): grava bajo el andamio de Calle Volcada, vidrio molido junto a las vitrinas y la chapa del ducto en Torre de Agua.
- Cada material tiene su propio sonido sintetizado.

**5. Hora del día.**
- Hay día, atardecer y noche. De noche hay focos en las esquinas con zonas de sombra.
- En línea, la hora sale del código de la sala, así que los dos jugadores ven la misma luz. En práctica sale al azar; se puede fijar con `?hora=noche`.

**6. Clima por mapa.**
- Lluvia en Calle Volcada y el Muelle, neblina en Rapa Nui, nieve con viento en Paine y Central Invernal.
- Se puede forzar con `?clima=`.
- Con calidad mínima y en celular hay menos partículas.

**7. Rutas en altura.**
- Andamio con escalera sobre la vereda este de Calle Volcada (2,5 m).
- Escalera al techo del contenedor del Muelle.

**8. Flanco angosto.**
- Ducto junto al muro oeste de Torre de Agua: hay que pasar agachado y el piso de chapa suena.

**9. Madera destructible.**
- Las cajas y pallets de Torre de Agua y del Muelle aguantan de 5 a 8 tiros antes de romperse.

**10. Nombre de zona en el HUD.**
- Además de la esquina, al entrar a una zona nueva su nombre aparece un momento al centro de la pantalla.

**11. Mapa de calor al terminar.**
- Nuevo panel "Mapa de calor" en la pantalla final.
- Muestra por dónde anduviste (naranjo), dónde caíste (✕) con una línea desde donde te dispararon, y dónde lograste cada baja (○).
- Se dibuja con el plano compartido de `render/plano.js`.

**12. Rotación competitiva semanal.**
- Cada lunes (hora de Chile) descansa un mapa distinto en la cola competitiva (`rotacionCompetitiva`).
- El panel Competitivo dice cuál descansa.
- Las salas privadas, la práctica y los torneos pueden usar todos los mapas.

**13. Recorrido libre.**
- Nuevo rival "Recorrido libre": sin rival y sin reloj, con humo infinito.
- Columnas de color en el paso de cada ruta y un anillo en la zona de desempate.
- Muestra la trayectoria del humo antes de lanzarlo y numera dónde cayó cada humo.
- El cronómetro de recorrido existente mide los tiempos de cada ruta.

**14. Detalles chilenos.** Todos son originales y sin marcas.
- Carrito de sopaipillas como cobertura baja en Calle Volcada.
- Murales comunitarios dibujados por código en el segundo piso.
- Micro amarilla y kiosko junto a Entre Dos Casas.
- Banderines rojo, blanco y azul solo en septiembre; se pueden ver con `?fiestas`.

**15. Editor de mapas.**
- Se abre con "Editor de mapas" en Práctica.
- Cada pieza (muro, cobertura alta o baja, vitrina, tablas, portón) se refleja por el centro.
- "Validar" usa el mismo análisis que las pruebas, que ahora vive en `shared/mapas/analisis.js`. Revisa:
  - bases protegidas;
  - tres rutas transitables;
  - rutas parejas;
  - simetría.
- El mapa se guarda en el navegador y se comparte con un enlace `?editor=…`. "Probar en práctica" solo deja jugar un mapa válido.

**Pruebas.**
- `tests/mapas15.test.js` tiene 9 pruebas:
  - el vidrio se rompe y el mapa original no cambia;
  - la madera aguanta varios tiros;
  - el portón abre, deja pasar y no se cierra sobre nadie;
  - el estado se sincroniza entre servidor y cliente;
  - en un duelo de servidor, usar abre la puerta y disparar rompe el vidrio;
  - las zonas ruidosas se reflejan;
  - la rotación pasa por todos los mapas;
  - la hora es la misma para los dos jugadores;
  - el enlace del editor y su validación funcionan.
- `npm test`: 139 de 139. `npm run build`: OK.
- En un navegador contra un servidor local de prueba (no el de 8787) revisé, con capturas:
  - la noche con focos y el atardecer con lluvia;
  - la nieve y la decoración de Central Invernal;
  - las marcas del recorrido libre;
  - el vidrio roto con esquirlas;
  - el portón con la tecla E y el aviso del HUD;
  - el ducto, el andamio y el techo del contenedor;
  - el carrito, el mural, la micro, el kiosko y los banderines;
  - el editor (validación, reflejo y jugar el mapa);
  - el mapa de calor en la pantalla final.
- Durante las pruebas, el juego quedó expuesto en `window` solo en una compilación local. Lo revertí antes del commit.

**Límites.**
- Los mapas del editor se juegan solo en práctica. Las salas en línea usan los mapas oficiales: el servidor no acepta geometría enviada por un cliente.
- El dueño del mapa tiene que conectar la puerta y el vidrio en línea con dos clientes reales. La lógica del servidor está probada, pero no hubo un duelo con dos navegadores.
- La validación de "rutas parejas" del editor tolera 1 m, porque la rejilla de navegación de 25 cm da diferencias aunque el mapa sea simétrico.
- El clima es solo visual: no cambia la física ni el sonido.

### Veinte mejoras de retención, competencia y contenido · 13 de diciembre de 2026

Todo lo de esta sección es visual o de juego: no hay ventaja pagada y el dinero real sigue apagado.

**1. Primera partida guiada.**
- Botón "Primera partida guiada" en el menú. Se oculta una vez completada.
- Seis pasos en pantalla: comprar chaleco y humo, moverse, barrerse, asomarse, lanzar el humo y eliminar al bot quieto.
- La ronda de compra no avanza hasta comprar. En la guiada el dinero inicial alcanza para los dos artículos.
- Premio, una sola vez: 200 XP y 100 fichas (`POST /api/progreso/tutorial`).

**2 y 5. Misiones y racha.**
- Cada día hay tres misiones diarias y cada semana dos semanales, iguales para todos (salen de la fecha). Ejemplos: granadas lanzadas, rondas ganadas, bajas a la cabeza, rondas ganadas usando humo.
- Recompensas: 150 XP + 20 fichas cada diaria; 500 XP + 80 fichas cada semanal.
- La práctica contra el bot también suma, con topes y con 45 s mínimos entre informes. Las misiones marcadas "en línea" solo avanzan en línea.
- Racha de días: entrar cada día suma XP. Saltarse un día no la corta; dos días sí.

**3 y 4. Pase de temporada gratis y temporadas.**
- La temporada dura 8 semanas. El pase tiene 30 niveles de 400 XP cada uno.
- Cada nivel da fichas. Los niveles 5, 10, 15, 20 y 30 dan objetos exclusivos: títulos, los aspectos Glaciar y Brasa, y la tarjeta Aurora.
- Al cambiar de temporada:
  - quien jugó 5 o más competitivas recibe una insignia con su rango;
  - el puntaje se acerca a la mitad hacia el inicial;
  - se vuelve a calibrar con 5 partidas.

**6. Cámara de la muerte.**
- Al morir, en la pausa entre rondas se repiten los últimos ~3,5 s desde los ojos del rival, con el aviso "Así te vio …".

**7. Sonido con más posición.**
- Eco de sala (reverberación) al estar bajo techo.
- La recarga del rival se oye según su distancia y su lado.
- Pasos distintos sobre madera, nieve y agua.

**8. Armas nuevas.**
- **Subfusil:** cadencia alta, más movilidad y menos alcance.
- **Escopeta:** 8 perdigones en cono. A quemarropa mata de un tiro y de lejos pierde mucho.
- Cada perdigón se calcula en el servidor y el daño se suma en un solo golpe.
- Las dos tienen modelo en primera persona, retroceso y sonido propios.

**9. Bono por derrotas seguidas.** Cada ronda perdida seguida paga $5 más, hasta $15 extra. Ganar lo reinicia. La pantalla lo avisa en "Ronda perdida".

**10. Dos mapas 1 vs. 1 nuevos.** Los dos tienen tres rutas parejas y simetría verificada por las pruebas.
- **Torre de Agua:** chico y vertical.
  - Pasarelas a 2,5 m con escalera de peldaños de 0,42 m. Comprobé en la simulación que se sube.
  - Se puede pasar por debajo de las pasarelas.
  - Al centro hay una torre de ladrillo que tapa el eje.
- **Muelle de Vidrio:** orillas con agua baja, con pasos que salpican.
  - Tiene vitrinas de vidrio: se ve a través de ellas y las balas también pasan. Lo comprobé con `resolverAtaque`: 34 de daño a través del vidrio.
- Portadas propias, renderizadas desde el juego: `client/public/portada/torre-de-agua.webp` y `muelle-de-vidrio.webp`.

**11. Clips para compartir.**
- El juego graba en memoria los últimos ~8–16 s de la partida.
- Se guardan con **F8** o con el botón "Guardar video" del final: en celular se abre el menú Compartir y en PC se descarga.

**12. Desafíos y rivalidades.**
- "Compartir sala" arma un texto de desafío listo para WhatsApp o redes, con mapa, arma y enlace (`?reto=Alias`).
- Al abrir el enlace aparece "X te desafía".
- La pantalla final muestra el historial contra ese rival (por ejemplo, 3–2), y el perfil también.

**13. Copa semanal.**
- Se crea sola cada semana para el sábado a las 18:00 (hora de Chile). Si el sábado ya pasó, muestra la del próximo.
- Tiene 8 cupos, y arma y mapa rotan cada semana.
- Hay una tabla pública con el ranking de campeones y las últimas finales, en Torneos → "Ver la copa de esta semana" (`GET /api/torneo/semanal`).

**14. Modo espectador.**
- Las salas privadas se pueden mirar con `?mirar=CÓDIGO` o con "Compartir para mirar", hasta 8 espectadores.
- Se ve una vista táctica en vivo: mapa, jugadores con nombre y vida, humo, marcador, reloj y eventos.
- Las salas competitivas no se pueden mirar, para que nadie pase información.

**15. Perfil público.**
- Muestra nivel, racha, insignias, precisión, bajas y cabezas, arma favorita y mapa más ganado.
- Se comparte con `?perfil=Alias`, y se puede buscar por alias y ver la rivalidad.

**16. Antitrampas en el servidor.**
- El servidor marca el duelo para revisión si ve:
  - giros bruscos (más de 1,1 rad en un tick) seguidos de impacto, 3 o más veces;
  - más del 80 % de impactos a la cabeza con 15 o más impactos.
- Las marcas quedan en `datos.revision` y en el registro `[antitrampas]`; no se banea a nadie automáticamente.
- Botón "Reportar" en la pantalla final (`POST /api/reporte`).

**17. Emparejamiento por región.**
- La región sale de la zona horaria (cl, ar, br, mx, …).
- Primero empareja con la misma región, o con el Cono Sur como cercano. Otra región lejana solo después de 20 s de espera.

**18. Servidor dedicado en Santiago (configuración lista).**
- `Dockerfile` y `fly.toml` (Fly.io, región `scl`; alternativas `gru` o `eze`), con disco para los datos, chequeo de `/salud` y una máquina siempre encendida.
- **Falta (lo hace el dueño de la cuenta):**
  1. crear la cuenta de Fly.io;
  2. confirmar la región con `fly platform regions`;
  3. ejecutar los pasos que están al comienzo de `fly.toml`;
  4. poner `VITE_SERVIDOR` en Vercel.

**19. Modo de rendimiento automático.**
- Si el juego baja de 40 FPS, reduce la resolución, hasta 3 veces, y avisa.
- Si aun así no alcanza, recuerda un nivel gráfico más bajo para la próxima partida (en "auto").

**20. Tienda solo de cosméticos.**
- Vende aspectos de arma (tiñen el arma en primera persona), tarjetas de perfil y títulos, todo con fichas ganadas jugando.
- Los paquetes en pesos se muestran con su precio, pero el botón está apagado y el servidor responde `pago_real_desactivado` (403).

**Archivos nuevos:**
- `shared/progreso.js` y `server/progreso.js`;
- `client/src/progreso.js`, `client/src/clip.js` y `client/src/espectador.js`;
- `tests/mejoras20.test.js`;
- `Dockerfile`, `.dockerignore` y `fly.toml`.

**Archivos modificados:**
- `shared/`: `duelo.js`, `constantes.js`, `retroceso.js`, `economia.js`, `emparejamiento.js` y `mapas/arenas.js`;
- `server/`: `servidor.js`, `api.js`, `cuentas.js` y `torneos.js`;
- `client/src/`: `juego.js`, `juegoEnLinea.js`, `main.js`, `red.js`, `torneos.js`, `audio.js`, `hud.js`, `calidades.js`, `render/arma.js`, `render/brazos.js`, `render/arenas.js` y `arena.css`;
- `client/index.html`.

**Pruebas.**
- `npm test`: 130 correctas, 0 fallidas. Hay 10 pruebas nuevas, que cubren:
  - misiones, práctica con topes, racha, cambio de temporada y tienda;
  - escopeta y subfusil, y bono por derrotas;
  - región en el emparejamiento, antitrampas y copa semanal (incluido el caso del domingo).
- `npm run build`: correcto.

**En el navegador**, con un servidor local temporal (puerto 8791) y una cuenta de prueba:
- **Progreso:** cargan las cuatro pestañas. Al entrar aparece el aviso de racha.
- **Partida guiada:** recorrí los 6 pasos. Al final da 200 XP + 100 fichas y el botón desaparece.
  - Aquí encontré y corregí un error: el dinero inicial no alcanzaba para el humo y la guía quedaba trabada en el paso 1.
- **Cámara de la muerte:** se activa al morir y muestra "Así te vio Rival".
- **Escopeta:** mata de un tiro a 4 m. Corregí que la vida del rival quedaba en negativo.
- **Subfusil:** su modelo se ve en las manos.
- **Torre de Agua:**
  - Corregí que la torre central bloqueaba 3,6 m sin verse: ahora tiene base de ladrillo del mismo tamaño.
  - Al mismo tiempo saltó el modo de rendimiento, con su aviso.
- **Muelle de Vidrio:** se ven las vitrinas, el agua y el muelle.
- **Espectador:** con una sala real de dos jugadores, la vista táctica muestra el mapa, los dos jugadores, el marcador y el reloj. Un código inexistente responde `sala_inexistente`.
- **Tienda:**
  - comprar con fichas y equipar funciona;
  - con fichas insuficientes no deja comprar;
  - los objetos del pase no se compran;
  - el paquete en pesos responde 403.
  - Aquí corregí que el paquete pedido por id daba "artículo" en vez de 403.
- **Copa semanal:** muestra "sábado 19, 18:00". Corregí que, pasado el sábado, mostraba una hora del lunes.

**Pendiente.**
- **Clips:** la grabación arranca sin errores, pero no descargué un video en esta revisión.
- **Partida en línea con dos personas:** no la jugué con las armas y los mapas nuevos; lo de en línea lo probé por WebSocket con scripts.
- **Servidor en Santiago:** necesita la cuenta del dueño.
- **Antitrampas:** las marcas no tienen todavía un panel para revisarlas; se leen en los datos y en el registro.
- **Los dos mapas nuevos** usan modelos simples: falta una pasada de arte.

### Dirección del daño, segundo disparo, asomarse y granadas · 13 de diciembre de 2026

**Marcador de acierto y dirección del daño.**
- La X de acierto es más gruesa; si el tiro mata, sale roja y más grande.
- Al recibir daño aparece una flecha roja alrededor de la mira que apunta hacia quien disparó, relativa a hacia dónde miras. Dura ~1,6 s.
- Archivos: `client/src/hud.js` y `client/src/estilos.css`.

**Segundo botón de disparo (celular).**
- `disparar2`: botón Disparar a la izquierda, para el pulgar izquierdo.
- Mientras cualquiera de los dos siga apretado, se sigue disparando.
- Se puede mover y agrandar en el editor de botones.
- El botón de compra del chaleco se movió a (0,22; 0,24).

**Asomarse por las esquinas.**
- PC: mantener **Z** (izquierda) o **X** (derecha). Celular: botones ◀ ▶, que se alternan.
- Los ojos se corren hasta 0,36 m al costado. La cabeza se corre entera, el torso a medias y las piernas no.
- No se puede asomar a través de una pared. Asomado se avanza a lo más caminando.
- La cámara se ladea un poco y el modelo del rival inclina el torso.
- Se calcula en la física compartida y lo decide el servidor (`shared/fisica.js`, `shared/impactos.js`). El bot de práctica le apunta a la cabeza asomada.

**Granadas de humo y cegadora.**
- Cada una cuesta $10 en el tiempo de compra. Se tiene una de cada tipo como máximo; se pierden al morir y se conservan si se sobrevive.
- PC: **G** humo, **H** cegadora. En el tiempo de compra la tecla compra; con la ronda en juego, lanza. En celular hay botones Humo y Ceg., que muestran $10 cuando se pueden comprar.
- La granada vuela con arco, rebota en paredes y suelo, y estalla al cumplir la mecha: 1,6 s el humo y 1,3 s la cegadora.
- **Humo:** una nube de 3,6 m de radio que dura 13 s y tapa la vista, pero no las balas. Desde adentro se ve todo gris. El bot no ve a través del humo.
- **Cegadora:** deja la pantalla en blanco y con pitido, hasta 3,2 s, según la distancia, si se mira hacia ella y si hay paredes en medio. El bot cegado no ve ni dispara.
- En línea el servidor decide el lanzamiento, el humo y la ceguera (`shared/duelo.js`, eventos `granada`, `humo` y `cegadora`). El cliente repite el vuelo con la misma física para dibujarlo.
- Archivos nuevos: `shared/granadas.js` y `client/src/render/granadas.js`.

**Pruebas.**
- `npm test`: 118 de 118. Nuevo `tests/granadas.test.js` con 6 pruebas:
  - asomarse y el límite de las paredes;
  - el vuelo, el rebote y la mecha;
  - el humo que tapa la vista y se disipa;
  - la cegadora según la distancia, la orientación y las paredes;
  - la compra y la pérdida al morir;
  - el flujo completo en el duelo autoritativo.
- `npm run build`: OK.
**Revisión en pantalla y correcciones (sesión original, mismo día).**
- Práctica en el navegador de la app (844×420, servidor de prueba con datos temporales y cuenta de prueba).
- **Compra:** G y H en la previa compran humo y cegadora ($10 cada una; con $20 quedan en $0). Luego lanzan.
- **Humo, problema:** la nube se creaba y la densidad en cámara funcionaba (pantalla gris al estar adentro), pero desde afuera la nube no se veía. Usaba la textura de polvo de los impactos, que se desvanece muy rápido. Con el gris de los muros quedaba casi transparente.
- **Humo, corrección:** ahora usa una textura propia de bocanada (núcleo casi opaco y borde con grumos), 22 bocanadas, gris claro sin el ajuste de tono de la escena (`client/src/render/granadas.js`). Comprobado a 9 m: tapa la vista de verdad.
- **Cegadora:** la pantalla queda en blanco (opacidad 1) y a los 3 s va en 0,5.
- **Asomarse:** a la derecha la cámara se corre 0,36 m a la derecha y se ladea; a la izquierda, lo mismo al revés. Al soltar vuelve a 0.
- **Flecha de daño:** un tiro desde la derecha la gira 90°, desde atrás 180° y desde la izquierda −90°. Se ve roja al costado de la mira.
- **Modelo del rival, problema:** se inclinaba hacia el lado correcto, pero la cabeza se corría solo 0,14 m mientras el servidor corre su zona de impacto 0,36 m. Al apuntar a la cabeza visible se fallaba.
- **Modelo del rival, corrección:** ahora el torso también se desplaza y se inclina más. La cabeza queda a 0,32 m (`client/src/render/personaje.js`).
- `npm test`: 118 de 118.
- **Túnel:** se reinició el servidor del puerto 8790 con esta versión. Mismo enlace.
- **Pendiente:** un duelo en línea real entre dos personas con asomarse y granadas, y probarlo en un celular.

### Ingresar con la cuenta antes de jugar · 13 de diciembre de 2026

**Pedido.** Hay que ingresar a la cuenta antes de comenzar el juego, para que cargue toda su información antes.

**Qué cambió.**
- Al abrir el juego aparece primero la pantalla de cuenta ("Ingresa para jugar"): Ingresar, Crear cuenta o Recuperar acceso.
- No se puede volver al menú sin sesión: el botón Volver queda oculto.
- Con una sesión guardada en el navegador, muestra "Cargando tu cuenta…", carga el perfil (alias, rango, puntaje y billetera de prueba) desde el servidor y recién entonces abre el menú, con el alias ya puesto.
- Si la sesión venció, lo avisa y pide ingresar de nuevo.
- Si no hay conexión con el servidor, lo dice y ofrece **Reintentar**.
- Lo que antes se hacía al abrir la página espera a que la cuenta esté cargada: unirse por invitación (`?sala=`), volver a una sala en curso, abrir un torneo por enlace, la intro y los enlaces de prueba `?auto` y `?minijuego`.
- Cerrar sesión vuelve a esta pantalla de ingreso.
- Archivos: `client/src/cuenta.js` (`exigirCuenta`), `client/src/main.js` (el arranque pasa a `arrancar()`), `client/index.html` y `client/src/arena.css`.
- **Límite:** el servidor todavía acepta jugadores sin cuenta. La exigencia está en la página. Si hace falta que el servidor también la exija, es un cambio aparte.

**Prueba (navegador de la app, servidor de prueba aparte con datos temporales).**
- Sin sesión, con un enlace de invitación: aparece la pantalla de ingreso, sin menú ni Volver.
- Al crear una cuenta de prueba: entra al menú con el alias cargado, el resumen "Calibrando (0/5) · Disponible $0" y el código de la invitación ya puesto.
- Al recargar la página: entra directo al menú.
- Al cerrar sesión: vuelve a "Ingresa para jugar".
- `npm test`: 112 de 112.
- Captura: `docs/capturas/puerta-cuenta.jpg`.

### Botones táctiles corridos, interruptor de micrófono y barrida · 13 de diciembre de 2026

**Botones que se activaban corridos (celular).**
- **Problema.** El usuario jugó en su celular y al apretar un botón se activaba otro, como si las posiciones estuvieran corridas.
- **Causa.** El juego decidía qué botón se tocó con `document.elementFromPoint(x, y)`. En celulares esas coordenadas pueden no coincidir con lo dibujado: zoom de la página, barra de direcciones que aparece o desaparece, entrada y salida de pantalla completa.
- **Arreglo, en dos partes:**
  - Ahora se usa el elemento que el propio navegador marcó como tocado (`touch.target`), así que el botón activado es siempre el que está bajo el dedo.
  - Además, durante la partida táctil se fija el zoom de la página en 1 (`maximum-scale=1, user-scalable=no`) y se restablece al volver al menú.
- **Archivos:** `client/src/entrada/tactil.js` y `client/src/main.js`.

**Interruptor del micrófono arriba de la pantalla.**
- Reemplaza al botón grande "Hablar" (mantener para hablar). Es un interruptor pequeño 🎙 arriba a la derecha, junto a la pausa, en todos los duelos en línea, en celular y en PC.
- Encendido: el micrófono queda abierto todo el rato. Apagado: no se transmite nada, pero se sigue oyendo al rival.
- En PC la tecla **K** hace lo mismo.
- Si el navegador bloquea el micrófono, el interruptor se pone rojo.
- La elección se guarda.
- En Configuración → Audio y en las opciones del duelo, la lista de voz ahora dice "Micrófono apagado / encendido / Voz desactivada".
- Se quitó el botón Hablar del editor de botones.

**Barrida.**
- Al tocar **Arrastrarse** (tecla P en PC) yendo a la carrera (al menos el 80 % de la velocidad de carrera, sin caminar ni ir agachado), el jugador ya no se tiende: se barre.
- Sale agachado a 1,7 veces la velocidad de carrera y desliza 0,8 s, perdiendo velocidad poco a poco. Recorre unos 5,8 m, contra ~4,3 m corriendo en el mismo tiempo (un 35 % más).
- Al terminar se levanta, salvo que tenga activado agachar. Arrastrarse queda apagado solo, para no tenderse al final.
- Hay 0,8 s de espera entre barridas.
- Quieto o caminando, Arrastrarse sigue tendiéndose como antes.
- Al ir más rápido que corriendo, la precisión es la peor posible: barrerse sirve para cruzar, no para disparar.
- Se calcula en la física compartida (`shared/fisica.js`), así que el servidor y la predicción del cliente coinciden. Constantes en `shared/constantes.js`.

**Pruebas.**
- `npm test`: 112 de 112. Se agregó `tests/barrida.test.js`:
  - la barrida es más rápida que correr y no termina tendido;
  - quieto o caminando se tiende como antes;
  - no se pueden encadenar barridas.
- Duelo en línea de prueba en el navegador de la app, en tamaño celular horizontal (844×390):
  - el interruptor aparece junto a la pausa, sin el botón Hablar;
  - al tocarlo se enciende, se guarda "abierto" y, como el navegador de prueba no tiene micrófono, se pone rojo; al tocarlo otra vez vuelve a apagado;
  - el zoom queda fijo durante la partida.
- Toques simulados sobre los botones: cada toque activó el botón bajo el dedo, y tocar Arrastrarse corriendo disparó la barrida (el botón se apagó solo).
- Captura: `docs/capturas/interruptor-microfono.jpg`.
- **Pendiente:** probar en un celular real.

### Configuración antes de entrar a la partida · 13 de diciembre de 2026

**Dónde se abre.** Un botón **⚙ Configuración** en:
- la barra del menú (reemplaza a "Ajustes");
- el pie del panel de cada modo, junto a Jugar, Crear sala o Buscar rival;
- la sala de espera y la pantalla de carga del duelo;
- las opciones del duelo en línea (Esc o el botón II).

Se abre como una ventana encima de la pantalla actual. Se cierra con **Listo** o con **Esc** y vuelve a la misma pantalla. Mientras está abierta, las teclas no llegan al juego. Todo se guarda solo en el navegador del dispositivo.

**Pestañas.**
- **Controles:** tipo de controles (automático, teclado y mouse, táctiles); sensibilidad del mouse, invertir eje y mira en PC; teclas de combate; sensibilidad táctil, zona muerta del joystick, invertir eje y mira táctil; ayuda de teclas.
- **Botones táctiles:** editor visual de la pantalla del celular.
  - Cada botón se arrastra a su lugar. Se elige tocándolo y se cambia su tamaño (60 % a 170 %).
  - También hay un tamaño para todos los botones (70 % a 150 %) y una opacidad (25 % a 100 %; el botón apretado se ve más). "Restaurar botones" vuelve todo al original.
  - Incluye el botón **Hablar** del chat de voz.
  - Marca la zona del joystick (42 % izquierdo) y la de mirar.
  - Botón "Editar a pantalla completa": en el celular, el editor ocupa toda la pantalla y se ve exactamente como en la partida, con − / + para el tamaño y Listo.
  - Con teclado, las flechas mueven el botón elegido y + / − cambian su tamaño.
  - Si los cambios se hacen con una partida en pausa, los botones se rearman al cerrar la configuración.
- **Audio y micrófono:**
  - volumen general, radio, efectos, música de espera y voz del rival;
  - modo de voz;
  - elección del micrófono (la lista muestra los nombres después de dar permiso);
  - volumen de tu micrófono (50 % a 200 %, con un nodo de ganancia antes de enviar la voz);
  - "Reducir ruido de fondo y nivelar tu voz" (supresión de ruido y control automático de ganancia del navegador);
  - **Probar micrófono:** barra de nivel y aviso de "muy bajo", "bien" o "muy fuerte". El audio de la prueba solo se mide, no suena, para evitar eco. Se detiene sola a los 20 s.
  - Un cambio de micrófono o de reducción de ruido durante un duelo vuelve a pedir el micrófono con la nueva elección.
- **Gráficos:**
  - calidad, con una línea que explica qué incluye: sombras, reflejos, sombreado ambiental y tamaño de texturas;
  - resolución (100, 85, 70 o 50 %);
  - brillo (70 % a 150 %);
  - contador de FPS en la partida;
  - mediciones de rendimiento.
  - La calidad cambia desde la próxima partida. La resolución y el brillo se aplican al instante, también en una partida en curso.
- **Pantalla y mira:** pantalla completa, color de la mira, tamaño de la mira (60 % a 200 %) con vista previa, ver la intro, fichas de personajes y planos de mapas.

El campo de visión sigue fijo en 50°.

**Archivos.**
- `client/src/configuracion.js` (nuevo): ventana, pestañas, editor de botones, micrófono, imagen, mira y FPS.
- `client/index.html`: la ventana `#configuracion` y los botones `data-abrir-config`. Se quitaron el modo de panel "Ajustes" y los deslizadores de posición de botones.
- `client/src/entrada/tactil.js`: `botonesConfigurados()` sanea posición (2–98 % y 4–96 %), tamaño propio y tamaño general; también tiene `BOTON_HABLAR`.
- `client/src/voz.js`: `restriccionesMicrofono()`, y `configurar()` acepta micrófono, reducción de ruido y ganancia.
- `client/src/juego.js`: `aplicarImagen()` (brillo y resolución).
- `client/src/main.js`, `client/src/entrada/ajustes.js`, `client/src/estilos.css`, `client/src/arena.css`.
- Prueba nueva: `tests/configuracion.test.js`.

**Pruebas.**
- `npm test`: 110 de 110. `npm run build`: correcto.
- En el navegador, en PC y en 844 × 390 (celular horizontal):
  - se arrastró Disparar y se guardó; se agrandó con +;
  - el editor a pantalla completa funcionó y se cerró con Esc;
  - la prueba de micrófono con un tono simulado dio "Se te escucha bien";
  - al quitar la reducción de ruido, el micrófono se pidió de nuevo sin ella;
  - en una práctica con controles táctiles se aplicaron la posición, el tamaño (×1,2 y luego ×1,3 tras cambiarlo en pausa) y la opacidad de los botones, además del brillo, la mira cian más grande y el contador "58 FPS";
  - la consola no mostró errores.
- Capturas en `docs/capturas/configuracion-botones.jpg` y `configuracion-en-partida.jpg`.

**Pendiente de validar.**
- El editor en un celular real (arrastre con el dedo y pantalla completa).
- La lista de micrófonos en Android e iOS.
- El volumen del micrófono con un micrófono real durante un duelo.

### Voz con el rival por micrófono · 13 de diciembre de 2026

**Cómo se usa.**
- En duelos en línea (sala privada, competitivo y torneos) los dos jugadores pueden hablarse. También funciona en la sala de espera, cuando ya entraron ambos.
- Modo por defecto: mantener **K** para hablar. En celular aparece un botón redondo **Hablar** a la izquierda, que se mantiene presionado.
- La tecla V ya estaba ocupada (plano). K se quitó de la lista de teclas reasignables.
- En Ajustes → Pantalla y audio:
  - "Voz con el rival": *Mantener K (o Hablar)*, *Micrófono abierto* o *Apagada*.
  - "Voz del rival": volumen.
- El mismo selector de modo está en el menú del duelo (Esc).
- El navegador pide permiso para el micrófono la primera vez que hablas (o al empezar, con micrófono abierto).
- Usa supresión de eco y de ruido y control automático de ganancia del navegador.

**HUD.** Bajo el nombre del lugar aparecen:
- "● Hablando" (verde) mientras transmites;
- "● Rival hablando" cuando llega su voz;
- un aviso si el micrófono está bloqueado, si no hay micrófono o si no se logró la conexión directa.

La ayuda de teclas muestra "K hablar". Captura: `docs/capturas/voz-rival.jpg`.

**Cómo funciona.**
- El audio va directo entre los dos navegadores (WebRTC). No pasa por el servidor del duelo ni se graba.
- El servidor solo reenvía al otro jugador de la sala los mensajes para conectarlos (oferta, respuesta y candidatos). Tienen un tope de 12 KB por mensaje y 40 por segundo (`case 'voz'` en `server/servidor.js`).
- El lado A ofrece y el lado B responde. Si B llega después, avisa con `listo`. Si el rival recarga la página, se vuelve a conectar solo.
- El micrófono entra y sale sin renegociar (`replaceTrack` y `enabled`).
- *Apagada* cierra la conexión, suelta el micrófono y avisa al rival.
- Para descubrir la dirección pública se usan los servidores STUN públicos de Google.
- No hay servidor TURN (relevo). En redes muy cerradas, como algunas redes móviles o corporativas, la voz puede no conectar; el HUD lo indica y el duelo sigue normal.
- El micrófono solo se puede usar en páginas https o en localhost. En Vercel sirve; por IP de la red local (http) el navegador lo bloquea.
- Archivos:
  - `client/src/voz.js` (nuevo);
  - `client/src/red.js` (`enviarVoz` y evento `voz`);
  - `client/src/main.js`, `client/src/hud.js`, `client/index.html`, `client/src/estilos.css`, `client/src/entrada/teclado.js`;
  - `server/servidor.js`.

**Pruebas.**
- Prueba nueva en `tests/servidor.test.js`. El servidor pasa las señales solo al rival, nunca al que las envía. Ignora las señales sin sala, las de más de 12 KB y las que superan 40 por segundo.
- 106/106 pruebas y compilación correctas.
- En el navegador, con dos pestañas en una sala privada y un micrófono simulado (un tono):
  - al mantener K en A, B recibe el audio y muestra "● Rival hablando";
  - al soltar, el indicador se apaga;
  - lo mismo funciona de B hacia A;
  - pasar a *Apagada* corta la voz, y volver a *Mantener K* reconecta solo.
  - No hubo errores en la consola.

**Pendiente.**
- Probar con micrófonos reales entre dos redes distintas.
- Revisar en un celular la posición del botón Hablar.

### Publicación para probar en línea: página en Vercel y servidor en Render · 13 de diciembre de 2026

**Por qué dos servicios.** Vercel puede alojar la página del juego, pero no el servidor del duelo:
- sus funciones cortan el WebSocket al llegar a su duración máxima (5 minutos en el plan gratis);
- dos jugadores pueden caer en instancias distintas, y las salas viven en la memoria de una sola, así que el código de sala no los juntaría;
- no hay disco permanente para cuentas y billetera.

Por eso la página va en Vercel y el servidor autoritativo (`server/servidor.js`, sin cambios de lógica) va en Render, que mantiene un proceso Node encendido con WebSocket.

**Cambios.**
- `client/src/servidor.js` (nuevo): dirección del servidor. Por defecto es el mismo origen (`npm run jugar` y `npm run dev` siguen igual). Compilando con `VITE_SERVIDOR=https://…onrender.com`, la API (`cuenta.js`), `/salud` (`main.js`) y el WebSocket (`red.js`) van a esa dirección.
- `server/servidor.js`: CORS en `/api/*` y `/salud`, con respuesta a la consulta previa `OPTIONS`. La sesión viaja en `Authorization`, sin cookies. Los orígenes permitidos se fijan con `DOMMO_ORIGENES` (lista separada por comas; por defecto todos).
- `render.yaml` (Blueprint de Render): servicio web gratis, Node 22, `npm install --omit=dev`, `node server/servidor.js`, chequeo en `/salud`.
- `vercel.json`: `npm run build` y salida `dist/`. En el proyecto de Vercel se define la variable `VITE_SERVIDOR`.
- `.gitignore` y `.gitattributes`: el repositorio deja fuera `node_modules`, `dist`, `datos`, `docs/capturas` y las imágenes sueltas de la raíz. `package.json` pide Node 22 o superior.

**Arreglo encontrado al probar.** En línea, cuando el rival era Vega, el mapa no cargaba ("No se pudo preparar el mapa"). El cálculo del agarre por contacto buscaba dedos articulados que la malla de Vega no tiene. Ahora `prepararAgarre` (`client/src/render/personaje.js`) deja esas manos con su pose propia.

**Pruebas.**
- Prueba de CORS y WebSocket contra un servidor en otro puerto: la consulta previa responde 204 con el origen permitido, un origen no permitido no recibe permiso y el WebSocket abre.
- Página servida en `localhost:4173`, compilada con `VITE_SERVIDOR=http://127.0.0.1:8899` y servidor en `8899`: dos pestañas crearon y se unieron a la misma sala privada y el duelo empezó (HUD con "¡Adelante!"), sin errores en la consola.
- 105/105 pruebas y compilación correctas.

**Límites del plan gratis de Render.**
- Se duerme tras unos 15 minutos sin uso; la primera conexión después tarda alrededor de 50 s.
- Su disco no es permanente: cuentas y billetera de prueba se reinician al reiniciarse el servicio.
- El dinero real sigue desactivado: solo CLP de prueba.

**Publicado · 13 de diciembre de 2026.**
- Juego: **https://dommo-three.vercel.app** (proyecto `dommo` en Vercel, compilado desde la rama `main` de GitHub con `VITE_SERVIDOR=https://dommo-servidor.onrender.com`).
- Servidor: **https://dommo-servidor.onrender.com** (Blueprint `dommo` en Render, plan gratis). `/salud` responde `{"ok":true}` y la consulta previa de CORS responde 204.
- Código: https://github.com/maketrixspa-hash/DOMMO (repositorio público; `datos/`, `.env` y las capturas quedan fuera).
- Render se conectó con la dirección pública del repositorio, sin dar permisos de GitHub. Vercel se desplegó por la misma vía.
- Consecuencia: ni Render ni Vercel se actualizan solos al subir cambios.
  - Render: botón *Manual Deploy* en su panel.
  - Vercel: un nuevo despliegue desde la conexión de Vercel (lo hace Claude).
- Prueba en la versión publicada, desde Chrome:
  - una pestaña creó una sala privada y otra se unió con el código;
  - el duelo empezó en el Patio Ferroviario, con ~220 ms de latencia hacia el servidor en Oregón (EE. UU.).
  - Captura: `docs/capturas/duelo-publicado.jpg`.

**Pendiente.**
- Una partida real entre dos personas, cada una en su red.
- Revisar la latencia desde Chile.

### Jugar en línea desde el PC con baja latencia (túnel de Cloudflare) · 13 de diciembre de 2026

**Por qué.** El servidor gratis de Render está en Oregón (EE. UU.) y desde Chile marcó ~220 ms. Ningún alojamiento gratis sin tarjeta tiene servidor en Santiago. La alternativa gratis inmediata es que el PC del anfitrión sea el servidor.

**Cómo funciona.**
- `npm run tunel` (nuevo, `tools/tunel.js`) levanta el servidor de DOMMO en el puerto 8790. Ese servidor entrega la página, la API y el WebSocket por el mismo origen. Los datos de prueba van aparte, en `datos/tunel.json`.
- El mismo comando abre un túnel rápido de Cloudflare (`cloudflared`, gratis y sin cuenta), que da una dirección pública `https://….trycloudflare.com`.
- Cloudflare tiene nodos en Santiago (el túnel se conectó por `scl01` y `scl06`), así que el tráfico no sale de Chile.
- Al ser https, el micrófono del chat de voz funciona.
- La dirección cambia cada vez que se abre el túnel.
- El PC tiene que quedar encendido mientras se juega.
- El servidor propio del usuario en el puerto 8787 no se tocó.
- Requisito: `cloudflared` instalado con `winget install --id Cloudflare.cloudflared -e` (ya instalado en este PC, en `C:\Program Files (x86)\cloudflared`).

**Prueba.**
- Por el túnel, desde Chrome, una pestaña creó una sala privada y otra se unió; el duelo empezó.
- El HUD marcó entre 24 y 75 ms, contra ~220 ms con Render.
- `/salud` respondió por el túnel.
- `npm run tunel` probado en el puerto 8791: imprime la dirección y la ubicación del túnel, y al cerrarlo no deja procesos abiertos.
- Captura: `docs/capturas/duelo-tunel.jpg`.

### Daño del gancho al impacto, trazadoras y marcas de bala visibles · 12 de diciembre de 2026

**El gancho golpea cuando la animación llega al frente.**
- Antes el daño de 50 entraba en el mismo instante del clic derecho.
- Ahora el clic lanza el gancho (empieza la animación) y el daño llega 0,3 s después, en el cuadro clave de impacto (0,5 de los 0,6 s del golpe). Valor: `CUCHILLO.golpes.gancho.impacto` en `shared/constantes.js`.
- El golpe se apunta con la mira de ese instante: si el rival sale del alcance mientras barres, no le pega.
- Guardar el cuchillo a mitad del gancho, morir o terminar la ronda lo cancela.
- El corte rápido (clic izquierdo, 10) sigue golpeando al instante.
- En línea:
  - el servidor emite un evento nuevo `golpe` al lanzar, para que el rival vea la animación a tiempo;
  - el evento `disparo` con el daño llega 0,3 s después y ya no repite la animación;
  - el tiempo que falta (`golpePendiente`) viaja en el estado propio para reconciliar la predicción, y se oculta al rival.
- Archivos: `shared/jugador.js`, `shared/duelo.js`, `client/src/juego.js`, `client/src/juegoEnLinea.js`, `client/src/ejercicioArena.js`.

**Trazadora tenue en cada tiro.**
- Un trazo fino y cálido viaja desde la boca del arma hasta el impacto (o hasta el alcance si no pega en nada), a 320 m/s visuales, con 5 m de largo, punta casi blanca y cola que se vuelve transparente.
- Es solo visual: el tiro sigue siendo instantáneo.
- No se dibuja en el primer 1,2 m (cerca de la cámara se vería grueso). De lejos mantiene un grosor mínimo en pantalla para no quedar bajo un píxel.
- Mezcla normal (no aditiva), para que se vea también contra el cielo claro.
- Sale en tus tiros, en los del bot de práctica y en los del rival en línea. En línea, tu trazadora va hasta el punto que confirma el servidor.
- Se reutilizan hasta 24 trazos y funciona en todas las calidades.

**Dónde pegó la bala.**
- Marca más grande (11 cm) y legible:
  - halo claro de material pulverizado;
  - borde astillado con grietas;
  - núcleo negro.
- Cada marca tiene un giro y un tamaño al azar: más chica en metal y más grande en el suelo.
- Ahora quedan las últimas 60 marcas (antes 40), también en calidad mínima.
- Nuevo destello breve (0,09 s) en el punto del impacto, que se nota de lejos.
- El bot de práctica ahora también deja marcas y astillas donde pegan sus tiros fallados (antes no dejaba nada).
- Arreglo: en calidad completa, la oclusión ambiental trataba el polvo y los destellos como sólidos y dejaba un cuadrado oscuro alrededor de cada impacto. Ahora los efectos transparentes quedan fuera de ese paso.
- Captura: [trazadora y marcas](../capturas/trazadora-impactos.jpg).

**Pruebas.**
- `tests/arenas.test.js`:
  - el gancho se lanza en el cuadro 0 y golpea en el 18 (0,3 s a 60 Hz);
  - golpea aunque se suelte el botón;
  - guardar el cuchillo lo cancela.
- `tests/duelo.test.js` (nueva): en el duelo autoritativo, el evento `golpe` sale primero y el daño de 50 llega 18 pasos después.
- Pasaron las 105 pruebas y la compilación.
- Revisado en el juego:
  - trazadoras propias, del bot y cruzando la pantalla;
  - marcas en madera y metal;
  - sin cuadrados oscuros;
  - sin errores en la consola.
- Falta probar una partida en línea entre dos personas reales.

### Postura de tiro, manos con el cuchillo, golpes rápido y gancho, y +3 % de velocidad · 12 de diciembre de 2026

**Postura militar en tercera persona.**
- Antes, la culata del fusil pasaba a través del pecho porque el arma iba centrada en el torso.
- Ahora la cantonera apoya en el hueco del hombro derecho:
  - se mide el punto más atrasado de cada arma;
  - el torso gira 0,42 rad (hombro izquierdo adelante), como en un tirador real;
  - la mano de apoyo llega al guardamanos con los brazos semi estirados;
  - la cabeza compensa el giro y sigue mirando al frente.
- La pistola va tomada a dos manos al frente, con un giro corto (0,12 rad).
- Tendido o con el cuchillo, el torso vuelve al centro.
- Valores en `POSTURA` de `client/src/render/personaje.js`.
- Capturas: [M4 de frente](../capturas/postura-m4-frente.jpg) · [M4 de lado](../capturas/postura-m4-lado.jpg) · [pistola](../capturas/postura-pistola.jpg).

**Manos con el cuchillo (primera persona).**
- Antes los dedos se veían dados vuelta:
  - las dos manos usaban giros y poses fijos, pensados para la mano anterior;
  - la izquierda quedaba con la palma arriba y los dedos doblados hacia afuera.
- Mano derecha: agarre de martillo con contacto, igual que en las armas (`agarrarCuchillo` en `agarre.js`).
  - La palma se apoya en el mango.
  - Cada dedo se cierra hasta tocarlo, con el índice bajo la guarda.
  - El pulgar cruza por encima de los dedos.
- Mano izquierda: en guardia, en puño suelto, con la palma hacia adentro y el pulgar cruzado sobre el índice y el medio.
- Capturas: [vista normal](../capturas/cuchillo-manos.jpg) · [agarre de cerca](../capturas/cuchillo-agarre-cerca.jpg).

**Dos golpes de cuchillo.**

| Botón | Golpe | Daño | Cadencia | Animación |
|---|---|---|---|---|
| Clic izquierdo | Rápido | 10 | 0,32 s (se repite al mantener) | Corte corto en diagonal |
| Clic derecho | Gancho | 50 | 0,95 s (uno por clic: hay que soltar) | Carga atrás a la derecha, barre en arco hacia la izquierda girando la hoja y vuelve |

- El clic derecho con cuchillo no hace zoom.
- El daño lo decide la simulación compartida, así que vale igual en práctica y en línea:
  - `pasoArma` devuelve `golpe`;
  - `resolverAtaque` aplica el daño de `CUCHILLO.golpes`.
- El servidor reenvía el tipo de golpe en el evento `disparo`, y así el rival ve la animación correcta.
- Capturas: [gancho en primera persona](../capturas/cuchillo-gancho.jpg) · [gancho del rival](../capturas/rival-gancho.jpg).

**Velocidad +3 %.**

| Movimiento | Antes | Ahora |
|---|---|---|
| Correr | 5,2 m/s | 5,356 m/s |
| Caminar | 2,6 m/s | 2,678 m/s |
| Agachado | 2,0 m/s | 2,06 m/s |
| Tendido | 1,06 m/s | 1,092 m/s |

- El bono de cuchillo (+7 %) se aplica encima.

**Archivos cambiados.**
- `shared/constantes.js`, `shared/jugador.js`, `shared/impactos.js`, `shared/duelo.js`.
- `client/src/juego.js`, `client/src/juegoEnLinea.js`.
- `client/src/render/personaje.js`, `client/src/render/brazos.js`, `client/src/render/agarre.js`.
- `tests/arenas.test.js`: prueba nueva de los dos golpes.

**Pruebas.** Pasaron las 104 pruebas y la compilación.

### AK-47, pistola y francotirador en Blender, y agarre real con ambas manos · 12 de diciembre de 2026

**Modelos nuevos.** Las tres armas que seguían hechas con piezas simples en código se modelaron en Blender, igual que el M4A1. Usan el script `tools/blender/armas.py`, que reutiliza las piezas de `fusil.py`. Son diseños originales y genéricos, sin marcas.

| Arma | Detalle | Triángulos | Peso |
|---|---|---|---|
| AK-47 | Cajón estampado con tapa nervada y remaches, guardamanos y culata de madera barnizada con bandas de acero, empuñadura de baquelita, compensador inclinado, tubo de gases, baqueta, alza y punto de mira con orejas, cargador curvo nervado | 17.780 | 0,39 MB |
| Pistola | Corredera con estrías y ventana de expulsión, armazón de polímero con riel, gatillo con seguro de lámina, miras con puntos blancos, cargador con base visible | 6.560 | 0,14 MB |
| Francotirador | Culata y guardamanos de polímero oliva con apoya-mejilla, cerrojo con bola, cañón estriado con freno de boca, visor con torretas, lentes, anillas y riel, cargador de caja | 17.476 | 0,39 MB |

Cada modelo trae su cargador como pieza aparte (`Cargador`), para la animación de recarga. Los materiales nuevos (madera barnizada con veta, baquelita, polímero oliva, lentes y puntos de mira luminosos) se reemplazan en el juego por texturas desde `acabadosFusil()`. Si un modelo no carga, el juego usa el arma hecha en código como respaldo. El rival usa el mismo modelo que el jugador.

Para regenerarlos:

```powershell
powershell -ExecutionPolicy Bypass -File tools/blender/ejecutar.ps1 tools/blender/armas.py docs/modelos
```

Vistas laterales: [AK-47](../capturas/arma-ak47-blender.png) · [pistola](../capturas/arma-pistola-blender.png) · [francotirador](../capturas/arma-francotirador-blender.png).

**Agarre por contacto, con ambas manos** (`client/src/render/agarre.js`). Antes las manos tenían poses fijas y flotaban junto al arma. Ahora cada arma describe su empuñadura, su gatillo y su guardamanos como formas reales, y las manos se cierran sobre ellas:
- **Palma sobre la superficie.** Se apoya en la empuñadura o el guardamanos.
- **Dedos que cierran por contacto.** Cada falange gira hasta tocar la forma, así los dedos rodean la pieza sin atravesarla.
- **Mano derecha.** Se cierra en lo alto de la empuñadura. El índice se apunta hacia el gatillo y se curva dentro del guardamonte. El pulgar rodea el dorso y corre por el costado izquierdo.
- **Mano izquierda en fusiles.** Va con la palma hacia arriba bajo el guardamanos, los dedos suben por el costado derecho y el pulgar por el izquierdo. La muñeca apunta al codo, así los dedos cruzan el guardamanos en diagonal, como al sostener un fusil.
- **Mano izquierda en la pistola.** Envuelve a la derecha (agarre a dos manos), con el pulgar adelante.
- **Antebrazos.** Siguen el eje de cada mano, así la muñeca no se ve quebrada. Con la pistola manda el encuadre, para que los codos queden abajo y afuera.

Los ajustes viven en `AJUSTE_AGARRE` y se pueden probar en vivo con `__dommo.brazos.reagarrar({...})`. A la cadera, el AK-47 va 5 cm más adelante y el francotirador 10 cm más adelante, para que la culata no tape la mano derecha.

**Archivos.**
- Nuevos: `tools/blender/armas.py`, `client/src/render/agarre.js`, `docs/modelos/AK47.glb`, `Pistola.glb` y `Francotirador.glb`.
- Cambiados:
  - `client/src/render/arma.js`: anclas de cada arma (empuñadura, gatillo, apoyo) y carga de los modelos de Blender.
  - `client/src/render/brazos.js`: agarre, antebrazos y encuadre por arma.
  - `client/src/render/manos.js`: medidas de los dedos y captura de la pose.
  - `client/src/render/modelos.js`: carga de las cuatro armas.
  - `tools/blender/fusil.py`: nombre del objeto raíz.

**Pruebas.** Pasaron las 103 pruebas y la compilación. En el navegador, con calidad completa, se revisaron las cuatro armas a la cadera y la mano izquierda del AK-47 de cerca. Capturas: [AK-47](../capturas/agarre-ak47.jpg) · [mano izquierda en el AK-47](../capturas/agarre-ak47-mano-izquierda.jpg) · [pistola](../capturas/agarre-pistola.jpg) · [francotirador](../capturas/agarre-francotirador.jpg). Después se revisaron la mira, la recarga y el arma del rival (ver abajo).

**Mira, recarga y rival** (misma fecha):
- **Mira de hierro.** En el AK-47 y en la pistola, el punto de mira queda en el centro de la pantalla al apuntar. Al apuntar, los antebrazos ya no siguen el eje de la mano sino el encuadre, abajo y afuera: antes el antebrazo derecho tapaba media pantalla. Capturas: [AK-47](../capturas/mira-ak47.jpg) · [pistola](../capturas/mira-pistola.jpg).
- **Recarga.** La mano izquierda toma la base del cargador, calculada desde la malla de cada arma (curvo en el AK-47, dentro de la empuñadura en la pistola), y lo acompaña al sacarlo y al meterlo. Antes se quedaba quieta mientras el cargador bajaba solo, y en la pistola apuntaba 7 cm bajo la empuñadura. Capturas: [AK-47](../capturas/recarga-ak47.jpg) · [pistola](../capturas/recarga-pistola.jpg).
- **Rival en tercera persona.** Lleva el modelo nuevo de su arma. Su mano izquierda quedaba unos 4 cm bajo el guardamanos. Ahora la palma se apoya en el borde inferior de cada guardamanos y los dedos lo rodean. [Captura](../capturas/rival-ak47.jpg)

Archivos: `client/src/render/brazos.js` (antebrazos al apuntar, recarga) y `client/src/render/arma.js` (ancla de la mano izquierda en tercera persona). Pasaron las 103 pruebas y la compilación.

**M4A1 y francotirador** (misma fecha). Se revisaron sin cambios de código; todo funciona:
- **M4A1:** la ventana del visor réflex queda centrada en el punto al apuntar. En la recarga, la mano toma la base del cargador y lo acompaña. El rival lo sostiene con ambas manos. Capturas: [mira](../capturas/mira-m4a1.jpg) · [recarga](../capturas/recarga-m4a1.jpg) · [rival](../capturas/rival-m4a1.jpg).
- **Francotirador:** al apuntar aparece el visor a pantalla completa y se oculta el arma. En la recarga, la mano saca el cargador de caja. El rival toma la empuñadura y el guardamanos. Capturas: [visor](../capturas/mira-francotirador.jpg) · [recarga](../capturas/recarga-francotirador.jpg) · [rival](../capturas/rival-francotirador.jpg).
- **Rival con pistola:** la tomaba a dos manos, pero la izquierda quedaba abierta junto a la derecha ([antes](../capturas/rival-pistola.jpg)).
  - **Corregido.** Ahora la mano izquierda usa el mismo agarre por contacto que en primera persona (`izquierdaPistola` en `client/src/render/agarre.js`). Al crear al personaje se calcula una vez la pose de la mano envolviendo a la derecha. En cada cuadro la muñeca va justo a ese punto y la mano toma esa orientación (`client/src/render/personaje.js`).
  - Al recargar, al gatear o con cuchillo vuelve al comportamiento anterior.
  - Capturas: [de frente](../capturas/rival-pistola-dos-manos.jpg) · [de lado](../capturas/rival-pistola-lado.jpg). Pasaron las 103 pruebas y la compilación.
- **Mano derecha del rival, en todas las armas.** El pulgar apuntaba hacia arriba, porque la mano usaba una pose fija.
  - **Corregido.** Ahora la mano derecha también usa el agarre por contacto (`derechaArma` en `agarre.js`, compartido con la primera persona): los dedos rodean la empuñadura, el índice entra al guardamonte y el pulgar corre por el costado izquierdo del armazón.
  - `personaje.js` calcula las poses de ambas manos en `prepararAgarre()` y en cada cuadro lleva cada muñeca a su punto exacto. Con cuchillo o al gatear, la mano vuelve a la pose anterior.
  - Capturas: [pistola, lado izquierdo](../capturas/rival-pistola-pulgar.jpg) · [pistola, lado derecho](../capturas/rival-pistola-derecha.jpg) · [AK-47 desde abajo](../capturas/rival-ak47-mano-derecha.jpg). Pasaron las 103 pruebas y la compilación.

### M4A1 nuevo, modelado en Blender · 12 de diciembre de 2026

El M4A1 se rehízo con el script `tools/blender/fusil.py`. Es una carabina original de estilo militar genérico, con:
- cajones superior e inferior a escala real;
- ventana de expulsión y asistente de cierre;
- manija de carga en T y pasadores;
- guardamanos octagonal con ranuras y riel con dientes;
- bocacha ranurada y miras plegadas;
- culata con aligeramientos y cantonera estriada;
- cargador curvo con nervios.

Las aristas tienen biseles que atrapan la luz. El modelo tiene 19.780 triángulos y pesa 0,41 MB; el anterior pesaba 3 MB. Se conservaron las anclas del juego: boca, agarres, riel del visor y pivote del cargador para la recarga. También se conservaron los nombres de los materiales, que `acabadosFusil()` reemplaza por las texturas. A la cadera, el M4A1 va 3,5 cm más cerca del centro y 1,8 cm más arriba para que se vea entero.

Para regenerarlo:

```powershell
powershell -ExecutionPolicy Bypass -File tools/blender/ejecutar.ps1 tools/blender/fusil.py docs/modelos docs/capturas/fusil-m4a1-blender.png
```

En Chrome, con calidad completa, se comprobaron la vista a la cadera y la mira: al apuntar, la ventana del visor réflex queda centrada en el punto. Pasaron las 103 pruebas y la compilación. [Vista lateral](../capturas/fusil-m4a1-blender.png)

### Sensación de shooter táctico: movimiento, disparo y primera persona · 12 de diciembre de 2026

Se revisó DOMO contra los principios del shooter táctico competitivo. Se adoptaron mecánicas del género y no recursos de ningún juego. [Análisis y fuentes](../diseno/referencia-tactica.md)

- **Movimiento con fricción.** Soltando las teclas, el jugador vuelve a disparar preciso en 0,20 s. Pulsando la dirección contraria (contrafrenado), en 0,08 s. Se cambió `shared/fisica.js`, con los valores en `JUGADOR.acelerar`, `friccion` y `velocidadParada`.
- **Precisión con umbral.** Bajo el 34 % de la velocidad de carrera el arma es precisa. Sobre ese valor, la dispersión se abre rápido. Se cambió `dispersion()` en `shared/jugador.js`.
- **Frenado por impacto.** Recibir un impacto quita el 50 % de la velocidad, que se recupera en unos 0,4 s. Funciona en la práctica, con el rival de práctica y en el duelo en línea.
- **Movilidad por arma.** Pistola ×1,04, M4A1 ×1, AK-47 ×0,97 y francotirador ×0,88, que baja a ×0,55 con el visor puesto. El cuchillo se mantiene en ×1,07.
- **Disparo.**
  - Una luz breve en la boca del arma ilumina las paredes cercanas. Sale en los disparos propios y del rival, y también ilumina el arma en las manos.
  - Los impactos reaccionan según la superficie: chispas en metal, polvo y trozos en hormigón, astillas en madera y tierra en el suelo. El código está en `client/src/render/particulas.js`.
  - El suelo ahora detiene las balas y deja marca.
- **Primera persona.**
  - El M4A1 tiene acabados con textura: anodizado, pavonado, bordes gastados más claros y polímero granulado. Antes era negro plano.
  - En calidad mínima el metal baja su brillo metálico para no verse negro sin reflejos.
  - Los dos personajes usan guantes tácticos, y el antebrazo de Vega tiene piel con textura.
- **Luz.** El sol pasó de anaranjado a blanco cálido y la luz del cielo es más azul, con rebote cálido del suelo. La calidad media pasó de sombras de 1024 a 2048.

Pasaron las 103 pruebas y la compilación. La prueba de compensación de latencia ahora deja correr al rival 0,2 s en vez de 0,15 s, porque la aceleración nueva es más gradual. Sigue dentro de la ventana de 0,25 s. En Chrome, con calidad completa, se comprobaron la luz sobre el vagón, las chispas en metal, las marcas en el suelo y el polvo en el muro de hormigón.

Queda pendiente:
- Ajustar los valores de movimiento con jugadores.
- Poner guantes a los modelos en tercera persona.
- Medir sombras en la calidad mínima con un teléfono físico.

### Pantalla completa en PC y celular · 12 de diciembre de 2026

El botón **Pantalla completa** está en la barra superior, la sala, la carga y las opciones de un duelo en línea. En pantallas estrechas aparece el icono de expansión. El estado se actualiza al salir desde el botón o desde el navegador. El juego solicita orientación horizontal en el perfil táctil cuando el navegador la admite. La selección de pantalla es voluntaria y mantiene la página y la sesión de red abiertas.

Los controles táctiles, el botón de pausa y el indicador de zona respetan el recorte y los bordes reservados de la pantalla. El juego cancela los gestos del navegador sobre los controles que está usando. En iPhone, el aviso explica cómo abrir DOMO sin la barra de Safari desde un icono de pantalla de inicio. [Abrir un sitio como app web en iPhone](https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/ios)

La compilación y las 103 pruebas automáticas pasaron. En Chrome se entró y salió de pantalla completa en PC. En celular emulado a 844 × 390 con recortes, los botones quedaron utilizables y el jugador pudo usar **Arrastrarse** después de salir de pantalla completa durante la ronda 1, con la misma conexión WebSocket. Se verificó el aviso de iPhone con la API de pantalla completa desactivada en emulación. Queda probarlo en teléfonos físicos.

### Cinco arenas, movimiento y música de espera · 12 de diciembre de 2026

DOMO tiene siete arenas habilitadas. Las cinco nuevas se eligen en **Editar equipamiento → Mapa**, dentro de Sala privada, Práctica o Torneos. La cola competitiva las incorpora por sorteo. Cada arena tiene modelos originales, una imagen capturada en el motor para sus tarjetas y pantallas de carga, tres rutas y dos apariciones protegidas.

| Arena | Elementos principales | Vista capturada en el motor |
|---|---|---|
| Torres del Paine | Torres de granito, laguna y pasos entre peñascos | [Captura](../../client/public/portada/torres-del-paine.webp) |
| Rapa Nui · Costa de los Moáis | Pradera costera, basalto y moáis en el paisaje exterior | [Captura](../../client/public/portada/rapa-nui.webp) |
| Calle Volcada | Autos sobre el techo y el costado, cruces y veredas | [Captura](../../client/public/portada/calle-volcada.webp) |
| Mall · Plaza Central | Atrio cubierto, vitrinas, locales y galerías | [Captura](../../client/public/portada/mall.webp) |
| Entre Dos Casas | Dos casas, jardines, medianera y cercos de madera | [Captura](../../client/public/portada/entre-dos-casas.webp) |

- **Madera.** Cada capa conserva el 58 % del daño anterior, hasta dos capas. Una M4A1 al torso aplica 34 de daño directo, 20 tras una capa y 11 tras dos, antes del chaleco. El cálculo lo comparte la práctica local con el servidor. La madera detiene el cuchillo y las coberturas sólidas detienen ambos ataques.
- **Arrastrarse.** `P` en PC o **Arrastrarse** en celular alternan la postura. El jugador avanza a 1,06 m/s con la cámara, las zonas de impacto y la animación del rival en posición baja. `P` se puede reasignar en Ajustes y el botón táctil se puede mover.
- **Cuchillo.** Equiparlo aumenta un 7 % la velocidad de desplazamiento de pie o agachado. La velocidad de arrastre es la misma con cualquier arma.
- **Música.** El tema original suena en el inicio, la sala y la carga a partir de la primera interacción. Se funde al comenzar la partida y tiene un volumen independiente en Ajustes.

Pasaron 103 pruebas automáticas. Cada arena nueva inició la ronda 1 con dos clientes WebSocket. Los cinco mapas tienen colisiones simétricas, ninguna línea de visión entre apariciones y una diferencia máxima de 0,3 m entre rutas equivalentes. En Chrome se abrieron los cinco mapas desde Práctica, se alternó el botón táctil de arrastre en emulación de 844 × 390 y se comprobó que el tema deja de programar notas durante la partida. Queda medir la fluidez en un teléfono físico y probar el equilibrio con jugadores. [Planos jugables](http://127.0.0.1:8787/planos.html) · [Análisis de rutas](../pruebas/analisis-mapas.md)

### Arena · 12 de diciembre de 2026

Se aplicó el diseño elegido a toda la interfaz. La barra inferior muestra la acción principal sin desplazamiento en los seis paneles de preparación comprobados. Se implementaron los cambios de la segunda auditoría y se registró la validación pendiente con teléfonos, auriculares, jugadores y redes reales. [Estado de las 20 mejoras y pruebas](arena-20-mejoras.md) · [Arena en PC](../capturas/arena-panel-competitivo-pc.png) · [Arena en móvil](../capturas/arena-panel-competitivo-movil.png)

### Revisión de diseño · 12 de diciembre de 2026

Revisión integral con 20 mejoras priorizadas y cinco propuestas del mismo panel de preparación, con tipografías distintas. Las propuestas están en evaluación visual. Se volvieron a ejecutar las 90 pruebas automáticas. [Revisión y capturas](segunda-auditoria-y-paneles.md) · [Comparador de los cinco paneles](../diseno/paneles/index.html)

### Enlaces de la compilación jugable

- **PC** [Abrir sala privada con Vega](http://127.0.0.1:8787/?modo=linea&mapa=patio_ferroviario&calidad=minima&arma=m4a1&controles=pc&personaje=vega).
- **Celular en la misma Wi‑Fi** [Abrir sala privada con Risco](http://192.168.100.89:8787/?modo=linea&mapa=patio_ferroviario&calidad=minima&arma=m4a1&controles=tactil&personaje=risco).
- Crea la sala privada en el PC. En el celular, introduce el código y toca **Unirse**. Ambos enlaces abren Patio Sur con M4A1, calidad mínima y campo de visión vertical de 50°.
- **Academia** [Entrar en DOMO](http://127.0.0.1:8787/) y elegir **Entrenar**. Incluye Puntería y reacción, Control de M4A1 a 12 m, Recorrido con parciales y duelo contra rival reactivo en tres niveles. Las marcas locales se guardan por separado para teclado y táctil. Puntería y Recorrido también conservan la validación del servidor.

### Cambios comprobables

- Intro saltable con transición desde Patio Sur, firma sonora original al volver a verla desde Ajustes, portada con accesos directos y carga con progreso, reintento y confirmación de ambos jugadores antes de la cuenta regresiva.
- Mira réflex alineada y punto central de alto contraste. Vega gana volumen de antebrazo en primera persona. Las zonas de impacto siguen compartidas por Vega y Risco. La versión ligera de Vega baja de 13,53 MB a 8,06 MB mediante texturas reducidas. Los perfiles mínima y media conservan la malla y el rig del GLB editable.
- El resumen en línea muestra precisión, daño efectivo por zona, primer impacto y marcador por ronda según el servidor. Vincula el resultado a un ejercicio de Academia. Incluye una repetición cenital del último intercambio exportable como GIF animado. El HUD muestra latencia y variación de conexión. La revancha reinicia las estadísticas.
- Pasos diferenciados por superficie y atenuación espacial detrás de obstáculos. Se mantienen las voces «Let's Move» y «Headshot». Los ajustes incluyen sensibilidad, zona muerta, contraste de mira, reasignación de teclas de combate y ubicación de botones táctiles.
- Las salas privadas gratuitas pueden activar un desempate de 15 segundos con captura de zona. La cola competitiva muestra arma, controles y calibración, y permite entrenar la M4A1 durante la búsqueda.
- Torneo gratuito de ocho cuentas con cuadro desde cuartos a final y arma fijada por la copa. El servidor decide quién avanza. Los retos semanales alternan Puntería y Recorrido, conservan la mejor marca validada y otorgan una insignia cosmética al cumplir la meta.

### Evidencia y alcance

- [Portada](../capturas/domo-2030-portada.png), [carga de Patio Sur](../capturas/domo-2030-carga-patio-sur.png), [mira de Vega en PC](../capturas/domo-2030-m4a1-vega.png), [mira táctil](../capturas/domo-2030-m4a1-tactil.png) y [Academia con controles táctiles](../capturas/domo-2030-academia-m4a1.png).
- En Patio Sur se capturó a [Vega](../capturas/domo-2030-vega-patio-movil.png) y [Risco](../capturas/domo-2030-risco-patio-movil.png) a 10 m con el perfil gráfico mínimo. Un ensayo en Chromium verificó mira, disparo y recarga en AK-47, pistola y francotirador con perfiles PC y táctil.
- 90 pruebas automáticas de simulación, economía de prueba, armas, impacto, minijuegos, reconexión, torneo, reto semanal y servidor. El [análisis de mapas](../pruebas/analisis-mapas.md) calcula una diferencia máxima entre rutas equivalentes de 0,2 m en Patio Ferroviario y de 0,6 m en Central Invernal. Ambos bloquean la línea de visión entre apariciones.
- `node tools/probar-escala.js 60` sostuvo por 5,5 segundos 60 duelos y 120 clientes locales, con 20 instantáneas por segundo para el cliente más lento y 17,3 ms de latencia de ida y vuelta en percentil 95. Es una medición local breve del servidor y del tráfico de juego.
- En Chromium se ralentizó la descarga de Vega para el cliente táctil. El cliente PC llegó primero a la pantalla de espera y ambos avanzaron a la ronda 1 con la misma M4A1. Se comprobó el movimiento y el cambio a cuchillo en el estado del servidor. El servidor respondió desde el propio PC por `127.0.0.1` y por `192.168.100.89`. Queda validar la conexión y el rendimiento con un teléfono físico.
- La exportación GIF pasó una prueba de navegador con instantáneas de un duelo y una prueba de decodificación de tres fotogramas. La hoja de ruta registra las validaciones abiertas para teléfonos físicos, perfiles gráficos, redes y ligas. La billetera opera con CLP de prueba.

## Historial de la Entrega 3

Esta entrega cierra las etapas pendientes del encargo:

- **Etapa 3.** Cuentas, rangos y emparejamiento.
- **Etapa 4.** Billetera y apuestas con CLP **de prueba**.
- **Etapa 5.** Central Invernal y los dos minijuegos.

El dinero real está **desactivado**: no hay pasarela de pago ni retiros reales.

## Cómo ejecutarla

Se necesitan Node 20 o más reciente y `npm install` una sola vez.

| Para | Comando | Dónde |
|---|---|---|
| Desarrollo (dos terminales) | `npm run servidor` y luego `npm run dev` | http://localhost:5173 (Vite envía `/ws`, `/api` y `/salud` al servidor en el puerto 8787) |
| Versión compilada | `npm run jugar` | http://localhost:8787 o la IP del PC en la red local (también desde el celular) |
| Pruebas automáticas | `npm test` | consola |

- **Datos de cuentas y billetera:** se guardan en `datos/dommo.json`. Para usar otro archivo, define la variable `DOMMO_DATOS`. Las escrituras son atómicas. Borra ese archivo para empezar de cero.
- **Recuperación de acceso:** fuera de `NODE_ENV=production` no hay proveedor de correo. El código de 6 dígitos aparece en la consola del servidor y también en la pantalla de recuperación, marcado como "modo prueba".
- **Enlaces directos para probar:**
  - `?minijuego=punteria` y `?minijuego=recorrido` abren un minijuego en solitario.
  - `?auto` abre la práctica.

## Qué hay de nuevo

### Cuentas (menú → "Ingresar o crear cuenta")

- **Registro, inicio de sesión y recuperación.** Sirven el correo o el alias. La clave se guarda con scrypt. Las sesiones duran 30 días. Cinco intentos fallidos bloquean la cuenta 60 s. El código de recuperación vence en 15 minutos, admite 5 intentos y cierra las sesiones anteriores.
- **Una cuenta por persona.** El correo y el alias son únicos. La verificación de edad e identidad usa un **proveedor simulado**:
  - exige 18 años o más;
  - guarda solo una huella (hash con pimienta) del documento;
  - rechaza la misma identidad en una segunda cuenta.
- **Perfil público:** solo muestra el alias, el rango, el puntaje y las estadísticas competitivas, la fecha de alta ("jugador desde") y la cantidad de partidas. El correo nunca sale en `/api/perfil`.

### Puntaje, rangos y emparejamiento

- **Puntaje (Elo):**
  - parte en 1000;
  - las primeras 5 partidas competitivas calibran con K = 48 y el rango aparece como "Calibrando (n/5)";
  - después, K = 24.
- **Rangos visibles:**

  | Rango | Puntaje |
  |---|---|
  | Bronce | menos de 950 |
  | Plata | 950 a 1099 |
  | Oro | 1100 a 1249 |
  | Élite | 1250 o más |

- **Cola competitiva:** está en "Duelo en línea" → "Buscar rival competitivo".
  - Agrupa por tipo de control (PC con PC, celular con celular).
  - El juego cruzado es opcional: solo se cruza si **ambos** lo aceptan.
  - Busca rival con habilidad y latencia parecidas. El margen crece con la espera (habilidad ±100 + 20/s hasta 800; latencia ±60 ms + 8/s hasta 300).
  - Cada segundo vuelve a intentar emparejar a quienes siguen en cola.
  - El mapa se sortea entre los habilitados.
- **Qué cambia cada duelo:**
  - solo los duelos competitivos cambian el puntaje;
  - los privados suman a las estadísticas, no al puntaje;
  - abandonar cuenta como derrota;
  - un duelo anulado (por ejemplo, el servidor se detuvo) no cuenta.

### Billetera y apuesta (CLP de prueba)

- **Tres saldos separados:** recargas, ganancias y reservado en duelos activos. Hay botones de recarga de prueba y de retiro simulado.
- **Historial auditable:** cada movimiento queda encadenado con SHA-256, así que alterar uno rompe la cadena (`verificarCadena`).
- **Apuesta opcional en una sala privada:** al crearla escribes tu aporte, entre $100 y $20.000 por jugador.
  - Antes de confirmar ves el aporte individual, el del rival, el pozo, la comisión del 8 % y el pago bruto al ganador.
  - Quien crea la sala confirma al crearla. Quien se une ve el mismo desglose al entrar y confirma o sale sin cobro.
  - Se confirma **una vez por duelo completo**. La revancha va sin apuesta.
- **Redondeo:** la comisión es el 8 % del pozo **redondeado hacia abajo al peso entero**. El ganador recibe el pozo menos esa comisión. Ejemplo: aporte de $1.000 → pozo $2.000, comisión $160, pago $1.840. La regla se muestra en el diálogo y en "Reglas de la billetera".
- **Reserva:** los dos aportes se reservan **antes** de empezar; el duelo no arranca hasta tenerlos. La reserva usa primero el saldo de recargas y luego el de ganancias, y anota el origen de cada parte.
- **Ganador validado por el servidor** (victoria o abandono del rival): recibe el 92 % en *ganancias* y el 8 % va a la plataforma.
- **Duelo anulado, sin ganador o cortado:** cada aporte vuelve a su origen sin comisión. Esto cubre el reinicio del servidor (se liberan al arrancar), el cierre ordenado y una sala que vence.
- **Sin duplicados:** la liquidación usa el id del duelo, así que reintentos y reconexiones no cobran ni pagan dos veces. Las recargas usan una clave de idempotencia por clic.
- **Disputas:** cada duelo del historial tiene "Reportar disputa". La disputa queda abierta para revisión. Si se resuelve a favor del reclamante, la reversión deshace el premio y la comisión y reembolsa cada aporte a su origen.
- **Retiro:** sale solo de *ganancias*, con un mínimo de $1.000, y es simulado.

**Antes de activar dinero real** (fuera de esta entrega):

- revisión legal para Chile;
- proveedor autorizado de verificación de edad e identidad;
- autorización del proveedor de pagos y de las tiendas (Google Play y App Store);
- una base de datos transaccional en lugar del archivo JSON.

### Central Invernal (segundo mapa)

- **Estación hidroeléctrica nevada:**
  - una casa de máquinas en cada extremo (las apariciones);
  - la sala central de turbinas, con puertas laterales y frontales;
  - dos pasarelas laterales elevadas (1,6 m) con escaleras.
- **Ambientación:** suelo de nieve pisada, naves de hormigón con nieve encima, turbinas con carcasa espiral y luz fría.
- **Dónde elegirlo:** en el menú (práctica y sala privada). La cola competitiva lo sortea.
- **Pruebas:**
  - las apariciones no se ven entre sí;
  - las rutas de A a B y de B a A son equivalentes (±0,5 m);
  - la escalera de la pasarela se sube;
  - la turbina bloquea el paso;
  - el duelo arranca en el mapa.

### Minijuegos (modo gratuito, sin apuestas)

En el menú → **Minijuegos**:

- **Puntería contra dianas:**
  - 30 dianas en el Patio Sur, una cada 1,5 s, visibles 1,4 s;
  - cada acierto vale 100 + hasta 50 por precisión + hasta 50 por rapidez;
  - cadencia máxima de 10 disparos/s.
- **Recorrido contrarreloj:**
  - parte en la aparición A;
  - pasa por la Bodega Oeste (puerta lateral), el entrepiso (escalera), el portón, el Andén Oeste y el norte del vagón;
  - termina en la meta del Andén Este;
  - límite de 3 minutos.
- **"Crear desafío 1 contra 1":** entrega un código. El rival se une con ese código y recibe **el mismo desafío** (misma semilla). Al terminar ambos, se muestra el ganador.
- **Validación en el servidor:** cada partida guarda un registro compacto (la mira por tick y los disparos en puntería; la entrada por tick en el recorrido). El servidor la **vuelve a simular** con el mismo código para validar el resultado.
- **Qué se rechaza:**
  - giros imposibles (más de 0,5 rad por tick);
  - ráfagas más rápidas que la cadencia;
  - entradas con velocidad alterada;
  - registros con formato inválido.
- **Clasificaciones:** cada minijuego tiene la suya, con la mejor marca por cuenta (los invitados juegan, pero no entran a la tabla).

### Retroceso distinto por arma

En el menú hay un selector de **Arma**, que vale para práctica, sala privada y cola competitiva. Si te unes a una sala que usa otra arma, se elige esa por ti.

Cada arma tiene su propio patrón, definido en `shared/retroceso.js`. El patrón es fijo según el número de disparo de la ráfaga, así que se puede aprender a controlar; encima lleva un poco de variación aleatoria.

| Arma | Cómo patea | Vuelve |
|---|---|---|
| M4A1 | Sube recto y parejo; deriva leve a la derecha y luego oscila suave. Unos 8,5° en 1,9 s de ráfaga. | rápido |
| AK-47 | Patada fuerte; sube más alto (unos 12,7°) y barre a la izquierda y luego a la derecha (forma de S). Empuje de brazos más fuerte. | más lento |
| Pistola | Golpe seco de cerca de 1,2° por disparo; disparar seguido acumula un poco. | casi al instante |
| Francotirador | Patada grande (2,75°) con sacudida de cámara y el empuje de brazos más fuerte. | lento |

- **Tope:** cada arma tiene un límite de subida, así que el cargador completo no apunta al cielo.
- **Recuperación:** tras una breve pausa la mira vuelve sola a su lugar y la ráfaga se reinicia.
- **Sacudida:** es solo visual; no cambia hacia dónde van las balas.
- **En línea:** el retroceso se aplica en el cliente y viaja en la mira que recibe el servidor.

Pruebas: `tests/retroceso.test.js` (6).

**Arma en las manos:** la vista en primera persona muestra el modelo del arma elegida, y el rival ve esa misma arma. Al apuntar, el visor de cada arma queda a la altura del ojo.

**Mira telescópica:** con el francotirador, al apuntar (clic derecho) se ve solo el lente: borde negro, retícula con postes gruesos y un punto rojo al centro. Las manos se ocultan, el aumento es de unos 12° de campo y la sensibilidad baja en la misma proporción. Capturas: `docs/capturas/arma-mano-*.png` y `docs/capturas/mira-telescopica.jpg`.

### Personajes con más detalle (Blender)

Pasada sobre Vega y Risco para acercarlos a un modelo de referencia esculpido: equipo con volumen, proporciones de hombros reales y pliegues de tela. Todo sale de los scripts de Blender del proyecto, corridos sin interfaz:

```powershell
powershell -ExecutionPolicy Bypass -File tools/blender/ejecutar.ps1 tools/blender/cuerpos.py client/public/modelos
```

`tools/blender/ropa.py` se corre igual, pero escribe su registro en la consola y no en el archivo que muestra `ejecutar.ps1`. Para ver el registro, hay que envolverlo en un script que redirija la salida a `DOMMO_LOG`.

**Vega: chaleco táctico cerrado.** Reemplaza al arnés abierto, en `tools/blender/ropa.py` (`vega()`).
- **Forma:** el chaleco nace de la superficie del cuerpo. Se copian las caras del torso entre el cinturón y los hombros, se recortan las sisas y el cuello en U, se separa 1,5 cm de la camisa y se le da 8 mm de grosor.
- **Equipo:** lleva tres portacargadores con hebilla, dos bolsillos de pecho con solapa, bolsillos a los costados, tapeta del cierre, tres cintas horizontales a cada lado y almohadillas en los hombros.
- **Limpieza:** se descartan las caras estiradas entre torso y brazo, y los vértices en «moño» que daban picos al darle grosor.

**Risco: chaqueta.** Cuello doblado alrededor de la nuca, costuras de canesú en los hombros, y bolsillos de pecho y bajos con más volumen, apoyados en la superficie de la chaqueta.

**Pantalones de los dos.** El bolsillo cargo del muslo tiene más fuelle, canto en la tapa, sombra bajo la tapa y costuras laterales (`forma_pierna` en `tools/blender/cuerpos.py`).

**Hombros y brazos (los dos).** Antes la articulación del hombro estaba a 23 cm del centro y las mangas eran gruesas: los hombros medían unos 58 cm de ancho y parecían hombreras.
- **Articulación:** ahora tiene un ancho propio por personaje, `hombroX`: Vega a 18,5 cm y Risco a 20 cm. El valor está en `CUERPO` de `client/src/render/personaje.js` y de `tools/blender/cuerpos.py`, y se aplica también al esqueleto exportado.
- **Volumen:** mangas más delgadas, menos bulto en la parte alta del brazo y parte alta del torso más angosta.
- **Separación al modelar:** el brazo se aleja 9 cm de la cadera durante el remallado (antes 4,5 cm), porque si no, la muñeca y la cadera se fundían en una tira de tela.

**Pliegues de tela (los dos).** Función `plieguesSuaves` en `client/src/render/ropa.js`. Pinta en el mapa de relieve de cada tela valles anchos con su cresta, más una sombra suave en el color:
- **Mangas:** compresión en la cara interna del codo, torsión en diagonal del brazo y el antebrazo, manga recogida sobre el puño y tirones bajo la axila.
- **Pantalón:** caídas desde la ingle, rodilla, corva y asiento. Abajo, Vega lleva el blusón sobre la bota alta y Risco la basta apilada sobre el botín.
- **Torso de Risco:** delanteros, cintura, espalda y axilas.
- **Torso de Vega:** blusón sobre el cinturón y axilas.
- **Rendimiento:** se dibujan con trazos superpuestos, sin filtros de desenfoque. Generar las seis telas tarda lo mismo que antes, con unos 30 ms de diferencia en este PC.

Ningún archivo nuevo de modelos: se regeneraron `cuerpo_vega.glb`, `cuerpo_risco.glb` (18.000 triángulos cada uno, igual que antes), `ropa-vega.glb` y `ropa-risco.glb`.

Revisado en el visor de personajes (`fichas.html`), quietos, corriendo y agachados, sin roturas ni estiramientos.
- **Capturas antes:** `antes2-vega-frente.png` y `antes2-risco-frente.png`.
- **Capturas después:** `nuevo-*.png`, `hombros-*.png` y `pliegues-*.png`, todas en `docs/capturas/`.

## API (resumen)

Todas las rutas son JSON. La sesión va en `Authorization: Bearer <token>`.

| Ruta | Para qué |
|---|---|
| `POST /api/registro`, `/api/sesion`, `/api/salir` | crear cuenta, iniciar y cerrar sesión |
| `POST /api/recuperar`, `/api/restablecer` | código de 6 dígitos y nueva clave |
| `POST /api/verificar` | verificación de edad e identidad (simulada) |
| `GET /api/yo`, `GET /api/perfil?alias=` | cuenta propia; perfil público |
| `GET /api/billetera`, `POST /api/billetera/recargar`, `/api/billetera/retirar` | saldos, historial y reglas; recarga de prueba; retiro simulado |
| `GET /api/duelos`, `POST /api/disputa` | historial de duelos; reportar un resultado |
| `GET /api/clasificacion?tipo=punteria\|recorrido` | tabla de cada minijuego |
| `POST /api/minijuego/desafio`, `/unir`, `/resultado`; `GET /api/minijuego/estado?id=` | desafíos de minijuego |

Por WebSocket, `crear`, `unir` y `buscar` aceptan `sesion` (token de la cuenta). Además:

- `crear` acepta `mapa` y `apuesta`;
- `buscar` acepta `cruzado` y `latencia`.

Mensajes nuevos:

- `apuesta`: confirmación de quien se une, y estado de la apuesta enviado por el servidor;
- `liquidacion`: cambio de puntaje y rango, resultado de la apuesta y saldo, al terminar el duelo.

## Archivos principales

| Archivo | Qué hace |
|---|---|
| `shared/apuesta.js` | desglose y redondeo de la apuesta |
| `shared/habilidad.js` | Elo, calibración y rangos |
| `shared/emparejamiento.js` | márgenes y elección de rival |
| `shared/minijuegos.js` | dianas, recorrido y validación determinista |
| `server/almacen.js` | archivo JSON con escritura atómica |
| `server/cuentas.js` | cuentas, sesiones, recuperación, verificación y estadísticas |
| `server/billetera.js` | saldos, reservas, pagos, liberaciones, disputas, reversiones y cadena de hashes |
| `server/api.js` | API HTTP |
| `server/servidor.js` | integración con salas, apuesta, cola competitiva y liquidación |
| `client/src/cuenta.js` | pantalla de cuenta, perfil, billetera e historial |
| `client/src/minijuego.js` | modo minijuego (motor de práctica sin rival) |
| `client/src/main.js` | menú, confirmación de apuesta, cola competitiva y minijuegos |
| `shared/mapas/centralInvernal.js` | Central Invernal habilitada, con zonas |
| `client/src/render/props.js` | turbina y nave nevada |
| `client/src/render/materiales.js` | material de nieve |

## Pruebas realizadas

**Automáticas: `npm test` → 84 de 84 pasan** (antes de esta entrega eran 46; incluye las 6 de retroceso). Las nuevas:

- **`tests/cuentas.test.js` (8):**
  - unicidad de correo y alias;
  - inicio de sesión con bloqueo;
  - recuperación;
  - verificación con unicidad de identidad y edad;
  - perfil público sin datos privados;
  - Elo y rangos con calibración;
  - estadísticas por duelo;
  - emparejamiento por control, juego cruzado, habilidad y latencia.
- **`tests/billetera.test.js` (7):**
  - desglose y redondeo;
  - recarga idempotente;
  - pago 92/8 sin duplicados (conservación del dinero y cadena íntegra);
  - devolución al origen;
  - saldo insuficiente y liberación al reiniciar;
  - historial;
  - disputa, reversión y detección de alteraciones;
  - retiro solo desde ganancias.
- **`tests/minijuegos.test.js` (6):**
  - misma semilla, mismas dianas;
  - el puntaje se recalcula en el servidor;
  - se rechazan giros imposibles y ráfagas;
  - un corredor automático completa el recorrido y el servidor obtiene el mismo tiempo;
  - un registro alterado no llega a la meta;
  - comparación de resultados.
- **`tests/entrega3.test.js` (5), servidor real con WebSocket y HTTP:**
  - API completa de cuenta y billetera;
  - apuesta: desglose, confirmación, reserva antes de empezar, pago del 92 % al ganador por abandono del rival, historial y disputa;
  - servidor detenido con el duelo en curso: ambos aportes vuelven sin comisión;
  - la cola competitiva separa por control y cruza solo con consentimiento mutuo;
  - minijuego 1 contra 1: mismo desafío para ambos, registro trucho rechazado, clasificación solo con cuentas.
- **`tests/centralInvernal.test.js` (6):**
  - mapa habilitado;
  - sin línea de visión entre apariciones;
  - rutas equivalentes;
  - escalera de la pasarela;
  - la turbina bloquea el paso;
  - el duelo arranca en el mapa.

**Compilación:** `npm run build` correcto.

**En el navegador** (Vite y servidor local, con datos de prueba en un archivo temporal):

1. **Cuenta y billetera.** Registré una cuenta de prueba desde la interfaz y la recarga de prueba de $5.000 aparece en saldos e historial.
2. **Duelo con apuesta en Central Invernal.**
   - Creé una sala con apuesta de $1.000 y apareció el diálogo de confirmación con el desglose ($2.000 / $160 / $1.840).
   - Un segundo jugador (script con su propia cuenta) se unió, confirmó y abandonó.
   - La pantalla final mostró "Ganaste $1.840" y el saldo disponible quedó en $5.840.
3. **Central Invernal en práctica.** Capturas de la aparición, la sala de turbinas y la pasarela.
4. **Puntería.** Con un tirador automático sobre el cliente real, el puntaje local (790) coincidió con el validado por el servidor.
5. **Recorrido.** Un corredor automático sobre el cliente real completó el recorrido en 28,65 s, validado por el servidor, y quedó como mejor marca.

**Capturas** en `docs/capturas/`:

- `central-invernal-aparicion.png`, `central-invernal-sala-turbinas.png`, `central-invernal-pasarela.png`;
- `minijuego-punteria.png`, `minijuego-recorrido.png`.

## Pendiente o fuera de alcance

- **Dinero real:** sigue desactivado (ver la lista de requisitos arriba). El proveedor de verificación y el correo de recuperación son simulados.
- **Disputas:** se registran y la reversión existe en el servidor (`revertir`), pero aún no hay un panel de moderación para resolverlas.
- **Minijuegos 1 contra 1:** cada participante juega su intento por separado (asíncrono) sobre el mismo desafío; no se ven en vivo.
- **Central Invernal:** usa modelos simples (bloqueo con materiales). Le falta una pasada de arte como la del Patio Ferroviario.
- **Personajes:** todavía están lejos del detalle de un modelo esculpido. Faltan:
  - pliegues modelados en la malla, no solo en el relieve;
  - manos y botas con más forma;
  - una revisión de los rostros.
- **Pistola en primera persona:** las manos se ven algo grandes y no envuelven del todo la empuñadura.
