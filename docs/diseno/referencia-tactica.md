# DOMO frente a los shooters tácticos de referencia

12 de diciembre de 2026

DOMO toma como referencia de sensación el shooter táctico competitivo (Counter-Strike y sus sucesores). De esa referencia se adoptan **mecánicas y principios del género**, que no pertenecen a un juego en particular. No se copian mapas, modelos, texturas, sonidos, interfaz, nombres ni el aspecto visual de ningún juego. Los mapas, personajes y armas de DOMO siguen siendo originales.

No fue posible ver videos. Este análisis se basa en guías de mecánicas, en la documentación de comandos de servidor publicada por la comunidad y en material de diseño de niveles. Las fuentes están al final del documento.

## Qué hace que el género se sienta así

| Principio | Cómo funciona en la referencia | Estado en DOMO |
|---|---|---|
| Precisión ligada a la velocidad | Bajo cerca del 34 % de la velocidad máxima, el arma es precisa. Sobre ese valor, el cono de dispersión se abre rápido. Saltar o caer lo abre todavía más. | **Aplicado hoy.** Antes la dispersión crecía de forma lineal con la velocidad. Ahora hay un umbral del 34 %. |
| Frenado en seco (contrafrenado) | La fricción frena al soltar las teclas. Pulsar la dirección contraria suma aceleración y frena mucho antes. | **Aplicado hoy.** El modelo de fricción y aceleración es proporcional. Soltando las teclas, el arma vuelve a ser precisa en 0,20 s. Contrafrenando, en 0,08 s. |
| Frenado por impacto | Recibir un impacto quita velocidad y premia a quien acierta primero. | **Aplicado hoy.** Cada impacto quita el 50 % de la velocidad, que se recupera en unos 0,4 s. Funciona en la práctica y en el duelo en línea. |
| Movilidad por arma | El cuchillo es lo más rápido y el francotirador lo más lento, más aún con el visor. | **Aplicado hoy.** Pistola ×1,04, M4A1 ×1, AK-47 ×0,97, francotirador ×0,88 y ×0,55 con visor. El cuchillo sigue en ×1,07. |
| Retroceso aprendible | Cada arma tiene un patrón fijo con algo de azar encima. El primer disparo es el más preciso. | Ya existía. Cada arma tiene su patrón en `shared/retroceso.js`, y la dispersión de ráfaga se reinicia al soltar el gatillo. |
| Caminar sigiloso | Caminar o ir agachado no hace ruido de pasos. | Ya existía. Shift camina sin pasos audibles. |
| Mapas de 2 o 3 rutas | Pocas rutas legibles, puntos de choque claros y coberturas que cortan líneas largas. | Ya existía. Las siete arenas tienen tres rutas, apariciones sin línea de visión y simetría medida. |
| Servidor autoritativo | El servidor decide los impactos y compensa la latencia del tirador. | Ya existía. Funciona a 60 Hz, con rebobinado de hasta 0,25 s. |
| Lectura visual | Luz limpia, sombras con color, entorno desaturado y personajes que contrastan con el fondo. | **Ajustado hoy.** El sol es blanco cálido y la luz del cielo es más azul. La calidad media pasó a sombras de 2048. |
| Respuesta del disparo | Destello que ilumina, marcas que quedan y partículas según la superficie. | **Aplicado hoy.** Una luz breve acompaña cada disparo, propio o del rival. Las superficies reaccionan distinto: chispas en metal, polvo y trozos en hormigón, astillas en madera y tierra en el suelo. Las balas ya marcan el suelo. |
| Arma en primera persona creíble | Materiales con desgaste, manos con guantes y mangas. | **Mejorado hoy.** El fusil tiene acabados anodizado, pavonado y polímero con textura. Los dos personajes usan guantes tácticos, y el antebrazo de Vega tiene piel con textura. |

## Lo que falta para acercarse más

1. ~~**Modelo del fusil.**~~ Hecho: el M4A1 se rehízo con `tools/blender/fusil.py`. La AK-47, la pistola y el francotirador también: `tools/blender/armas.py`. Las manos se cierran por contacto sobre cada arma (`client/src/render/agarre.js`).
2. **Personajes en tercera persona.** En primera persona hay guantes, pero los modelos de Vega y Risco que ve el rival no los llevan.
3. **Calidad mínima sin sombras.** Es la calidad de los enlaces de prueba para celular. Falta medir si un teléfono físico soporta sombras de 1024.
4. **Sonido.** Faltan la cola de reverberación según el espacio (interior o exterior) y un sonido distinto para cada superficie impactada.
5. **Probar el equilibrio con jugadores.** Los valores de frenado por impacto, movilidad y umbral son un punto de partida y hay que ajustarlos en partidas reales.

## Fuentes

- [Guía de mecánicas de movimiento (csdb.gg)](https://csdb.gg/guides/movement-guide/)
- [Comando sv_friction (totalcsgo.com)](https://totalcsgo.com/commands/svfriction) y [sv_accelerate](https://totalcsgo.com/commands/svaccelerate)
- [Física del movimiento (kz-rush.ru)](https://kz-rush.ru/page/strafe-physics)
- [Contrafrenado (dignitas.gg)](https://dignitas.gg/articles/blogs/CSGO/14383/how-to-improve-your-counterstrafing-in-csgo)
- [Inexactitud (wiki comunitaria)](https://counterstrike.fandom.com/wiki/Inaccuracy) y [cómo funciona la inexactitud (cs.money)](https://cs.money/blog/esports/how-inaccuracy-works-in-csgo)
- [Cambios de frenado por impacto (PC Gamer)](https://pcgamer.com/csgo-patch-135)
- [How to Develop a Map That Works (Valve Developer Wiki)](https://developer.valvesoftware.com/wiki/How_to_Develop_a_Map_That_Works)
- [Diseño de rutas de un mapa clásico (Fandom)](https://www.fandom.com/articles/counter-strike-dust-2)
