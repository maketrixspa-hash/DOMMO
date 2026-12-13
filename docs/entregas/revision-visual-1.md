# Revisión visual 1: Patio Sur, personajes y primera persona

Referencia de calidad: realismo táctico y lectura clara de los shooters competitivos de alrededor de 2020. Todos los modelos, texturas y materiales son originales y se generan por código (JavaScript y scripts de Blender en `tools/blender/`): no se usa ningún recurso, logo ni mapa de otro juego. El duelo 1 vs. 1, las rutas del mapa, las zonas de impacto y los controles de PC y celular no cambian.

## Capturas de la revisión actual

| Vista | Capturas dentro del motor |
|---|---|
| Patio Sur y primera persona, escritorio | [Antes de los ajustes](../capturas/antes-ajustes-patio-sur.png) · [Después](../capturas/revision-patio-sur.png) |
| Vega, cuerpo completo | [Frente](../capturas/revision-vega-frente.png) · [Tres cuartos](../capturas/revision-vega-tres-cuartos.png) · [Espalda](../capturas/revision-vega-espalda.png) |
| Risco, cuerpo completo | [Frente](../capturas/revision-risco-frente.png) · [Tres cuartos](../capturas/revision-risco-tres-cuartos.png) · [Espalda](../capturas/revision-risco-espalda.png) |
| Caminando y agachada (cuerpos de Blender) | [Vega caminando](../capturas/revision-vega-caminar.png) · [Risco caminando](../capturas/revision-risco-caminar.png) · [Vega agachada](../capturas/revision-vega-agachada.png) |
| Hombro al apuntar, de perfil | [Risco](../capturas/revision-risco-hombro-perfil.png) |
| Cuerpos en el taller de Blender | [Vega](../capturas/blender-cuerpo-vega.png) · [Arnés de Vega](../capturas/blender-vega-arnes.png) · [Risco](../capturas/blender-cuerpo-risco.png) |
| Rostros (Blender) | [Vega de frente](../capturas/rostro-vega-frente.png) · [Vega de perfil](../capturas/rostro-vega-perfil.png) · [Risco de frente](../capturas/rostro-risco-frente.png) · [Risco de perfil](../capturas/rostro-risco-perfil.png) |
| Risco a media distancia, perfil móvil | [Patio](../capturas/revision-movil-rival-media-distancia.png) · [Bajo el alero](../capturas/revision-movil-rival-bajo-alero.png) |

La comparación actual usa la misma cámara en ambas tomas, a ras del Patio Sur en `x = −6, z = 18`, mirando al norte. Se tomó esa posición del encuadre documentado en la entrega anterior. La captura adjunta mencionada en la solicitud no estaba disponible. Las dos vistas móviles se renderizaron a 844 × 390 en Chrome con emulación táctil.

El fusil queda más adelante en el encuadre para que se vean las manos en el guardamanos y la empuñadura. Se completaron los perfiles verticales de las puertas de contenedor, se reforzó el rebote de luz bajo las cubiertas y se ajustaron los tonos del vestuario para distinguir mejor al rival. La legibilidad en sombra sigue el criterio de la actualización de visibilidad de 2020. [Notas de Valve](https://blog.counter-strike.net/2020/06/30458/)

Los rasgos usan un atlas generado para la escultura y una paleta compartida por el rostro, el cuello y las manos. Se ajustaron la transición de la cadera, los pesos de la parte alta de los muslos y la curvatura del empeine. El atlas facial pasa de 1024 × 512 a 512 × 256 en móvil. El selector de calidad aplica la configuración al iniciar una nueva partida, con cachés de materiales por perfil.

## Antes y después (capturas tomadas en el motor)

Esta tabla conserva las capturas históricas de la primera entrega en `docs/capturas/`.

| Vista | Antes | Después |
|---|---|---|
| Patio Sur, mismo punto de vista (x −6, z 18) | `antes-patio-sur.png` | `despues-patio-sur.png` |
| Rival a media distancia, PC (≈ 15 m, al sol) | `antes-rival-media-distancia.png` | `despues-rival-media-distancia.png` |
| Rival bajo el alero del Andén Oeste, PC | — | `despues-rival-bajo-alero.png` |
| Rival a media distancia, calidad móvil (844 × 390) | — | `despues-movil-rival-media-distancia.png` |
| Rival bajo el alero, calidad móvil | — | `despues-movil-rival-bajo-alero.png` |
| Vega de frente, tres cuartos y espalda | `antes-vega-*.png` | `despues-vega-frente/tres-cuartos/espalda.png` |
| Risco de frente, tres cuartos y espalda | `antes-risco-*.png` | `despues-risco-frente/tres-cuartos/espalda.png` |

## Qué cambió

### Personajes (`client/src/render/personaje.js`, `anatomia.js`, `ropa.js`, `manos.js`)

- **Cuerpo.** Torso, mangas y piernas usan mallas deformables (`SkinnedMesh`) vinculadas al mismo esqueleto de 16 huesos.
  - Las secciones son superelípticas: hombros, pecho, cintura, cadera, codos, muñecas y rodillas.
  - En las articulaciones los pesos se mezclan, para que hombros, codos y rodillas se doblen sin cortes ni deformaciones bruscas.
  - Se mantienen los nombres y medidas de los huesos. Por eso las animaciones, la cinemática inversa de los brazos y las zonas de impacto son las mismas de antes.
- **Rostro.**
  - La cabeza está esculpida: nariz, cejas, cuencas, pómulos, labios, mentón y, en Risco, barba.
  - Las orejas y el pelo son piezas aparte.
  - El color, el relieve y la rugosidad se generan sobre las coordenadas de la escultura. El cuello y las manos usan el mismo tono de piel.
- **Ropa.**
  - Las prendas tienen volumen propio: el chaleco de tela con portacargadores y tirantes, el cuello, la bastilla, las solapas, el pañuelo con caída y los bolsillos cargo.
  - Los pliegues y costuras están pintados en color y en relieve (mapa normal), en codos, rodillas, cintura y entrepierna.
- **Vega.** Uniforme verde oliva con camuflaje moteado, chaleco de tela, gorra con visera, coleta, guantes tácticos y botas de cuero con suela de goma.
- **Risco.** Chaqueta marrón abierta sobre una camisa clara, pañuelo ocre, pantalón cargo caqui, refuerzos de cuero en los codos y manos descubiertas.
  - Pertenece a una facción ficticia y no lleva ningún símbolo.
- **Manos.** Cada dedo tiene tres falanges articuladas y el pulgar es oponible. Hay poses de empuñadura, guardamanos y puño.

### Rostros, pelo y barba en Blender (`tools/blender/cabezas.py`)

- **Cómo se generan.** Blender 5.3 corre sin interfaz: `powershell -ExecutionPolicy Bypass -File tools/blender/ejecutar.ps1 tools/blender/cabezas.py client/public/modelos`. Tarda cerca de un minuto y deja en `client/public/modelos/` una cabeza GLB por personaje, sus mapas horneados y el atlas `hebras.png`.
- **Cabeza.** Malla de juego de unos 11 000 triángulos con el mismo UV que el rostro pintado. Una copia de alta resolución con poros se hornea en un mapa de normales y otro de oclusión.
  - El perfil tiene frente inclinada, cuencas, nariz con puente, punta y aletas, labios con filtrum y mentón.
  - Se quitaron dos quiebres de la escultura que el horneado marcaba como rayas en las mejillas (inicio de la mandíbula y volumen de la barba).
- **Pelo, cejas y barba.** Son tiras con textura de mechones: cada una crece sobre el cuero cabelludo siguiendo un peinado (Risco hacia atrás; Vega hacia la coleta) y se desvanece en la raíz.
  - La línea del pelo rodea la oreja con un despeje elíptico; la patilla y el borde de la barba son graduales.
  - Las raíces pintadas en la piel usan la misma máscara (`densidadPelo` en `anatomia.js`).
- **Vega.** Gorra de campaña que sigue el contorno medido del cráneo, con visera que nace de la banda y tela propia; mandíbula algo más ancha.
- **Risco.** El pañuelo ocre vuelve al cuello, como en la hoja de referencia: la cara y la barba quedan a la vista.

### Cuerpos y ropa en Blender (`tools/blender/cuerpos.py`, `ropa.py`, `taller.py`)

- **Taller con interfaz.** `blender --python tools/blender/taller.py` abre Blender con la hoja `Personajes.png` recortada y puesta de fondo a escala real (1,78 m) y el esqueleto del juego (`tools/blender/esqueleto.json`) sobre cada personaje. Los scripts que se dejan en `tools/blender/bandeja/` se ejecutan en vivo en esa sesión.
- **Cuerpo continuo.** Torso, mangas y pantalón son una sola superficie por personaje (axilas, hombros y entrepierna fundidos por remallado de vóxeles), unos 18 000 triángulos, exportada en `client/public/modelos/cuerpo_{vega,risco}.glb`.
  - Parte de las mismas secciones del juego, así que el equipo sigue calzando.
  - Encima lleva la anatomía bajo la tela (trapecio, deltoides, omóplatos, surco de la columna, pecho, glúteos, codos y rodillas) y los volúmenes de la ropa: tapeta, blusón sobre el cinturón, bolsillos cargo con tapa y arrugas.
- **Ropa igual a la hoja de personajes.**
  - **Vega.** Camisa y pantalón holgados con camuflaje moteado y pantalón recogido sobre botas altas con cordones. Lleva un arnés de pecho abierto: tirantes en H, dos bolsillos de pecho y cuatro portacargadores sobre una faja. Ya no lleva chaleco cerrado. El arnés se apoya sobre la superficie del cuerpo con rayos en `ropa.py`.
  - **Risco.** Chaqueta abierta sobre camisa clara, pantalón cargo suelto que cae sobre botines y pañuelo ocre al cuello.
- **En el juego.** `personaje.js` enlaza la malla al esqueleto por nombre de hueso. Los pesos siguen el mismo reparto por altura que antes, y la parte alta del hombro acompaña en parte al torso al levantar el brazo. Las UV siguen la convención de los tubos, así que se usan las mismas telas pintadas (la pierna izquierda va reflejada para que el bolsillo cargo quede por fuera). Si los GLB no cargan, se usan los tubos anteriores.
- **Hombros y brazos al apuntar.**
  - Hay dos huesos de apoyo nuevos, `clavicula_izq` y `clavicula_der`, agregados al final del esqueleto para no mover los índices de los demás.
  - Cuando el brazo va hacia adelante, el juego desliza la clavícula hacia adelante, como el omóplato (`sincronizarClaviculas` en `personaje.js`). La parte alta del deltoides y el costado del torso la siguen, así la espalda del hombro se aplana en vez de inflarse.
  - También se probó copiarle a la clavícula la mitad del giro del brazo. Se descartó porque abultaba más el hombro visto desde atrás.
  - Se corrigió una membrana de tela que unía el antebrazo con la cintura al apuntar. En reposo, el tubo del antebrazo se mete en la cadera, y parte de la cadera quedaba pesada al codo. Ahora la pertenencia de cada vértice se mide con los brazos todavía separados de la cadera (6,5 cm en vez de 2 cm durante el remallado).
- **Texturas.** El camuflaje moteado de Vega no se veía porque las manchas medían menos de un píxel; ahora usa manchas difuminadas. La trama fina de la tela ya no forma rayas horizontales a distancia, y los pliegues pintados son más suaves.
- **Exportar sin interfaz:** `powershell -ExecutionPolicy Bypass -File tools/blender/ejecutar.ps1 tools/blender/cuerpos.py client/public/modelos` y luego `ropa.py` con la misma carpeta (el arnés se apoya sobre el cuerpo).

### Primera persona (`client/src/render/brazos.js`, `arma.js`)

- **Brazos.** Modelo propio para la cámara: antebrazos con manga y pliegues, el puño de la manga y las manos anatómicas descritas arriba.
  - En el disparo, el dedo índice se mueve sobre el gatillo.
  - En la recarga, la mano izquierda baja al cargador.
- **Fusil R-7.** Diseño original que reemplaza al fusil de cajas.
  - Los contornos son perfiles extruidos con bisel; las superficies redondeadas, como el cañón, la bocacha, el tubo de la culata y el guardamanos octogonal, tienen sección curva.
  - Usa cuatro materiales: aluminio anodizado, acero fosfatado, polímero y goma.
- **Encuadre.** El fusil queda abajo a la derecha, con la boca a unos 125 px del centro en 1600 × 900, de modo que la mira queda libre.
  - Los valores están en `ENCUADRE`, en `brazos.js`.

### Patio Sur (`client/src/render/props.js`, `escenario.js`, `materiales.js`, `iluminacion.js`)

- **Coberturas.** Están en las mismas posiciones; solo se rehicieron sus modelos.
  - **Contenedores:** chapa ondulada, marcos de puerta, cerrojos y bisagras, y perfiles con grosor.
  - **Cajas y bloques de hormigón:** biseles y desgaste localizado en los bordes.
  - **Galpones y techo del andén:** entradas con profundidad, vigas H, columnas, correas y aleros con grosor.
- **Materiales.** Acero pintado, hormigón, madera, tierra compactada, grava y mampostería, cada uno con su textura, su mapa normal y su mapa de rugosidad.
  - En la base de los objetos se acumula suciedad, y una variación de tono a gran escala evita que las texturas se noten repetidas.
- **Luz.**
  - Sol de tarde (27° de elevación) con sombras suaves y cielo físico.
  - El rebote se simula con una luz hemisférica y un mapa de entorno.
  - Hay sombras de contacto bajo cada objeto, y oclusión ambiental (GTAO) solo en PC.
- **Colisiones.** Siguen el contorno visible.
  - La barrera de hormigón usa dos cajas: una base ancha de 0,5 m, más alta que el paso de 0,45 m, y un cuerpo angosto encima.
  - Las torres de iluminación tienen una base y un mástil.

## Configuración móvil

El selector **Calidad gráfica** (`auto`, `alta`, `movil`) está en las opciones. En celular, `auto` elige `movil`.

Para el móvil se recorta primero lo que menos se nota. **Las siluetas de manos y personajes son las mismas en ambos perfiles.**

| | Alta (PC) | Móvil |
|---|---|---|
| Texturas | 512 px | 256 px |
| Mapa de sombras | 2048 | 1024 |
| Reflejos del entorno | 100 % | 45 % |
| Oclusión ambiental | sí | no |
| Filtrado anisotrópico | 8× | 2× |
| Resolución máxima | 1,75× | 1,25× |

## Verificación

- `npm test`: **15/15 pruebas pasan.** Son las 12 que ya existían (física, impactos, simetría y rutas) más 3 nuevas: la barrera de hormigón, la base de la torre y el contenedor bloquean el paso y no se pueden subir.
- `npm run analizar`: simetría 93/93 cajas, visión entre apariciones bloqueada y rutas A/B con una diferencia máxima de 0,4 m. Es el mismo resultado que antes de la revisión.
- **Revisión actual en el motor.** La entrada de teclado y el estado del joystick detuvieron al jugador en z = 27,35 frente al mismo contenedor. Con el joystick se comprobó también la retirada. Se cambió de calidad alta a móvil entre partidas en el mismo renderizador y se verificó la reducción de las texturas del suelo, la manga y el rostro, además del mapa de sombras configurado a 1024 y la intensidad del entorno al 45 %. La prueba móvil se ejecutó con emulación, sin un teléfono físico.
- **En partida**, con el joystick virtual, que es el mismo camino que el control táctil:
  - El jugador se detiene en la cara del contenedor (z = 27,35, cara en 27,0 + radio 0,35).
  - Se detiene también en la cara de la barrera (x = −3,98) y no la sube (y = 0).
- Los modelos nuevos se ven en partida: las capturas `despues-*` se tomaron con el juego corriendo.
- `npm run build` compila sin errores.

## Cómo probarlo

```
npm install
npm run dev
```

- **En el PC:** abrir http://localhost:5173.
- **En el celular** (en la misma red wifi): abrir `http://<IP-del-PC>:5173`.
- **Fichas de personajes:** `fichas.html` muestra animaciones, zonas de impacto y la vista en primera persona.

## Límites conocidos y siguiente paso

- **Rostros.** Los ojos y labios siguen pintados sobre la textura: en un primer plano se notan estilizados. El pelo y la barba son tiras con transparencia: de muy cerca se distinguen los bordes de algunas tiras.
- **Peso.** Pelo y barba suman unos 60 000 triángulos en Risco y 44 000 en Vega; es lo primero que conviene aligerar si el celular pierde fluidez.
- **Hombros al apuntar.** Con la clavícula de apoyo, el hombro se ve bien de perfil y de tres cuartos. Visto justo desde atrás, el brazo que apunta todavía se ve como una forma redonda. Corregirlo del todo requiere formas correctivas, esculpidas en Blender para la pose de apuntar.
- **Resto del mapa.** Esta revisión cubre el Patio Sur, los dos personajes y la primera persona. El resto se puede revisar con el mismo sistema de materiales.
