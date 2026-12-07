# Lapso · Web de presentación

**Tu semana de estudio, en orden.** Página de presentación de Lapso pensada para
proyectarse ante profesores: se entiende en 10 segundos, se recorre en 2 minutos
y luego un profesor puede tomar el control.

Es un proyecto independiente: HTML, CSS y JavaScript sin dependencias ni paso de
compilación. Todos los datos son de ejemplo y viven en el navegador.

## Abrirla

Desde la carpeta raíz del repositorio:

```bash
python3 -m http.server 8765
```

Luego abre <http://localhost:8765/web/> en el navegador.

> Abrir `web/index.html` con doble clic también funciona, pero algunos
> navegadores bloquean la tipografía local desde `file://`. El servidor local
> evita ese problema.

En GitHub Pages queda publicada en `https://<usuario>.github.io/<repositorio>/web/`.

## Qué se puede hacer

| Zona | Interacción |
| --- | --- |
| Carrusel de la portada | Arrastrar con el ratón, deslizar con el dedo, flechas en pantalla o ← / → con la tarjeta enfocada. Un clic en una tarjeta lateral la centra; un clic en la central abre su vista. |
| Biblioteca | Abre la guía de movimiento y lleva a «Preparar repaso». |
| Agenda | Muestra la prueba de Física (martes 9:00, 20 % de la nota). |
| Plan semanal | Muestra el avance semanal y los bloques del lunes. |
| Por materia | Al elegir Física aparece su próxima evaluación. |
| Agente Lapso | Dos preguntas de ejemplo con respuestas preparadas a partir de la guía. |
| Paso 1 | «Ver guía» despliega velocidad y aceleración; «Preparar repaso» pasa al paso 2. |
| Paso 2 | Arrastrar los bloques o usar ↑ / ↓. Las horas se recalculan desde las 16:00. |
| Paso 3 | Marcar tareas actualiza el repaso (0–2 de 2) y la semana (9–11 de 12). |
| Reiniciar demo | Vuelve todo al estado inicial. |

## Modo presentación

Botón **Ver presentación ↗**. Recorre cuatro escenas: Portada → Evaluación →
Plan → Avance. Cada escena se encuadra sola en la pantalla y los controles de la
demo siguen funcionando.

| Tecla | Acción |
| --- | --- |
| → / Av Pág | escena siguiente |
| ← / Re Pág | escena anterior |
| Esc | salir (se conservan los cambios) |

El navegador intenta ponerse en pantalla completa; si no lo permite, la
presentación funciona igual dentro de la ventana.

## Estructura

```
web/
├── index.html        estructura y contenido
├── css/styles.css    estilos, animaciones y versión móvil
├── js/app.js         estado compartido, carrusel, vistas, pasos y presentación
├── img/              nubes del cielo (generadas, WebP con transparencia)
├── fonts/            DM Sans (licencia OFL en fonts/OFL.txt)
└── _pruebas/         recorrido automático con Playwright (no se publica)
```

## Prueba automática

Con el servidor local en marcha:

```bash
node web/_pruebas/recorrido.js
```

Recorre la página como un profesor en escritorio (1366 × 657), proyector
(1280 × 720), iPhone 13 táctil y con movimiento reducido: carrusel, vistas,
guía → plan, reordenar (16:00–16:20 / 16:20–16:35), marcar y desmarcar,
presentación, salida con Esc y reinicio.

## Accesibilidad

- Todo se puede hacer con controles visibles, sin necesidad de arrastrar.
- Con «reducir movimiento» activado en el sistema, las animaciones se desactivan.
- Las vistas son diálogos nativos: atrapan el foco y se cierran con Esc.
- Los cambios de horario y de avance se anuncian a lectores de pantalla.
