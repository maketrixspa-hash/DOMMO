# Animaciones de DOMMO

## Revisión de las descargas de Mixamo

Las diez tomas utilizadas son archivos FBX de 30 fps. El generador toma muestras de las articulaciones en Blender, descarta el movimiento global y combina los gestos con los controles de DOMMO. La simulación conserva el desplazamiento de cada personaje y la duración de la barrida.

| Toma | Aplicación |
| --- | --- |
| Idle To Running | Flexión de cadera y torso al iniciar la carrera |
| Running, Pistol Run, Rifle Run | Zancada frontal según el equipo que se lleva en las manos |
| Run Left, Run Right, Running Backward | Elevación del pie, cadera y hombros al cambiar de dirección |
| Running Slide | Entrada, extensión de la pierna y recuperación de la barrida con X |
| Prone Forward | Arrastre con la mano y la rodilla contrarias |
| Prone Forward Stop | Regreso de la mano y estabilización de los hombros al detenerse |

Se revisaron otras cuatro tomas. Crawl Forward eleva la cadera hasta unos 45 cm. Crouch Running termina de pie y no sirve como ciclo agachado. Running Dive Roll incluye una voltereta. Reload corresponde a otra acción. Se conservaron los originales en Descargas.

## Regenerar las curvas

Desde la raíz del proyecto con Blender disponible en la terminal, en una instancia independiente en segundo plano, ejecutar

```powershell
blender -b --factory-startup --python-exit-code 1 -P tools/blender/locomocion.py -- generar "$HOME\Downloads"
node --test tests/locomocion.test.js tests/barrida.test.js
npm run build
```

El script requiere los diez FBX con los nombres de la tabla. Se probó con Blender 5.3.1. Reemplaza `client/src/render/movimientos.json` y el archivo local `.qa-movimientos.blend`. El segundo contiene los controles y las tomas originales para inspección. Guardar cualquier edición manual del proyecto de Blender con otro nombre antes de regenerarlo. El juego solo necesita las curvas compiladas.

Cada toma aporta 61 muestras del intervalo normalizado entre 0 y 1. Los ciclos cierran en la primera muestra. Los gestos de arranque, freno y barrida se reproducen una sola vez por transición. El cliente interpola las muestras y resuelve la posición de pies y manos según las proporciones del personaje. Los apoyos suponen una superficie plana bajo el personaje.

## Revisar en el visor

- [Vega y Risco](http://127.0.0.1:8790/fichas.html?anim=circuito)
- [Andes y Cóndor](http://127.0.0.1:8790/fichas.html?anim=circuito&equipo=militares)

Seleccionar **Cámara lenta** para revisar el contacto de la suela, el cambio de apoyo al deslizarse y la recuperación de la mano. El selector **Cámara** permite aislar un personaje. **Vista de brazos** muestra también la animación de primera persona.
