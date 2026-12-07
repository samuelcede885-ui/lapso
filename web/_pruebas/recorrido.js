// Recorrido automático "como profesor". Uso: node web/_pruebas/recorrido.js [url]
const { chromium, devices } = require('playwright');
const URL = process.argv[2] || 'http://localhost:8765/web/';
const SHOTS = process.env.SHOTS || null;
let ok = 0, fallos = 0;
const check = (c, msg) => { if (c) { ok++; console.log('  ✓', msg); } else { fallos++; console.log('  ✗', msg); } };
const espera = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const b = await chromium.launch();
  const errores = [];

  // ---------- Escritorio ----------
  console.log('Escritorio 1366×657');
  const p = await b.newPage({ viewport: { width: 1366, height: 657 } });
  p.on('pageerror', e => errores.push(e.message));
  p.on('console', m => { if (m.type() === 'error') errores.push(m.text()); });
  await p.goto(URL); await espera(1600);
  const shot = async n => { if (SHOTS) await p.screenshot({ path: `${SHOTS}/${n}.png` }); };

  check(await p.textContent('h1') === 'Tu semana de estudio, en orden.', 'Título de portada');
  const enVista = async sel => p.$eval(sel, el => { const r = el.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; });
  check(await enVista('h1') && await enVista('.portada-acciones') && await enVista('.tarjeta[data-i="2"]') && await enVista('#cAbrir'), 'Título, botones, tarjetas y controles visibles al entrar');
  const centro = () => p.$eval('.tarjeta[aria-current="true"]', t => +t.dataset.i);
  check(await centro() === 2, 'Plan semanal al centro');

  // Flechas
  await p.click('#cSiguiente'); await espera(700);
  check(await centro() === 3 && (await p.textContent('#cAbrir')) === 'Ver materias', 'Flecha derecha → Por materia');
  // Teclado
  await p.focus('.tarjeta[data-i="3"]'); await p.keyboard.press('ArrowLeft'); await p.keyboard.press('ArrowLeft'); await espera(700);
  check(await centro() === 1, 'Teclado ← ← → Agenda');
  // Arrastre con ratón
  const caja = await p.$eval('#pista', el => { const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  await p.mouse.move(caja.x, caja.y); await p.mouse.down();
  for (let i = 1; i <= 12; i++) { await p.mouse.move(caja.x - i * 22, caja.y); await espera(16); }
  await p.mouse.up(); await espera(900);
  const trasArrastre = await centro();
  check(trasArrastre > 1, `Arrastre a la izquierda avanza (centro ${trasArrastre})`);
  check(!(await p.$eval('#hoja', d => d.open)), 'El arrastre no abre la vista');
  // Clic en tarjeta lateral: la centra sin abrir
  const lateral = trasArrastre - 1;
  await p.click(`.tarjeta[data-i="${lateral}"]`, { force: true }); await espera(800);
  check(await centro() === lateral && !(await p.$eval('#hoja', d => d.open)), 'Clic en tarjeta lateral la centra');
  // Volver a Biblioteca y abrirla con clic
  while (await p.$eval('#cAnterior', b => !b.disabled)) { await p.click('#cAnterior'); await espera(150); }
  await espera(800);
  check(await centro() === 0, 'Flecha izquierda hasta Biblioteca (la flecha se desactiva al final)');
  await p.click('.tarjeta[data-i="0"]'); await espera(400);
  check(await p.$eval('#hoja', d => d.open) && (await p.textContent('#hojaTitulo')) === 'Guía de movimiento', 'Clic en tarjeta central abre la guía');
  check((await p.textContent('#hojaCuerpo')).includes('Velocidad') && (await p.textContent('#hojaCuerpo')).includes('Aceleración'), 'La guía muestra velocidad y aceleración');
  await shot('d-biblioteca');
  await p.keyboard.press('Escape'); await espera(200);
  check(!(await p.$eval('#hoja', d => d.open)), 'Escape cierra la vista');

  // Agenda → Ver guía
  await p.evaluate(() => LAPSO.abrirVista('agenda')); await espera(300);
  check((await p.textContent('#hojaCuerpo')).includes('20 % de la nota'), 'Agenda muestra la evaluación con su peso');
  await p.click('#hojaCuerpo [data-vista="biblioteca"]'); await espera(200);
  check((await p.textContent('#hojaTitulo')) === 'Guía de movimiento', 'Agenda → Ver guía');
  await p.click('.hoja-cerrar');
  // Materias
  await p.evaluate(() => LAPSO.abrirVista('materias')); await espera(300);
  await p.click('[data-materia="fisica"]'); await espera(100);
  check((await p.textContent('#matDetalle')).includes('Prueba de movimiento'), 'Por materia: Física muestra su próxima evaluación');
  await shot('d-materias');
  await p.click('[data-materia="quimica"]');
  check((await p.textContent('#matDetalle')).includes('Sin evaluaciones'), 'Química: sin evaluaciones');
  await p.click('.hoja-cerrar');
  // Agente
  await p.evaluate(() => LAPSO.abrirVista('agente')); await espera(300);
  await p.click('[data-pregunta="hoy"]'); await espera(900);
  check((await p.textContent('#chat')).includes('mañana a las 9:00'), 'Agente responde «¿Qué repaso hoy?»');
  await p.click('[data-pregunta="prueba"]'); await espera(900);
  check((await p.textContent('#chat')).includes('v = d / t'), 'Agente responde «¿Qué entra en la prueba?»');
  await shot('d-agente');
  await p.click('.hoja-cerrar');

  // Historia: Descubrir Lapso
  await p.click('text=Descubrir Lapso'); await espera(1200);
  check(await p.$eval('.paso[data-paso="1"]', b => b.getAttribute('aria-current') === 'step'), '«Descubrir Lapso» lleva al paso 1');
  check(await p.$eval('#historia', s => Math.abs(s.getBoundingClientRect().top) < 30), 'La historia queda enmarcada');
  await p.click('#btnGuia'); await espera(300);
  check(await p.isVisible('#guiaTemas') && (await p.textContent('#guiaTemas')).includes('Aceleración'), '«Ver guía» despliega dos temas');
  await shot('h-paso1');
  await p.click('.escena[data-escena="1"] [data-ir="2"]'); await espera(800);
  check(await p.isVisible('.escena[data-escena="2"]') && (await p.textContent('.escena[data-escena="2"] .escena-contexto')).includes('Prueba de movimiento'), '«Preparar repaso» → paso 2 con el contexto de la prueba');
  const horario = () => p.evaluate(() => LAPSO.horario().map(h => `${h.id} ${h.rango}`).join(' | '));
  check(await horario() === 'guia 16:00–16:15 | ejercicios 16:15–16:35', 'Horario inicial 16:00–16:15 y 16:15–16:35');
  check((await p.textContent('[data-txt="planTotal"]')) === '35 min', 'Total 35 min');
  await shot('h-paso2-inicial');
  // Reordenar con botón
  await p.click('[aria-label="Subir «Resolver ejercicios»"]'); await espera(500);
  check(await horario() === 'ejercicios 16:00–16:20 | guia 16:20–16:35', 'Subir ejercicios → 16:00–16:20 y 16:20–16:35');
  const horasDom = await p.$$eval('.bloque', ls => ls.map(l => l.querySelector('.bloque-titulo').textContent + ' ' + l.querySelector('.bloque-hora').textContent).join(' | '));
  check(horasDom === 'Resolver ejercicios 16:00–16:20 | Repasar la guía 16:20–16:35', 'La lista muestra las horas nuevas');
  check(await p.$eval('.bloque-hora', h => h.classList.contains('destello')), 'El nuevo horario se resalta');
  await shot('h-paso2-reordenado');
  // Arrastrar de vuelta con ratón: guía hacia arriba
  const bg = await p.$eval('.bloque[data-id="guia"] .agarre', el => { const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  await p.mouse.move(bg.x, bg.y); await p.mouse.down();
  for (let i = 1; i <= 10; i++) { await p.mouse.move(bg.x, bg.y - i * 7); await espera(16); }
  await p.mouse.up(); await espera(500);
  check(await horario() === 'guia 16:00–16:15 | ejercicios 16:15–16:35', 'Arrastre con ratón devuelve la guía al primer lugar');
  // Arrastrar ejercicios arriba otra vez
  const be = await p.$eval('.bloque[data-id="ejercicios"] .bloque-info', el => { const r = el.getBoundingClientRect(); return { x: r.x + 30, y: r.y + r.height / 2 }; });
  await p.mouse.move(be.x, be.y); await p.mouse.down();
  for (let i = 1; i <= 10; i++) { await p.mouse.move(be.x, be.y - i * 7); await espera(16); }
  await p.mouse.up(); await espera(500);
  check(await horario() === 'ejercicios 16:00–16:20 | guia 16:20–16:35', 'Arrastre: ejercicios primero (16:00–16:20)');

  // Paso 3
  await p.click('.escena[data-escena="2"] [data-ir="3"]'); await espera(800);
  check(await p.isVisible('.escena[data-escena="3"]'), '«Empezar repaso» → paso 3');
  const tareas = await p.$$eval('#tareas li', ls => ls.map(l => l.querySelector('.tarea-hora').textContent + ' ' + l.querySelector('.tarea-titulo').textContent).join(' | '));
  check(tareas === '16:00–16:20 Resolver ejercicios | 16:20–16:35 Repasar la guía', 'El paso 3 respeta el orden elegido');
  const txt = s => p.textContent(s);
  const ind = async () => `${await txt('[data-txt="repasoCorto"]')} / ${await txt('.resumen [data-txt="semanaLargo"]')} / ${await txt('.tarjeta [data-txt="semanaLargo"]')}`;
  check(await ind() === '0 de 2 / 9 de 12 actividades / 9 de 12 actividades', 'Inicio: 0 de 2 y 9 de 12');
  await p.click('#tareas li:nth-child(1) .tarea'); await espera(400);
  check(await ind() === '1 de 2 / 10 de 12 actividades / 10 de 12 actividades', 'Una marcada: 1 de 2 y 10 de 12');
  check(await p.isHidden('#completado'), 'Aún sin confirmación');
  await p.click('#tareas li:nth-child(2) .tarea'); await espera(800);
  check(await ind() === '2 de 2 / 11 de 12 actividades / 11 de 12 actividades', 'Ambas: 2 de 2 y 11 de 12');
  check(await p.isVisible('#completado') && (await txt('#completado')).includes('Repaso de Física completado'), 'Confirmación «Repaso de Física completado»');
  check((await p.$eval('[data-anillo="repaso"]', c => getComputedStyle(c).strokeDashoffset)).startsWith('0'), 'Anillo del repaso completo');
  check((await txt('.resumen-peso')).includes('20 % de la nota'), 'Peso de la prueba separado del avance');
  await shot('h-paso3-completo');
  await p.click('#tareas li:nth-child(1) .tarea'); await espera(400);
  check(await ind() === '1 de 2 / 10 de 12 actividades / 10 de 12 actividades' && await p.isHidden('#completado'), 'Desmarcar retrocede a 1 de 2 y 10 de 12');
  // Volver conserva cambios
  await p.click('.paso[data-paso="2"]'); await espera(700);
  check(await horario() === 'ejercicios 16:00–16:20 | guia 16:20–16:35', 'Volver al paso 2 conserva el orden');
  await p.click('.paso[data-paso="3"]'); await espera(700);
  check(await txt('[data-txt="repasoCorto"]') === '1 de 2', 'Volver al paso 3 conserva lo marcado');

  // Modo presentación
  await p.evaluate(() => scrollTo(0, 0)); await espera(600);
  await p.click('#btnPresentar'); await espera(900);
  check(await p.isVisible('#expo') && (await txt('#expoNombre')) === '1 / 4 · Portada', 'Presentación: 1 / 4 Portada');
  check(await p.evaluate(() => document.querySelector('#cAbrir').getBoundingClientRect().bottom <= document.querySelector('#expo').getBoundingClientRect().top), 'Portada: la barra no tapa los controles del carrusel');
  await shot('e-1');
  const nombres = ['2 / 4 · Evaluación', '3 / 4 · Plan', '4 / 4 · Avance'];
  for (let i = 0; i < 3; i++) {
    await p.keyboard.press('ArrowRight'); await espera(1300);
    const n = await txt('#expoNombre');
    const paso = await p.$eval('.paso[aria-current="step"]', b => +b.dataset.paso);
    const marco = await p.evaluate(() => { const a = document.querySelector('#app').getBoundingClientRect(); const bar = document.querySelector('#expo').getBoundingClientRect(); return { top: a.top, bottom: a.bottom, bar: bar.top }; });
    check(n === nombres[i] && paso === i + 1, `Flecha → ${nombres[i]} (paso ${paso})`);
    check(marco.top >= 0 && marco.bottom <= marco.bar + 2, `Escena encuadrada (app ${Math.round(marco.top)}–${Math.round(marco.bottom)}, barra ${Math.round(marco.bar)})`);
    await shot(`e-${i + 2}`);
  }
  await p.click('#tareas li:nth-child(1) .tarea'); await espera(300);
  check(await txt('[data-txt="repasoCorto"]') === '2 de 2', 'Controles de la demo funcionan dentro de la presentación');
  await p.keyboard.press('ArrowLeft'); await espera(1000);
  check(await txt('#expoNombre') === '3 / 4 · Plan', 'Flecha ← vuelve a Plan');
  await p.keyboard.press('Escape'); await espera(400);
  check(await p.isHidden('#expo') && await txt('[data-txt="repasoCorto"]') === '2 de 2', 'Escape sale y conserva los cambios');
  // Reiniciar
  await p.click('.historia-pie [data-reiniciar]'); await espera(500);
  check(await horario() === 'guia 16:00–16:15 | ejercicios 16:15–16:35' && await txt('.tarjeta [data-txt="semanaLargo"]') === '9 de 12 actividades', '«Reiniciar demo» vuelve al estado inicial');
  check(await p.isVisible('.escena[data-escena="1"]'), 'Reinicio vuelve al paso 1');
  // Probar la demo
  await p.evaluate(() => scrollTo(0, 0)); await espera(500);
  await p.click('text=Probar la demo'); await espera(1300);
  check(await p.isVisible('.escena[data-escena="2"]'), '«Probar la demo» abre el plan');
  check(await p.$eval('.bloque', el => { const r = el.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }), 'Los bloques se pueden mover de inmediato (visibles)');
  await shot('h-probar-demo');
  check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Sin desbordamiento horizontal (escritorio)');
  await p.close();

  // ---------- 1280×720 ----------
  console.log('Proyector 1280×720');
  const q = await b.newPage({ viewport: { width: 1280, height: 720 } });
  await q.goto(URL); await espera(1500);
  check(await q.$eval('#cAbrir', el => el.getBoundingClientRect().bottom <= innerHeight), 'Portada completa en 1280×720');
  await q.close();

  // ---------- Móvil táctil ----------
  console.log('iPhone 13 (táctil)');
  const ctx = await b.newContext({ ...devices['iPhone 13'] });
  const m = await ctx.newPage();
  m.on('pageerror', e => errores.push('móvil: ' + e.message));
  await m.goto(URL); await espera(1600);
  const sshot = async n => { if (SHOTS) await m.screenshot({ path: `${SHOTS}/${n}.png` }); };
  const cm = () => m.$eval('.tarjeta[aria-current="true"]', t => +t.dataset.i);
  const cdp = await ctx.newCDPSession(m);
  const pr = await m.$eval('#pista', el => { const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  const toque = async (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  await toque('touchStart', pr.x + 80, pr.y);
  for (let i = 1; i <= 10; i++) { await toque('touchMove', pr.x + 80 - i * 18, pr.y); await espera(16); }
  await toque('touchEnd'); await espera(900);
  check(await cm() === 3, `Deslizar con el dedo avanza una tarjeta (centro ${await cm()})`);
  await m.tap('#cAbrir'); await espera(500);
  check(await m.$eval('#hoja', d => d.open), 'Toque en «Ver materias» abre la vista');
  check(await m.$eval('#hoja', d => d.scrollWidth <= d.clientWidth), 'La vista cabe en el ancho del teléfono');
  await sshot('m-materias');
  await m.tap('.hoja-cerrar'); await espera(300);
  await m.tap('text=Probar la demo'); await espera(1400);
  check(await m.$eval('.bloque', el => { const r = el.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }), 'Móvil: los bloques quedan a la vista');
  await sshot('m-paso2');
  await m.tap('[aria-label="Subir «Resolver ejercicios»"]'); await espera(500);
  check(await m.evaluate(() => LAPSO.horario().map(h => h.rango).join(',')) === '16:00–16:20,16:20–16:35', 'Móvil: reordenar ajusta las horas');
  await m.tap('.escena[data-escena="2"] [data-ir="3"]'); await espera(800);
  await m.tap('#tareas li:nth-child(1) .tarea'); await espera(300);
  await m.tap('#tareas li:nth-child(2) .tarea'); await espera(700);
  check(await m.isVisible('#completado'), 'Móvil: completar el repaso');
  await sshot('m-paso3');
  const desborde = await m.evaluate(() => {
    const malos = [];
    document.querySelectorAll('h1,h2,h3,p,button,strong,span,code,a').forEach(el => {
      if (!el.offsetParent || el.closest('.sr')) return;
      if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflow !== 'visible') malos.push(el.className || el.tagName);
      const r = el.getBoundingClientRect();
      if (r.right > innerWidth + 1 && !el.closest('.pista')) malos.push('fuera:' + (el.className || el.tagName));
    });
    return { ancho: document.documentElement.scrollWidth - innerWidth, malos };
  });
  check(desborde.ancho <= 0 && desborde.malos.length === 0, `Móvil sin desbordes ni texto cortado ${JSON.stringify(desborde.malos.slice(0, 5))}`);
  // Presentación en móvil
  await m.tap('#btnPresentar'); await espera(800);
  check(await m.isVisible('#expo') && await m.$eval('#expo', e => e.getBoundingClientRect().right <= innerWidth && e.getBoundingClientRect().left >= 0), 'Móvil: barra de presentación cabe en pantalla');
  await m.tap('#expoSiguiente'); await espera(1200);
  await sshot('m-expo-2');
  await m.tap('#expoSalir'); await espera(300);
  await ctx.close();

  // ---------- Movimiento reducido ----------
  console.log('Movimiento reducido');
  const rctx = await b.newContext({ viewport: { width: 1366, height: 657 }, reducedMotion: 'reduce' });
  const r = await rctx.newPage();
  await r.goto(URL); await espera(300);
  const t0 = await r.$eval('.tarjeta[data-i="0"]', t => t.style.transform);
  check(/translate3d\(-/.test(t0), 'Con movimiento reducido las tarjetas ya están en su lugar');
  await r.click('#cSiguiente'); await espera(50);
  check(await r.$eval('.tarjeta[aria-current="true"]', t => +t.dataset.i) === 3, 'Flechas funcionan sin animación');
  await r.click('text=Probar la demo'); await espera(200);
  await r.click('[aria-label="Bajar «Repasar la guía»"]');
  check(await r.evaluate(() => LAPSO.horario()[0].rango) === '16:00–16:20', 'Reordenar sin animación');
  await rctx.close();

  console.log(`\n${ok} correctas, ${fallos} fallidas`);
  if (errores.length) { console.log('Errores de la página:\n' + errores.join('\n')); }
  await b.close();
  process.exit(fallos || errores.length ? 1 : 0);
})();
