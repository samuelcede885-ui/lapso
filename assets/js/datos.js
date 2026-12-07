/*
 * DATOS EDITABLES DEL EQUIPO
 * --------------------------------------------------------------
 * Este es el único archivo que el equipo necesita tocar para
 * completar la portada y la lámina del problema.
 *
 * 1. Escribe los nombres y roles reales en «equipo».
 *    Agrega o quita filas según el número de integrantes.
 * 2. Escribe la sección en «seccion» (por ejemplo: "4.º año, sección A").
 * 3. Cuando tengan la encuesta, reemplaza «encuesta: null» por el
 *    bloque de ejemplo que aparece comentado más abajo.
 *
 * Mientras un campo esté vacío, la presentación muestra un espacio
 * editable marcado con línea discontinua. Lo que se escriba ahí se
 * guarda solo en ese navegador; para que quede publicado, cópialo aquí.
 */
window.LAPSO_DATOS = {
  equipo: [
    { nombre: "", rol: "" },
    { nombre: "", rol: "" },
    { nombre: "", rol: "" },
    { nombre: "", rol: "" }
  ],
  seccion: "",

  /* Encuesta: deja null hasta tener resultados reales. No inventar porcentajes. */
  encuesta: null

  /* Ejemplo de formato (reemplaza todos los valores por los reales):
  encuesta: {
    pregunta: "Texto exacto de la pregunta",
    muestra: "n = 00 estudiantes de 4.º año",
    fecha: "dd/mm/aaaa",
    fuente: "Encuesta propia del equipo (Google Forms)",
    resultados: [
      { opcion: "Opción 1", porcentaje: 0 },
      { opcion: "Opción 2", porcentaje: 0 }
    ]
  }
  */
};
