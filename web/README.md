# Lapso · Web de presentación para docentes

**Tu semana de estudio, en orden.** Landing interactiva de Lapso pensada para
proyectarse ante profesores. Sigue el guion del equipo en cinco momentos —gancho,
problema, prototipo, modelo financiero y petición— y cierra con Frank, el
asistente de ejemplo.

Es un proyecto independiente: HTML, CSS y JavaScript sin dependencias ni paso de
compilación. Todos los datos son de ejemplo y viven en el navegador.

## Abrirla

Desde la carpeta raíz del repositorio (o desde la carpeta del ZIP):

```bash
python3 -m http.server 8765
```

Luego abre <http://localhost:8765/web/> en el navegador.

> Abrir `web/index.html` con doble clic también funciona, pero algunos
> navegadores bloquean la tipografía local desde `file://`. El servidor local
> evita ese problema.

## Secciones (en el orden del guion)

| Sección | Qué muestra | Interacción |
| --- | --- | --- |
| Portada | Banner, carrusel de funciones | Arrastrar o usar las flechas; clic en la tarjeta central abre su vista. |
| Gancho | Prueba mañana, 35 minutos | «Buscar la información»: el reloj baja de 35:00 a 30:00 mientras aparecen la fecha, los temas y el mensaje. «Verlo con Lapso» los reúne. |
| Problema | Cuándo / qué / qué hago hoy | Ficha de observación con cronómetro y tres casillas: sirve para medir de verdad la tarea propuesta. |
| Prototipo | 5 pasos de la app | 1 evaluación y guía · 2 reordenar bloques (16:00–16:20 / 16:20–16:35) · 3 marcar tareas (semana 9 → 10 de 12) · 4 calificaciones y meta (necesita 15,5 para un 15) · 5 Focus: sesión de 20 min y cuestionario con diagnóstico. |
| Modelo financiero | Simulador de suscriptores | Deslizador, atajos 14 / 15 / 100 y gráfico arrastrable. 14 → faltan USD 1,64 · 15 → quedan USD 3,60 · 100 → USD 599 − 150 = 449. |
| Preguntas del piloto | Costo real, precio, retorno | — |
| Petición | Piloto con 2 a 5 estudiantes | — |
| Cierre con Frank | Escena en inglés y respuesta de ejemplo | «¿Qué repaso hoy?» responde con el orden que quedó en el paso 2. |

## Demostraciones al bajar por la página

Un profesor entiende la aplicación con solo bajar: cada parte interactiva se
reproduce sola, como un motion graphic, justo cuando su panel está a la vista.
Un cursor animado hace lo mismo que haría una persona, así que cada acción se
entiende sin sonido.

| Parte | Tipo | Qué se ve | Panel que la dispara |
| --- | --- | --- | --- |
| Portada | Animación programada | El carrusel recorre las funciones. | Carrusel |
| Gancho | Animación programada | «Buscar la información»: el reloj baja a 30:00 y aparecen las pistas; luego «Verlo con Lapso» las reúne. | Reloj y mesa |
| Problema | Animación programada | Las tres preguntas aparecen en orden; se resalta la vacía. | Las tres columnas |
| Lo que vamos a medir | Animación programada | Corre el cronómetro, se marcan fecha y rato (2 de 3). | Ficha de observación |
| Prototipo (5 pasos) | Animación programada | Abre la guía · sube «Resolver ejercicios» y se ajustan las horas · marca la tarea (9 → 10 de 12) · meta 13 → 15 (necesita 15,5) · Focus: sesión y cuestionario. | Panel de la app |
| Modelo financiero | Animación programada | De 14 a 15 estudiantes (de faltar USD 1,64 a quedar USD 3,60) y luego a 100. | Simulador |
| Preguntas del piloto | Animación programada | Las tres tarjetas aparecen una a una. | Tarjetas |
| Petición | Animación programada | Peticiones, comparación y estado actual. | Peticiones |
| Frank IA | Animación programada | Aparece la pregunta, Frank escribe y luego responde. | Chat de Frank |

El proyecto no contiene archivos de video: todas las demostraciones son
secuencias reales de la interfaz (HTML, CSS y JavaScript). Si se agrega un
video, basta con marcarlo así y entra en el mismo sistema:

```html
<video data-demo="nombre" src="demo.mp4"></video>
```

Se reproduce en silencio y dentro de la página (también en iPhone, con
`playsinline`). Si el navegador bloquea la reproducción, aparece un botón
discreto «Reproducir».

Reglas del recorrido:

- **Disparo:** arranca cuando su panel (no el título) ocupa la zona central de
  la pantalla, también mientras se sigue desplazando. En el teléfono, el título
  puede estar a la vista con el panel más abajo: la demo espera al panel.
- **Una sola a la vez:** si el profesor baja antes de que termine, se pausa y
  arranca la que está viendo. Si vuelve, la anterior sigue desde donde quedó.
  Un pequeño movimiento del scroll no la reinicia.
- **Al terminar,** el resultado queda a la vista con un botón discreto
  «Repetir». En el gancho es su propio botón «Repetir la escena».
- **El prototipo** recorre sus cinco pasos en orden mientras el panel esté a la
  vista, con una pausa para leer el resultado de cada uno.
- **Ceder el control:** elegir un paso, arrastrar un bloque, mover el simulador
  o pulsar cualquier control detiene la demo de esa parte. Deslizar el dedo para
  seguir bajando sigue siendo un scroll normal.
- **Ritmo de quien presenta:** la página nunca se desplaza sola. Si la acción
  queda fuera de la pantalla, espera a que el profesor llegue a ella (también al
  pulsar «Repetir» con el panel fuera de la vista). Al cambiar de pestaña, todo
  se pausa.
- **Movimiento reducido:** el contenido se muestra completo y cada parte ofrece
  «Ver demostración» para iniciarla a mano, sin cursor animado.

## Modo presentación

Botón **Ver presentación ↗**. Recorre 13 paradas, una por momento del guion:

1. Lapso · 2. Gancho · 3. El problema · 4. Lo que vamos a medir ·
5–9. Demo (evaluación, plan, avance, calificaciones, Focus) ·
10. Modelo financiero · 11. Lo que mediría el piloto · 12. Nuestra petición ·
13. Cierre con Frank.

Cada parada se amplía o reduce sola para caber en la pantalla, y todos los
controles siguen funcionando.

### Animación automática

En la presentación, cada parada reproduce su demostración al llegar.

El gancho, el modelo financiero y el cierre tienen **dos golpes** (los puntos
junto al contador): el segundo sigue solo tras una pausa breve (reunirlo todo en
Lapso, llevar el simulador a 100, preguntar a Frank).

- **→** mientras la animación corre la completa al instante; en la pausa lanza
  ya el siguiente golpe; cuando todo terminó, pasa a la parada siguiente.
- Cualquier toque en la parada detiene la animación y deja el control a quien
  presenta.
- Con movimiento reducido en el sistema, la parada no se anima sola: **R** la
  inicia a mano, sin cursor.

| Tecla | Acción |
| --- | --- |
| → / Av Pág | parada siguiente (sirve con control remoto de diapositivas) |
| ← / Re Pág | parada anterior |
| Inicio / Fin | primera / última parada |
| R | repite la animación de la parada desde el inicio |
| A | enciende o apaga la animación automática (botón **Auto**) |
| N | muestra u oculta el guion del presentador (quién habla, minuto y claves) |
| Esc | salir (se conservan los cambios) |

El guion del presentador aparece abajo a la izquierda; está oculto por defecto
porque la pantalla es la misma que ve el público.

## Estructura

```
web/
├── index.html        estructura y contenido
├── css/styles.css    estilos, animaciones y versión móvil
├── js/app.js         estado compartido, carrusel, demo, simulador y presentación
├── img/              nubes del cielo (WebP con transparencia)
├── fonts/            DM Sans (licencia OFL en fonts/OFL.txt)
└── _pruebas/         recorrido automático y capturas con Playwright (no se publica)
```

## Prueba automática

Con el servidor local en marcha:

```bash
node web/_pruebas/recorrido.js
node web/_pruebas/desplazamiento.js
SHOTS=capturas node web/_pruebas/capturas.js
```

`desplazamiento.js` recorre la página en escritorio (1440 × 900) y en un
teléfono (390 × 844): bajar lentamente, desplazamiento continuo, bajar rápido
hasta Frank, volver a una sección anterior, intervenir a mitad, cambiar de
pestaña y, en el teléfono, título visible con el panel todavía abajo. También
prueba movimiento reducido y un video de muestra (generado con ffmpeg, si está
instalado), incluido el caso de reproducción bloqueada. Un monitor dentro de la
página comprueba en cada recorrido que ninguna demo corra con su panel fuera de
la pantalla, que el cursor no salga de ella y que la página no se desplace sola.

El recorrido revisa en 1366 × 768 y en un teléfono de 390 × 844 el gancho, la
ficha de observación, los cinco pasos del prototipo, las cifras del simulador,
la respuesta de Frank, las 13 paradas (que cada una quepa sobre la barra), el
arrastre con zoom, el teclado, el guion, la animación automática (golpes
encadenados, → que completa, R, A, ceder el control al tocar, animación al
desplazarse por la página y que se repita al volver, movimiento reducido) y la
salida con Esc.

## Accesibilidad

- Todo se puede hacer con controles visibles, sin necesidad de arrastrar.
- Con «reducir movimiento» activado en el sistema, las animaciones se desactivan
  y las demostraciones solo se inician a mano.
- Las vistas son diálogos nativos: atrapan el foco y se cierran con Esc.
- Los cambios de horario, avance, metas y cifras se anuncian a lectores de pantalla.
