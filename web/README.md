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

## Modo presentación

Botón **Ver presentación ↗**. Recorre 13 paradas, una por momento del guion:

1. Lapso · 2. Gancho · 3. El problema · 4. Lo que vamos a medir ·
5–9. Demo (evaluación, plan, avance, calificaciones, Focus) ·
10. Modelo financiero · 11. Lo que mediría el piloto · 12. Nuestra petición ·
13. Cierre con Frank.

Cada parada se amplía o reduce sola para caber en la pantalla, y todos los
controles siguen funcionando.

### Animación automática

Cada parte interactiva se reproduce sola como un motion graphic: un cursor
animado pulsa los botones, arrastra el bloque, mueve el simulador o pregunta a
Frank, y los bloques de texto aparecen en orden. Pasa en los dos modos:

- **Página normal:** al bajar y detenerse en una parte, su animación arranca
  sola; si se sigue bajando, se detiene, y al volver a pasar se repite desde el
  inicio. En la demo recorre sola los cinco pasos, uno tras otro.
- **Ver presentación:** al llegar a cada parada.

El gancho, el modelo financiero y el cierre tienen **dos golpes** (los puntos
junto al contador): el segundo sigue solo tras una pausa breve (reunirlo todo en
Lapso, llevar el simulador a 100, preguntar a Frank).

- **→** mientras la animación corre la completa al instante; en la pausa lanza
  ya el siguiente golpe; cuando todo terminó, pasa a la parada siguiente.
- Tocar un botón, el deslizador o un bloque detiene la animación y deja el
  control a quien presenta (en la presentación, cualquier toque en la parada).
  Desplazarse con el dedo no la detiene.
- Con movimiento reducido en el sistema, en la presentación cada golpe se
  resuelve casi al instante y sin cursor, y la página normal no se anima sola.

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
SHOTS=capturas node web/_pruebas/capturas.js
```

El recorrido revisa en 1366 × 768 y en un teléfono de 390 × 844 el gancho, la
ficha de observación, los cinco pasos del prototipo, las cifras del simulador,
la respuesta de Frank, las 13 paradas (que cada una quepa sobre la barra), el
arrastre con zoom, el teclado, el guion, la animación automática (golpes
encadenados, → que completa, R, A, ceder el control al tocar, animación al
desplazarse por la página y que se repita al volver, movimiento reducido) y la
salida con Esc.

## Accesibilidad

- Todo se puede hacer con controles visibles, sin necesidad de arrastrar.
- Con «reducir movimiento» activado en el sistema, las animaciones se desactivan.
- Las vistas son diálogos nativos: atrapan el foco y se cierran con Esc.
- Los cambios de horario, avance, metas y cifras se anuncian a lectores de pantalla.
