/* =========================================================
   Lapso · Web de presentación para docentes
   Sigue el guion: gancho, problema, prototipo, modelo financiero,
   petición y cierre con Frank. Todo funciona en el navegador
   con datos de ejemplo locales.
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
  const dec = (v, max = 1) => v.toLocaleString('es-VE', { minimumFractionDigits: 0, maximumFractionDigits: max });
  const usd = v => 'USD ' + (Math.round(v * 100) / 100).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

  /* ---------------------------------------------------------
     Datos de ejemplo y estado compartido
     --------------------------------------------------------- */
  const TAREAS = {
    guia: { titulo: 'Repasar la guía', dur: 15 },
    ejercicios: { titulo: 'Resolver ejercicios', dur: 20 }
  };
  const HORA_INICIO = 16 * 60;           // lunes 4:00 p. m.
  const SEMANA_HECHAS = 9;                // actividades ya hechas (las 2 del repaso están pendientes)
  const SEMANA_TOTAL = 12;
  const PASOS = 5;

  // Calificaciones de Física (escala de 1 a 20). La prueba de mañana está pendiente.
  const NOTAS = [
    { nombre: 'Taller de velocidad', peso: 20, nota: 16 },
    { nombre: 'Laboratorio de movimiento', peso: 30, nota: 14 },
    { nombre: 'Exposición', peso: 30, nota: 15 },
    { nombre: 'Prueba de movimiento', peso: 20, nota: null }
  ];
  const ACUMULADO = NOTAS.reduce((s, n) => s + (n.nota == null ? 0 : n.nota * n.peso / 100), 0);
  const PESO_HECHO = NOTAS.reduce((s, n) => s + (n.nota == null ? 0 : n.peso), 0);
  const PESO_PRUEBA = NOTAS.find(n => n.nota == null).peso;

  const SESION_SEG = 20 * 60;

  const estadoInicial = () => ({
    paso: 1,
    guiaAbierta: false,
    orden: ['guia', 'ejercicios'],
    hechas: { guia: false, ejercicios: false },
    materia: null,
    meta: 15,
    quiz: { 1: null, 2: null }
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

  let escala = 1;   // zoom del encuadre en modo presentación (para el arrastre)
  let expo = null;  // índice de la parada actual, o null fuera del modo presentación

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

  // Volver a encuadrar en modo presentación cuando el contenido cambia de alto
  let reencajarT = null;
  function reencajar() {
    if (expo === null) return;
    clearTimeout(reencajarT);
    reencajarT = setTimeout(() => encajar(), 30);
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
      planTotal: `${totalMin()} min`,
      planFin: hhmm(HORA_INICIO + totalMin())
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
    if (completo === caja.hidden) { caja.hidden = !completo; reencajar(); }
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
    reencajar();
  });

  /* ---------------------------------------------------------
     Paso 4: calificaciones y meta
     --------------------------------------------------------- */
  const califLista = $('#califLista');
  const metaNum = $('#metaNum');
  const metaResultado = $('#metaResultado');

  function pintarCalificaciones() {
    califLista.innerHTML = NOTAS.map(n => `
      <li class="calif${n.nota == null ? ' calif-pendiente' : ''}">
        <span class="calif-nombre">${n.nombre}<small>${n.nota == null ? 'Mañana · 9:00' : 'Entregada'}</small></span>
        <span class="calif-peso">${n.peso} %</span>
        <strong class="calif-nota">${n.nota == null ? '?' : n.nota}</strong>
      </li>`).join('');
  }

  function pintarMeta() {
    const meta = estado.meta;
    metaNum.textContent = String(meta);
    $('[data-meta="-1"]').disabled = meta <= 10;
    $('[data-meta="1"]').disabled = meta >= 20;
    const promedio = ACUMULADO / (PESO_HECHO / 100);
    const necesita = Math.round((meta - ACUMULADO) / (PESO_PRUEBA / 100) * 10) / 10;
    const maximo = Math.round((ACUMULADO + 20 * PESO_PRUEBA / 100) * 10) / 10;
    let html;
    if (necesita > 20) {
      html = `<small>Con 20 en la prueba llegarías a ${dec(maximo)}</small><strong>No alcanzable</strong><span>Prueba con una meta más baja</span>`;
      metaResultado.dataset.tipo = 'no';
    } else if (necesita <= 1) {
      html = `<small>Meta de ${meta}</small><strong>Asegurada</strong><span>con cualquier nota en la prueba</span>`;
      metaResultado.dataset.tipo = 'ok';
    } else {
      html = `<small>Necesitas en la prueba</small><strong>${dec(necesita)}</strong><span>de 20 · promedio actual ${dec(promedio)}</span>`;
      metaResultado.dataset.tipo = 'si';
    }
    metaResultado.innerHTML = html;
  }

  $$('[data-meta]').forEach(b => b.addEventListener('click', () => {
    estado.meta = limitar(estado.meta + +b.dataset.meta, 10, 20);
    pintarMeta();
    anunciar(`Meta ${estado.meta}. ${metaResultado.textContent.replace(/\s+/g, ' ').trim()}`);
    if (b.disabled) $(`[data-meta="${-b.dataset.meta}"]`).focus();
  }));

  /* ---------------------------------------------------------
     Paso 5: Focus (sesión y cuestionario)
     --------------------------------------------------------- */
  const btnSesion = $('#btnSesion');
  const sesionTxt = $('#sesionTxt');
  let sesion = { activa: false, restante: SESION_SEG, fin: 0, t: null };

  function pintarSesion() {
    const r = Math.max(0, Math.ceil(sesion.restante));
    btnSesion.setAttribute('aria-pressed', String(sesion.activa));
    btnSesion.classList.toggle('en-sesion', sesion.activa);
    if (sesion.activa) sesionTxt.textContent = `En sesión · ${mmss(r)}`;
    else if (r < SESION_SEG) sesionTxt.textContent = r === 0 ? 'Sesión terminada' : `Reanudar · ${mmss(r)}`;
    else sesionTxt.textContent = `Iniciar sesión · ${mmss(SESION_SEG)}`;
  }
  function pararSesion(reiniciarla) {
    clearInterval(sesion.t);
    sesion.activa = false;
    if (reiniciarla) sesion.restante = SESION_SEG;
    pintarSesion();
  }
  btnSesion.addEventListener('click', () => {
    if (sesion.activa) {
      sesion.restante = (sesion.fin - Date.now()) / 1000;
      pararSesion(false);
      return;
    }
    if (sesion.restante <= 0) sesion.restante = SESION_SEG;
    sesion.activa = true;
    sesion.fin = Date.now() + sesion.restante * 1000;
    sesion.t = setInterval(() => {
      sesion.restante = (sesion.fin - Date.now()) / 1000;
      if (sesion.restante <= 0) { sesion.restante = 0; pararSesion(false); avisar('Sesión de Focus terminada'); return; }
      pintarSesion();
    }, 250);
    pintarSesion();
    anunciar('Sesión de Focus iniciada: 20 minutos.');
  });

  const quiz = $('#quiz');
  const diagnostico = $('#diagnostico');

  function pintarQuiz() {
    $$('.q', quiz).forEach(q => {
      const n = q.dataset.q;
      const elegida = estado.quiz[n];
      $$('.opcion', q).forEach(o => {
        const esta = o.dataset.r === elegida;
        o.classList.toggle('correcta', elegida !== null && o.dataset.r === 'ok');
        o.classList.toggle('incorrecta', esta && o.dataset.r !== 'ok');
        o.setAttribute('aria-pressed', String(esta));
        o.disabled = elegida !== null && !esta && o.dataset.r !== 'ok';
      });
    });
    const r1 = estado.quiz[1], r2 = estado.quiz[2];
    if (r1 === null || r2 === null) { if (!diagnostico.hidden) { diagnostico.hidden = true; reencajar(); } return; }
    const partes = [];
    partes.push(r1 === 'ok' ? '<strong>Recuerdas la fórmula de aceleración.</strong>' : '<strong>Repasa la fórmula:</strong> a = Δv / Δt.');
    if (r2 === 'ok') partes.push('Y calculas bien el cambio de velocidad.');
    else if (r2 === 'final') partes.push('Pero confundes el <strong>cambio de velocidad</strong> con la <strong>velocidad final</strong>: Δv = 30 − 10 = 20 m/s.');
    else partes.push('Δv se obtiene restando: 30 − 10 = 20 m/s.');
    const todo = r1 === 'ok' && r2 === 'ok';
    diagnostico.dataset.tipo = todo ? 'ok' : 'repaso';
    diagnostico.innerHTML = `<p>${partes.join(' ')}</p>` + (todo
      ? '<span class="diag-sig">Sigue con los ejercicios del tema 2.</span>'
      : '<button class="btn btn-azul btn-chico" type="button" data-vista="biblioteca">Volver a la guía · tema 2</button>');
    if (diagnostico.hidden) { diagnostico.hidden = false; reencajar(); }
  }

  quiz.addEventListener('click', e => {
    const o = e.target.closest('.opcion');
    if (!o || o.disabled) return;
    const q = o.closest('.q').dataset.q;
    if (estado.quiz[q] !== null) return;
    estado.quiz[q] = o.dataset.r;
    pintarQuiz();
    anunciar(o.dataset.r === 'ok' ? 'Correcto.' : 'Incorrecto.');
  });

  /* ---------------------------------------------------------
     Escenas de la historia
     --------------------------------------------------------- */
  const app = $('#app');
  const historia = $('#historia');
  const FRASES = {
    1: 'La prueba y su guía, en un mismo lugar.',
    2: 'Ordena los bloques; las horas se ajustan solas.',
    3: 'Marca lo que terminas y mira avanzar tu semana.',
    4: 'Simula qué nota necesitas para tu meta.',
    5: 'Elige el tema, inicia una sesión y ponte a prueba.'
  };

  function pintarEscena() {
    $$('.escena', app).forEach(es => { es.hidden = +es.dataset.escena !== estado.paso; });
    $$('.paso').forEach(p => {
      if (+p.dataset.paso === estado.paso) p.setAttribute('aria-current', 'step');
      else p.removeAttribute('aria-current');
    });
    $('#fraseMovil').textContent = FRASES[estado.paso];
  }

  function enVista(el) {
    const r = el.getBoundingClientRect();
    return r.top < innerHeight * .8 && r.bottom > innerHeight * .2;
  }

  function desplazarA(y) {
    scrollTo({ top: Math.max(0, y), behavior: sinMov() ? 'auto' : 'smooth' });
  }

  function enmarcar(destino) {
    if (esMovil()) {
      const el = destino === 'bloques' || destino === 'app' ? app : historia;
      desplazarA(el.getBoundingClientRect().top + scrollY - (el === app ? 12 : 0));
    } else {
      desplazarA(historia.getBoundingClientRect().top + scrollY - 8);
    }
  }

  function irPaso(n, { desplazar = false, destino = null, quieto = false } = {}) {
    n = limitar(n, 1, PASOS);
    const cambia = n !== estado.paso;
    const focoDentro = app.contains(document.activeElement);
    const aplicar = () => { estado.paso = n; pintarEscena(); };
    const terminar = () => {
      if (focoDentro && (!app.contains(document.activeElement) || document.activeElement.closest('.escena[hidden]'))) {
        $(`.escena[data-escena="${n}"]`, app).focus({ preventScroll: true });
      }
      if (expo !== null || quieto) return;
      if (desplazar) enmarcar(destino);
      else if (esMovil() && app.getBoundingClientRect().top < 0) desplazarA(app.getBoundingClientRect().top + scrollY - 12);
    };

    if (cambia && !desplazar && !sinMov() && document.startViewTransition && enVista(app)) {
      const t = document.startViewTransition(aplicar);
      t.ready.catch(() => {});   // una transición interrumpida por otra no es un error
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

  $$('.paso').forEach(p => p.addEventListener('click', () => {
    const n = +p.dataset.paso;
    if (expo !== null) mostrarParada(PARADAS.findIndex(x => x.paso === n));
    else irPaso(n);
  }));

  /* ---------------------------------------------------------
     Carrusel en arco
     --------------------------------------------------------- */
  const pista = $('#pista');
  const tarjetas = $$('.tarjeta', pista);
  const N = tarjetas.length;
  const NOMBRES = ['Biblioteca', 'Agenda', 'Plan semanal', 'Por materia', 'Frank IA'];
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
     Frank IA: respuesta de ejemplo construida con el plan actual
     --------------------------------------------------------- */
  const ACCION = { ejercicios: 'resolver los ejercicios', guia: 'repasar la guía de movimiento' };
  function respuesta(clave) {
    if (clave === 'prueba') return 'Dos temas de la guía: velocidad (v = d / t) y aceleración (a = Δv / Δt).';
    const [a, b] = horario();
    let t = `Tu prueba de Física es mañana a las 9:00. Empieza por ${ACCION[a.id]} (${rango(a)}) y luego ${ACCION[b.id]} (${rango(b)}).`;
    t += a.id === 'ejercicios'
      ? ' Así practicas primero lo que ayer te costó.'
      : ' Ayer elegiste mal la fórmula en un problema: quizá te convenga empezar por los ejercicios.';
    if (estado.quiz[2] === 'final') t += ' Recuerda: Δv es la velocidad final menos la inicial.';
    return t;
  }

  function conversar(chat, pregunta, final, alTerminar) {
    const yo = document.createElement('div');
    yo.className = 'burbuja yo';
    yo.textContent = pregunta;
    chat.append(yo);
    const resp = document.createElement('div');
    resp.className = 'burbuja agente';
    if (sinMov()) {
      resp.textContent = final;
      chat.append(resp);
      if (alTerminar) alTerminar();
    } else {
      resp.innerHTML = '<span class="escribiendo" aria-label="Escribiendo"><i></i><i></i><i></i></span>';
      resp.style.padding = '0';
      chat.append(resp);
      setTimeout(() => {
        resp.style.padding = '';
        resp.textContent = final;
        if (expo === null) resp.scrollIntoView({ block: 'nearest' });
        if (alTerminar) alTerminar();
      }, 700);
    }
    if (expo === null) resp.scrollIntoView({ block: 'nearest' });
    anunciar(`Frank: ${final}`);
  }

  // Sección de cierre
  const chatFrank = $('#chatFrank');
  const btnFrank = $('#btnFrank');
  btnFrank.addEventListener('click', () => {
    reiniciarFrank();
    btnFrank.disabled = true;
    conversar(chatFrank, '¿Qué repaso hoy?', respuesta('hoy'), () => { btnFrank.disabled = false; btnFrank.textContent = 'Preguntar de nuevo'; reencajar(); });
    reencajar();
  });
  function reiniciarFrank() {
    chatFrank.innerHTML = '<div class="burbuja agente">Hola. Cuéntame qué tienes pendiente y te digo por dónde empezar.</div>';
    btnFrank.disabled = false;
    btnFrank.textContent = '¿Qué repaso hoy?';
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
      <div class="tema"><span class="tema-num">2</span><span><strong>Aceleración</strong><small>Cambio de velocidad en un tiempo: Δv = v final − v inicial.</small></span><code>a = Δv / Δt</code></div>
    </div>`;

  const VISTAS = {
    biblioteca: {
      titulo: 'Guía de movimiento', icono: 'i-libro',
      html: () => `
        <p class="hoja-meta"><span class="chip">Física</span>Publicada por el profesor</p>
        <p class="hoja-texto">Entra en la prueba de mañana. Tiene dos temas:</p>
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
      titulo: 'Frank · IA', icono: 'i-chispa',
      html: () => `
        <div class="chat" id="chat"><div class="burbuja agente">Hola. ¿Qué quieres saber de tu semana?</div></div>
        <div class="preguntas" role="group" aria-label="Preguntas de ejemplo">
          <button class="pregunta" type="button" data-pregunta="hoy" aria-pressed="false">¿Qué repaso hoy?</button>
          <button class="pregunta" type="button" data-pregunta="prueba" aria-pressed="false">¿Qué entra en la prueba?</button>
        </div>
        <p class="hoja-nota">Respuestas de ejemplo preparadas a partir de la guía y de tu plan</p>`
    }
  };

  function pintarMateria() {
    const det = $('#matDetalle');
    if (!det) return;
    $$('.mat', hojaCuerpo).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.materia === estado.materia)));
    if (!estado.materia) { det.innerHTML = ''; return; }
    if (estado.materia === 'fisica') {
      det.innerHTML = `<small>Próxima evaluación</small><strong>Prueba de movimiento</strong><span>Martes · 9:00 · 20 % de la nota</span>
        <span class="mat-botones"><button class="btn btn-azul btn-chico" type="button" data-vista="agenda">Ver evaluación</button><button class="btn btn-suave btn-chico" type="button" data-ir="4">Ver calificaciones</button></span>`;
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
      $$('.pregunta', hojaCuerpo).forEach(b => b.setAttribute('aria-pressed', String(b === preg)));
      conversar($('#chat'), preg.textContent, respuesta(preg.dataset.pregunta));
    }
  });

  hoja.addEventListener('close', () => { delete hoja.dataset.abierta; });

  /* ---------------------------------------------------------
     1 · Gancho: el reloj corre mientras se busca la información
     --------------------------------------------------------- */
  const mesa = $('#mesa');
  const reloj = $('#reloj');
  const relojNum = $('#relojNum');
  const relojTxt = $('#relojTxt');
  const btnBuscar = $('#btnBuscar');
  const btnReunir = $('#btnReunir');
  const piezas = $$('.pieza', mesa);
  const BUSQUEDA_SEG = 5 * 60;
  let gancho = { fase: 0, raf: null };

  function pintarReloj(seg) { relojNum.textContent = mmss(seg); }

  function faseGancho(f, instantaneo = false) {
    cancelAnimationFrame(gancho.raf);
    gancho.fase = f;
    mesa.dataset.fase = String(f);
    if (f === 0) {
      piezas.forEach(p => p.classList.remove('vista'));
      pintarReloj(35 * 60);
      reloj.dataset.estado = 'inicio';
      relojTxt.textContent = 'para estudiar';
      btnBuscar.disabled = false;
      btnReunir.disabled = true;
      btnReunir.textContent = 'Verlo con Lapso';
    } else if (f === 1) {
      btnBuscar.disabled = true;
      btnReunir.disabled = true;
      reloj.dataset.estado = 'buscando';
      relojTxt.textContent = 'buscando…';
      const dur = sinMov() || instantaneo ? 0 : 3200;
      const t0 = performance.now();
      const paso = ahora => {
        const t = dur ? limitar((ahora - t0) / dur, 0, 1) : 1;
        pintarReloj(35 * 60 - Math.round(BUSQUEDA_SEG * t));
        piezas.forEach((p, i) => p.classList.toggle('vista', t >= (i + .6) / piezas.length));
        if (t < 1) { gancho.raf = requestAnimationFrame(paso); return; }
        piezas.forEach(p => p.classList.add('vista'));
        relojTxt.textContent = 'quedan: 5 minutos se fueron buscando';
        btnReunir.disabled = false;
        anunciar('Quedan 30 minutos: cinco se fueron buscando la fecha, los temas y la indicación.');
      };
      gancho.raf = requestAnimationFrame(paso);
    } else {
      piezas.forEach(p => p.classList.add('vista'));
      pintarReloj(35 * 60);
      reloj.dataset.estado = 'lapso';
      relojTxt.textContent = 'para estudiar: todo estaba en Lapso';
      btnBuscar.disabled = true;
      btnReunir.disabled = false;
      btnReunir.textContent = 'Repetir la escena';
      anunciar('Con Lapso, los tres datos están juntos: 35 minutos para estudiar.');
    }
  }
  btnBuscar.addEventListener('click', () => faseGancho(1));
  btnReunir.addEventListener('click', () => {
    if (gancho.fase === 2) { faseGancho(0); btnBuscar.focus(); }
    else faseGancho(2);
  });

  /* ---------------------------------------------------------
     2 · Problema: ficha de observación con cronómetro
     --------------------------------------------------------- */
  const cronoNum = $('#cronoNum');
  const btnCrono = $('#btnCrono');
  const obsResultado = $('#obsResultado');
  let crono = { modo: 'listo', ini: 0, seg: 0, t: null };

  function pintarObs() {
    const n = $$('[data-obs]').filter(c => c.checked).length;
    const tiempo = crono.modo === 'parado' ? `Tiempo: <strong>${mmss(crono.seg)}</strong> · ` : '';
    obsResultado.innerHTML = `${tiempo}Datos correctos: <strong>${n} de 3</strong>`;
  }
  function pintarCrono() {
    cronoNum.textContent = mmss(crono.seg);
    btnCrono.textContent = crono.modo === 'listo' ? 'Iniciar' : crono.modo === 'corriendo' ? 'Detener' : 'Nueva medición';
    btnCrono.classList.toggle('btn-azul', crono.modo === 'corriendo');
    btnCrono.classList.toggle('btn-tinta', crono.modo !== 'corriendo');
    pintarObs();
  }
  function reiniciarCrono() {
    clearInterval(crono.t);
    crono = { modo: 'listo', ini: 0, seg: 0, t: null };
    $$('[data-obs]').forEach(c => { c.checked = false; });
    pintarCrono();
  }
  btnCrono.addEventListener('click', () => {
    if (crono.modo === 'listo') {
      crono.modo = 'corriendo';
      crono.ini = Date.now();
      crono.t = setInterval(() => { crono.seg = (Date.now() - crono.ini) / 1000; cronoNum.textContent = mmss(crono.seg); }, 250);
      anunciar('Cronómetro iniciado.');
    } else if (crono.modo === 'corriendo') {
      clearInterval(crono.t);
      crono.seg = (Date.now() - crono.ini) / 1000;
      crono.modo = 'parado';
      anunciar(`Tiempo: ${mmss(crono.seg)}.`);
    } else {
      reiniciarCrono();
      return;
    }
    pintarCrono();
  });
  $$('[data-obs]').forEach(c => c.addEventListener('change', pintarObs));

  /* ---------------------------------------------------------
     4 · Modelo financiero: simulador de punto de equilibrio
     --------------------------------------------------------- */
  const PRECIO = 5.99, FIJO = 75, VARIABLE = .75, NMAX = 120, N_INICIAL = 10;
  const ingresos = n => Math.round(PRECIO * n * 100) / 100;
  const costos = n => Math.round((FIJO + VARIABLE * n) * 100) / 100;
  const CRUCE = FIJO / (PRECIO - VARIABLE);   // ≈ 14,3
  let simN = N_INICIAL;

  const simRango = $('#simRango');
  const simGrafico = $('#simGrafico');
  const G = { x0: 64, x1: 556, y0: 226, y1: 18, ymax: 720 };
  const gx = n => G.x0 + (G.x1 - G.x0) * n / NMAX;
  const gy = v => G.y0 - (G.y0 - G.y1) * v / G.ymax;

  function dibujarGrafico() {
    const ns = 'http://www.w3.org/2000/svg';
    let s = '';
    for (let v = 0; v <= 600; v += 200) {
      s += `<line class="g-rejilla" x1="${G.x0}" x2="${G.x1}" y1="${gy(v)}" y2="${gy(v)}"/>`;
      s += `<text class="g-eje" x="${G.x0 - 10}" y="${gy(v) + 5}" text-anchor="end">${v === 0 ? '0' : v}</text>`;
    }
    for (let n = 0; n <= NMAX; n += 20) {
      s += `<text class="g-eje" x="${gx(n)}" y="${G.y0 + 26}" text-anchor="middle">${n}</text>`;
    }
    s += `<text class="g-eje g-eje-titulo" x="${G.x0 - 10}" y="${G.y1 - 2}" text-anchor="end">USD</text>`;
    s += `<text class="g-eje g-eje-titulo" x="${G.x1}" y="${G.y0 + 46}" text-anchor="end">suscriptores</text>`;
    s += `<line class="g-base" x1="${G.x0}" x2="${G.x1}" y1="${G.y0}" y2="${G.y0}"/>`;
    s += `<line class="g-linea g-costos" x1="${gx(0)}" y1="${gy(costos(0))}" x2="${gx(NMAX)}" y2="${gy(costos(NMAX))}"/>`;
    s += `<line class="g-linea g-ingresos" x1="${gx(0)}" y1="${gy(0)}" x2="${gx(NMAX)}" y2="${gy(ingresos(NMAX))}"/>`;
    s += `<text class="g-etiqueta" x="${gx(88) - 8}" y="${gy(ingresos(88)) - 14}" text-anchor="end">Ingresos</text>`;
    s += `<text class="g-etiqueta" x="${gx(NMAX) - 6}" y="${gy(costos(NMAX)) - 12}" text-anchor="end">Costos</text>`;
    const cy = gy(FIJO + VARIABLE * CRUCE), ty = gy(470);
    s += `<g class="g-cruce"><line x1="${gx(CRUCE)}" x2="${gx(CRUCE)}" y1="${cy - 8}" y2="${ty + 8}"/><circle cx="${gx(CRUCE)}" cy="${cy}" r="5"/><text x="${gx(CRUCE) - 4}" y="${ty}">Equilibrio: entre 14 y 15</text></g>`;
    s += `<g class="g-cursor" id="gCursor"><line id="gCursorLinea" y1="${G.y1}" y2="${G.y0}"/><circle class="g-punto-cos" id="gPuntoCos" r="6"/><circle class="g-punto-ing" id="gPuntoIng" r="6"/></g>`;
    s += `<rect class="g-zona" x="${G.x0}" y="${G.y1}" width="${G.x1 - G.x0}" height="${G.y0 - G.y1}"/>`;
    simGrafico.innerHTML = s;
    void ns;
  }

  function pintarSim() {
    const n = simN;
    const ing = ingresos(n), cos = costos(n), neto = Math.round((ing - cos) * 100) / 100;
    $('#simN').textContent = String(n);
    simRango.value = String(n);
    simRango.style.setProperty('--p', `${n / NMAX * 100}%`);
    simRango.setAttribute('aria-valuetext', `${n} suscriptores`);
    $('#simIng').textContent = usd(ing);
    $('#simCos').textContent = usd(cos);
    const caja = $('#simNetoCaja');
    caja.dataset.signo = neto >= 0 ? 'mas' : 'menos';
    $('#simNetoTxt').textContent = neto >= 0 ? 'Excedente operativo' : 'Faltan para cubrir costos';
    $('#simNeto').textContent = neto >= 0 ? `+ ${usd(neto)}` : usd(-neto);
    $$('[data-sim]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.sim === n)));
    const x = gx(n);
    $('#gCursorLinea').setAttribute('x1', x);
    $('#gCursorLinea').setAttribute('x2', x);
    $('#gPuntoIng').setAttribute('cx', x); $('#gPuntoIng').setAttribute('cy', gy(ing));
    $('#gPuntoCos').setAttribute('cx', x); $('#gPuntoCos').setAttribute('cy', gy(cos));
  }
  function fijarSim(n, anunciarlo = true) {
    simN = limitar(Math.round(n), 0, NMAX);
    pintarSim();
    if (anunciarlo) anunciar(`${simN} suscriptores: ingresos ${usd(ingresos(simN))}, costos ${usd(costos(simN))}. ${$('#simNetoTxt').textContent}: ${$('#simNeto').textContent}.`);
  }
  simRango.addEventListener('input', () => fijarSim(+simRango.value, false));
  simRango.addEventListener('change', () => fijarSim(+simRango.value));
  $$('[data-sim]').forEach(b => b.addEventListener('click', () => fijarSim(+b.dataset.sim)));

  // Arrastrar sobre el gráfico también mueve el cursor
  let simArr = null;
  function nDesdePuntero(e) {
    const r = simGrafico.getBoundingClientRect();
    const vx = (e.clientX - r.left) / r.width * 600;
    return (vx - G.x0) / (G.x1 - G.x0) * NMAX;
  }
  simGrafico.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    simArr = e.pointerId;
    try { simGrafico.setPointerCapture(e.pointerId); } catch (_) { /* sin captura */ }
    fijarSim(nDesdePuntero(e), false);
  });
  simGrafico.addEventListener('pointermove', e => { if (simArr === e.pointerId) fijarSim(nDesdePuntero(e), false); });
  const soltarSim = e => { if (simArr === e.pointerId) { simArr = null; fijarSim(simN); } };
  simGrafico.addEventListener('pointerup', soltarSim);
  simGrafico.addEventListener('pointercancel', soltarSim);

  /* ---------------------------------------------------------
     Navegación general: [data-ir], [data-vista], anclas, reinicio
     --------------------------------------------------------- */
  document.addEventListener('click', e => {
    const ir = e.target.closest('[data-ir]');
    if (ir) {
      e.preventDefault();
      const n = +ir.dataset.ir;
      const enDialogo = !!ir.closest('dialog');
      const enHistoria = !!ir.closest('#historia');
      if (enDialogo) hoja.close();
      if (expo !== null) { mostrarParada(PARADAS.findIndex(p => p.paso === n)); return; }
      irPaso(n, { desplazar: !enHistoria, destino: ir.dataset.enfocar || null });
      return;
    }
    const vista = e.target.closest('[data-vista]');
    if (vista && vista !== hoja && !vista.classList.contains('tarjeta')) {
      e.preventDefault();
      abrirVista(vista.dataset.vista);
      return;
    }
    if (e.target.closest('[data-reiniciar]')) { reiniciar(); return; }
    const ancla = e.target.closest('a[href^="#"]');
    if (ancla && expo !== null) {
      const id = ancla.getAttribute('href').slice(1);
      const i = PARADAS.findIndex(p => p.sec === id);
      if (i >= 0) { e.preventDefault(); mostrarParada(i); }
    }
  });

  function reiniciar() {
    estado = estadoInicial();
    if (expo !== null && PARADAS[expo].paso) estado.paso = PARADAS[expo].paso;
    if (hoja.open) hoja.close();
    pararSesion(true);
    reiniciarCrono();
    faseGancho(0);
    reiniciarFrank();
    fijarSim(N_INICIAL, false);
    pintarTodo();
    irA(2, { anunciarlo: false });
    reencajar();
    avisar('Demo reiniciada');
    anunciar('Demo reiniciada.');
  }

  /* ---------------------------------------------------------
     Modo presentación: una parada por momento del guion
     --------------------------------------------------------- */
  const PARADAS = [
    { sec: 'inicio', nombre: 'Lapso', quien: 'Equipo Lapso', t: 'Antes de empezar',
      notas: ['Cada parada se anima sola al llegar, de principio a fin. → la completa o avanza; ← vuelve.', 'R repite la animación · A la apaga · N guion · Esc sale.'] },
    { sec: 'gancho', nombre: 'Gancho', quien: 'José González', t: '0:00–1:00',
      notas: ['Mira al público y deja una pausa después de la pregunta.', 'Solo: el reloj baja a 30:00 mientras aparecen las pistas.', 'Luego, solo, lo reúne todo en Lapso: de esa escena nace Lapso.'] },
    { sec: 'problema', parte: '1', nombre: 'El problema', quien: 'Alana', t: '1:00–2:00',
      notas: ['Señala la fecha y la guía: ninguna dice qué hacer hoy.', 'Con otra entrega, se deja para el final lo que más cuesta.', 'Lo conocemos; falta averiguar cuánto ocurre y cuánto tiempo se pierde.'] },
    { sec: 'problema', parte: '2', nombre: 'Lo que vamos a medir', quien: 'José González', t: '2:00–2:30',
      notas: ['Solo: corre el cronómetro y se marcan fecha y rato; los temas quedan mal.', 'Medimos el tiempo y si los tres datos quedaron correctos.', 'Rápido pero con el tema equivocado: el problema sigue ahí.'] },
    { sec: 'historia', paso: 1, nombre: 'Demo · La evaluación', quien: 'Clover', t: '2:30',
      notas: ['Mañana a las 9:00, vale 20 %.', 'Solo: se abre la guía con velocidad y aceleración.'] },
    { sec: 'historia', paso: 2, nombre: 'Demo · El plan', quien: 'Clover',
      notas: ['De 4:00 a 4:35: 15 min de fórmulas y 20 de práctica.', 'Ayer expliqué las fórmulas, pero elegí mal en un problema.', 'Solo: «Resolver ejercicios» sube; la guía pasa a las 4:20 y sigo terminando a las 4:35.'] },
    { sec: 'historia', paso: 3, nombre: 'Demo · El avance', quien: 'Tú',
      notas: ['Solo: se marca «Resolver ejercicios»; la semana pasa de 9 a 10 de 12.', 'Esa cifra cuenta tareas terminadas.'] },
    { sec: 'historia', paso: 4, nombre: 'Demo · Calificaciones', quien: 'Tú',
      notas: ['Para saber cómo voy en Física, consulto mis notas.', 'Solo: la meta sube de 13 a 15 y aparece la nota necesaria: 15,5.', 'Semana ocupada no es lo mismo que semana en la que mejoré.'] },
    { sec: 'historia', paso: 5, nombre: 'Demo · Focus', quien: 'Tú', t: 'hasta 5:00',
      notas: ['Materia y tema; los materiales están a mano.', 'Solo: inicia la sesión y responde a = Δv / Δt y luego 30 m/s.', 'Recuerdo la fórmula, pero confundo Δv con la velocidad final.'] },
    { sec: 'modelo', parte: '1', nombre: 'Modelo financiero', quien: 'José González → Alana', t: '5:00–6:00',
      notas: ['José. Solo: 14 (faltan USD 1,64) y luego 15 (quedan USD 3,60).', 'Alana. Luego, solo, el simulador llega a 100: 599 − 150 = 449.', 'Antes de salarios, impuestos e inversión inicial.'] },
    { sec: 'modelo', parte: '2', nombre: 'Lo que mediría el piloto', quien: 'Alana', t: '6:00–7:00',
      notas: ['Costo real: registrar el consumo de cada cuenta.', 'Precio: preguntar por separado a los representantes.', 'Probar por curiosidad no es lo mismo que volver para otra materia.'] },
    { sec: 'piloto', nombre: 'Nuestra petición', quien: 'José González', t: '7:00–7:30',
      notas: ['Autorizar un piloto con dos a cinco estudiantes.', 'Elegir juntos una evaluación; compararemos tiempo y exactitud.', 'Hoy: registros manuales. Conexión con Quanta: pendiente.'] },
    { sec: 'frank', nombre: 'Cierre con Frank', quien: 'Susana → Tú', t: '7:30–8:00',
      notas: ['Susana lee la escena en inglés.', 'Luego, solo, pregunta a Frank «¿Qué repaso hoy?» y aparece su respuesta.', 'Cierra: «Con su apoyo… Gracias.»'] }
  ];

  const barraExpo = $('#expo');
  const btnPresentar = $('#btnPresentar');
  const panelNotas = $('#notas');
  const btnNotas = $('#expoNotas');
  const secciones = $$('main > section');
  let pantallaCompletaPropia = false;
  let notasVisibles = false;
  let ultimoAlto = 0;

  function pintarBarra() {
    const p = PARADAS[expo];
    $('#expoContador').textContent = `${expo + 1} de ${PARADAS.length}`;
    $('#expoNombre').textContent = p.nombre;
    $('#expoAnterior').disabled = expo === 0;
    $('#expoSiguiente').disabled = false;
    $('#notasQuien').textContent = p.quien;
    $('#notasTiempo').textContent = p.t || '';
    $('#notasGuion').innerHTML = p.notas.map(n => `<li>${n}</li>`).join('');
  }

  function pintarNotas() {
    panelNotas.hidden = !(expo !== null && notasVisibles);
    btnNotas.setAttribute('aria-pressed', String(notasVisibles));
  }

  function mostrarParada(i) {
    if (i < 0) return;
    const previa = expo === null ? null : PARADAS[expo];
    const dir = expo === null ? 1 : Math.sign(i - expo) || 1;
    expo = limitar(i, 0, PARADAS.length - 1);
    const p = PARADAS[expo];
    if (hoja.open) hoja.close();
    raiz.classList.toggle('en-portada', p.sec === 'inicio');
    secciones.forEach(s => s.classList.toggle('en-escena', s.id === p.sec));
    $$('[data-parte]').forEach(el => {
      el.classList.toggle('fuera', !!p.parte && el.closest('section').id === p.sec && el.dataset.parte !== p.parte);
    });
    const otraVista = !previa || previa.sec !== p.sec || previa.parte !== p.parte;
    if (p.paso && p.paso !== estado.paso) irPaso(p.paso);
    if (otraVista) {
      scrollTo({ top: 0, behavior: 'instant' });
      const sec = $(`#${p.sec}`);
      if (!sinMov() && previa) {
        sec.style.setProperty('--dir', dir);
        sec.classList.remove('escena-entra'); void sec.offsetWidth; sec.classList.add('escena-entra');
      }
    }
    pintarBarra();
    encajar();
    iniciarParada();
    anunciar(`${expo + 1} de ${PARADAS.length}: ${p.nombre}.`);
  }

  // Encuadre: la sección activa se amplía o reduce (zoom) para caber sobre la barra
  function medirAlto(enc, sec) {
    if (sec.id !== 'historia') return enc.getBoundingClientRect().height;
    // el prototipo toma el alto de su paso más largo, para no saltar entre pasos
    const escenas = $$('.escena', app);
    const visibles = escenas.map(es => es.hidden);
    let max = 0;
    escenas.forEach((es, i) => {
      escenas.forEach((o, j) => { o.hidden = j !== i; });
      max = Math.max(max, enc.getBoundingClientRect().height);
    });
    escenas.forEach((es, i) => { es.hidden = visibles[i]; });
    return max;
  }

  function encajar() {
    $$('.encaje').forEach(e => { if (expo === null || !e.closest('.en-escena')) e.style.zoom = ''; });
    escala = 1;
    if (expo === null) return;
    const sec = $(`#${PARADAS[expo].sec}`);
    const enc = $('.encaje', sec);
    if (!enc) return;
    const cs = getComputedStyle(sec);
    const disponible = barraExpo.getBoundingClientRect().top - parseFloat(cs.paddingTop) - 22;
    const zMax = innerWidth <= 640 ? 1 : 1.5;
    let z = 1;
    enc.style.zoom = '1';
    for (let k = 0; k < 5; k++) {
      const alto = medirAlto(enc, sec);
      const objetivo = limitar(z * disponible / alto, .5, zMax);
      if (Math.abs(objetivo - z) < .008) break;
      z = objetivo;
      enc.style.zoom = String(z);
    }
    // seguridad: si aún no cabe, reducir hasta que quepa
    for (let k = 0; k < 6; k++) {
      const alto = medirAlto(enc, sec);
      if (alto <= disponible + 1 || z <= .5) break;
      z = Math.max(.5, z * disponible / alto * .985);
      enc.style.zoom = String(z);
    }
    if (innerWidth <= 640 && z < 1) { z = 1; enc.style.zoom = ''; }   // en el teléfono se desplaza
    escala = z;
    ultimoAlto = enc.getBoundingClientRect().height / z;
  }
  if ('ResizeObserver' in window) {
    const ro = new ResizeObserver(entradas => {
      if (expo === null) return;
      entradas.forEach(en => {
        const enc = en.target;
        if (!enc.closest('.en-escena')) return;
        const z = parseFloat(enc.style.zoom) || 1;
        const natural = enc.getBoundingClientRect().height / z;
        if (Math.abs(natural - ultimoAlto) > 8) reencajar();
      });
    });
    $$('.encaje').forEach(e => ro.observe(e));
  }
  addEventListener('resize', reencajar);

  function entrarExpo(inicio = 0) {
    escenario = null;
    raiz.classList.add('modo-expo');
    barraExpo.hidden = false;
    $$('.revela').forEach(el => el.classList.add('visible'));
    try {
      if (document.fullscreenEnabled && !document.fullscreenElement && raiz.requestFullscreen) {
        raiz.requestFullscreen({ navigationUI: 'hide' }).then(() => { pantallaCompletaPropia = true; }).catch(() => {});
      }
    } catch (_) { /* sin pantalla completa: se presenta en la ventana */ }
    expo = null;
    mostrarParada(inicio);
    pintarNotas();
    $('#expoSiguiente').focus({ preventScroll: true });
    anunciar('Modo presentación. Usa las flechas para avanzar, N para el guion y Escape para salir.');
  }

  function salirExpo() {
    if (expo === null) return;
    const sec = PARADAS[expo].sec;
    detenerAnimacion();
    mostrarOcultos();
    expo = null;
    pintarGolpes();
    escenario = null;
    programarRevision(1200);
    raiz.classList.remove('modo-expo', 'en-portada');
    barraExpo.hidden = true;
    secciones.forEach(s => s.classList.remove('en-escena', 'escena-entra'));
    $$('[data-parte]').forEach(el => el.classList.remove('fuera'));
    pintarNotas();
    encajar();
    if (pantallaCompletaPropia && document.fullscreenElement) document.exitFullscreen().catch(() => {});
    pantallaCompletaPropia = false;
    const destino = $(`#${sec}`);
    scrollTo({ top: sec === 'inicio' ? 0 : destino.offsetTop, behavior: 'instant' });
    btnPresentar.focus({ preventScroll: true });
    anunciar('Saliste del modo presentación. Tus cambios se mantienen.');
  }

  function alternarNotas() {
    notasVisibles = !notasVisibles;
    pintarNotas();
  }


  /* ---------------------------------------------------------
     Animación automática de cada parada (motion graphics)
     Al llegar a una parada, un cursor animado hace solo lo que
     antes hacía el presentador. → durante una animación la
     completa al instante; si quedan «tiempos» (golpes), → lanza
     el siguiente antes de pasar de parada. Si el presentador toca
     la pantalla, la animación se detiene y le deja el control.
     --------------------------------------------------------- */
  const ABORTO = Symbol('aborto');
  const curva = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

  const cursorF = document.createElement('div');
  cursorF.className = 'cursor-fantasma';
  cursorF.setAttribute('aria-hidden', 'true');
  cursorF.innerHTML = '<span class="cursor-onda"></span><svg viewBox="0 0 28 32"><path d="M4 2.5v22.2l5.9-5.6 3.9 9 4.1-1.8-3.9-8.8h8.3z"/></svg>';
  document.body.append(cursorF);
  let cur = { x: innerWidth * .62, y: innerHeight * .78 };
  let ocultarCursorT = null;

  let autoActivo = true;
  let ctl = null;                     // control de la animación en curso
  let mo = { parada: null, golpe: 0, corriendo: false, cola: [], t: 0 };
  let ancla = null;                   // elemento al que apunta el cursor
  const PAUSA_GOLPE = 2200, PAUSA_ESCENA = 1800;

  function colocar(x, y) { cur = { x, y }; cursorF.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; }
  function mostrarCursor() {
    clearTimeout(ocultarCursorT);
    if (!cursorF.classList.contains('visible')) { colocar(cur.x, cur.y); cursorF.classList.add('visible'); }
  }
  function ocultarCursor(demora = 0) {
    clearTimeout(ocultarCursorT);
    ocultarCursorT = setTimeout(() => cursorF.classList.remove('visible', 'presionado'), demora);
  }

  function vigente(c) { if (c.abortado) throw ABORTO; }

  function esperar(c, ms) {
    return new Promise((res, rej) => {
      if (c.abortado) return rej(ABORTO);
      if (c.rapido || ms <= 0) return res();
      const fin = abortar => { clearTimeout(t); c.pendientes.delete(fin); if (abortar) rej(ABORTO); else res(); };
      const t = setTimeout(() => fin(false), sinMov() ? Math.min(ms, 200) : ms);
      c.pendientes.add(fin);
    });
  }

  // Interpolación con requestAnimationFrame que se puede completar o cancelar
  function interpolar(c, dur, fn) {
    return new Promise((res, rej) => {
      if (c.abortado) return rej(ABORTO);
      if (c.rapido || sinMov() || dur <= 0) { fn(1); return res(); }
      const t0 = performance.now();
      let raf = 0;
      const a = {
        finish() { cancelAnimationFrame(raf); c.anims.delete(a); fn(1); res(); },
        cancel() { cancelAnimationFrame(raf); c.anims.delete(a); rej(ABORTO); }
      };
      c.anims.add(a);
      const paso = ahora => {
        const t = Math.min(1, (ahora - t0) / dur);
        fn(curva(t));
        if (t < 1) raf = requestAnimationFrame(paso);
        else { c.anims.delete(a); res(); }
      };
      raf = requestAnimationFrame(paso);
    });
  }

  function puntoDe(el, fx = .5, fy = .5) {
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width * fx, y: r.top + r.height * fy };
  }

  async function llevarCursor(c, el, fx, fy) {
    vigente(c);
    const r = el.getBoundingClientRect();
    const barra = $('#expo').getBoundingClientRect().top || innerHeight;
    if (expo !== null && (r.top < 8 || r.bottom > barra - 8)) {
      // En pantallas pequeñas la parada se desplaza: llevar la vista al elemento
      const y0 = scrollY, y1 = limitar(scrollY + r.top + r.height / 2 - barra / 2, 0, document.documentElement.scrollHeight - innerHeight);
      await interpolar(c, 450, t => scrollTo(0, y0 + (y1 - y0) * t));
    }
    mostrarCursor();
    ancla = null;
    const { x, y } = puntoDe(el, fx, fy);
    const x0 = cur.x, y0 = cur.y;
    const dur = limitar(Math.hypot(x - x0, y - y0) * .9, 380, 950);
    await interpolar(c, dur, t => { const q = puntoDe(el, fx, fy); colocar(x0 + (q.x - x0) * t, y0 + (q.y - y0) * t); });
    ancla = { el, fx, fy };
  }

  function pulsar() {
    cursorF.classList.remove('pulsa'); void cursorF.offsetWidth; cursorF.classList.add('pulsa');
  }

  async function clic(c, el, { fx, fy, antes = 160, despues = 380 } = {}) {
    if (!el) return;
    await llevarCursor(c, el, fx, fy);
    await esperar(c, antes);
    cursorF.classList.add('presionado');
    pulsar();
    await esperar(c, 90);
    cursorF.classList.remove('presionado');
    vigente(c);
    el.click();
    await esperar(c, despues);
  }

  function destacar(el) {
    if (!el) return;
    el.classList.remove('mo-destaque'); void el.offsetWidth; el.classList.add('mo-destaque');
  }

  // Aparición escalonada de bloques de una parada
  const ocultos = new Set();
  function ocultarPiezas(selector) {
    if (!autoActivo) return;
    $$(selector).forEach(el => { el.classList.remove('mo-revela'); el.classList.add('mo-oculto'); ocultos.add(el); });
  }
  function revelar(el) {
    el.classList.remove('mo-oculto');
    el.classList.remove('mo-revela'); void el.offsetWidth; el.classList.add('mo-revela');
    ocultos.delete(el);
  }
  async function revelarEnOrden(c, selector, pausa = 420) {
    for (const el of $$(selector)) {
      if (!el.classList.contains('mo-oculto')) continue;
      revelar(el);
      await esperar(c, pausa);
    }
  }
  function mostrarOcultos() {
    ocultos.forEach(el => el.classList.remove('mo-oculto'));
    ocultos.clear();
  }

  function asegurarEjerciciosPrimero() {
    if (estado.orden[0] !== 'ejercicios') { estado.orden = ['ejercicios', 'guia']; pintarBloques(); pintarTareas(); pintarIndicadores(); }
  }

  // Arrastre animado de «Resolver ejercicios» por encima de la guía
  async function arrastrarEjercicios(c) {
    if (estado.orden[0] === 'ejercicios') return;
    const li = $('.bloque[data-id="ejercicios"]', listaBloques);
    const otro = $('.bloque[data-id="guia"]', listaBloques);
    const agarre = $('.agarre', li);
    await llevarCursor(c, agarre);
    await esperar(c, 180);
    cursorF.classList.add('presionado');
    pulsar();
    li.classList.add('arrastrando');
    li.style.transition = 'none';
    await esperar(c, 220);
    const d = otro.getBoundingClientRect().top - li.getBoundingClientRect().top;   // en píxeles de pantalla
    const x0 = cur.x, y0 = cur.y;
    try {
      await interpolar(c, 1000, t => {
        li.style.transform = `translateY(${(d * t / escala).toFixed(2)}px)`;
        colocar(x0, y0 + d * t);
      });
    } catch (e) {
      li.style.transform = ''; li.style.transition = ''; li.classList.remove('arrastrando');
      cursorF.classList.remove('presionado');
      throw e;
    }
    const antes = posiciones();
    estado.orden = ['ejercicios', 'guia'];
    li.style.transform = '';
    li.style.transition = '';
    pintarBloques();
    flip(antes, li);
    li.classList.remove('arrastrando');
    cursorF.classList.remove('presionado');
    despuesDeReordenar();
    await esperar(c, 500);
  }

  // Deslizador del simulador animado hasta un valor
  async function deslizarSim(c, hasta, dur = 1500) {
    await llevarCursor(c, simRango, simN / NMAX, .5);
    await esperar(c, 150);
    cursorF.classList.add('presionado');
    const desde = simN;
    const r = simRango.getBoundingClientRect();
    try {
      await interpolar(c, dur, t => {
        const n = Math.round(desde + (hasta - desde) * t);
        if (n !== simN) fijarSim(n, false);
        colocar(r.left + 14 + (r.width - 28) * (desde + (hasta - desde) * t) / NMAX, r.top + r.height / 2);
      });
    } finally { cursorF.classList.remove('presionado'); }
    fijarSim(hasta);
  }

  /* Coreografía de cada parada, en el mismo orden que PARADAS.
     preparar: deja la parada como al empezar (se repite cada vez que se llega).
     golpes: animaciones; la primera arranca sola, las demás con →. */
  const COREOGRAFIA = [
    { // 1 · Portada: el carrusel se pasea por las funciones
      golpes: [async c => {
        await esperar(c, 1300);
        for (const i of [3, 4, 1, 0]) { irA(i, { anunciarlo: false }); await esperar(c, 1050); }
        irA(2, { anunciarlo: false });
      }],
      completar: () => irA(2, { anunciarlo: false })
    },
    { // 2 · Gancho
      preparar: () => faseGancho(0),
      golpes: [
        async c => {
          await esperar(c, 1100);
          await clic(c, btnBuscar);
          await esperar(c, 3500);
          if (gancho.fase === 1 && btnReunir.disabled) faseGancho(1, true);
        },
        async c => { await clic(c, btnReunir, { despues: 600 }); destacar(reloj); }
      ]
    },
    { // 3 · El problema
      preparar: () => ocultarPiezas('#problema [data-parte="1"] .tres-col, #problema [data-parte="1"] .seccion-frase'),
      golpes: [async c => {
        await esperar(c, 700);
        await revelarEnOrden(c, '#problema [data-parte="1"] .tres-col', 650);
        destacar($('#problema .tres-vacia'));
        await esperar(c, 900);
        await revelarEnOrden(c, '#problema [data-parte="1"] .seccion-frase');
      }]
    },
    { // 4 · Lo que vamos a medir
      preparar: () => reiniciarCrono(),
      golpes: [async c => {
        await esperar(c, 900);
        await clic(c, btnCrono);
        await esperar(c, 500);
        await clic(c, $('[data-obs="fecha"]'));
        await esperar(c, 700);
        await clic(c, $('[data-obs="rato"]'));
        await esperar(c, 900);
        await clic(c, btnCrono, { despues: 500 });
        await llevarCursor(c, $('.obs-nota'), .3, .5);
        destacar(obsResultado);
      }]
    },
    { // 5 · Demo: la evaluación
      preparar: () => { estado.guiaAbierta = false; pintarGuia(); },
      golpes: [async c => {
        await esperar(c, 900);
        await llevarCursor(c, $('.escena[data-escena="1"] .chip-peso'));
        destacar($('.escena[data-escena="1"] .chip-peso'));
        await esperar(c, 700);
        await clic(c, btnGuia, { fx: .9, despues: 500 });
        await llevarCursor(c, $('#guiaTemas .tema:last-child code'));
      }],
      completar: () => { estado.guiaAbierta = true; pintarGuia(); reencajar(); }
    },
    { // 6 · Demo: el plan
      preparar: () => {
        estado.orden = ['guia', 'ejercicios'];
        estado.hechas = { guia: false, ejercicios: false };
        pintarBloques(); pintarTareas(); pintarIndicadores();
      },
      golpes: [async c => {
        await esperar(c, 900);
        await llevarCursor(c, $('.ayer-item.error'), .2, .5);
        destacar($('.ayer-item.error'));
        await esperar(c, 1100);
        await arrastrarEjercicios(c);
        await llevarCursor(c, $('.bloque[data-id="guia"] .bloque-hora'), .8, .5);
      }],
      completar: () => { if (estado.orden[0] !== 'ejercicios') { asegurarEjerciciosPrimero(); destellar(); } }
    },
    { // 7 · Demo: el avance
      preparar: () => {
        asegurarEjerciciosPrimero();
        estado.hechas = { guia: false, ejercicios: false };
        pintarTareas(); pintarIndicadores();
      },
      golpes: [async c => {
        await esperar(c, 900);
        await clic(c, $('#tareas [data-tarea="ejercicios"]'), { despues: 700 });
        await llevarCursor(c, $('.resumen-semana .resumen-valor'), .6, .5);
        destacar($('.resumen-semana'));
      }],
      completar: () => { estado.hechas.ejercicios = true; pintarTareas(); pintarIndicadores(); }
    },
    { // 8 · Demo: calificaciones
      preparar: () => { estado.meta = 13; pintarMeta(); },
      golpes: [async c => {
        await esperar(c, 900);
        await llevarCursor(c, $('.calif-pendiente .calif-nota'));
        destacar($('.calif-pendiente'));
        await esperar(c, 800);
        await clic(c, $('[data-meta="1"]'), { despues: 650 });
        await clic(c, $('[data-meta="1"]'), { despues: 600 });
        await llevarCursor(c, $('#metaResultado strong'), .5, .5);
        destacar(metaResultado);
      }],
      completar: () => { estado.meta = 15; pintarMeta(); }
    },
    { // 9 · Demo: Focus
      preparar: () => { estado.quiz = { 1: null, 2: null }; pararSesion(true); pintarQuiz(); },
      golpes: [async c => {
        await esperar(c, 900);
        await clic(c, btnSesion, { despues: 700 });
        await clic(c, $('.q[data-q="1"] [data-r="ok"]'), { despues: 800 });
        await clic(c, $('.q[data-q="2"] [data-r="final"]'), { despues: 700 });
        await llevarCursor(c, diagnostico, .3, .4);
        destacar(diagnostico);
      }],
      completar: () => {
        if (!sesion.activa && sesion.restante === SESION_SEG) btnSesion.click();
        estado.quiz = { 1: 'ok', 2: 'final' }; pintarQuiz();
      }
    },
    { // 10 · Modelo financiero
      preparar: () => fijarSim(N_INICIAL, false),
      golpes: [
        async c => {
          await esperar(c, 1000);
          await clic(c, $('[data-sim="14"]'), { despues: 1500 });
          await llevarCursor(c, $('#simNeto'), .4, .5);
          await esperar(c, 900);
          await clic(c, $('[data-sim="15"]'), { despues: 600 });
          await llevarCursor(c, $('#simNeto'), .4, .5);
          destacar($('#simNetoCaja'));
        },
        async c => {
          await deslizarSim(c, 100);
          await llevarCursor(c, $('#simNeto'), .4, .5);
          destacar($('#simNetoCaja'));
        }
      ],
      completar: golpe => fijarSim(golpe === 0 ? 15 : 100, false)
    },
    { // 11 · Lo que mediría el piloto
      preparar: () => ocultarPiezas('#modelo .tp, #modelo .decision'),
      golpes: [async c => {
        await esperar(c, 700);
        await revelarEnOrden(c, '#modelo .tp', 900);
        await revelarEnOrden(c, '#modelo .decision');
      }]
    },
    { // 12 · Nuestra petición
      preparar: () => ocultarPiezas('#piloto .peticion, #piloto .comparar, #piloto .comparar-fila, #piloto .estado-actual li'),
      golpes: [async c => {
        await esperar(c, 700);
        await revelarEnOrden(c, '#piloto .peticion', 800);
        await revelarEnOrden(c, '#piloto .comparar, #piloto .comparar-fila', 450);
        await esperar(c, 300);
        await revelarEnOrden(c, '#piloto .estado-actual li', 500);
      }]
    },
    { // 13 · Cierre con Frank
      preparar: () => { asegurarEjerciciosPrimero(); reiniciarFrank(); ocultarPiezas('#frank .ingles, #frank .gracias'); },
      golpes: [
        async c => { await esperar(c, 800); await revelarEnOrden(c, '#frank .ingles'); },
        async c => {
          await clic(c, btnFrank, { despues: 1700 });
          await llevarCursor(c, $('#chatFrank .burbuja:last-child'), .5, .5);
          await esperar(c, 900);
          await revelarEnOrden(c, '#frank .gracias');
        }
      ],
      completar: golpe => {
        if (golpe === 1 && !$('#chatFrank .burbuja.yo')) {
          conversar(chatFrank, '¿Qué repaso hoy?', respuesta('hoy'), () => { btnFrank.textContent = 'Preguntar de nuevo'; reencajar(); });
        }
      }
    }
  ];

  function pintarGolpes() {
    const caja = $('#expoGolpes');
    const co = expo === null ? null : COREOGRAFIA[expo];
    const n = autoActivo && co ? co.golpes.length : 0;
    caja.innerHTML = n > 1 ? Array.from({ length: n }, (_, i) => `<i class="${i < mo.golpe ? 'hecho' : ''}${i === mo.golpe && mo.corriendo ? ' activo' : ''}"></i>`).join('') : '';
    caja.hidden = n < 2;
    $('#expoAuto').setAttribute('aria-pressed', String(autoActivo));
  }

  // Programa algo tras una pausa, solo si la animación sigue siendo la misma
  function programar(fn, ms) {
    const sesion = mo;
    clearTimeout(mo.t);
    mo.t = setTimeout(() => { if (mo !== sesion) return; mo.t = 0; fn(); }, sinMov() ? Math.min(ms, 300) : ms);
  }

  function detenerAnimacion() {
    clearTimeout(mo.t);
    mo.t = 0;
    if (!ctl) return;
    const c = ctl;
    c.abortado = true;
    [...c.pendientes].forEach(f => f(true));
    [...c.anims].forEach(a => a.cancel());
    ctl = null;
    mo.corriendo = false;
    cursorF.classList.remove('presionado');
    ocultarCursor(0);
  }

  function acelerar() {
    if (!ctl) return;
    const c = ctl;
    c.rapido = true;
    [...c.pendientes].forEach(f => f(false));
    [...c.anims].forEach(a => a.finish());
  }

  async function correrGolpe() {
    clearTimeout(mo.t);
    mo.t = 0;
    const co = COREOGRAFIA[mo.parada];
    if (!co || mo.golpe >= co.golpes.length) return;
    const c = ctl = { abortado: false, rapido: false, pendientes: new Set(), anims: new Set() };
    const golpe = mo.golpe;
    const sesion = mo;
    mo.corriendo = true;
    pintarGolpes();
    try {
      await co.golpes[golpe](c);
      if (c.rapido && co.completar) co.completar(golpe);
    } catch (e) {
      if (e !== ABORTO) console.error(e);
    }
    if (ctl !== c || mo !== sesion) return;   // otra animación tomó el control o se detuvo
    ctl = null;
    mo.corriendo = false;
    ocultarCursor(1400);
    mo.golpe = golpe + 1;
    pintarGolpes();
    continuar();
  }

  // Tras cada golpe sigue el siguiente; al terminar, la siguiente escena de la cola
  function continuar() {
    if (!autoActivo) return;
    if (mo.golpe < COREOGRAFIA[mo.parada].golpes.length) programar(correrGolpe, PAUSA_GOLPE);
    else if (mo.cola.length) programar(siguienteDeCola, PAUSA_ESCENA);
  }

  function siguienteDeCola() {
    const [i, ...resto] = mo.cola;
    if (PARADAS[i].paso) irPaso(PARADAS[i].paso, { quieto: true });
    arrancar(i, resto, 500);
  }

  function arrancar(i, cola = [], demora = 0) {
    detenerAnimacion();
    mostrarOcultos();
    $$('.mo-revela').forEach(el => el.classList.remove('mo-revela'));
    mo = { parada: i, golpe: 0, corriendo: false, cola, t: 0 };
    const co = COREOGRAFIA[i];
    if (autoActivo && co) {
      if (co.preparar) co.preparar();
      if (demora) programar(correrGolpe, demora);
      else correrGolpe();
    }
    pintarGolpes();
  }

  function iniciarParada() { arrancar(expo); }

  // El presentador interviene: la animación se detiene y todo queda a la vista
  function cederControl() {
    detenerAnimacion();
    mostrarOcultos();
    mo.cola = [];
    mo.golpe = (COREOGRAFIA[mo.parada] || { golpes: [] }).golpes.length;
    pintarGolpes();
  }

  function avanzar() {
    if (expo === null) return;
    const co = COREOGRAFIA[expo];
    if (mo.corriendo) { acelerar(); return; }
    if (autoActivo && co && mo.golpe < co.golpes.length) { correrGolpe(); return; }
    if (expo < PARADAS.length - 1) mostrarParada(expo + 1);
  }

  function repetirAnimacion() {
    if (expo === null) return;
    if (!autoActivo) { autoActivo = true; }
    iniciarParada();
    avisar('Animación desde el inicio');
  }

  function alternarAuto() {
    autoActivo = !autoActivo;
    if (!autoActivo) { detenerAnimacion(); mostrarOcultos(); }
    pintarGolpes();
    avisar(autoActivo ? 'Animación automática activada' : 'Animación automática desactivada');
  }

  // Si alguien interviene con el puntero, la animación le cede el control.
  // En la página normal solo cuenta tocar un control (no desplazarse con el dedo).
  document.addEventListener('pointerdown', e => {
    if (!e.isTrusted || (!mo.corriendo && !mo.t)) return;
    if (expo !== null) { if (e.target.closest('#expo, #notas')) return; }
    else if (!e.target.closest('button, input, label, a, select, .bloque, #simGrafico, #pista')) return;
    cederControl();
    if (expo === null && escenario) escenario.cedido = true;
  }, true);
  document.addEventListener('keydown', e => {
    if (expo === null && (mo.corriendo || mo.t) && escenario && escenario.el.contains(e.target)) { cederControl(); escenario.cedido = true; }
  }, true);

  // El cursor acompaña a su objetivo cuando la página se desplaza
  addEventListener('scroll', () => {
    if (ancla && cursorF.classList.contains('visible') && !ctl?.anims.size) {
      const q = puntoDe(ancla.el, ancla.fx, ancla.fy);
      colocar(q.x, q.y);
    }
  }, { passive: true });

  /* ---- En la página normal: cada parte interactiva se reproduce sola al pasar ---- */
  const ESCENARIOS = [];
  PARADAS.forEach((p, i) => {
    if (p.paso) {
      const h = ESCENARIOS.find(x => x.demo);
      if (h) h.paradas.push(i);
      else ESCENARIOS.push({ demo: true, el: $('#historiaMarco'), paradas: [i] });
    } else {
      ESCENARIOS.push({ el: p.parte ? $(`#${p.sec} .parte[data-parte="${p.parte}"]`) : $(`#${p.sec}`), paradas: [i] });
    }
  });
  let escenario = null;
  let revisarT = 0;

  function visible(el) {
    const r = el.getBoundingClientRect();
    const alto = Math.min(r.height, innerHeight * .8);
    if (alto <= 0) return 0;
    return Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0)) / alto;
  }

  function revisarEscenarios() {
    if (expo !== null || !autoActivo || sinMov() || document.hidden) return;
    let mejor = null, mejorV = 0;
    ESCENARIOS.forEach(x => { const v = visible(x.el); if (v > mejorV) { mejor = x; mejorV = v; } });
    const actualV = escenario ? visible(escenario.el) : 0;
    if (escenario && actualV >= .45 && (mejor === escenario || mejorV < .9)) return;   // sigue a la vista
    if (escenario) { if (mo.corriendo || mo.t) cederControl(); escenario.cedido = false; escenario = null; }
    if (mejor && mejorV >= .7) {
      escenario = mejor;
      const [i, ...resto] = mejor.paradas;
      if (mejor.demo && estado.paso !== PARADAS[i].paso) irPaso(PARADAS[i].paso, { quieto: true });
      arrancar(i, resto, mejor.demo ? 500 : 0);
    }
  }
  function programarRevision(ms = 260) { clearTimeout(revisarT); revisarT = setTimeout(revisarEscenarios, ms); }
  addEventListener('scroll', () => programarRevision(), { passive: true });
  addEventListener('resize', () => programarRevision(400));
  document.addEventListener('visibilitychange', () => { if (document.hidden && expo === null && escenario) cederControl(); });


  btnPresentar.addEventListener('click', () => (expo === null ? entrarExpo() : salirExpo()));
  $('#expoAnterior').addEventListener('click', () => mostrarParada(expo - 1));
  $('#expoSiguiente').addEventListener('click', avanzar);
  $('#expoRepetir').addEventListener('click', repetirAnimacion);
  $('#expoAuto').addEventListener('click', alternarAuto);
  $('#expoSalir').addEventListener('click', salirExpo);
  btnNotas.addEventListener('click', alternarNotas);

  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement && pantallaCompletaPropia) {
      pantallaCompletaPropia = false;
      salirExpo();
    } else if (expo !== null) {
      setTimeout(encajar, 120);
    }
  });

  document.addEventListener('keydown', e => {
    if (expo === null || hoja.open) return;
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const t = e.target;
    const escribe = t.closest && t.closest('input, textarea, select, [contenteditable]');
    if (e.key === 'Escape') { e.preventDefault(); salirExpo(); return; }
    if (escribe && t.type !== 'checkbox') return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); avanzar(); }
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); mostrarParada(expo - 1); }
    else if (e.key === 'Home') { e.preventDefault(); mostrarParada(0); }
    else if (e.key === 'End') { e.preventDefault(); mostrarParada(PARADAS.length - 1); }
    else if (e.key === 'n' || e.key === 'N') { e.preventDefault(); alternarNotas(); }
    else if (e.key === 'r' || e.key === 'R') { e.preventDefault(); repetirAnimacion(); }
    else if (e.key === 'a' || e.key === 'A') { e.preventDefault(); alternarAuto(); }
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
    pintarMeta();
    pintarQuiz();
  }
  pintarNotas();
  pintarCalificaciones();
  dibujarGrafico();
  fijarSim(N_INICIAL, false);
  pintarCrono();
  faseGancho(0);
  reiniciarFrank();
  pintarTodo();
  pintarControles();
  entrada();
  programarRevision(1800);   // la parte que se ve al abrir también se anima

  // Acceso para pruebas y para el presentador desde la consola
  window.LAPSO = {
    estado: () => JSON.parse(JSON.stringify(estado)),
    horario: () => horario().map(b => ({ id: b.id, rango: rango(b) })),
    paradas: () => PARADAS.map(p => p.nombre),
    parada: () => expo,
    escala: () => escala,
    animando: () => mo.corriendo,
    golpe: () => mo.golpe,
    auto: () => autoActivo,
    escenario: () => (escenario ? ESCENARIOS.indexOf(escenario) : -1),
    irPaso, irA, abrirVista, reiniciar, entrarExpo, salirExpo, mostrarParada, fijarSim, avanzar, alternarAuto
  };
})();
