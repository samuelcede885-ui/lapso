// Recorrido automático de la landing y del modo presentación.
// Uso: node web/_pruebas/recorrido.js   (con el servidor en http://localhost:8765)
const { chromium } = require('playwright');

const URL = process.env.URL || 'http://localhost:8765/web/';
let ok = 0, fallas = 0;
const revisar = (cond, txt) => {
  if (cond) { ok++; console.log('  ✓', txt); }
  else { fallas++; console.log('  ✗', txt); }
};
const texto = (p, s) => p.$eval(s, e => e.textContent.replace(/\s+/g, ' ').trim());

(async () => {
  const navegador = await chromium.launch();
  const errores = [];

  /* ---------------- Escritorio 1366×768 ---------------- */
  const p = await navegador.newPage({ viewport: { width: 1366, height: 768 } });
  p.on('pageerror', e => errores.push(e.message));
  p.on('console', m => { if (m.type() === 'error') errores.push(m.text()); });
  await p.goto(URL);
  await p.waitForTimeout(800);
  await p.evaluate(() => window.LAPSO.alternarAuto());   // pruebas manuales sin animación automática

  console.log('Landing');
  for (const id of ['inicio', 'gancho', 'encuesta', 'cuaternario', 'identidad', 'lienzo', 'comunicar', 'historia', 'proceso', 'integracion', 'reglas', 'errores', 'modelo', 'responsabilidad', 'materias', 'reflexion']) {
    revisar(await p.$(`main > section#${id}`), `existe la sección #${id}`);
  }
  revisar(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'sin desbordamiento horizontal');

  console.log('Gancho');
  revisar(await texto(p, '#relojNum') === '35:00', 'el reloj empieza en 35:00');
  await p.click('#btnBuscar');
  await p.waitForTimeout(3700);
  revisar(await texto(p, '#relojNum') === '30:00', 'al buscar, el reloj baja a 30:00');
  revisar(await p.$$eval('.pieza.vista', e => e.length) === 3, 'aparecen la fecha, los temas y el mensaje');
  await p.click('#btnReunir');
  await p.waitForTimeout(300);
  revisar(await p.$eval('#mesa', e => e.dataset.fase) === '2' && await texto(p, '#relojNum') === '35:00', 'con Lapso vuelven los 35 minutos');

  console.log('Encuesta');
  await p.check('[data-enc="sesiones"]', { force: true });
  revisar(/1 de 2/.test(await texto(p, '#encResultado')), 'una respuesta: 1 de 2 preguntas');
  await p.check('[data-enc="plan"]', { force: true });
  revisar(/2 de 2/.test(await texto(p, '#encResultado')), 'dos respuestas: 2 de 2 preguntas');

  console.log('Orador en cada lámina');
  const sinOrador = await p.evaluate(() => [...document.querySelectorAll('main > section.lamina')].filter(s => !s.querySelector('.orador')).map(s => s.id));
  revisar(sinOrador.length === 0, `cada lámina dice quién habla${sinOrador.length ? ': faltan ' + sinOrador.join(', ') : ''}`);
  const nombres = await p.$$eval('.orador-nombre', e => [...new Set(e.map(x => x.textContent.trim()))]);
  revisar(['José González', 'Alana Romero', 'Clover Brito', 'Samuel Cedeño', 'Susana'].every(n => nombres.includes(n)), 'aparecen los cinco integrantes');

  console.log('Prototipo');
  await p.click('[data-paso="2"]');
  await p.waitForTimeout(500);
  await p.click('.bloque[data-id="ejercicios"] [data-mover="-1"]');
  await p.waitForTimeout(400);
  const horario = await p.evaluate(() => window.LAPSO.horario());
  revisar(horario[0].id === 'ejercicios' && horario[0].rango === '16:00–16:20' && horario[1].rango === '16:20–16:35', 'ejercicios primero: la guía pasa a 16:20–16:35');
  revisar(await texto(p, '[data-txt="planFin"]') === '16:35', 'sigue terminando a las 16:35');
  await p.click('[data-paso="3"]');
  await p.waitForTimeout(500);
  await p.waitForTimeout(500);
  await p.click('#tareas li[data-id="ejercicios"] .tarea');
  revisar((await texto(p, '.resumen-semana [data-txt="semanaLargo"]')) === '10 de 12 actividades', 'marcar ejercicios: semana de 9 a 10 de 12');
  await p.click('[data-paso="4"]');
  await p.waitForTimeout(900);
  revisar(await p.$$eval('#califLista .calif', e => e.length) === 4, 'cuatro calificaciones visibles');
  revisar(/15,5/.test(await texto(p, '#metaResultado')), 'meta 15: necesita 15,5');
  await p.click('[data-meta="1"]');
  revisar(/No alcanzable/.test(await texto(p, '#metaResultado')), 'meta 16: no alcanzable');
  await p.click('[data-meta="-1"]');
  await p.click('[data-meta="-1"]');
  revisar(/10,5/.test(await texto(p, '#metaResultado')), 'meta 14: necesita 10,5');
  await p.click('[data-paso="5"]');
  await p.waitForTimeout(900);
  await p.click('#btnSesion');
  await p.waitForTimeout(1300);
  revisar(/En sesión · 19:5\d/.test(await texto(p, '#btnSesion')), 'la sesión de Focus corre');
  await p.click('#btnSesion');
  await p.click('.q[data-q="1"] [data-r="ok"]');
  await p.click('.q[data-q="2"] [data-r="final"]');
  const diag = await texto(p, '#diagnostico');
  revisar(/Recuerdas la fórmula/.test(diag) && /velocidad final/.test(diag), 'diagnóstico: recuerda la fórmula y confunde Δv con la velocidad final');
  await p.click('#diagnostico [data-vista="biblioteca"]');
  revisar(await p.$eval('#hoja', d => d.open && d.dataset.abierta === 'biblioteca'), 'el diagnóstico abre la guía');
  await p.keyboard.press('Escape');

  console.log('Modelo financiero');
  const sim = async n => { await p.click(`[data-sim="${n}"]`); return [await texto(p, '#simIng'), await texto(p, '#simCos'), await texto(p, '#simNetoTxt'), await texto(p, '#simNeto')]; };
  let r = await sim(14);
  revisar(r[3] === 'USD 1,64' && /Faltan/.test(r[2]), `14 suscriptores: faltan ${r[3]}`);
  r = await sim(15);
  revisar(r[0] === 'USD 89,85' && r[1] === 'USD 86,25' && r[3] === '+ USD 3,60', `15 suscriptores: ${r.join(' · ')}`);
  r = await sim(100);
  revisar(r[0] === 'USD 599,00' && r[1] === 'USD 150,00' && r[3] === '+ USD 449,00', `100 suscriptores: ${r.join(' · ')}`);

  console.log('Reglas o IA');
  revisar(/\?/.test(await texto(p, '#promedioRes')), 'el promedio empieza sin calcular');
  await p.click('#btnPromedio');
  revisar(await texto(p, '#promedioRes') === '= 14', 'el promedio de 14, 16 y 12 es 14');
  await p.click('#btnFrank');
  await p.waitForTimeout(1200);
  const frank = await texto(p, '#chatFrank');
  revisar(/Empieza por resolver los ejercicios \(16:00–16:20\)/.test(frank) && /guía de movimiento \(16:20–16:35\)/.test(frank), 'Frank recuerda los ejercicios primero y la guía después');

  console.log('Portada');
  await p.evaluate(() => scrollTo(0, 0));
  await p.waitForTimeout(400);
  await p.click('.portada-acciones a[href="#gancho"]');
  await p.waitForTimeout(1200);
  revisar(await p.evaluate(() => Math.abs(document.querySelector('#gancho').getBoundingClientRect().top) < 60), '«Empezar» lleva a la primera lámina de José');

  console.log('Modo presentación 1366×768');
  await p.evaluate(() => window.LAPSO.alternarAuto());   // vuelve la animación automática
  await p.evaluate(() => window.LAPSO.reiniciar());
  await p.evaluate(() => scrollTo(0, 0));
  await p.click('#btnPresentar');
  await p.waitForTimeout(400);
  revisar(await p.evaluate(() => window.LAPSO.auto() && window.LAPSO.animando()), 'la portada se anima sola al entrar');
  await p.keyboard.press('a');
  revisar(await p.evaluate(() => !window.LAPSO.auto() && !window.LAPSO.animando()) && await p.$eval('#expoAuto', e => e.getAttribute('aria-pressed')) === 'false', 'A apaga la animación automática');
  const total = await p.evaluate(() => window.LAPSO.paradas().length);
  revisar(await texto(p, '#expoContador') === `1 de ${total}`, `contador «1 de ${total}»`);
  let todasCaben = true;
  for (let i = 1; i < total; i++) {
    await p.keyboard.press('ArrowRight');
    await p.waitForTimeout(450);
    const cabe = await p.evaluate(() => {
      const sec = document.querySelector('.en-escena');
      const enc = sec.querySelector('.encaje');
      return enc.getBoundingClientRect().bottom <= document.querySelector('#expo').getBoundingClientRect().top + 1
        && document.documentElement.scrollHeight <= innerHeight + 12;
    });
    if (!cabe) { todasCaben = false; console.log('    no cabe la parada', i + 1); }
  }
  revisar(await texto(p, '#expoContador') === `${total} de ${total}`, 'las flechas recorren todas las paradas');
  revisar(todasCaben, 'cada parada cabe sobre la barra, sin desplazamiento');
  await p.keyboard.press('Home');
  revisar(await texto(p, '#expoContador') === `1 de ${total}`, 'Inicio vuelve a la portada');
  await p.keyboard.press('End');
  revisar(await texto(p, '#expoContador') === `${total} de ${total}`, 'Fin va al cierre');
  await p.click('#expoAnterior');
  revisar(await texto(p, '#expoContador') === `${total - 1} de ${total}`, 'botón Anterior');
  await p.keyboard.press('n');
  revisar(await p.$eval('#notas', e => !e.hidden) && (await texto(p, '#notasQuien')).length > 0, 'N muestra el guion del presentador');
  await p.keyboard.press('n');
  revisar(await p.$eval('#notas', e => e.hidden), 'N oculta el guion');

  // Arrastre dentro de la parada del plan (con zoom aplicado)
  await p.evaluate(() => window.LAPSO.mostrarParada(8));
  await p.waitForTimeout(1000);
  revisar(await texto(p, '#expoNombre') === 'App · El planificador', 'parada «App · El planificador»');
  const zoom = await p.evaluate(() => window.LAPSO.escala());
  const a = await p.$eval('.bloque[data-id="ejercicios"]', e => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  const b = await p.$eval('.bloque[data-id="guia"]', e => { const r = e.getBoundingClientRect(); return { y: r.top + 8 }; });
  await p.mouse.move(a.x, a.y);
  await p.mouse.down();
  for (let k = 1; k <= 12; k++) { await p.mouse.move(a.x, a.y + (b.y - a.y - 10) * k / 12); await p.waitForTimeout(16); }
  await p.mouse.up();
  await p.waitForTimeout(400);
  const h2 = await p.evaluate(() => window.LAPSO.horario());
  revisar(h2[0].id === 'ejercicios' && h2[1].rango === '16:20–16:35', `arrastrar «Resolver ejercicios» arriba con zoom ${zoom.toFixed(2)}`);

  // Las flechas sobre el control deslizante no cambian de parada
  await p.evaluate(() => window.LAPSO.mostrarParada(16));
  await p.waitForTimeout(400);
  await p.focus('#simRango');
  await p.keyboard.press('ArrowRight');
  revisar(await texto(p, '#expoContador') === `17 de ${total}` && await texto(p, '#simN') === '11', 'en el deslizador, → cambia suscriptores y no la parada');

  // Un enlace de la portada en modo presentación salta a su parada
  await p.evaluate(() => window.LAPSO.mostrarParada(0));
  await p.waitForTimeout(300);
  await p.click('.portada-acciones a[href="#historia"]');
  await p.waitForTimeout(400);
  revisar(await texto(p, '#expoNombre') === 'App · La evaluación', '«Ver la app» en presentación va a la parada de Clover');

  /* Animación automática */
  console.log('Animación automática');
  const esperarFin = async (pg, max = 15000) => {
    const t0 = Date.now();
    while (Date.now() - t0 < max && await pg.evaluate(() => window.LAPSO.animando())) await pg.waitForTimeout(200);
  };
  const sinFoco = pg => pg.evaluate(() => document.activeElement && document.activeElement.blur());
  await p.keyboard.press('a');
  revisar(await p.evaluate(() => window.LAPSO.auto()), 'A vuelve a encender la animación');
  await p.evaluate(() => window.LAPSO.mostrarParada(1));
  await sinFoco(p);
  await p.waitForTimeout(400);
  revisar(await p.evaluate(() => window.LAPSO.animando()), 'el gancho arranca solo al llegar');
  revisar(await p.$eval('#expoGolpes', e => !e.hidden && e.children.length === 2), 'la barra muestra 2 golpes en el gancho');
  await esperarFin(p);
  revisar(await texto(p, '#relojNum') === '30:00' && await p.evaluate(() => window.LAPSO.golpe()) === 1, 'golpe 1: el reloj baja solo a 30:00');
  await p.keyboard.press('ArrowRight');
  await p.waitForTimeout(200);
  await esperarFin(p);
  revisar(await p.$eval('#mesa', e => e.dataset.fase) === '2' && await texto(p, '#expoContador') === `2 de ${total}`, '→ lanza el golpe 2 («Verlo con Lapso») sin cambiar de parada');
  await p.keyboard.press('ArrowRight');
  await p.waitForTimeout(300);
  revisar(await texto(p, '#expoContador') === `3 de ${total}`, 'con los golpes hechos, → pasa a la siguiente parada');

  await p.evaluate(() => window.LAPSO.mostrarParada(8));
  await sinFoco(p);
  await p.waitForTimeout(300);
  await esperarFin(p);
  revisar(await p.evaluate(() => window.LAPSO.horario()[0].id === 'ejercicios' && window.LAPSO.horario()[1].rango === '16:20–16:35'), 'el plan se reordena solo (arrastre animado)');

  await p.evaluate(() => window.LAPSO.mostrarParada(16));
  await sinFoco(p);
  await p.waitForTimeout(500);
  await p.keyboard.press('ArrowRight');
  await p.waitForTimeout(150);
  revisar(!await p.evaluate(() => window.LAPSO.animando()) && await texto(p, '#simN') === '15' && await texto(p, '#expoContador') === `17 de ${total}`, '→ durante la animación la completa al instante (15 suscriptores)');
  await p.keyboard.press('ArrowRight');
  await p.waitForTimeout(400);
  revisar(await p.evaluate(() => window.LAPSO.animando()), '→ lanza el golpe del simulador a 100');
  await p.keyboard.press('ArrowRight');
  await p.waitForTimeout(150);
  revisar(await texto(p, '#simN') === '100', 'el simulador termina en 100 suscriptores');
  await p.keyboard.press('r');
  await p.waitForTimeout(200);
  revisar(await p.evaluate(() => window.LAPSO.animando() && window.LAPSO.golpe() === 0) && await texto(p, '#simN') === '10', 'R repite la animación desde el inicio');
  await p.mouse.click(30, 300);
  await p.waitForTimeout(200);
  revisar(!await p.evaluate(() => window.LAPSO.animando()) && await p.evaluate(() => !document.querySelector('.cursor-fantasma.visible') && !document.querySelector('.mo-oculto')), 'tocar la pantalla devuelve el control al presentador');

  await p.evaluate(() => window.LAPSO.mostrarParada(17));
  await p.waitForTimeout(300);
  revisar(await p.evaluate(() => document.querySelectorAll('#fsn .tp.mo-oculto').length >= 2), 'las tarjetas de responsabilidad empiezan ocultas');
  await esperarFin(p);
  revisar(await p.evaluate(() => document.querySelectorAll('.mo-oculto').length === 0), 'y aparecen una tras otra');

  await p.keyboard.press('Escape');
  await p.waitForTimeout(300);
  revisar(await p.evaluate(() => !document.documentElement.classList.contains('modo-expo') && document.querySelector('#expo').hidden), 'Escape sale del modo presentación');
  revisar(await p.evaluate(() => [...document.querySelectorAll('main > section')].every(s => getComputedStyle(s).display !== 'none')), 'al salir se ve otra vez toda la landing');

  /* ---------------- Teléfono ---------------- */
  console.log('Teléfono 390×844');
  const m = await navegador.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  m.on('pageerror', e => errores.push('móvil: ' + e.message));
  await m.goto(URL);
  await m.waitForTimeout(800);
  revisar(await m.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'sin desbordamiento horizontal');
  await m.tap('#btnPresentar');
  await m.waitForTimeout(400);
  await m.tap('#expoAuto');
  let movilOk = true;
  for (let i = 1; i < total; i++) {
    await m.tap('#expoSiguiente');
    await m.waitForTimeout(350);
    const ancho = await m.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
    if (!ancho) { movilOk = false; console.log('    desborda la parada', i + 1); }
  }
  revisar(movilOk && await texto(m, '#expoContador') === `${total} de ${total}`, 'todas las paradas en el teléfono, sin desbordamiento');
  await m.tap('#expoSalir');

  /* ---------------- Movimiento reducido ---------------- */
  console.log('Movimiento reducido');
  const rm = await navegador.newPage({ viewport: { width: 1366, height: 768 }, reducedMotion: 'reduce' });
  rm.on('pageerror', e => errores.push('reducido: ' + e.message));
  await rm.goto(URL);
  await rm.waitForTimeout(600);
  await rm.click('#btnPresentar');
  await rm.evaluate(() => window.LAPSO.mostrarParada(1));
  await rm.waitForTimeout(1500);
  revisar(await rm.$eval('#mesa', e => e.dataset.fase) === '0' && await rm.evaluate(() => !window.LAPSO.animando()), 'con movimiento reducido la parada no se anima sola');
  await rm.keyboard.press('r');
  for (let k = 0; k < 60 && await rm.$eval('#mesa', e => e.dataset.fase) !== '2'; k++) await rm.waitForTimeout(250);
  revisar(await rm.$eval('#mesa', e => e.dataset.fase) === '2', 'R la inicia a mano y llega al resultado');
  revisar(await rm.evaluate(() => getComputedStyle(document.querySelector('.cursor-fantasma')).display === 'none'), 'sin cursor animado');
  await rm.keyboard.press('Escape');

  revisar(errores.length === 0, `sin errores en la consola${errores.length ? ': ' + errores.join(' | ') : ''}`);
  console.log(`\n${ok} correctas, ${fallas} fallidas`);
  await navegador.close();
  process.exit(fallas ? 1 : 0);
})();
