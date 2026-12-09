# Lapso · Proyecto de aprendizaje

**Lo que aprendimos creando Lapso.** Web de presentación que sigue el guion
«Aprendizaje bilingüe» (8 minutos: 6:30 en español y 1:30 en inglés). Cada
sección es una **lámina**: quien presenta baja por la página y va viendo una
lámina por momento del guion, con el nombre y el minuto de quien habla.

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

## Láminas (en el orden del guion)

| # | Orador · minuto | Lámina | Qué muestra |
| --- | --- | --- | --- |
| — | — | Portada | «Lo que aprendimos creando Lapso», los cinco integrantes y el carrusel de funciones. |
| 01 | José González · 0:00–1:15 | Origen | La problemática: prueba mañana, 35 minutos buscando la información (reloj y mesa). |
| 01 | José | Encuesta | «Primero, una necesidad real»: ficha de encuesta con dos preguntas (respuesta de ejemplo). |
| 01 | José | Sector cuaternario | Tecnología · Información · Conocimiento, y el colegio como punto de partida. |
| 02 | Alana Romero · 1:15–2:30 | Identidad | Logo, colores, tipografía y elementos gráficos reales de la web; organización, modernidad y confianza. |
| 02 | Alana | Lean Canvas | Problema, solución, propuesta de valor, clientes, ingresos y costos. |
| 02 | Alana | Comunicar | Ethos, pathos y logos (Castellano) y vocabulario de negocios (Inglés). |
| 03 | Clover Brito · 2:30–3:50 | La app | Los cinco pasos del prototipo: evaluación, planificador, pendientes, calificaciones (simulador de notas) y Focus. |
| 03 | Clover | Proceso | La experiencia de usuario y el ciclo crear → evaluar → mejorar. |
| 04 | Samuel Cedeño · 3:50–5:10 | Integración con Quanta | Entender, verificar y proteger los datos; filas importadas de ejemplo («en progreso»). |
| 04 | Samuel | Reglas o IA | Un promedio se calcula con reglas (14 · 16 · 12 = 14); Frank, la IA, solo donde aporta. |
| 04 | Samuel | Depurar | Identificar el origen, probar soluciones, verificar. |
| 05 | Susana · 5:10–6:30 | Modelo financiero | Simulador: USD 75 fijos, 0,75 por usuario, 5,99 la suscripción; 15 suscriptores superan el punto de equilibrio. |
| 05 | Susana | Responsabilidad | Formalización, propiedad intelectual, obligaciones tributarias y responsabilidad social; privacidad. |
| 05 | Susana | Materias | Todo lo que combinamos en Lapso, y la transición al inglés. |
| 06 | Todo el equipo · 6:30–8:00 | Reflection | Las cinco reflexiones en inglés y «Thank you». |

Las respuestas de la encuesta, las notas del promedio, las filas importadas de
Quanta y la respuesta de Frank son **datos de ejemplo**: reemplácenlos por los
reales del equipo.

## Demostraciones al bajar por la página

Un profesor entiende la aplicación con solo bajar: cada parte interactiva se
reproduce sola, como un motion graphic, justo cuando su panel está a la vista.
Un cursor animado hace lo mismo que haría una persona, así que cada acción se
entiende sin sonido.

| Lámina | Qué se ve | Panel que la dispara |
| --- | --- | --- |
| Portada | El carrusel recorre las funciones. | Carrusel |
| Origen | «Buscar la información»: el reloj baja a 30:00 y aparecen las pistas; luego «Verlo con Lapso» las reúne. | Reloj y mesa |
| Encuesta | Se marcan las respuestas (de ejemplo) y se resalta el resultado. | Ficha de encuesta |
| Sector cuaternario | Aparecen las tres columnas y el punto de partida. | Las tres columnas |
| Identidad | Aparecen logo, colores, tipografía y elementos; luego los tres valores. | Tablero de marca |
| Lean Canvas | Se llenan las seis celdas y se enlaza problema → solución. | Lienzo |
| Comunicar | Ethos, pathos y logos; luego el vocabulario en inglés. | Retórica y vocabulario |
| La app (5 pasos) | Abre la guía · sube «Resolver ejercicios» y se ajustan las horas · marca la tarea (9 → 10 de 12) · meta 13 → 15 (necesita 15,5) · Focus. | Panel de la app |
| Proceso | Crear, evaluar y mejorar se encienden y el ciclo gira. | Ciclo |
| Integración | Los pasos del flujo y las filas importadas; se resalta la que falta revisar. | Flujo e importación |
| Reglas o IA | Se calcula el promedio; luego Frank recibe la pregunta y responde. | Promedio y chat |
| Depurar | Las tres tarjetas aparecen una a una. | Tarjetas |
| Modelo financiero | De 14 a 15 estudiantes (de faltar USD 1,64 a quedar USD 3,60) y luego a 100. | Simulador |
| Responsabilidad | Las cuatro tarjetas y la nota de privacidad. | Tarjetas |
| Materias | Las materias alrededor de Lapso. | Mapa |
| Reflection | Las cinco reflexiones y «Thank you». | Reflexiones |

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
  «Repetir». En el origen es su propio botón «Repetir la escena».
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

Botón **Ver presentación ↗**. Recorre 20 paradas, una por lámina del guion:

1. Lapso · 2. Origen · 3. Encuesta · 4. Sector cuaternario · 5. Identidad ·
6. Lean Canvas · 7. Comunicar · 8–12. App (evaluación, planificador,
pendientes, calificaciones, Focus) · 13. Proceso · 14. Integración con Quanta ·
15. Reglas o IA · 16. Depurar · 17. Modelo financiero · 18. Responsabilidad ·
19. Materias · 20. Reflection.

Cada parada se amplía o reduce sola para caber en la pantalla, y todos los
controles siguen funcionando.

### Animación automática

En la presentación, cada parada reproduce su demostración al llegar.

El origen, «Reglas o IA» y el modelo financiero tienen **dos golpes** (los puntos
junto al contador): el segundo sigue solo tras una pausa breve (reunirlo todo en
Lapso, preguntar a Frank, llevar el simulador a 100).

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
| N | muestra u oculta el guion del presentador (quién habla, minuto, claves y las indicaciones en inglés) |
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
teléfono (390 × 844): bajar lentamente lámina por lámina, desplazamiento
continuo, bajar rápido hasta Frank (lámina de Samuel), volver a una sección anterior, intervenir a mitad, cambiar de
pestaña y, en el teléfono, título visible con el panel todavía abajo. También
prueba movimiento reducido y un video de muestra (generado con ffmpeg, si está
instalado), incluido el caso de reproducción bloqueada. Un monitor dentro de la
página comprueba en cada recorrido que ninguna demo corra con su panel fuera de
la pantalla, que el cursor no salga de ella y que la página no se desplace sola.

El recorrido revisa en 1366 × 768 y en un teléfono de 390 × 844 que estén las
16 láminas con su orador, el origen, la encuesta, el promedio por reglas, los
cinco pasos de la app, las cifras del simulador, la respuesta de Frank, las 20
paradas (que cada una quepa sobre la barra), el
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
