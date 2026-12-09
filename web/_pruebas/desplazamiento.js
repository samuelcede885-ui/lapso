// Recorridos de la página con las demostraciones automáticas.
// Uso: node web/_pruebas/desplazamiento.js   (con el servidor en http://localhost:8765)
//
// Un monitor dentro de la página registra, cada 100 ms:
//  · si alguna demostración corre con su panel fuera de la pantalla;
//  · si el cursor animado sale de la pantalla;
//  · si la página se desplaza sola (scrollTo, scrollBy o scrollIntoView sin que la prueba lo pida);
//  · en qué posición estaba cada panel cuando su demostración arrancó.
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');

const URL = process.env.URL || 'http://localhost:8765/web/';
let ok = 0, fallas = 0;
const revisar = (cond, txt) => {
  if (cond) { ok++; console.log('  ✓', txt); }
  else { fallas++; console.log('  ✗', txt); }
};

const FOCAL = {
  portada: '#carrusel', gancho: '#mesa', encuesta: '#encuestaFicha', cuaternario: '#cuaternario .tres',
  identidad: '#marcaTablero', lienzo: '#lienzoTablero', comunicar: '#comunicarCuerpo', demo: '#app', proceso: '#ciclo',
  integracion: '#integracionCuerpo', reglas: '#reglasCuerpo', errores: '#pasosError', simulador: '#modelo .simulador',
  responsabilidad: '#fsn', materias: '#materiasMapa', reflexion: '#reflexiones',
  frank: '#reglas .frank-chat'
};

function monitor() {
  const mon = window.__mon = { viol: [], inicio: {}, auto: [], permitido: false, seguidas: {} };
  const envolver = (obj, nombre) => {
    const f = obj[nombre];
    obj[nombre] = function (...a) {
      if (!mon.permitido) mon.auto.push(nombre + ' ← ' + (new Error().stack.split('\n')[2] || '').trim());
      return f.apply(this, a);
    };
  };
  envolver(window, 'scrollTo');
  envolver(window, 'scrollBy');
  envolver(Element.prototype, 'scrollIntoView');
  setInterval(() => {
    if (!window.LAPSO || !LAPSO.demos) return;
    const H = innerHeight, W = innerWidth;
    for (const d of LAPSO.demos()) {
      if (d.estado !== 'corriendo' || !d.rect) { mon.seguidas[d.id] = 0; continue; }
      const alto = d.rect.bottom - d.rect.top;
      const vis = Math.max(0, Math.min(d.rect.bottom, H) - Math.max(d.rect.top, 0));
      if (vis < Math.min(alto, H) * .3) {
        mon.seguidas[d.id] = (mon.seguidas[d.id] || 0) + 1;
        if (mon.seguidas[d.id] === 2) mon.viol.push(`${d.id} corre con su panel fuera de la pantalla (${Math.round(vis)} px a la vista, scrollY ${Math.round(scrollY)}, activa ${LAPSO.escenario()})`);
      } else mon.seguidas[d.id] = 0;
      if (!(d.id in mon.inicio)) {
        const a = H * .25, b = H * .75, h = Math.min(alto, b - a);
        mon.inicio[d.id] = { central: Math.max(0, Math.min(d.rect.bottom, b) - Math.max(d.rect.top, a)) / h, top: d.rect.top / H, bottom: d.rect.bottom / H };
      }
    }
    const cf = document.querySelector('.cursor-fantasma');
    if (cf && cf.classList.contains('visible') && !cf.classList.contains('fuera') && getComputedStyle(cf).display !== 'none') {
      const m = new DOMMatrix(getComputedStyle(cf).transform);
      if (m.e < -4 || m.e > W + 4 || m.f < -4 || m.f > H + 4) mon.viol.push(`cursor fuera de la pantalla (${Math.round(m.e)}, ${Math.round(m.f)})`);
    }
  }, 100);
}

const demos = pg => pg.evaluate(() => Object.fromEntries(LAPSO.demos().map(d => [d.id, d])));
const estadoDe = async (pg, id) => (await demos(pg))[id].estado;
const activa = pg => pg.evaluate(() => { const i = LAPSO.escenario(); return i < 0 ? null : LAPSO.demos()[i].id; });
const texto = (pg, s) => pg.$eval(s, e => e.textContent.replace(/\s+/g, ' ').trim());
const pausa = (pg, ms) => pg.waitForTimeout(ms);
async function hasta(pg, fn, max = 20000, cada = 150) {
  const t0 = Date.now();
  while (Date.now() - t0 < max) { if (await fn()) return true; await pausa(pg, cada); }
  return false;
}
// Desplazamiento pedido por la prueba (no cuenta como desplazamiento automático)
async function irA(pg, y) {
  await pg.evaluate(y => { __mon.permitido = true; scrollTo({ top: y, behavior: 'instant' }); __mon.permitido = false; }, y);
}
async function centrar(pg, sel, fraccion = .5) {
  const y = await pg.evaluate(([s, f]) => { const r = document.querySelector(s).getBoundingClientRect(); return scrollY + r.top + r.height / 2 - innerHeight * f; }, [sel, fraccion]);
  await irA(pg, Math.max(0, y));
}
// Rueda del ratón en pasos (escritorio) o arrastre táctil real (teléfono)
async function bajar(pg, movil, px, paso = 60, cada = 120) {
  const n = Math.ceil(Math.abs(px) / paso);
  for (let k = 0; k < n; k++) {
    const d = Math.sign(px) * Math.min(paso, Math.abs(px) - k * paso);
    if (movil) await pg.evaluate(d => { __mon.permitido = true; scrollBy(0, d); __mon.permitido = false; }, d);
    else await pg.mouse.wheel(0, d);
    await pausa(pg, cada);
  }
}
async function hastaVer(pg, movil, sel, fraccion = .5, paso = 60, cada = 120) {
  for (let k = 0; k < 400; k++) {
    const falta = await pg.evaluate(([s, f]) => { const r = document.querySelector(s).getBoundingClientRect(); return r.top + r.height / 2 - innerHeight * f; }, [sel, fraccion]);
    if (Math.abs(falta) < paso) return;
    await bajar(pg, movil, Math.sign(falta) * Math.min(paso, Math.abs(falta)), paso, cada);
  }
}

async function nuevaPagina(nav, movil, extra = {}) {
  const pg = await nav.newPage({ ...(movil ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 900 } }), ...extra });
  pg.__errores = [];
  pg.on('pageerror', e => pg.__errores.push(e.message));
  pg.on('console', m => { if (m.type() === 'error') pg.__errores.push(m.text()); });
  await pg.addInitScript(monitor);
  await pg.goto(extra.url || URL);
  await pausa(pg, 1000);
  return pg;
}
async function cierreLimpio(pg, txt) {
  const mon = await pg.evaluate(() => __mon);
  revisar(mon.viol.length === 0, `${txt}: ninguna demostración corre fuera de la pantalla y el cursor no sale de ella${mon.viol.length ? ' → ' + [...new Set(mon.viol)].slice(0, 4).join(' | ') : ''}`);
  revisar(mon.auto.length === 0, `${txt}: la página nunca se desplaza sola${mon.auto.length ? ' → ' + mon.auto.slice(0, 3).join(' | ') : ''}`);
  revisar(pg.__errores.length === 0, `${txt}: sin errores en la consola${pg.__errores.length ? ' → ' + pg.__errores.join(' | ') : ''}`);
  await pg.close();
}

(async () => {
  const nav = await chromium.launch();

  const SOLO = process.env.SOLO ? process.env.SOLO.split(',') : null;
  const toca = n => !SOLO || SOLO.includes(n);
  for (const movil of [false, true]) {
    if (process.env.DISP && process.env.DISP !== (movil ? 'movil' : 'pc')) continue;
    const disp = movil ? 'Teléfono 390×844' : 'Escritorio 1440×900';

    /* ---------- 1 · Bajar lentamente, deteniéndose a leer ---------- */
    console.log(`\n${disp} · bajar lentamente`);
    let pg = await nuevaPagina(nav, movil);
    const orden = ['gancho', 'encuesta', 'cuaternario', 'identidad', 'lienzo', 'comunicar', 'demo', 'proceso', 'integracion', 'reglas', 'errores', 'simulador', 'responsabilidad', 'materias', 'reflexion'];
    const resultado = {};
    for (const id of orden) {
      await hastaVer(pg, movil, FOCAL[id], .5, 50, 110);
      await hasta(pg, async () => ['terminada'].includes(await estadoDe(pg, id)), id === 'demo' ? 70000 : 25000, 250);
      // si su último contenido queda más abajo, el profesor sigue bajando un poco
      for (let k = 0; k < 5 && await estadoDe(pg, id) !== 'terminada'; k++) { await bajar(pg, movil, 220, 40, 140); await hasta(pg, async () => await estadoDe(pg, id) === 'terminada', 9000, 250); }
      resultado[id] = await estadoDe(pg, id);
    }
    revisar(Object.values(resultado).every(e => e === 'terminada'), `cada demostración termina mientras se lee (${Object.entries(resultado).map(([k, v]) => k + ':' + v).join(', ')})`);
    const ini = await pg.evaluate(() => __mon.inicio);
    const tarde = Object.entries(ini).filter(([id, v]) => id !== 'portada' && v.central < .55);
    revisar(tarde.length === 0, `cada una arrancó con su panel en la zona central${tarde.length ? ' → ' + tarde.map(([k, v]) => `${k} ${v.central.toFixed(2)}`).join(', ') : ''}`);
    revisar(await texto(pg, '#simN') === '100' && await pg.evaluate(() => LAPSO.horario()[0].id === 'ejercicios'), 'el plan quedó con «Resolver ejercicios» primero y el simulador en 100');
    const botones = await pg.evaluate(() => LAPSO.demos().filter(d => d.boton === 'Repetir').map(d => d.id));
    revisar(['demo', 'simulador', 'reglas', 'reflexion'].every(id => botones.includes(id)), `al terminar queda «Repetir» (${botones.join(', ')})`);
    revisar(await pg.$eval('#mesa', e => e.dataset.fase) === '2' && await texto(pg, '#btnReunir') === 'Repetir la escena', 'el gancho ofrece su propio «Repetir la escena»');
    await cierreLimpio(pg, 'bajar lentamente');

    /* ---------- 1b · Desplazamiento continuo, sin detenerse ---------- */
    console.log(`\n${disp} · desplazamiento continuo`);
    pg = await nuevaPagina(nav, movil);
    const vistas = new Set();
    const alto = await pg.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    for (let y = 0; y < alto; y += 45) {
      await bajar(pg, movil, 45, 45, 130);
      const a = await activa(pg);
      if (a && await estadoDe(pg, a) === 'corriendo') vistas.add(a);
    }
    revisar(orden.every(id => vistas.has(id)), `cada demostración arranca al pasar su panel, sin dejar de desplazarse (${[...vistas].join(', ')})`);
    const corriendo = (await pg.evaluate(() => LAPSO.demos())).filter(d => d.estado === 'corriendo').map(d => d.id);
    revisar(corriendo.length <= 1, `solo una demostración activa a la vez (${corriendo.join(', ') || 'ninguna'})`);
    await cierreLimpio(pg, 'desplazamiento continuo');

    /* ---------- 2 · Bajar rápido hasta Frank ---------- */
    console.log(`\n${disp} · bajar rápido hasta Frank (lámina de Samuel)`);
    pg = await nuevaPagina(nav, movil);
    const destino = await pg.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return scrollY + r.top + r.height / 2 - innerHeight / 2; }, FOCAL.frank);
    for (let y = 0; y < destino; y += 700) { if (movil) await irA(pg, Math.min(y + 700, destino)); else await pg.mouse.wheel(0, Math.min(700, destino - y)); await pausa(pg, 35); }
    await centrar(pg, FOCAL.frank);
    await pausa(pg, 400);
    const tras = await pg.evaluate(() => LAPSO.demos());
    revisar(tras.filter(d => d.id !== 'reglas' && d.id !== 'portada').every(d => d.estado === 'nueva' || d.estado === 'pausada'), `ninguna demostración intermedia terminó sin ser vista (${tras.map(d => d.id + ':' + d.estado).join(', ')})`);
    revisar(await activa(pg) === 'reglas', 'la activa es la de Frank (reglas o IA)');
    revisar(await pg.evaluate(() => [...document.querySelectorAll('.mo-oculto')].every(el => el.closest('#reglas'))), 'el contenido que quedó atrás está completo y legible');
    let tPregunta = 0, tRespuesta = 0;
    const t0 = Date.now();
    await hasta(pg, async () => {
      const s = await pg.evaluate(() => ({ yo: !!document.querySelector('#chatFrank .burbuja.yo'), resp: [...document.querySelectorAll('#chatFrank .burbuja.agente')].some(b => /Tu prueba de Física/.test(b.textContent)) }));
      if (s.yo && !tPregunta) tPregunta = Date.now() - t0;
      if (s.resp && !tRespuesta) tRespuesta = Date.now() - t0;
      return tRespuesta > 0;
    }, 20000, 100);
    revisar(tPregunta > 0 && tRespuesta - tPregunta >= 900, `Frank: primero aparece la pregunta (${(tPregunta / 1000).toFixed(1)} s) y después la respuesta (${(tRespuesta / 1000).toFixed(1)} s)`);
    await hasta(pg, async () => await estadoDe(pg, 'reglas') === 'terminada', 10000);
    revisar((await demos(pg)).reglas.boton === 'Repetir', 'Frank termina y ofrece «Repetir»');
    await cierreLimpio(pg, 'bajar rápido');

    /* ---------- 3 · Volver a una sección anterior ---------- */
    console.log(`\n${disp} · volver a una sección anterior`);
    pg = await nuevaPagina(nav, movil);
    await centrar(pg, FOCAL.simulador);
    revisar(await hasta(pg, async () => await texto(pg, '#simN') === '14', 8000, 80), 'al llegar al simulador, pasa solo a 14 estudiantes');
    // pequeños movimientos del scroll no reinician ni pausan la escena
    for (const d of [30, -45, 25, -10]) { await bajar(pg, movil, d, 50, 160); }
    revisar(await estadoDe(pg, 'simulador') === 'corriendo' && await texto(pg, '#simN') !== '10', 'un pequeño movimiento del scroll no la reinicia');
    await hasta(pg, async () => await texto(pg, '#simN') === '15', 8000, 80);
    revisar(await texto(pg, '#simN') === '15', 'luego cambia de 14 a 15 y muestra el nuevo resultado');
    const netoEn15 = await texto(pg, '#simNeto');
    await centrar(pg, FOCAL.responsabilidad);
    await pausa(pg, 500);
    revisar(await estadoDe(pg, 'simulador') === 'pausada', 'al bajar a la siguiente parte, el simulador se pausa');
    const n1 = await texto(pg, '#simN');
    await pausa(pg, 2500);
    revisar(await texto(pg, '#simN') === n1, `mientras está pausado no cambia (${n1} estudiantes)`);
    await centrar(pg, FOCAL.simulador);
    await pausa(pg, 600);
    revisar(await estadoDe(pg, 'simulador') === 'corriendo' && +await texto(pg, '#simN') >= +n1, 'al volver, se reanuda desde donde quedó (no vuelve a 10)');
    revisar(await hasta(pg, async () => await estadoDe(pg, 'simulador') === 'terminada', 15000), 'y termina en 100 estudiantes');
    revisar(await texto(pg, '#simN') === '100' && netoEn15.includes('3,60'), `resultado visible (15 → ${netoEn15}; ahora ${await texto(pg, '#simNeto')})`);
    await centrar(pg, FOCAL.responsabilidad);
    await pausa(pg, 400);
    await centrar(pg, FOCAL.simulador);
    await pausa(pg, 800);
    revisar(await estadoDe(pg, 'simulador') === 'terminada' && await texto(pg, '#simN') === '100', 'una escena terminada no se repite sola al volver a pasar');
    await cierreLimpio(pg, 'volver');

    /* ---------- 4 · Intervenir a mitad de una demostración ---------- */
    console.log(`\n${disp} · intervenir a mitad`);
    pg = await nuevaPagina(nav, movil);
    await centrar(pg, FOCAL.demo, .45);
    await hasta(pg, async () => (await pg.evaluate(() => LAPSO.estado().paso)) === 2, 25000, 100);
    if (movil) {
      // un deslizamiento del dedo sobre el panel sigue siendo scroll y no detiene la demo
      const cdp = await pg.context().newCDPSession(pg);
      const deslizar = async (x, y, dy) => {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
        for (let k = 1; k <= 12; k++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y + dy * k / 12 }] }); await pausa(pg, 16); }
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await pausa(pg, 400);
      };
      const bq = await pg.$eval('.bloque[data-id="guia"]', e => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
      const y0 = await pg.evaluate(() => scrollY);
      await deslizar(bq.x, bq.y, -120);
      const y1 = await pg.evaluate(() => scrollY);
      revisar(y1 - y0 > 60 && ['corriendo', 'pausada'].includes(await estadoDe(pg, 'demo')), `deslizar el dedo sobre un bloque de la demo desplaza la página (${Math.round(y1 - y0)} px) y no la detiene`);
      await pg.evaluate(() => { __mon.auto = []; });
      await centrar(pg, FOCAL.demo, .45);
      await pausa(pg, 400);
      await pg.tap('.paso[data-paso="4"]');
    } else {
      await pg.click('.paso[data-paso="4"]');
    }
    await pausa(pg, 120);
    revisar(await estadoDe(pg, 'demo') === 'cedida' && await pg.evaluate(() => LAPSO.estado().paso) === 4, 'elegir un paso cede el control de inmediato');
    await pausa(pg, 4000);
    revisar(await pg.evaluate(() => LAPSO.estado().paso === 4 && !document.querySelector('.cursor-fantasma.visible')), 'la demo no sigue por su cuenta');
    revisar((await demos(pg)).demo.boton === 'Repetir', 'ofrece «Repetir»');
    if (movil) {
      // el botón queda debajo del panel: al tocarlo el panel sale por arriba, así que la demo espera
      await pg.tap('#app .demo-boton');
      await pausa(pg, 900);
      if (await estadoDe(pg, 'demo') === 'pausada') {
        const r = (await demos(pg)).demo.rect;
        revisar(r.bottom < 844 * .45, `«Repetir» con el panel casi fuera de la vista (${Math.round(Math.max(0, r.bottom))} px) espera en pausa`);
        await centrar(pg, FOCAL.demo, .45);
        await pausa(pg, 700);
      }
    } else { await pg.click('#app .demo-boton'); await pausa(pg, 900); }
    revisar(await estadoDe(pg, 'demo') === 'corriendo' && await pg.evaluate(() => LAPSO.estado().paso) === 1, '«Repetir» la vuelve a reproducir desde el paso 1');
    // arrastrar un bloque (escritorio) o tocar el control del simulador cede el control
    if (!movil) {
      await hasta(pg, async () => (await pg.evaluate(() => LAPSO.estado().paso)) === 2, 25000, 100);
      await pausa(pg, 600);
      const bq = await pg.$eval('.bloque[data-id="guia"]', e => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
      await pg.mouse.move(bq.x, bq.y); await pg.mouse.down(); await pg.mouse.move(bq.x, bq.y + 30); await pg.mouse.up();
      await pausa(pg, 150);
      revisar(await estadoDe(pg, 'demo') === 'cedida', 'arrastrar un bloque cede el control');
    }
    await centrar(pg, FOCAL.simulador);
    await hasta(pg, async () => await texto(pg, '#simN') === '14', 8000, 80);
    if (movil) {
      const cdp = await pg.context().newCDPSession(pg);
      const g = await pg.$eval('#simGrafico', e => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
      const y0 = await pg.evaluate(() => scrollY);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [g] });
      for (let k = 1; k <= 10; k++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: g.x, y: g.y - 10 * k }] }); await pausa(pg, 16); }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await pausa(pg, 400);
      revisar(await pg.evaluate(() => scrollY) - y0 > 50 && await estadoDe(pg, 'simulador') !== 'cedida', 'deslizar el dedo sobre el gráfico desplaza la página y no detiene el simulador');
      await centrar(pg, FOCAL.simulador);
      await pausa(pg, 500);
    }
    if (movil) await pg.tap('[data-sim="100"]'); else { await pg.focus('#simRango'); await pg.keyboard.press('ArrowRight'); }
    await pausa(pg, 150);
    const nTras = await texto(pg, '#simN');
    await pausa(pg, 2500);
    revisar(await estadoDe(pg, 'simulador') === 'cedida' && await texto(pg, '#simN') === nTras, `mover el simulador cede el control y respeta su valor (${nTras})`);
    await cierreLimpio(pg, 'intervenir');

    /* ---------- 5 · Cambiar de pestaña ---------- */
    console.log(`\n${disp} · cambiar de pestaña`);
    pg = await nuevaPagina(nav, movil);
    await centrar(pg, FOCAL.gancho);
    await hasta(pg, async () => (await texto(pg, '#relojNum')) !== '35:00', 6000, 80);
    const oculto = v => pg.evaluate(v => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => v }); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (v ? 'hidden' : 'visible') }); document.dispatchEvent(new Event('visibilitychange')); }, v);
    await oculto(true);
    const r1 = await texto(pg, '#relojNum');
    await pausa(pg, 1500);
    revisar(await estadoDe(pg, 'gancho') === 'pausada' && await texto(pg, '#relojNum') === r1, `con la pestaña oculta se pausa (reloj quieto en ${r1})`);
    await oculto(false);
    await pausa(pg, 600);
    revisar(await estadoDe(pg, 'gancho') === 'corriendo', 'al volver a la pestaña, sigue');
    await cierreLimpio(pg, 'pestaña');

    /* ---------- 6 · En el teléfono, el título a la vista y la demo más abajo ---------- */
    if (movil) {
      console.log(`\n${disp} · título visible, panel todavía abajo`);
      pg = await nuevaPagina(nav, movil);
      for (const [id, tit] of [['demo', '#historia h2'], ['simulador', '#modelo h2'], ['lienzo', '#lienzo h2']]) {
        // el panel empieza al final de la pantalla (su borde superior al 88 %)
        await irA(pg, await pg.evaluate(s => scrollY + document.querySelector(s).getBoundingClientRect().top - innerHeight * .88, FOCAL[id]));
        const y = await pg.evaluate(([s, t]) => {
          const r = document.querySelector(s).getBoundingClientRect(), h = document.querySelector(t).getBoundingClientRect();
          return { panel: r.top / innerHeight, titulo: h.top / innerHeight };
        }, [FOCAL[id], tit]);
        await pausa(pg, 1500);
        revisar(y.titulo > 0 && y.titulo < .88 && await estadoDe(pg, id) === 'nueva', `${id}: con el título a la vista (a ${Math.round(y.titulo * 100)} % de la altura) y el panel abajo (a ${Math.round(y.panel * 100)} %) todavía no arranca`);
        await irA(pg, await pg.evaluate(s => scrollY + document.querySelector(s).getBoundingClientRect().top - innerHeight * .3, FOCAL[id]));
        revisar(await hasta(pg, async () => await estadoDe(pg, id) === 'corriendo', 2000, 100), `${id}: al subir el panel a la zona central, arranca`);
      }
      await cierreLimpio(pg, 'título visible');
    }
  }

  /* ---------- 7 · Movimiento reducido ---------- */
  console.log('\nMovimiento reducido');
  let pg = await nuevaPagina(nav, false, { reducedMotion: 'reduce' });
  await centrar(pg, FOCAL.simulador);
  await pausa(pg, 2000);
  const dr = await demos(pg);
  revisar(dr.simulador.estado === 'nueva' && await texto(pg, '#simN') === '10', 'no arranca sola');
  revisar(dr.simulador.boton === 'Ver demostración' && await pg.evaluate(() => !document.querySelector('.mo-oculto')), 'muestra todo legible y un botón «Ver demostración»');
  await pg.click('#modelo .simulador .demo-boton');
  revisar(await hasta(pg, async () => await texto(pg, '#simN') === '15', 9000, 100), 'al pulsarlo, la secuencia se ejecuta (14 → 15)');
  revisar(await hasta(pg, async () => await estadoDe(pg, 'simulador') === 'terminada', 12000), 'y termina en 100 con «Repetir»');
  revisar(await pg.evaluate(() => getComputedStyle(document.querySelector('.cursor-fantasma')).display === 'none'), 'sin cursor animado');
  await centrar(pg, FOCAL.reglas);
  await pausa(pg, 1500);
  revisar(await estadoDe(pg, 'reglas') === 'nueva' && (await demos(pg)).reglas.boton === 'Ver demostración', 'Frank tampoco arranca solo y ofrece el botón');
  await cierreLimpio(pg, 'movimiento reducido');

  /* ---------- 8 · Videos: reproducción en silencio dentro de la página ---------- */
  console.log('\nVideos (página de prueba con un video de 3 s)');
  let ffmpeg = true;
  try { execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' }); } catch (_) { ffmpeg = false; }
  if (!ffmpeg) {
    console.log('  – sin ffmpeg: se omite la prueba de video');
  } else {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lapso-video-'));
    const web = path.join(__dirname, '..');
    fs.cpSync(web, path.join(dir, 'web'), { recursive: true, filter: s => !s.includes('_pruebas') });
    execFileSync('ffmpeg', ['-y', '-f', 'lavfi', '-i', 'testsrc=size=640x360:rate=25:duration=3', '-pix_fmt', 'yuv420p', '-c:v', 'libx264', path.join(dir, 'web', 'prueba.mp4')], { stdio: 'ignore' });
    const idx = path.join(dir, 'web', 'index.html');
    fs.writeFileSync(idx, fs.readFileSync(idx, 'utf8').replace('<section class="seccion lamina reglas frank"', '<section class="seccion" id="video-prueba" style="padding:30vh 0"><div style="max-width:640px;margin:auto"><video data-demo="video" src="prueba.mp4" width="640" height="360" preload="auto"></video></div></section>\n<section class="seccion lamina reglas frank"'));
    if (!fs.readFileSync(idx, 'utf8').includes('video-prueba')) {
      const t = fs.readFileSync(idx, 'utf8');
      fs.writeFileSync(idx, t.replace(/(<section[^>]*id="reglas")/, '<section class="seccion" id="video-prueba" style="padding:30vh 0"><div style="max-width:640px;margin:auto"><video data-demo="video" src="prueba.mp4" width="640" height="360" preload="auto"></video></div></section>\n$1'));
    }
    const tipos = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mp4': 'video/mp4', '.webp': 'image/webp', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
    const srv = http.createServer((req, res) => {
      let f = path.join(dir, decodeURIComponent(req.url.split('?')[0]));
      if (f.endsWith('/')) f += 'index.html';
      if (!f.startsWith(dir) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
      const datos = fs.readFileSync(f);
      const rango = req.headers.range && /bytes=(\d+)-(\d*)/.exec(req.headers.range);
      if (rango) {
        const a = +rango[1], b = rango[2] ? +rango[2] : datos.length - 1;
        res.writeHead(206, { 'Content-Type': tipos[path.extname(f)] || 'application/octet-stream', 'Content-Range': `bytes ${a}-${b}/${datos.length}`, 'Accept-Ranges': 'bytes', 'Content-Length': b - a + 1 });
        return res.end(datos.subarray(a, b + 1));
      }
      res.writeHead(200, { 'Content-Type': tipos[path.extname(f)] || 'application/octet-stream', 'Accept-Ranges': 'bytes' });
      res.end(datos);
    });
    await new Promise(r => srv.listen(0, r));
    const urlV = `http://localhost:${srv.address().port}/web/`;

    for (const movil of [false, true]) {
      const disp = movil ? 'teléfono' : 'escritorio';
      pg = await nuevaPagina(nav, movil, { url: urlV });
      revisar(await pg.evaluate(() => { const v = document.querySelector('video[data-demo]'); return v.muted && v.playsInline && v.hasAttribute('playsinline') && !v.autoplay; }), `${disp}: el video queda en silencio y dentro de la página (playsinline)`);
      await centrar(pg, '#video-prueba video');
      revisar(await hasta(pg, () => pg.evaluate(() => { const v = document.querySelector('video[data-demo]'); return !v.paused && v.currentTime > .3; }), 5000), `${disp}: arranca al llegar a la zona central`);
      await centrar(pg, FOCAL.reglas);
      await pausa(pg, 300);
      const tv = await pg.evaluate(() => document.querySelector('video[data-demo]').currentTime);
      await pausa(pg, 1000);
      revisar(await pg.evaluate(t => { const v = document.querySelector('video[data-demo]'); return v.paused && Math.abs(v.currentTime - t) < .05; }, tv), `${disp}: al seguir bajando se pausa (en ${tv.toFixed(1)} s) y Frank toma el turno`);
      await centrar(pg, '#video-prueba video');
      await pausa(pg, 700);
      revisar(await pg.evaluate(t => { const v = document.querySelector('video[data-demo]'); return !v.paused && v.currentTime >= t; }, tv), `${disp}: al volver, sigue desde donde quedó`);
      revisar(await hasta(pg, async () => (await demos(pg)).video.estado === 'terminada', 6000), `${disp}: al terminar queda el último cuadro y «Repetir»`);
      revisar((await demos(pg)).video.boton === 'Repetir', `${disp}: botón «Repetir» visible`);
      await cierreLimpio(pg, `video ${disp}`);
    }
    // Navegador que bloquea la reproducción automática
    pg = await nav.newPage({ viewport: { width: 1440, height: 900 } });
    pg.__errores = [];
    await pg.addInitScript(monitor);
    await pg.addInitScript(() => {
      const real = HTMLMediaElement.prototype.play;
      window.__permitir = () => { HTMLMediaElement.prototype.play = real; };
      HTMLMediaElement.prototype.play = function () { return Promise.reject(new DOMException('bloqueado', 'NotAllowedError')); };
    });
    await pg.goto(urlV);
    await pausa(pg, 900);
    await centrar(pg, '#video-prueba video');
    await pausa(pg, 800);
    const dv = await demos(pg);
    revisar(dv.video.estado === 'bloqueada' && dv.video.boton === 'Reproducir', 'si el navegador bloquea la reproducción, aparece un botón discreto «Reproducir»');
    await pg.evaluate(() => __permitir());
    await pg.click('#video-prueba .demo-boton');
    revisar(await hasta(pg, () => pg.evaluate(() => !document.querySelector('video[data-demo]').paused), 3000), 'al pulsarlo, el video se reproduce');
    await pg.close();
    srv.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }

  console.log(`\n${ok} correctas, ${fallas} fallidas`);
  await nav.close();
  process.exit(fallas ? 1 : 0);
})();
