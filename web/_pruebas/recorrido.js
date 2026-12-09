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
  for (const id of ['inicio', 'gancho', 'problema', 'historia', 'modelo', 'piloto', 'frank']) {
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

  console.log('Ficha de observación');
  await p.click('#btnCrono');
  await p.waitForTimeout(1300);
  await p.click('#btnCrono');
  await p.check('[data-obs="fecha"]', { force: true });
  await p.check('[data-obs="temas"]', { force: true });
  const obs = await texto(p, '#obsResultado');
  revisar(/Tiempo: 0:01/.test(obs) && /2 de 3/.test(obs), `cronómetro y casillas: «${obs}»`);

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

  console.log('Frank');
  await p.click('#btnFrank');
  await p.waitForTimeout(1200);
  const frank = await texto(p, '#chatFrank');
  revisar(/Empieza por resolver los ejercicios \(16:00–16:20\)/.test(frank) && /guía de movimiento \(16:20–16:35\)/.test(frank), 'Frank recuerda los ejercicios primero y la guía después');

  console.log('Carrusel y «Probar la demo»');
  await p.evaluate(() => scrollTo(0, 0));
  await p.waitForTimeout(400);
  await p.click('.portada-acciones [data-ir="2"]');
  await p.waitForTimeout(1200);
  revisar(await p.evaluate(() => window.LAPSO.estado().paso === 2 && Math.abs(document.querySelector('#historia').getBoundingClientRect().top) < 60), '«Probar la demo» lleva al paso 2');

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
  await p.evaluate(() => window.LAPSO.mostrarParada(5));
  await p.waitForTimeout(1000);
  revisar(await texto(p, '#expoNombre') === 'Demo · El plan', 'parada «Demo · El plan»');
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
  await p.evaluate(() => window.LAPSO.mostrarParada(9));
  await p.waitForTimeout(400);
  await p.focus('#simRango');
  await p.keyboard.press('ArrowRight');
  revisar(await texto(p, '#expoContador') === `10 de ${total}` && await texto(p, '#simN') === '11', 'en el deslizador, → cambia suscriptores y no la parada');

  // [data-ir] en modo presentación salta a la parada del paso
  await p.evaluate(() => window.LAPSO.mostrarParada(0));
  await p.waitForTimeout(300);
  await p.click('.portada-acciones [data-ir="2"]');
  await p.waitForTimeout(400);
  revisar(await texto(p, '#expoNombre') === 'Demo · El plan', '«Probar la demo» en presentación va a «Demo · El plan»');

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

  await p.evaluate(() => window.LAPSO.mostrarParada(5));
  await sinFoco(p);
  await p.waitForTimeout(300);
  await esperarFin(p);
  revisar(await p.evaluate(() => window.LAPSO.horario()[0].id === 'ejercicios' && window.LAPSO.horario()[1].rango === '16:20–16:35'), 'el plan se reordena solo (arrastre animado)');

  await p.evaluate(() => window.LAPSO.mostrarParada(9));
  await sinFoco(p);
  await p.waitForTimeout(500);
  await p.keyboard.press('ArrowRight');
  await p.waitForTimeout(150);
  revisar(!await p.evaluate(() => window.LAPSO.animando()) && await texto(p, '#simN') === '15' && await texto(p, '#expoContador') === `10 de ${total}`, '→ durante la animación la completa al instante (15 suscriptores)');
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

  await p.evaluate(() => window.LAPSO.mostrarParada(10));
  await p.waitForTimeout(300);
  revisar(await p.evaluate(() => document.querySelectorAll('#modelo .tp.mo-oculto').length >= 2), 'las tarjetas del piloto empiezan ocultas');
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

  /* ---------------- Página normal: se anima al pasar ---------------- */
  console.log('Página normal: animación al desplazarse');
  const d = await navegador.newPage({ viewport: { width: 1366, height: 768 } });
  d.on('pageerror', e => errores.push('desplazamiento: ' + e.message));
  d.on('console', m => { if (m.type() === 'error') errores.push('desplazamiento: ' + m.text()); });
  await d.goto(URL);
  await d.waitForTimeout(2400);
  revisar(await d.evaluate(() => window.LAPSO.escenario() === 0 && window.LAPSO.animando()), 'al abrir, la portada se anima sola');
  const verSeccion = (sel) => d.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); scrollTo({ top: scrollY + r.top - Math.max(0, (innerHeight - r.height) / 2), behavior: 'instant' }); }, sel);
  await verSeccion('#gancho');
  await d.waitForTimeout(5800);
  revisar(await d.evaluate(() => window.LAPSO.escenario() === 1) && await texto(d, '#relojNum') === '30:00', 'al llegar al gancho, el reloj baja solo');
  await d.waitForTimeout(4500);
  revisar(await d.$eval('#mesa', e => e.dataset.fase) === '2', 'y luego, sin tocar nada, se reúne en Lapso');
  await verSeccion('#historiaMarco');
  let pasoMax = 1;
  for (let k = 0; k < 60 && pasoMax < 3; k++) { await d.waitForTimeout(500); pasoMax = Math.max(pasoMax, await d.evaluate(() => window.LAPSO.estado().paso)); }
  revisar(pasoMax >= 3 && await d.evaluate(() => window.LAPSO.horario()[0].id === 'ejercicios'), 'la demo avanza sola de un paso al siguiente');
  await d.click('.paso[data-paso="5"]');
  await d.waitForTimeout(300);
  revisar(!await d.evaluate(() => window.LAPSO.animando()) && await d.evaluate(() => window.LAPSO.estado().paso === 5), 'tocar un control detiene la animación');
  await d.waitForTimeout(2600);
  revisar(await d.evaluate(() => window.LAPSO.estado().paso === 5 && !window.LAPSO.animando()), 'y no se reanuda mientras sigas ahí');
  await verSeccion('#modelo .parte[data-parte="1"]');
  await d.waitForTimeout(500);
  revisar(await d.evaluate(() => window.LAPSO.escenario() === 5 && window.LAPSO.animando()), 'al salir y llegar al simulador, arranca su animación');
  for (let k = 0; k < 40 && await texto(d, '#simN') !== '100'; k++) await d.waitForTimeout(500);
  revisar(await texto(d, '#simN') === '100', 'el simulador llega solo a 100 suscriptores');
  await verSeccion('#gancho');
  await d.waitForTimeout(1500);
  revisar(await d.evaluate(() => window.LAPSO.escenario() === 1 && window.LAPSO.animando()) && await d.$eval('#mesa', e => e.dataset.fase) === '0', 'al volver a pasar por el gancho, empieza otra vez');
  await d.close();

  /* ---------------- Movimiento reducido ---------------- */
  console.log('Movimiento reducido');
  const rm = await navegador.newPage({ viewport: { width: 1366, height: 768 }, reducedMotion: 'reduce' });
  rm.on('pageerror', e => errores.push('reducido: ' + e.message));
  await rm.goto(URL);
  await rm.waitForTimeout(600);
  await rm.click('#btnPresentar');
  await rm.evaluate(() => window.LAPSO.mostrarParada(1));
  await rm.waitForTimeout(2500);
  revisar(await rm.$eval('#mesa', e => e.dataset.fase) === '2' && await rm.evaluate(() => !window.LAPSO.animando()), 'con movimiento reducido los golpes se resuelven casi al instante');
  revisar(await rm.evaluate(() => getComputedStyle(document.querySelector('.cursor-fantasma')).display === 'none'), 'sin cursor animado');
  await rm.keyboard.press('Escape');
  await rm.evaluate(() => { const r = document.querySelector('#modelo').getBoundingClientRect(); scrollTo(0, scrollY + r.top); });
  await rm.waitForTimeout(1500);
  revisar(await rm.evaluate(() => window.LAPSO.escenario() === -1), 'con movimiento reducido la página no se anima sola al desplazarse');

  revisar(errores.length === 0, `sin errores en la consola${errores.length ? ': ' + errores.join(' | ') : ''}`);
  console.log(`\n${ok} correctas, ${fallas} fallidas`);
  await navegador.close();
  process.exit(fallas ? 1 : 0);
})();
