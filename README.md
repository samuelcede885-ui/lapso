# Lapso · Presentación interactiva

> **Nueva web de presentación:** está en la carpeta [`web/`](web/) y es un
> proyecto independiente de esta presentación. Instrucciones en
> [`web/README.md`](web/README.md).

**Tu semana de estudio, en orden.**
Presentación web para el proyecto escolar «Shark Tank: Innovación, Ciencia y
Emprendimiento para el Futuro» del Colegio El Peñón.

## Cómo verla

- **Recorrido vertical:** abre `index.html` y desplázate por los 11 capítulos.
  El botón «Índice» lista las láminas.
- **Modo exposición:** botón «Modo exposición» o tecla **P**. Muestra una lámina a
  la vez a pantalla completa.

| Tecla | Acción |
| --- | --- |
| → / ← (también ↓ / ↑ en exposición) | lámina siguiente / anterior |
| Inicio / Fin | primera / última lámina |
| P | entrar o salir del modo exposición |
| N | notas del expositor |
| I | índice |
| Esc | cerrar índice, notas o modo exposición |

En el teléfono se recorre deslizando hacia abajo; en modo exposición, deslizando
hacia los lados.

## Publicar en GitHub Pages

1. En GitHub: **Settings → Pages**.
2. En «Build and deployment», elige **Deploy from a branch**.
3. Selecciona la rama y la carpeta **/ (root)** y guarda.
4. En uno o dos minutos la página queda en
   `https://<usuario>.github.io/<repositorio>/`.

Todos los recursos son locales (tipografía, ícono y mapa); no depende de
servicios externos.

## Qué editar

- `assets/js/datos.js`: nombres, roles, sección y resultados de la encuesta.
- `_equipo/PENDIENTES.md`: lista privada de pendientes (no se publica en el
  sitio, pero sí se ve en el repositorio si es público).

## PDF

Ctrl + P → «Guardar como PDF», orientación horizontal, márgenes «Ninguno» y
«Gráficos de fondo» activado. Salen 11 páginas, sin controles de navegación.

## Estructura

```
index.html            las 11 láminas y sus notas del expositor
assets/css/lapso.css  estilos: recorrido, exposición, móvil e impresión
assets/js/app.js      navegación, demostración, Lean Canvas y simulador
assets/js/datos.js    datos editables del equipo
assets/img/           ícono original de Lapso
assets/fonts/         Open Sans (SIL Open Font License 1.1)
_equipo/              pendientes del equipo (fuera del sitio)
_pruebas/probar.js    pruebas automáticas con Playwright
```

## Créditos

- Ícono e identidad: Manual de marca Lapso, Ed. 01 (diciembre de 2026).
- Tipografía: Open Sans, de Steve Matteson, licencia SIL OFL 1.1, vía Fontsource.
- Mapa: datos de Natural Earth (dominio público).
