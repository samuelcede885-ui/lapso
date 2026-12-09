// Capturas de revisión: landing completa y cada parada del modo presentación.
// Uso: SHOTS=carpeta node web/_pruebas/capturas.js
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const URL = process.env.URL || 'http://localhost:8765/web/';
const DIR = process.env.SHOTS || '/tmp/capturas';
fs.mkdirSync(DIR, { recursive: true });

(async () => {
  const navegador = await chromium.launch();
  const errores = [];
  for (const [nombre, vp] of [['escritorio', { width: 1366, height: 768 }], ['movil', { width: 390, height: 844 }]]) {
    const pagina = await navegador.newPage({ viewport: vp, deviceScaleFactor: 1 });
    pagina.on('pageerror', e => errores.push(`${nombre}: ${e.message}`));
    pagina.on('console', m => { if (m.type() === 'error') errores.push(`${nombre}: ${m.text()}`); });
    await pagina.goto(URL);
    await pagina.waitForTimeout(1500);
    await pagina.evaluate(() => document.querySelectorAll('.revela').forEach(e => e.classList.add('visible')));
    await pagina.screenshot({ path: path.join(DIR, `${nombre}-landing.png`), fullPage: true });
    await pagina.click('#btnPresentar');
    await pagina.waitForTimeout(500);
    const n = await pagina.evaluate(() => window.LAPSO.paradas().length);
    for (let i = 0; i < n; i++) {
      await pagina.evaluate(i => window.LAPSO.mostrarParada(i), i);
      await pagina.waitForTimeout(700);
      const info = await pagina.evaluate(() => {
        const sec = document.querySelector('.en-escena');
        const enc = sec && sec.querySelector('.encaje');
        const barra = document.querySelector('#expo').getBoundingClientRect();
        const r = enc ? enc.getBoundingClientRect() : sec.getBoundingClientRect();
        return { sec: sec && sec.id, zoom: enc ? enc.style.zoom : '-', bottom: Math.round(r.bottom), barra: Math.round(barra.top), scrollH: document.documentElement.scrollHeight };
      });
      console.log(nombre, i + 1, JSON.stringify(info));
      await pagina.screenshot({ path: path.join(DIR, `${nombre}-parada-${String(i + 1).padStart(2, '0')}.png`) });
    }
    await pagina.close();
  }
  console.log('errores:', errores.length ? errores : 'ninguno');
  await navegador.close();
})();
