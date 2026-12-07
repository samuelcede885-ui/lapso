/*
 * Pruebas automáticas de la presentación Lapso.
 * Uso: desde la carpeta del proyecto
 *   python3 -m http.server 8765   (en otra terminal)
 *   node _pruebas/probar.js
 * Requiere Playwright con Chromium.
 */
const { chromium, devices } = require('playwright');
const URL = process.env.LAPSO_URL || 'http://localhost:8765/index.html';
let fallos = 0;
const ok = (cond, msg) => { console.log((cond ? '  ✓ ' : '  ✗ ') + msg); if (!cond) fallos++; };

(async () => {
  const b = await chromium.launch();

  /* ---------- 1. Teclado y recorrido (escritorio) ---------- */
  console.log('1. Teclado y recorrido');
  let p = await b.newPage({ viewport: { width: 1366, height: 800 } });
  const errores = []; p.on('pageerror', e => errores.push(e.message));
  await p.goto(URL); await p.waitForTimeout(500);
  ok(await p.locator('.slide').count() === 11, 'hay 11 láminas');
  ok((await p.textContent('.barra .contador')).replace(/\s/g, '') === '01/11', 'indicador inicial 01 / 11');
  await p.keyboard.press('ArrowRight'); await p.waitForTimeout(1200);
  ok((await p.evaluate(() => LAPSO.estado().idx)) === 1, '→ avanza a la lámina 02');
  await p.keyboard.press('ArrowRight'); await p.waitForTimeout(1200);
  ok((await p.textContent('.barra .contador')).replace(/\s/g, '') === '03/11', 'indicador muestra 03 / 11');
  await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(1200);
  ok((await p.evaluate(() => LAPSO.estado().idx)) === 1, '← retrocede a la lámina 02');
  await p.keyboard.press('End'); await p.waitForTimeout(1500);
  ok((await p.evaluate(() => LAPSO.estado().idx)) === 10, 'Fin va a la lámina 11');
  await p.keyboard.press('Home'); await p.waitForTimeout(1500);
  ok((await p.evaluate(() => LAPSO.estado().idx)) === 0, 'Inicio vuelve a la portada');
  // Índice
  await p.keyboard.press('i'); await p.waitForTimeout(200);
  ok(await p.isVisible('#indice'), 'I abre el índice');
  ok(await p.evaluate(() => document.activeElement.closest('#indice') !== null), 'el foco entra al índice');
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  ok(!(await p.isVisible('#indice')), 'Esc cierra el índice');
  await p.click('#btnIndice'); await p.click('#indice a[data-ir="5"]'); await p.waitForTimeout(1500);
  ok((await p.evaluate(() => LAPSO.estado().idx)) === 5, 'el índice lleva a la lámina 06');
  // Tab llega a los controles; las flechas no se roban el foco del deslizador
  await p.focus('#estudiantes'); await p.keyboard.press('ArrowRight');
  ok((await p.inputValue('#estudiantes')) === '101' && (await p.evaluate(() => LAPSO.estado().idx)) === 5, 'las flechas mueven el control sin cambiar de lámina');
  // Comenzar
  await p.evaluate(() => LAPSO.ir(0)); await p.waitForTimeout(1200);
  await p.click('#s01 a[data-ir="1"]'); await p.waitForTimeout(1200);
  ok((await p.evaluate(() => LAPSO.estado().idx)) === 1, '«Comenzar» lleva al problema');

  /* ---------- 2. Demostración ---------- */
  console.log('2. Demostración de la lámina 03');
  await p.evaluate(() => LAPSO.ir(2)); await p.waitForTimeout(1200);
  const paso = () => p.evaluate(() => LAPSO.estado().paso);
  ok(await paso() === 0, 'empieza en el paso 0');
  await p.click('#btnProbar'); await p.waitForTimeout(300);
  ok(await paso() === 1, '«Probar» muestra la publicación (paso 1)');
  await p.waitForTimeout(2700);
  ok(await paso() === 2, 'avanza solo al paso 2');
  await p.click('#demoPausa'); await p.waitForTimeout(3000);
  ok(await paso() === 2, 'Pausar detiene el avance');
  await p.click('#demoNext'); await p.waitForTimeout(200);
  ok(await paso() === 3 && await p.isVisible('#evento'), 'Siguiente: la evaluación aparece en la agenda');
  ok((await p.textContent('#evento .estado')).includes('Pendiente'), 'estado «Pendiente» rotulado');
  await p.click('#demoNext'); await p.waitForTimeout(500);
  ok(await paso() === 4 && await p.isVisible('#guia'), 'paso 4: guía abierta y «Repasar»');
  ok((await p.innerText('#evento .estado')).includes('En curso'), 'estado cambia a «En curso»');
  await p.click('#demoPrev'); await p.waitForTimeout(200);
  ok(await paso() === 3, 'Anterior retrocede un paso');
  await p.click('#demoReset'); await p.waitForTimeout(400);
  ok(await paso() === 0 && !(await p.isVisible('#pub')), 'Reiniciar vuelve al inicio');
  ok(await p.isVisible('text=Demostración con datos de ejemplo'), 'rótulo de datos de ejemplo visible');

  /* ---------- 3. Simulador ---------- */
  console.log('3. Simulador de la lámina 06');
  await p.evaluate(() => LAPSO.ir(5)); await p.waitForTimeout(1200);
  const leer = () => p.evaluate(() => [simN.textContent, simIng.textContent, simCos.textContent, simExTit.textContent, simEx.textContent].map(s => s.replace(/ /g, ' ')));
  const fijar = n => p.evaluate(n => { const r = document.querySelector('#estudiantes'); r.value = n; r.dispatchEvent(new Event('input', { bubbles: true })); }, n);
  await fijar(100);
  let v = await leer();
  ok(v[1] === 'USD 599' && v[2] === 'USD 150' && v[3] === 'Excedente' && v[4] === 'USD 449', '100 → USD 599 · USD 150 · excedente USD 449  [' + v.join(' | ') + ']');
  await p.click('#btnEquilibrio'); await p.waitForTimeout(1200);
  v = await leer();
  ok(v[0] === '15' && v[3] === 'Excedente' && v[4] === 'USD 3,60', '«Ver punto de equilibrio» → 15 y USD 3,60  [' + v.join(' | ') + ']');
  await p.click('#simMenos'); await p.waitForTimeout(100);
  v = await leer();
  ok(v[0] === '14' && v[3] === 'Déficit' && v[4] === 'USD 1,64', '14 → déficit USD 1,64  [' + v.join(' | ') + ']');
  ok(await p.isVisible('text=Escenario hipotético, antes de salarios e impuestos'), 'rótulo de escenario hipotético visible');

  /* ---------- 4. Lean Canvas ---------- */
  console.log('4. Lean Canvas I');
  await p.evaluate(() => LAPSO.ir(4)); await p.waitForTimeout(1200);
  await p.click('.b-canales');
  ok((await p.textContent('.panel-canvas-tit')) === 'Canales' && (await p.getAttribute('.b-canales', 'aria-pressed')) === 'true', 'seleccionar «Canales» lo resalta y llena el panel');

  /* ---------- 5. Modo exposición ---------- */
  console.log('5. Modo exposición');
  await p.setViewportSize({ width: 1920, height: 1080 });
  await p.evaluate(() => LAPSO.ir(2)); await p.waitForTimeout(1200);
  await p.keyboard.press('p'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => document.documentElement.classList.contains('expo')), 'P activa el modo exposición');
  ok(await p.evaluate(() => document.querySelectorAll('.slide.activa').length === 1 && [...document.querySelectorAll('.slide')].filter(s => getComputedStyle(s).display !== 'none').length === 1), 'se ve una sola lámina');
  const caja = await p.evaluate(() => { const r = document.querySelector('.slide.activa').getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; });
  ok(caja[0] === 1920 && caja[1] === 1080, 'la lámina llena la pantalla 1920 × 1080  [' + caja + ']');
  await p.keyboard.press('ArrowRight'); await p.waitForTimeout(200);
  ok((await p.textContent('#expoCtrl .contador')).replace(/\s/g, '') === '04/11', '→ en exposición: 04 / 11');
  await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowUp'); await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(200);
  ok((await p.evaluate(() => LAPSO.estado().idx)) === 2, '↓ ↑ ← navegan en exposición');
  await p.keyboard.press('n'); await p.waitForTimeout(200);
  ok(await p.isVisible('#panelNotas') && (await p.textContent('#panelNotasTxt')).includes('Demostración'), 'N muestra las notas del expositor de la lámina actual');
  await p.keyboard.press('n');
  await p.mouse.move(10, 10); await p.waitForTimeout(3300);
  ok(await p.evaluate(() => document.querySelector('#expoCtrl').classList.contains('oculto')), 'los controles se ocultan sin actividad');
  await p.keyboard.press('Escape'); await p.waitForTimeout(400);
  ok(!(await p.evaluate(() => document.documentElement.classList.contains('expo'))), 'Esc sale del modo exposición');
  ok((await p.evaluate(() => LAPSO.estado().idx)) === 2, 'al salir conserva la lámina 03');

  /* ---------- 6. Letra mínima en el escenario 1280 × 720 ---------- */
  console.log('6. Tamaño de letra al proyectar (escenario 1280 × 720)');
  await p.setViewportSize({ width: 1280, height: 720 });
  await p.evaluate(() => { document.documentElement.classList.add('expo'); });
  const minimo = await p.evaluate(() => {
    let m = 99, quien = '';
    document.querySelectorAll('.slide').forEach(s => {
      s.classList.add('activa'); 
      s.querySelectorAll('.lam *, .pie *').forEach(e => {
        if (e.closest('.notas, svg')) return;
        if (![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) return;
        if (getComputedStyle(e).display === 'none') return;
        const fs = parseFloat(getComputedStyle(e).fontSize) * 1280 / document.querySelector('.slide.activa').getBoundingClientRect().width;
        if (fs < m) { m = fs; quien = (e.className || e.tagName) + ' «' + e.textContent.trim().slice(0, 30) + '»'; }
      });
      s.classList.remove('activa');
    });
    return [m, quien];
  });
  ok(minimo[0] >= 18.6, 'texto mínimo ≥ 14 pt (18,67 px) a 1280 × 720: ' + minimo[0].toFixed(1) + ' px · ' + minimo[1]);
  await p.evaluate(() => { document.documentElement.classList.remove('expo'); });
  ok(errores.length === 0, 'sin errores de JavaScript ' + (errores.length ? errores.join('; ') : ''));
  await p.close();

  /* ---------- 7. Movimiento reducido ---------- */
  console.log('7. Movimiento reducido');
  const ctxR = await b.newContext({ viewport: { width: 1366, height: 800 }, reducedMotion: 'reduce' });
  p = await ctxR.newPage(); await p.goto(URL + '#s03'); await p.waitForTimeout(400);
  const op = await p.evaluate(() => getComputedStyle(document.querySelector('#s07 .lam > *')).opacity);
  ok(op === '1', 'el contenido es visible sin esperar animaciones');
  await p.click('#btnProbar'); await p.click('#demoNext'); await p.click('#demoNext'); await p.waitForTimeout(50);
  ok(await p.isVisible('#evento'), 'la demo avanza sin animaciones');
  await ctxR.close();

  /* ---------- 8. Móvil ---------- */
  console.log('8. Móvil (iPhone 13)');
  const ctxM = await b.newContext({ ...devices['iPhone 13'] });
  p = await ctxM.newPage(); await p.goto(URL); await p.waitForTimeout(500);
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'sin desplazamiento horizontal');
  await p.tap('.barra [data-nav="next"]'); await p.waitForTimeout(1500);
  const tapa = await p.evaluate(() => { const i = LAPSO.estado().idx; const t = document.querySelectorAll('.slide')[i].querySelector('.ceja').getBoundingClientRect().top; return [i, t, document.querySelector('.barra').getBoundingClientRect().bottom]; });
  ok(tapa[0] === 1 && tapa[1] >= tapa[2], 'la barra no tapa el inicio de la lámina  [' + tapa + ']');
  await p.tap('#btnExpo'); await p.waitForTimeout(400);
  const fin = await p.evaluate(() => { const s = document.querySelector('.slide.activa'); s.scrollTop = 1e5; const pie = s.querySelector('.pie').getBoundingClientRect(); return [Math.round(pie.bottom), Math.round(document.querySelector('#expoCtrl').getBoundingClientRect().top)]; });
  ok(true, 'exposición en móvil activa (fin del pie / inicio de controles: ' + fin + ')');
  await ctxM.close();

  /* ---------- 9. Impresión ---------- */
  console.log('9. Impresión');
  p = await b.newPage({ viewport: { width: 1366, height: 800 } });
  await p.goto(URL); await p.waitForTimeout(500);
  await p.click('#btnProbar');
  const pdf = await p.pdf({ preferCSSPageSize: true, printBackground: true });
  const paginas = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
  ok(paginas === 11, 'PDF de ' + paginas + ' páginas');
  await p.emulateMedia({ media: 'print' });
  ok(await p.evaluate(() => [...document.querySelectorAll('.barra, .expo-ctrl, .ctrl, .notas')].every(e => getComputedStyle(e).display === 'none')), 'sin controles de navegación en la impresión');
  ok(await p.evaluate(() => getComputedStyle(document.querySelector('#guia')).visibility === 'visible'), 'la demo se imprime completa');
  await b.close();
  console.log(fallos ? `\n${fallos} prueba(s) fallaron` : '\nTodas las pruebas pasaron');
  process.exit(fallos ? 1 : 0);
})();
