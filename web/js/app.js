/* =========================================================
   Lapso · Web de presentación
   Todo funciona en el navegador con datos de ejemplo locales.
   ========================================================= */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const raiz = document.documentElement;
  raiz.classList.add('js');

  const consultaMov = matchMedia('(prefers-reduced-motion: reduce)');
  const sinMov = () => consultaMov.matches;
  const esMovil = () => innerWidth <= 860;
  const limitar = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ---------------------------------------------------------
     Datos de ejemplo y estado compartido
     --------------------------------------------------------- */
  const TAREAS = {
    guia: { titulo: 'Repasar la guía', dur: 15 },
    ejercicios: { titulo: 'Resolver ejercicios', dur: 20 }
  };
  const HORA_INICIO = 16 * 60;           // lunes 16:00
  const SEMANA_HECHAS = 9;                // actividades ya hechas (las 2 del repaso están pendientes)
  const SEMANA_TOTAL = 12;

  const estadoInicial = () => ({
    paso: 1,
    guiaAbierta: false,
    orden: ['guia', 'ejercicios'],
    hechas: { guia: false, ejercicios: false },
    materia: null
  });
  let estado = estadoInicial();

  const hhmm = m => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
  const horario = () => {
    let t = HORA_INICIO;
    return estado.orden.map(id => {
      const b = { id, ...TAREAS[id], ini: t, fin: t + TAREAS[id].dur };
      t = b.fin;
      return b;
    });
  };
  const rango = b => `${hhmm(b.ini)}–${hhmm(b.fin)}`;
  const totalMin = () => estado.orden.reduce((s, id) => s + TAREAS[id].dur, 0);
  const hechasRepaso = () => estado.orden.filter(id => estado.hechas[id]).length;
  const hechasSemana = () => SEMANA_HECHAS + hechasRepaso();

  let escala = 1;   // escala del encuadre en modo presentación

  const vivo = $('#vivo');
  const anunciar = t => { vivo.textContent = ''; requestAnimationFrame(() => { vivo.textContent = t; }); };

  const aviso = $('#aviso');
  let avisoT;
  function avisar(t) {
    aviso.textContent = t;
    aviso.classList.add('visible');
    clearTimeout(avisoT);
    avisoT = setTimeout(() => aviso.classList.remove('visible'), 2200);
  }

  /* ---------------------------------------------------------
     Indicadores (anillos, barras y textos que dependen del estado)
     --------------------------------------------------------- */
  function pintarIndicadores() {
    const sem = hechasSemana();
    const pctSem = Math.round(sem / SEMANA_TOTAL * 100);
    const rep = hechasRepaso();
    const textos = {
      semanaPct: `${pctSem} %`,
      semanaLargo: `${sem} de ${SEMANA_TOTAL} actividades`,
      repasoCorto: `${rep} de ${estado.orden.length}`,
      planTotal: `${totalMin()} min`
    };
    $$('[data-txt]').forEach(el => {
      const v = textos[el.dataset.txt];
      if (v != null && el.textContent !== v) el.textContent = v;
    });
    $$('[data-anillo="semana"]').forEach(c => { c.style.strokeDashoffset = 100 - pctSem; });
    $$('[data-anillo="repaso"]').forEach(c => { c.style.strokeDashoffset = 100 - rep / estado.orden.length * 100; });
    $$('[data-barra="semana"]').forEach(b => { b.style.width = `${pctSem}%`; });

    const tarjetaPlan = $('.tarjeta[data-i="2"]');
    tarjetaPlan.setAttribute('aria-label', `Plan semanal: ${sem} de ${SEMANA_TOTAL} actividades`);

    const completo = rep === estado.orden.length;
    const caja = $('#completado');
    if (completo && caja.hidden) { caja.hidden = false; }
    else if (!completo && !caja.hidden) { caja.hidden = true; }
  }

  /* ---------------------------------------------------------
     Paso 2: bloques reordenables
     --------------------------------------------------------- */
  const listaBloques = $('#bloques');

  function crearBloque(id) {
    const li = document.createElement('li');
    li.className = 'bloque';
    li.dataset.id = id;
    li.innerHTML = `
      <span class="agarre" aria-hidden="true"><svg><use href="#i-agarre"/></svg></span>
      <span class="bloque-info">
        <span class="bloque-hora"></span>
        <span class="bloque-titulo">${TAREAS[id].titulo}</span>
        <span class="bloque-dur">${TAREAS[id].dur} min</span>
      </span>
      <span class="bloque-mover">
        <button class="mini" type="button" data-mover="-1" aria-label="Subir «${TAREAS[id].titulo}»"><svg aria-hidden="true"><use href="#i-sube"/></svg></button>
        <button class="mini" type="button" data-mover="1" aria-label="Bajar «${TAREAS[id].titulo}»"><svg aria-hidden="true"><use href="#i-baja"/></svg></button>
      </span>`;
    return li;
  }

  function pintarBloques() {
    const porId = new Map($$('.bloque', listaBloques).map(li => [li.dataset.id, li]));
    horario().forEach((b, i, arr) => {
      let li = porId.get(b.id);
      if (!li) li = crearBloque(b.id);
      if (listaBloques.children[i] !== li) listaBloques.insertBefore(li, listaBloques.children[i] || null);
      $('.bloque-hora', li).textContent = rango(b);
      $('[data-mover="-1"]', li).disabled = i === 0;
      $('[data-mover="1"]', li).disabled = i === arr.length - 1;
    });
  }

  function posiciones() {
    return new Map($$('.bloque', listaBloques).map(li => [li.dataset.id, li.getBoundingClientRect().top]));
  }
  function flip(antes, excepto) {
    if (sinMov()) return;
    $$('.bloque', listaBloques).forEach(li => {
      if (li === excepto) return;
      const d = (antes.get(li.dataset.id) - li.getBoundingClientRect().top) / escala;
      if (Math.abs(d) < 1) return;
      li.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 340, easing: 'cubic-bezier(.2,.75,.2,1)' });
    });
  }
  function destellar() {
    $$('.bloque-hora', listaBloques).forEach(h => {
      h.classList.remove('destello');
      void h.offsetWidth;
      h.classList.add('destello');
    });
  }
  function anunciarOrden() {
    anunciar('Nuevo orden: ' + horario().map(b => `${rango(b)}, ${b.titulo}`).join('; ') + '.');
  }
  function despuesDeReordenar() {
    pintarTareas();
    pintarIndicadores();
    destellar();
    anunciarOrden();
  }

  function mover(id, delta, boton) {
    const i = estado.orden.indexOf(id);
    const j = i + delta;
    if (i < 0 || j < 0 || j >= estado.orden.length) return;
    const antes = posiciones();
    [estado.orden[i], estado.orden[j]] = [estado.orden[j], estado.orden[i]];
    pintarBloques();
    flip(antes);
    despuesDeReordenar();
    if (boton) {
      const li = listaBloques.querySelector(`[data-id="${id}"]`);
      let b = $(`[data-mover="${delta}"]`, li);
      if (b.disabled) b = $(`[data-mover="${-delta}"]`, li);
      b.focus();
    }
  }

  listaBloques.addEventListener('click', e => {
    const b = e.target.closest('[data-mover]');
    if (!b) return;
    mover(b.closest('.bloque').dataset.id, +b.dataset.mover, b);
  });

  // Arrastre vertical con puntero (ratón: todo el bloque; táctil: el agarre)
  let arr = null;
  listaBloques.addEventListener('pointerdown', e => {
    const li = e.target.closest('.bloque');
    if (!li || e.target.closest('button')) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (e.pointerType !== 'mouse' && !e.target.closest('.agarre')) return;
    e.preventDefault();
    arr = { li, id: li.dataset.id, y0: e.clientY, pid: e.pointerId, cambio: false, ordenInicial: estado.orden.join() };
    li.setPointerCapture(e.pointerId);
    li.classList.add('arrastrando');
    li.style.transition = 'none';
  });
  listaBloques.addEventListener('pointermove', e => {
    if (!arr || e.pointerId !== arr.pid) return;
    const { li } = arr;
    let dy = (e.clientY - arr.y0) / escala;
    const i = estado.orden.indexOf(arr.id);
    const n = estado.orden.length;
    // límites suaves
    const min = -li.offsetTop - 12;
    const max = listaBloques.offsetHeight - li.offsetTop - li.offsetHeight + 12;
    dy = limitar(dy, min, max);
    li.style.transform = `translateY(${dy}px)`;
    const centro = li.offsetTop + li.offsetHeight / 2 + dy;
    const vecino = dy > 0 && i < n - 1 ? listaBloques.children[i + 1]
      : dy < 0 && i > 0 ? listaBloques.children[i - 1] : null;
    if (!vecino) return;
    // se intercambia cuando el centro del bloque cruza el borde cercano del vecino
    const borde = dy > 0 ? vecino.offsetTop : vecino.offsetTop + vecino.offsetHeight;
    if ((dy > 0 && centro > borde) || (dy < 0 && centro < borde)) {
      const antes = posiciones();
      const topAntes = li.offsetTop;
      const j = dy > 0 ? i + 1 : i - 1;
      [estado.orden[i], estado.orden[j]] = [estado.orden[j], estado.orden[i]];
      pintarBloques();
      const desplazo = li.offsetTop - topAntes;
      arr.y0 += desplazo * escala;
      li.style.transform = `translateY(${(e.clientY - arr.y0) / escala}px)`;
      flip(antes, li);
      $$('.bloque-hora', listaBloques).forEach(h => h.classList.remove('destello'));
    }
  });
  function soltarBloque() {
    if (!arr) return;
    const { li } = arr;
    li.classList.remove('arrastrando');
    li.style.transition = '';
    if (!sinMov()) {
      const actual = li.style.transform;
      li.style.transform = '';
      if (actual) li.animate([{ transform: actual }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.75,.2,1)' });
    } else {
      li.style.transform = '';
    }
    if (estado.orden.join() !== arr.ordenInicial) despuesDeReordenar();
    arr = null;
  }
  listaBloques.addEventListener('pointerup', soltarBloque);
  listaBloques.addEventListener('pointercancel', soltarBloque);
  listaBloques.addEventListener('lostpointercapture', soltarBloque);

  /* ---------------------------------------------------------
     Paso 3: tareas con casilla
     --------------------------------------------------------- */
  const listaTareas = $('#tareas');

  function crearTarea(id) {
    const li = document.createElement('li');
    li.dataset.id = id;
    li.innerHTML = `
      <label class="tarea">
        <span class="caja"><input type="checkbox" data-tarea="${id}"><svg aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" d="m5 11.5 4 4 8-8.5"/></svg></span>
        <span class="tarea-texto"><span class="tarea-hora"></span><span class="tarea-titulo">${TAREAS[id].titulo}</span></span>
        <span class="chip">${TAREAS[id].dur} min</span>
      </label>`;
    return li;
  }

  function pintarTareas() {
    const porId = new Map($$('li', listaTareas).map(li => [li.dataset.id, li]));
    horario().forEach((b, i) => {
      let li = porId.get(b.id);
      if (!li) li = crearTarea(b.id);
      if (listaTareas.children[i] !== li) listaTareas.insertBefore(li, listaTareas.children[i] || null);
      $('.tarea-hora', li).textContent = rango(b);
      const caja = $('input', li);
      caja.checked = !!estado.hechas[b.id];
      $('.tarea', li).classList.toggle('hecha', caja.checked);
    });
  }

  listaTareas.addEventListener('change', e => {
    const caja = e.target.closest('[data-tarea]');
    if (!caja) return;
    const antes = hechasRepaso();
    estado.hechas[caja.dataset.tarea] = caja.checked;
    caja.closest('.tarea').classList.toggle('hecha', caja.checked);
    pintarIndicadores();
    const ahora = hechasRepaso();
    if (ahora === estado.orden.length && antes < ahora) {
      anunciar(`Repaso de Física completado. Semana: ${hechasSemana()} de ${SEMANA_TOTAL} actividades.`);
    } else {
      anunciar(`Repaso: ${ahora} de ${estado.orden.length} tareas. Semana: ${hechasSemana()} de ${SEMANA_TOTAL} actividades.`);
    }
  });

  /* ---------------------------------------------------------
     Paso 1: guía desplegable
     --------------------------------------------------------- */
  const btnGuia = $('#btnGuia');
  function pintarGuia() {
    btnGuia.setAttribute('aria-expanded', String(estado.guiaAbierta));
    $('#guiaTemas').hidden = !estado.guiaAbierta;
    $('.guia-accion', btnGuia).textContent = estado.guiaAbierta ? 'Ocultar' : 'Ver guía';
  }
  btnGuia.addEventListener('click', () => {
    estado.guiaAbierta = !estado.guiaAbierta;
    pintarGuia();
  });

  /* ---------------------------------------------------------
     Escenas de la historia
     --------------------------------------------------------- */
  const app = $('#app');
  const historia = $('#historia');
  const FRASES = {
    1: 'La prueba y su guía, en un mismo lugar.',
    2: 'Ordena los bloques; las horas se ajustan solas.',
    3: 'Marca lo que terminas y mira avanzar tu semana.'
  };

  function pintarEscena() {
    $$('.escena', app).forEach(es => { es.hidden = +es.dataset.escena !== estado.paso; });
    $$('.paso').forEach(p => {
      if (+p.dataset.paso === estado.paso) p.setAttribute('aria-current', 'step');
      else p.removeAttribute('aria-current');
    });
    $('#fraseMovil').textContent = FRASES[estado.paso];
    if (expo !== null) encuadrar();
  }

  function enVista(el) {
    const r = el.getBoundingClientRect();
    return r.top < innerHeight * .8 && r.bottom > innerHeight * .2;
  }

  function desplazarA(y) {
    scrollTo({ top: Math.max(0, y), behavior: sinMov() ? 'auto' : 'smooth' });
  }

  function enmarcar(destino) {
    if (expo !== null) { desplazarA(historia.offsetTop); return; }
    if (esMovil()) {
      const el = destino === 'bloques' || destino === 'app' ? app : historia;
      desplazarA(el.getBoundingClientRect().top + scrollY - (el === app ? 12 : 0));
    } else {
      desplazarA(historia.getBoundingClientRect().top + scrollY - 8);
    }
  }

  function irPaso(n, { desplazar = false, destino = null } = {}) {
    n = limitar(n, 1, 3);
    const cambia = n !== estado.paso;
    const focoDentro = app.contains(document.activeElement);
    const aplicar = () => { estado.paso = n; pintarEscena(); };
    const terminar = () => {
      if (focoDentro && !app.contains(document.activeElement)) {
        $(`.escena[data-escena="${n}"]`, app).focus({ preventScroll: true });
      } else if (focoDentro && document.activeElement.closest('.escena[hidden]')) {
        $(`.escena[data-escena="${n}"]`, app).focus({ preventScroll: true });
      }
      if (desplazar) enmarcar(destino);
      else if (esMovil() && app.getBoundingClientRect().top < 0) desplazarA(app.getBoundingClientRect().top + scrollY - 12);
    };

    if (cambia && !desplazar && !sinMov() && document.startViewTransition && enVista(app)) {
      const t = document.startViewTransition(aplicar);
      t.finished.finally(terminar);
    } else {
      aplicar();
      if (cambia && !sinMov()) {
        const es = $(`.escena[data-escena="${n}"]`, app);
        es.classList.remove('aparece'); void es.offsetWidth; es.classList.add('aparece');
      }
      terminar();
    }
  }

  $$('.paso').forEach(p => p.addEventListener('click', () => irPaso(+p.dataset.paso)));

  /* ---------------------------------------------------------
     Carrusel en arco
     --------------------------------------------------------- */
  const pista = $('#pista');
  const tarjetas = $$('.tarjeta', pista);
  const N = tarjetas.length;
  const NOMBRES = ['Biblioteca', 'Agenda', 'Plan semanal', 'Por materia', 'Agente Lapso'];
  const ACCIONES = ['Abrir guía', 'Ver evaluación', 'Ver plan', 'Ver materias', 'Preguntar'];
  const btnAnterior = $('#cAnterior');
  const btnSiguiente = $('#cSiguiente');
  const btnAbrir = $('#cAbrir');

  let pos = 2;          // posición continua (2 = Plan semanal al centro)
  let objetivo = 2;
  let abanico = sinMov() ? 1 : 0;   // 0 = tarjetas apiladas, 1 = abanico completo
  let rafCarrusel = null;

  const espaciado = () => {
    const w = tarjetas[0].offsetWidth;
    return pista.clientWidth < 640 ? w * .72 : w * 1.0;
  };

  function pintarCarrusel() {
    const w = tarjetas[0].offsetWidth;
    const esp = espaciado();
    const k = w / 220;
    tarjetas.forEach((t, i) => {
      const real = i - pos;
      const d = real * abanico;
      const a = Math.abs(d);
      const ar = Math.abs(real);
      const s = Math.sign(d);
      const x = s * esp * (a - .1 * a * Math.max(0, a - 1));
      const y = (a * 10 + a * a * 6) * k;
      const ry = -s * Math.min(a, 1.6) * 15;
      const rz = s * Math.min(a, 2) * 3.2;
      const sc = 1 + .1 * Math.max(0, 1 - ar) - .1 * Math.min(ar, 2.5);
      t.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) rotateY(${ry.toFixed(2)}deg) rotateZ(${rz.toFixed(2)}deg) scale(${sc.toFixed(4)})`;
      t.style.zIndex = String(100 - Math.round(ar * 10));
      t.style.setProperty('--a', Math.min(ar, 2).toFixed(3));
      t.style.opacity = String(limitar(1 - (a - 2.3) * 1.4, 0, 1) * limitar(abanico * 1.6 + (i === 2 ? 1 : 0), 0, 1));
    });
  }

  function centro() { return limitar(Math.round(objetivo), 0, N - 1); }

  function pintarControles() {
    const c = centro();
    btnAnterior.disabled = c === 0;
    btnSiguiente.disabled = c === N - 1;
    btnAbrir.textContent = ACCIONES[c];
    btnAbrir.setAttribute('aria-label', `${ACCIONES[c]}: ${NOMBRES[c]}`);
    tarjetas.forEach((t, i) => {
      t.tabIndex = i === c ? 0 : -1;
      t.classList.toggle('activa', i === c);
      t.setAttribute('aria-current', i === c ? 'true' : 'false');
    });
  }

  function animarCarrusel() {
    if (rafCarrusel) return;
    let ultimo = performance.now();
    const paso = ahora => {
      const dt = Math.min(.05, (ahora - ultimo) / 1000);
      ultimo = ahora;
      pos += (objetivo - pos) * (1 - Math.exp(-dt * 11));
      if (Math.abs(objetivo - pos) < .0015) {
        pos = objetivo;
        rafCarrusel = null;
        pintarCarrusel();
        return;
      }
      pintarCarrusel();
      rafCarrusel = requestAnimationFrame(paso);
    };
    rafCarrusel = requestAnimationFrame(paso);
  }

  function irA(i, { anunciarlo = true, enfocar = false } = {}) {
    objetivo = limitar(i, 0, N - 1);
    pintarControles();
    if (sinMov()) { pos = objetivo; pintarCarrusel(); }
    else animarCarrusel();
    if (anunciarlo) anunciar(`${NOMBRES[objetivo]}, ${objetivo + 1} de ${N}`);
    if (enfocar) tarjetas[objetivo].focus({ preventScroll: true });
  }

  function activarTarjeta(i) {
    if (i === centro() && Math.abs(pos - objetivo) < .35) abrirVista(tarjetas[i].dataset.vista);
    else irA(i);
  }

  // Arrastre horizontal, distinguiendo clic de arrastre
  let drag = null;
  let ignorarClic = false;
  pista.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    drag = { x0: e.clientX, y0: e.clientY, pos0: pos, pid: e.pointerId, activo: false, hist: [[e.timeStamp, e.clientX]] };
  });
  pista.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.pid) return;
    const dx = e.clientX - drag.x0;
    const dy = e.clientY - drag.y0;
    if (!drag.activo) {
      if (Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy)) {
        drag.activo = true;
        drag.x0 = e.clientX;
        drag.pos0 = pos;
        try { pista.setPointerCapture(drag.pid); } catch (_) { /* sin captura */ }
        pista.classList.add('arrastrando');
        if (rafCarrusel) { cancelAnimationFrame(rafCarrusel); rafCarrusel = null; }
        abanico = 1;
      } else if (Math.abs(dy) > 10) {
        drag = null;
      }
      return;
    }
    e.preventDefault();
    let p = drag.pos0 - (e.clientX - drag.x0) / espaciado();
    if (p < 0) p = -(-p * .35);
    if (p > N - 1) p = N - 1 + (p - (N - 1)) * .35;
    pos = p;
    drag.hist.push([e.timeStamp, e.clientX]);
    while (drag.hist.length > 2 && e.timeStamp - drag.hist[0][0] > 120) drag.hist.shift();
    pintarCarrusel();
  });
  function soltarCarrusel(e, cancelado) {
    if (!drag || (e && e.pointerId !== drag.pid)) return;
    if (drag.activo) {
      const h = drag.hist;
      const [t0, x0] = h[0];
      const [t1, x1] = h[h.length - 1];
      const v = t1 > t0 ? (x1 - x0) / (t1 - t0) : 0;   // px/ms
      let destino = Math.round(limitar(pos, 0, N - 1));
      if (!cancelado && Math.abs(v) > .35) {
        // un gesto rápido avanza al menos una tarjeta, nunca más de una extra
        const dir = v < 0 ? 1 : -1;
        const desde = Math.round(drag.pos0);
        if ((destino - desde) * dir < 1) destino = desde + dir;
      }
      pista.classList.remove('arrastrando');
      ignorarClic = true;
      setTimeout(() => { ignorarClic = false; }, 0);
      irA(limitar(destino, 0, N - 1));
    }
    drag = null;
  }
  pista.addEventListener('pointerup', e => soltarCarrusel(e, false));
  pista.addEventListener('pointercancel', e => soltarCarrusel(e, true));

  pista.addEventListener('click', e => {
    const t = e.target.closest('.tarjeta');
    if (!t || ignorarClic) return;
    activarTarjeta(+t.dataset.i);
  });

  pista.addEventListener('keydown', e => {
    if (expo !== null) return;
    const mapa = { ArrowLeft: -1, ArrowRight: 1 };
    if (e.key in mapa) { e.preventDefault(); irA(centro() + mapa[e.key], { enfocar: true }); }
    else if (e.key === 'Home') { e.preventDefault(); irA(0, { enfocar: true }); }
    else if (e.key === 'End') { e.preventDefault(); irA(N - 1, { enfocar: true }); }
  });

  // Desplazamiento horizontal con trackpad
  let ruedaAcum = 0, ruedaT;
  pista.addEventListener('wheel', e => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault();
    ruedaAcum += e.deltaX;
    clearTimeout(ruedaT);
    ruedaT = setTimeout(() => { ruedaAcum = 0; }, 180);
    if (Math.abs(ruedaAcum) > 50) {
      irA(centro() + Math.sign(ruedaAcum));
      ruedaAcum = 0;
    }
  }, { passive: false });

  btnAnterior.addEventListener('click', () => irA(centro() - 1));
  btnSiguiente.addEventListener('click', () => irA(centro() + 1));
  btnAbrir.addEventListener('click', () => abrirVista(tarjetas[centro()].dataset.vista));

  addEventListener('resize', () => pintarCarrusel());

  // Entrada: primero el título, luego las tarjetas se abren en abanico
  function entrada() {
    pintarCarrusel();
    if (sinMov()) return;
    const inicio = performance.now() + 380;
    const dur = 950;
    const paso = ahora => {
      const t = limitar((ahora - inicio) / dur, 0, 1);
      if (!(drag && drag.activo)) {
        abanico = 1 - Math.pow(1 - t, 3);
        pintarCarrusel();
      }
      if (t < 1 && abanico < 1) requestAnimationFrame(paso);
      else { abanico = 1; pintarCarrusel(); }
    };
    requestAnimationFrame(paso);
  }

  /* ---------------------------------------------------------
     Vistas de las tarjetas (diálogo)
     --------------------------------------------------------- */
  const hoja = $('#hoja');
  const hojaTitulo = $('#hojaTitulo');
  const hojaIcono = $('#hojaIcono');
  const hojaCuerpo = $('#hojaCuerpo');

  const MATERIAS = [
    { id: 'matematica', nombre: 'Matemática', pct: 80 },
    { id: 'fisica', nombre: 'Física', pct: 60 },
    { id: 'quimica', nombre: 'Química', pct: 70 }
  ];

  const temasHTML = `
    <div class="temas">
      <div class="tema"><span class="tema-num">1</span><span><strong>Velocidad</strong><small>Distancia recorrida en un tiempo.</small></span><code>v = d / t</code></div>
      <div class="tema"><span class="tema-num">2</span><span><strong>Aceleración</strong><small>Cambio de velocidad en un tiempo.</small></span><code>a = Δv / Δt</code></div>
    </div>`;

  const VISTAS = {
    biblioteca: {
      titulo: 'Guía de movimiento', icono: 'i-libro',
      html: () => `
        <p class="hoja-meta"><span class="chip">Física</span>Publicada por el profesor</p>
        <p class="hoja-texto">Entra en la prueba del martes. Tiene dos temas:</p>
        ${temasHTML}
        <div class="hoja-acciones"><button class="btn btn-azul" type="button" data-ir="2" data-enfocar="bloques">Preparar repaso</button></div>`
    },
    agenda: {
      titulo: 'Prueba de Física', icono: 'i-calendario',
      html: () => `
        <div class="ficha">
          <span class="t-fecha" aria-hidden="true"><span class="t-fecha-dia">08</span><span class="t-fecha-mes">DIC</span></span>
          <div><strong>Prueba de movimiento</strong><span>Martes 8 de diciembre · 9:00</span></div>
        </div>
        <dl class="datos">
          <div><dt>Materia</dt><dd>Física</dd></div>
          <div><dt>Peso</dt><dd>20 % de la nota</dd></div>
          <div><dt>Guía</dt><dd>Guía de movimiento</dd></div>
        </dl>
        <div class="hoja-acciones">
          <button class="btn btn-suave" type="button" data-vista="biblioteca">Ver guía</button>
          <button class="btn btn-azul" type="button" data-ir="2" data-enfocar="bloques">Preparar repaso</button>
        </div>`
    },
    plan: {
      titulo: 'Plan semanal', icono: 'i-anillo',
      html: () => {
        const sem = hechasSemana();
        const pct = Math.round(sem / SEMANA_TOTAL * 100);
        const filas = horario().map(b => `
          <li><span class="h">${rango(b)}</span><span>${b.titulo}</span><span class="e${estado.hechas[b.id] ? ' ok' : ''}">${estado.hechas[b.id] ? 'Hecha' : `${b.dur} min`}</span></li>`).join('');
        return `
          <div class="plan-resumen">
            <span class="mini-anillo"><svg viewBox="0 0 120 120" aria-hidden="true"><circle class="anillo-fondo" cx="60" cy="60" r="50"/><circle class="anillo-valor" cx="60" cy="60" r="50" pathLength="100" style="stroke-dashoffset:${100 - pct}"/></svg></span>
            <div><strong>${sem} de ${SEMANA_TOTAL} actividades</strong><span>Esta semana · ${pct} %</span></div>
          </div>
          <h3 class="hoja-sub">Hoy, lunes · Repaso de Física</h3>
          <ul class="mini-bloques">${filas}</ul>
          <div class="hoja-acciones">
            <button class="btn btn-suave" type="button" data-ir="2" data-enfocar="bloques">Editar plan</button>
            <button class="btn btn-azul" type="button" data-ir="3">Registrar avance</button>
          </div>`;
      }
    },
    materias: {
      titulo: 'Por materia', icono: 'i-barras',
      html: () => `
        <p class="hoja-texto">Avance de la semana. Elige una materia para ver su próxima evaluación.</p>
        <div class="mat-lista" role="group" aria-label="Materias">
          ${MATERIAS.map(m => `
            <button class="mat mat-${m.id}" type="button" data-materia="${m.id}" aria-pressed="${estado.materia === m.id}">
              <strong>${m.nombre}</strong><span class="pct">${m.pct} %</span>
              <span class="t-barra-riel" aria-hidden="true"><span style="--v:${m.pct / 100}"></span></span>
            </button>`).join('')}
        </div>
        <div class="mat-detalle" id="matDetalle" aria-live="polite"></div>`,
      alAbrir: () => pintarMateria()
    },
    agente: {
      titulo: 'Agente Lapso', icono: 'i-chispa',
      html: () => `
        <div class="chat" id="chat"><div class="burbuja agente">Hola, Samuel. ¿Qué quieres saber de tu semana?</div></div>
        <div class="preguntas" role="group" aria-label="Preguntas de ejemplo">
          <button class="pregunta" type="button" data-pregunta="hoy" aria-pressed="false">¿Qué repaso hoy?</button>
          <button class="pregunta" type="button" data-pregunta="prueba" aria-pressed="false">¿Qué entra en la prueba?</button>
        </div>
        <p class="hoja-nota">Respuestas preparadas a partir de la guía · Datos de ejemplo</p>`
    }
  };

  function respuesta(clave) {
    if (clave === 'hoy') {
      const pasos = horario().map(b => `${b.titulo.toLowerCase()} (${rango(b)})`).join(' y ');
      return `Hoy toca la guía de movimiento: tu prueba de Física es mañana a las 9:00 y vale 20 % de la nota. Tienes 35 min: ${pasos}.`;
    }
    return 'Dos temas de la guía: velocidad (v = d / t) y aceleración (a = Δv / Δt).';
  }

  function pintarMateria() {
    const det = $('#matDetalle');
    if (!det) return;
    $$('.mat', hojaCuerpo).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.materia === estado.materia)));
    if (!estado.materia) { det.innerHTML = ''; return; }
    if (estado.materia === 'fisica') {
      det.innerHTML = `<small>Próxima evaluación</small><strong>Prueba de movimiento</strong><span>Martes · 9:00 · 20 % de la nota</span>
        <button class="btn btn-azul btn-chico" type="button" data-vista="agenda">Ver evaluación</button>`;
    } else {
      const m = MATERIAS.find(x => x.id === estado.materia);
      det.innerHTML = `<small>${m.nombre}</small><span>Sin evaluaciones esta semana.</span>`;
    }
  }

  function abrirVista(nombre) {
    const v = VISTAS[nombre];
    if (!v) return;
    hojaTitulo.textContent = v.titulo;
    hojaIcono.innerHTML = `<svg aria-hidden="true"><use href="#${v.icono}"/></svg>`;
    hojaCuerpo.innerHTML = v.html();
    hoja.dataset.abierta = nombre;
    if (!hoja.open) hoja.showModal();
    else hoja.scrollTop = 0;
    if (v.alAbrir) v.alAbrir();
    $('.hoja-cerrar', hoja).focus();
  }

  hoja.addEventListener('click', e => {
    if (e.target === hoja) { hoja.close(); return; }
    if (e.target.closest('[data-cerrar]')) { hoja.close(); return; }
    const mat = e.target.closest('[data-materia]');
    if (mat && mat.classList.contains('mat')) {
      estado.materia = mat.dataset.materia;
      pintarMateria();
      return;
    }
    const preg = e.target.closest('[data-pregunta]');
    if (preg) {
      const chat = $('#chat');
      $$('.pregunta', hojaCuerpo).forEach(b => b.setAttribute('aria-pressed', String(b === preg)));
      const yo = document.createElement('div');
      yo.className = 'burbuja yo';
      yo.textContent = preg.textContent;
      chat.append(yo);
      const resp = document.createElement('div');
      resp.className = 'burbuja agente';
      resp.setAttribute('role', 'status');
      const final = respuesta(preg.dataset.pregunta);
      if (sinMov()) {
        resp.textContent = final;
      } else {
        resp.innerHTML = '<span class="escribiendo" aria-label="Escribiendo"><i></i><i></i><i></i></span>';
        resp.style.padding = '0';
        setTimeout(() => { resp.style.padding = ''; resp.textContent = final; resp.scrollIntoView({ block: 'nearest' }); }, 650);
      }
      chat.append(resp);
      resp.scrollIntoView({ block: 'nearest' });
    }
  });

  // Mantener la vista del plan al día si se abre de nuevo
  hoja.addEventListener('close', () => { delete hoja.dataset.abierta; });

  /* ---------------------------------------------------------
     Navegación general: [data-ir], [data-vista], reinicio
     --------------------------------------------------------- */
  document.addEventListener('click', e => {
    const ir = e.target.closest('[data-ir]');
    if (ir) {
      e.preventDefault();
      const n = +ir.dataset.ir;
      const enDialogo = !!ir.closest('dialog');
      const enHistoria = !!ir.closest('#historia');
      if (enDialogo) hoja.close();
      if (expo !== null && !enHistoria) { mostrarEscena(n); return; }
      if (expo !== null && enHistoria) { expo = n; pintarExpo(); }
      irPaso(n, { desplazar: !enHistoria, destino: ir.dataset.enfocar || null });
      return;
    }
    const vista = e.target.closest('[data-vista]');
    if (vista && vista !== hoja && !vista.classList.contains('tarjeta')) {
      e.preventDefault();
      abrirVista(vista.dataset.vista);
      return;
    }
    if (e.target.closest('[data-reiniciar]')) reiniciar();
  });

  function reiniciar() {
    estado = estadoInicial();
    if (expo !== null && expo > 0) estado.paso = expo;
    if (hoja.open) hoja.close();
    pintarTodo();
    irA(2, { anunciarlo: false });
    avisar('Demo reiniciada');
    anunciar('Demo reiniciada.');
  }

  /* ---------------------------------------------------------
     Modo presentación
     --------------------------------------------------------- */
  const ESCENAS = ['Portada', 'Evaluación', 'Plan', 'Avance'];
  const barraExpo = $('#expo');
  const btnPresentar = $('#btnPresentar');
  let expo = null;
  let pantallaCompletaPropia = false;

  function pintarExpo() {
    if (expo === null) return;
    $('#expoNombre').textContent = `${expo + 1} / ${ESCENAS.length} · ${ESCENAS[expo]}`;
    $$('.expo-puntos i').forEach((p, i) => p.classList.toggle('activo', i === expo));
    $('#expoAnterior').disabled = expo === 0;
    $('#expoSiguiente').disabled = expo === ESCENAS.length - 1;
  }

  function mostrarEscena(i) {
    expo = limitar(i, 0, ESCENAS.length - 1);
    pintarExpo();
    if (hoja.open) hoja.close();
    encuadrar();
    if (expo === 0) {
      desplazarA(0);
    } else {
      const yaAqui = Math.abs(historia.getBoundingClientRect().top) < 40;
      if (yaAqui) irPaso(expo);
      else { irPaso(expo, { desplazar: true }); }
    }
  }

  // Encuadre automático: la historia se escala para caber sobre la barra
  const marco = $('#historiaMarco');
  function encuadrar() {
    if (expo === null || expo === 0) { aplicarEscala(1); return; }
    const barra = barraExpo.getBoundingClientRect();
    const disponible = barra.top - 16 - 14;
    const alto = marco.offsetHeight;
    const ancho = historia.clientWidth;
    aplicarEscala(limitar(disponible / alto, .55, 1), alto, ancho);
  }
  function aplicarEscala(s, alto = 0) {
    escala = s;
    if (s >= .999) {
      escala = 1;
      marco.style.transform = '';
      marco.style.marginBottom = '';
      return;
    }
    marco.style.transform = `scale(${s.toFixed(4)})`;
    marco.style.marginBottom = `${(-(1 - s) * alto).toFixed(1)}px`;
  }
  if ('ResizeObserver' in window) new ResizeObserver(() => encuadrar()).observe(marco);
  addEventListener('resize', () => encuadrar());

  function entrarExpo() {
    expo = 0;
    raiz.classList.add('modo-expo');
    barraExpo.hidden = false;
    $$('.revela').forEach(el => el.classList.add('visible'));
    try {
      if (document.fullscreenEnabled && !document.fullscreenElement && raiz.requestFullscreen) {
        raiz.requestFullscreen({ navigationUI: 'hide' }).then(() => { pantallaCompletaPropia = true; }).catch(() => {});
      }
    } catch (_) { /* sin pantalla completa: se presenta en la ventana */ }
    mostrarEscena(0);
    $('#expoSiguiente').focus({ preventScroll: true });
    anunciar('Modo presentación. Usa las flechas para cambiar de escena y Escape para salir.');
  }

  function salirExpo() {
    if (expo === null) return;
    expo = null;
    raiz.classList.remove('modo-expo');
    barraExpo.hidden = true;
    aplicarEscala(1);
    if (pantallaCompletaPropia && document.fullscreenElement) document.exitFullscreen().catch(() => {});
    pantallaCompletaPropia = false;
    btnPresentar.focus({ preventScroll: true });
    anunciar('Saliste del modo presentación. Tus cambios se mantienen.');
  }

  btnPresentar.addEventListener('click', () => (expo === null ? entrarExpo() : salirExpo()));
  $('#expoAnterior').addEventListener('click', () => mostrarEscena(expo - 1));
  $('#expoSiguiente').addEventListener('click', () => mostrarEscena(expo + 1));
  $('#expoSalir').addEventListener('click', salirExpo);

  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement && pantallaCompletaPropia) {
      pantallaCompletaPropia = false;
      salirExpo();
    } else if (expo !== null) {
      // reencuadrar tras el cambio de tamaño
      setTimeout(() => { if (expo !== null) desplazarA(expo === 0 ? 0 : historia.offsetTop); }, 120);
    }
  });

  document.addEventListener('keydown', e => {
    if (expo === null || hoja.open) return;
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); mostrarEscena(expo + 1); }
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); mostrarEscena(expo - 1); }
    else if (e.key === 'Escape') { e.preventDefault(); salirExpo(); }
  });

  /* ---------------------------------------------------------
     Desplazamiento: nubes y aparición de la sección blanca
     --------------------------------------------------------- */
  const portada = $('#inicio');
  let rafScroll = null;
  addEventListener('scroll', () => {
    if (rafScroll || sinMov()) return;
    rafScroll = requestAnimationFrame(() => {
      rafScroll = null;
      portada.style.setProperty('--sy', Math.min(scrollY, innerHeight).toFixed(0));
    });
  }, { passive: true });

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(entradas => {
      entradas.forEach(en => {
        if (en.isIntersecting) { en.target.classList.add('visible'); io.unobserve(en.target); }
      });
    }, { threshold: .12, rootMargin: '0px 0px -6% 0px' });
    $$('.revela').forEach(el => io.observe(el));
  } else {
    $$('.revela').forEach(el => el.classList.add('visible'));
  }

  /* ---------------------------------------------------------
     Vidrio líquido: refracción (Chromium) y brillo que sigue al puntero
     --------------------------------------------------------- */
  const marcas = navigator.userAgentData && navigator.userAgentData.brands;
  if (marcas && marcas.some(m => /Chromium/.test(m.brand))) raiz.classList.add('vidrio-refracta');

  const vidrios = $$('.vidrio');
  if (matchMedia('(hover: hover)').matches) {
    let rafVidrio = null, px = 0, py = 0;
    addEventListener('pointermove', e => {
      if (sinMov()) return;
      px = e.clientX; py = e.clientY;
      if (rafVidrio) return;
      rafVidrio = requestAnimationFrame(() => {
        rafVidrio = null;
        vidrios.forEach(v => {
          const r = v.getBoundingClientRect();
          if (!r.width || r.bottom < 0 || r.top > innerHeight) return;
          const mx = limitar((px - r.left) / r.width * 100, -25, 125);
          const my = limitar((py - r.top) / r.height * 100, -40, 140);
          const ang = Math.atan2(py - (r.top + r.height / 2), px - (r.left + r.width / 2)) * 180 / Math.PI + 90;
          v.style.setProperty('--mx', `${mx.toFixed(1)}%`);
          v.style.setProperty('--my', `${my.toFixed(1)}%`);
          v.style.setProperty('--ang', `${ang.toFixed(1)}deg`);
        });
      });
    }, { passive: true });
  }

  /* ---------------------------------------------------------
     Inicio
     --------------------------------------------------------- */
  function pintarTodo() {
    pintarGuia();
    pintarBloques();
    pintarTareas();
    pintarEscena();
    pintarIndicadores();
  }
  pintarTodo();
  pintarControles();
  entrada();

  // Acceso para pruebas y para el presentador desde la consola
  window.LAPSO = {
    estado: () => JSON.parse(JSON.stringify(estado)),
    horario: () => horario().map(b => ({ id: b.id, rango: rango(b) })),
    irPaso, irA, abrirVista, reiniciar, entrarExpo, salirExpo, mostrarEscena
  };
})();
