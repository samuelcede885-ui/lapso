/* =========================================================
   Lapso · Proyecto de aprendizaje
   Sigue el guion: origen, identidad, diseño, tecnología, finanzas
   y reflexión en inglés. Todo funciona en el navegador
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
      b.focus({ preventScroll: true });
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
    intervenir(li);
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
    if (b.disabled) $(`[data-meta="${-b.dataset.meta}"]`).focus({ preventScroll: true });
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
        intervenir(pista);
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
        if (alTerminar) alTerminar();
      }, 700);
    }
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

  function busquedaGancho(t) {
    pintarReloj(35 * 60 - Math.round(BUSQUEDA_SEG * t));
    piezas.forEach((p, i) => p.classList.toggle('vista', t >= (i + .6) / piezas.length));
  }
  function finBusqueda() {
    busquedaGancho(1);
    piezas.forEach(p => p.classList.add('vista'));
    relojTxt.textContent = 'quedan: 5 minutos se fueron buscando';
    btnReunir.disabled = false;
    anunciar('Quedan 30 minutos: cinco se fueron buscando la fecha, los temas y la indicación.');
  }

  // controlado: la demostración automática dibuja la búsqueda con su propio reloj
  function faseGancho(f, { instantaneo = false, controlado = false } = {}) {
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
      if (controlado) return;
      const dur = sinMov() || instantaneo ? 0 : 3200;
      const t0 = performance.now();
      const paso = ahora => {
        const t = dur ? limitar((ahora - t0) / dur, 0, 1) : 1;
        busquedaGancho(t);
        if (t < 1) { gancho.raf = requestAnimationFrame(paso); return; }
        finBusqueda();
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
    if (gancho.fase === 2) {
      if (repetirDemo('gancho')) return;
      faseGancho(0); btnBuscar.focus({ preventScroll: true });
    }
    else faseGancho(2);
  });

  /* ---------------------------------------------------------
     01 · Encuesta a estudiantes (respuesta de ejemplo)
     --------------------------------------------------------- */
  const encResultado = $('#encResultado');
  function pintarEncuesta() {
    const n = $$('.enc-pregunta').filter(f => $$('[data-enc]', f).some(c => c.checked)).length;
    encResultado.innerHTML = `Preguntas respondidas: <strong>${n} de 2</strong>`;
  }
  function reiniciarEncuesta() {
    $$('[data-enc]').forEach(c => { c.checked = false; });
    pintarEncuesta();
  }
  $$('[data-enc]').forEach(c => c.addEventListener('change', pintarEncuesta));

  /* ---------------------------------------------------------
     04 · Reglas y operaciones: el promedio se calcula sin IA
     --------------------------------------------------------- */
  const btnPromedio = $('#btnPromedio');
  const promedioRes = $('#promedioRes');
  const NOTAS_PROMEDIO = [14, 16, 12];
  let promedioHecho = false;
  function pintarPromedio() {
    const v = NOTAS_PROMEDIO.reduce((s, n) => s + n, 0) / NOTAS_PROMEDIO.length;
    promedioRes.innerHTML = promedioHecho ? `= <strong>${String(Math.round(v * 10) / 10).replace('.', ',')}</strong>` : '= <strong>?</strong>';
    $('#promedio').classList.toggle('hecho', promedioHecho);
    btnPromedio.textContent = promedioHecho ? 'Calcular de nuevo' : 'Calcular promedio';
  }
  function reiniciarPromedio() { promedioHecho = false; pintarPromedio(); }
  function calcularPromedio() {
    promedioHecho = true;
    pintarPromedio();
    const r = $('#promedio');
    r.classList.toggle('calcula', false); void r.offsetWidth; r.classList.toggle('calcula', true);
    anunciar('Promedio de Física: 14. Se calcula con una operación, sin inteligencia artificial.');
  }
  btnPromedio.addEventListener('click', () => {
    if (promedioHecho) { reiniciarPromedio(); requestAnimationFrame(calcularPromedio); } else calcularPromedio();
  });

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
  function tomarGrafico(e) {
    simArr.activo = true;
    try { simGrafico.setPointerCapture(e.pointerId); } catch (_) { /* sin captura */ }
    intervenir(simGrafico);
    fijarSim(nDesdePuntero(e), false);
  }
  simGrafico.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    simArr = { pid: e.pointerId, x0: e.clientX, y0: e.clientY, activo: false };
    if (e.pointerType === 'mouse') tomarGrafico(e);
  });
  simGrafico.addEventListener('pointermove', e => {
    if (!simArr || simArr.pid !== e.pointerId) return;
    if (simArr.activo) { fijarSim(nDesdePuntero(e), false); return; }
    const dx = Math.abs(e.clientX - simArr.x0), dy = Math.abs(e.clientY - simArr.y0);
    if (dx > 8 && dx > dy) tomarGrafico(e);
    else if (dy > 10) simArr = null;   // es scroll
  });
  const soltarSim = e => {
    if (!simArr || simArr.pid !== e.pointerId) return;
    const toque = !simArr.activo && e.type === 'pointerup';
    const activo = simArr.activo;
    simArr = null;
    if (toque) { intervenir(simGrafico); fijarSim(nDesdePuntero(e)); }
    else if (activo) fijarSim(simN);
  };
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
    reiniciarEncuesta();
    reiniciarPromedio();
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
      notas: ['8:00 en total: 6:30 en español y 1:30 en inglés.', 'Cada parada se anima sola al llegar. → la completa o avanza; ← vuelve.', 'R repite la animación · A la apaga · N guion · Esc sale.'] },
    // 01 · José González · Origen e investigación
    { sec: 'gancho', nombre: 'Origen', quien: 'José González', t: '0:00–0:25',
      notas: ['Buscábamos una problemática de nuestro entorno que pudiéramos resolver con tecnología.', 'Una situación que conocemos: organizar evaluaciones, pendientes y sesiones de estudio.', 'Solo: se busca la información en tres lugares y luego Lapso la reúne.'] },
    { sec: 'encuesta', nombre: 'Una necesidad real', quien: 'José González', t: '0:25–0:50',
      notas: ['Antes de desarrollar, identificar una necesidad real y conocer a quienes la usarían.', 'Una idea puede parecernos buena, pero eso no significa que otros la necesiten.', 'Solo: se marca una respuesta de ejemplo a la encuesta.'] },
    { sec: 'cuaternario', nombre: 'Sector cuaternario', quien: 'José González', t: '0:50–1:15',
      notas: ['GHC: sector cuaternario, porque trabaja con tecnología, información y conocimiento.', 'El desarrollo económico también se impulsa con innovación y servicios digitales.', 'Punto de partida: nuestro colegio, antes de otras instituciones.'] },
    // 02 · Alana Romero · Identidad y comunicación
    { sec: 'identidad', nombre: 'Identidad visual', quien: 'Alana Romero', t: '1:15–1:40',
      notas: ['Una marca no es solo un nombre y un logotipo: transmite valores y lo que la diferencia.', 'Colores, tipografía y elementos gráficos: organización, modernidad y confianza.', 'Cada decisión de diseño tiene una razón y es coherente en toda la app.'] },
    { sec: 'lienzo', nombre: 'Lean Canvas', quien: 'Alana Romero', t: '1:40–2:05',
      notas: ['Clientes, problema, solución, ingresos, costos y propuesta de valor.', 'Solo: el lienzo se llena y se unen problema y solución.', 'Relacionamos las necesidades de los estudiantes con las funciones.'] },
    { sec: 'comunicar', nombre: 'Comunicar', quien: 'Alana Romero', t: '2:05–2:30',
      notas: ['Castellano: ethos, pathos y logos.', 'Conectar con el público, generar confianza y respaldar con datos.', 'Inglés: vocabulario empresarial para un público internacional.'] },
    // 03 · Clover Brito · Diseño y desarrollo
    { sec: 'historia', paso: 1, nombre: 'App · La evaluación', quien: 'Clover Brito', t: '2:30',
      notas: ['Crear una app no es solo que se vea bien: debe ser fácil de usar.', 'Cada función tiene un propósito.', 'Solo: se abre la guía de la prueba.'] },
    { sec: 'historia', paso: 2, nombre: 'App · El planificador', quien: 'Clover Brito',
      notas: ['Replanteamos la agenda y el planificador para que fuera sencillo.', 'Solo: «Resolver ejercicios» sube al primer lugar y las horas se ajustan.', 'Tener muchas funciones no sirve si el usuario no sabe usarlas.'] },
    { sec: 'historia', paso: 3, nombre: 'App · Pendientes', quien: 'Clover Brito',
      notas: ['Las actividades pendientes.', 'Solo: se marca la tarea y la semana pasa de 9 a 10 de 12.'] },
    { sec: 'historia', paso: 4, nombre: 'App · Calificaciones', quien: 'Clover Brito',
      notas: ['Calificaciones y simulador de notas.', 'Solo: la meta sube de 13 a 15 y aparece la nota necesaria.', 'Organizar la información y destacar los datos más importantes.'] },
    { sec: 'historia', paso: 5, nombre: 'App · Focus', quien: 'Clover Brito', t: 'hasta 3:30',
      notas: ['Sesión de estudio con sus materiales.', 'Solo: inicia la sesión y responde el cuestionario.'] },
    { sec: 'proceso', nombre: 'Crear, evaluar, mejorar', quien: 'Clover Brito', t: '3:30–3:50',
      notas: ['Experiencia de usuario, interfaces y desarrollo de software.', 'Una app puede parecer terminada y todavía tener errores.', 'Desarrollar es un proceso constante de creación, evaluación y mejora.'] },
    // 04 · Samuel Cedeño · Tecnología e integración
    { sec: 'integracion', nombre: 'Integración con Quanta', quien: 'Samuel Cedeño', t: '3:50–4:20',
      notas: ['Uno de nuestros mayores retos: la integración con Quanta.', 'Entender sus datos, verificarlos y proteger la información personal.', 'Hay avances en la importación; seguimos trabajando. Conectar no garantiza que todo llegue bien.'] },
    { sec: 'reglas', nombre: 'Reglas o IA', quien: 'Samuel Cedeño', t: '4:20–4:50',
      notas: ['Automatización, inteligencia artificial y bases de datos.', 'Solo: el promedio se calcula con una operación, sin IA.', 'Luego, solo, Frank responde por dónde empezar. Usar IA sin necesidad aumenta los costos.'] },
    { sec: 'errores', nombre: 'Cuando algo falla', quien: 'Samuel Cedeño', t: '4:50–5:10',
      notas: ['Identificar el origen, probar soluciones y verificar que nada más se afecte.', 'La tecnología requiere creatividad, paciencia y pensamiento lógico.'] },
    // 05 · Susana · Viabilidad financiera y responsabilidad
    { sec: 'modelo', nombre: 'Modelo financiero', quien: 'Susana', t: '5:10–5:45',
      notas: ['Matemática: porcentajes, funciones y proyecciones.', 'USD 75 fijos al mes, USD 0,75 por usuario y suscripción de USD 5,99.', 'Solo: 14 y luego 15 suscriptores superan el punto de equilibrio técnico. Ingresos no es lo mismo que lo que queda.'] },
    { sec: 'responsabilidad', nombre: 'Responsabilidad', quien: 'Susana', t: '5:45–6:15',
      notas: ['FSN: formalización, propiedad intelectual, obligaciones tributarias y responsabilidad social.', 'Trabajar con información académica implica proteger la privacidad de los estudiantes.'] },
    { sec: 'materias', nombre: 'Varias materias', quien: 'Susana', t: '6:15–6:30',
      notas: ['El proyecto combinó conocimientos de distintas materias.', 'Pasa al inglés: lo que significa llevar estos aprendizajes a la práctica.'] },
    // 06 · Reflexión en inglés
    { sec: 'reflexion', nombre: 'Reflection', quien: 'Todo el equipo', t: '6:30–8:00',
      notas: ['José: mira al público.', 'Alana: señala al equipo.', 'Clover: habla despacio.', 'Samuel: tono seguro.', 'Susana: contacto visual; pausa al final. «Thank you.»'] }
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
    reiniciarDemosPagina();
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
    terminarSesionExpo();
    expo = null;
    pintarGolpes();
    reiniciarDemosPagina();
    setTimeout(pedirEvaluacion, 900);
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
     Demostraciones automáticas (motion graphics)

     Cada parte interactiva tiene una coreografía: un cursor animado
     hace lo que haría una persona (abre la guía, mueve el bloque,
     marca la tarea, ajusta el simulador, pregunta a Frank).

     · En la página: una demostración arranca cuando su panel entra en
       la zona central de la pantalla, se pausa si el profesor sigue
       bajando y se reanuda donde quedó si vuelve. Solo una a la vez.
       Al terminar deja el resultado y ofrece «Repetir».
     · En «Ver presentación»: arranca al llegar a cada parada; → la
       completa al instante o pasa a la siguiente.
     · Si alguien toca un control, la demostración le cede el control.
     · Nunca desplaza la página: si la acción ocurre fuera de la
       pantalla, espera a que el profesor llegue a ella.

     Cada demostración lleva su propio reloj, que se puede pausar,
     completar o cancelar sin perder el punto en que iba.
     --------------------------------------------------------- */
  const ABORTO = Symbol('aborto');
  const curva = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const PAUSA_GOLPE = 2200;      // entre dos tiempos de una misma parte
  const PAUSA_ESCENA = 3000;     // para leer el resultado de cada paso de la demo
  const ESPERA_ZONA = 220;       // tiempo en la zona central antes de arrancar

  const cursorF = document.createElement('div');
  cursorF.className = 'cursor-fantasma';
  cursorF.setAttribute('aria-hidden', 'true');
  cursorF.innerHTML = '<span class="cursor-onda"></span><svg viewBox="0 0 28 32"><path d="M4 2.5v22.2l5.9-5.6 3.9 9 4.1-1.8-3.9-8.8h8.3z"/></svg>';
  document.body.append(cursorF);
  let cur = { x: innerWidth * .62, y: innerHeight * .78 };
  let ocultarCursorT = null;

  let autoActivo = true;
  let enCurso = null;        // ejecución que mueve el cursor ahora
  let preparando = null;     // control que está preparando su parada
  let propio = false;        // la demostración está pulsando un control

  function colocar(x, y) {
    cur = { x, y };
    cursorF.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    // si su objetivo sale de la pantalla (el profesor sigue bajando), el cursor no se dibuja fuera
    cursorF.classList.toggle('fuera', x < 0 || y < 0 || x > innerWidth || y > piso());
  }
  function cursorVisible() { return cursorF.classList.contains('visible'); }
  function mostrarCursor() { clearTimeout(ocultarCursorT); cursorF.classList.add('visible'); }
  function ocultarCursor(demora = 0) {
    clearTimeout(ocultarCursorT);
    ocultarCursorT = setTimeout(() => cursorF.classList.remove('visible', 'presionado'), demora);
  }

  /* ---- Reloj de cada demostración ---- */
  function nuevoControl() {
    return {
      abortado: false, rapido: false, pausado: true, t: 0, ult: 0, raf: 0,
      esperas: new Set(), anims: new Set(), ocultos: new Set(),
      enGolpe: false, parada: null, hechos: 0, ancla: null, conCursor: false
    };
  }
  function tic(c, ahora) {
    c.raf = 0;
    if (c.pausado || c.abortado) return;
    c.t += limitar(ahora - c.ult, 0, 100);
    c.ult = ahora;
    for (const a of [...c.anims]) {
      const p = Math.min(1, (c.t - a.t0) / a.dur);
      a.fn(a.lineal ? p : curva(p));
      if (p >= 1) { c.anims.delete(a); a.res(); }
    }
    for (const w of [...c.esperas]) {
      if (w.pred ? w.pred() : c.t >= w.fin) { c.esperas.delete(w); w.res(); }
    }
    c.raf = requestAnimationFrame(x => tic(c, x));
  }
  function reanudarControl(c) {
    if (!c.pausado || c.abortado) return;
    c.pausado = false;
    c.ult = performance.now();
    if (!c.raf) c.raf = requestAnimationFrame(x => tic(c, x));
  }
  function pausarControl(c) { c.pausado = true; cancelAnimationFrame(c.raf); c.raf = 0; }
  function cancelarControl(c) {
    if (c.abortado) return;
    pausarControl(c);
    c.abortado = true;
    c.esperas.forEach(w => w.rej(ABORTO)); c.esperas.clear();
    c.anims.forEach(a => a.rej(ABORTO)); c.anims.clear();
  }
  // → : termina al instante lo que está en curso (o la pausa entre tiempos)
  function completarGolpe(c) {
    c.rapido = true;
    c.anims.forEach(a => { a.fn(1); a.res(); }); c.anims.clear();
    c.esperas.forEach(w => w.res()); c.esperas.clear();
  }

  function vigente(c) { if (c.abortado) throw ABORTO; }
  function esperar(c, ms) {
    if (c.abortado) return Promise.reject(ABORTO);
    if (c.rapido || ms <= 0) return Promise.resolve();
    return new Promise((res, rej) => c.esperas.add({ fin: c.t + ms, res, rej }));
  }
  function hastaQue(c, pred) {
    if (c.abortado) return Promise.reject(ABORTO);
    if (c.rapido || pred()) return Promise.resolve();
    return new Promise((res, rej) => c.esperas.add({ pred, res, rej }));
  }
  function interpolar(c, dur, fn, lineal = false) {
    if (c.abortado) return Promise.reject(ABORTO);
    if (c.rapido || sinMov() || dur <= 0) { fn(1); return Promise.resolve(); }
    fn(0);
    return new Promise((res, rej) => c.anims.add({ t0: c.t, dur, fn, lineal, res, rej }));
  }

  /* ---- Lo que se ve en pantalla ---- */
  function piso() { return expo !== null ? ($('#expo').getBoundingClientRect().top || innerHeight) : innerHeight; }
  function seVe(el) {
    const r = el.getBoundingClientRect();
    if (!r.width && !r.height) return true;
    const p = piso();
    return Math.min(r.bottom, p) - Math.max(r.top, 0) >= Math.min(r.height, p) * .7;
  }
  // Aún no ha llegado a la pantalla (está más abajo)
  function porLlegar(el) { return el.getBoundingClientRect().top > piso() - 48; }

  function puntoDe(el, fx = .5, fy = .5) {
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width * fx, y: r.top + r.height * fy };
  }

  async function llevarCursor(c, el, fx, fy) {
    vigente(c);
    await hastaQue(c, () => seVe(el));   // la acción espera a que su panel esté a la vista
    const p = puntoDe(el, fx, fy);
    if (!cursorVisible()) colocar(p.x + 56, p.y + 74);   // aparece junto a su objetivo
    mostrarCursor();
    c.conCursor = true;
    c.ancla = null;
    const x0 = cur.x, y0 = cur.y;
    const dur = limitar(Math.hypot(p.x - x0, p.y - y0) * .9, 380, 950);
    await interpolar(c, dur, t => { const q = puntoDe(el, fx, fy); colocar(x0 + (q.x - x0) * t, y0 + (q.y - y0) * t); });
    c.ancla = { el, fx, fy };
  }

  function pulsar() {
    cursorF.classList.remove('pulsa'); void cursorF.offsetWidth; cursorF.classList.add('pulsa');
  }

  async function clic(c, el, { fx, fy, antes = 160, despues = 380, accion = null } = {}) {
    if (!el) return;
    await llevarCursor(c, el, fx, fy);
    await esperar(c, antes);
    cursorF.classList.add('presionado');
    pulsar();
    await esperar(c, 90);
    cursorF.classList.remove('presionado');
    await hastaQue(c, () => seVe(el));   // la acción ocurre solo con su control a la vista
    propio = true;                     // los eventos que provoca este clic no son una intervención
    try { if (accion) accion(); else el.click(); } finally { propio = false; }
    await esperar(c, despues);
  }

  function destacar(el) {
    if (!el) return;
    el.classList.remove('mo-destaque'); void el.offsetWidth; el.classList.add('mo-destaque');
  }

  // Aparición escalonada de bloques (solo con movimiento; si no, todo queda legible)
  function ocultarPiezas(selector) {
    if (sinMov() || !preparando) return;
    $$(selector).forEach(el => { el.classList.remove('mo-revela'); el.classList.add('mo-oculto'); preparando.ocultos.add(el); });
  }
  function revelar(c, el) {
    el.classList.remove('mo-oculto');
    el.classList.remove('mo-revela'); void el.offsetWidth; el.classList.add('mo-revela');
    c.ocultos.delete(el);
  }
  async function revelarEnOrden(c, selector, pausa = 420) {
    for (const el of $$(selector)) {
      if (!el.classList.contains('mo-oculto')) continue;
      await hastaQue(c, () => !porLlegar(el));
      revelar(c, el);
      await esperar(c, pausa);
    }
  }
  function revelarOcultos(c) {
    c.ocultos.forEach(el => el.classList.remove('mo-oculto'));
    c.ocultos.clear();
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
    try {
      await esperar(c, 220);
      const d = otro.getBoundingClientRect().top - li.getBoundingClientRect().top;   // distancia relativa, no cambia al desplazarse
      const x0 = cur.x;
      await interpolar(c, 1100, t => {
        li.style.transform = `translateY(${(d * t / escala).toFixed(2)}px)`;
        colocar(x0, puntoDe(agarre).y);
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
  async function deslizarSim(c, hasta, dur = 1600) {
    await llevarCursor(c, simRango, simN / NMAX, .5);
    await esperar(c, 150);
    cursorF.classList.add('presionado');
    const desde = simN;
    try {
      await interpolar(c, dur, t => {
        const v = desde + (hasta - desde) * t;
        const n = Math.round(v);
        if (n !== simN) fijarSim(n, false);
        const r = simRango.getBoundingClientRect();
        colocar(r.left + 14 + (r.width - 28) * v / NMAX, r.top + r.height / 2);
      });
    } finally {
      cursorF.classList.remove('presionado');
      fijarSim(simN);
    }
    fijarSim(hasta);
  }

  // Frank: aparece la pregunta, Frank escribe y luego responde
  async function preguntarAFrank(c) {
    await clic(c, btnFrank, { despues: 150, accion: () => { reiniciarFrank(); btnFrank.disabled = true; } });
    const yo = document.createElement('div');
    yo.className = 'burbuja yo';
    yo.textContent = '¿Qué repaso hoy?';
    chatFrank.append(yo);
    reencajar();
    const resp = document.createElement('div');
    resp.className = 'burbuja agente';
    const final = respuesta('hoy');
    const escribir = () => {
      resp.style.padding = '';
      resp.textContent = final;
      btnFrank.disabled = false;
      btnFrank.textContent = 'Preguntar de nuevo';
      anunciar(`Frank: ${final}`);
      reencajar();
    };
    try {
      await esperar(c, 900);
      resp.innerHTML = '<span class="escribiendo" aria-label="Escribiendo"><i></i><i></i><i></i></span>';
      resp.style.padding = '0';
      chatFrank.append(resp);
      await esperar(c, 1500);
    } finally {
      if (!resp.isConnected) chatFrank.append(resp);
      escribir();
    }
    await llevarCursor(c, resp, .5, .55);
  }

  /* Coreografía de cada parte, en el mismo orden que PARADAS.
     preparar: deja la parte como al empezar.
     golpes: tiempos de la animación; se encadenan solos. */
  const COREOGRAFIA = [
    { // 0 · Portada: el carrusel se pasea por las funciones
      golpes: [async c => {
        await esperar(c, 1300);
        for (const i of [3, 4, 1, 0]) { irA(i, { anunciarlo: false }); await esperar(c, 1050); }
        irA(2, { anunciarlo: false });
      }],
      completar: () => irA(2, { anunciarlo: false })
    },
    { // 1 · José · Origen: buscar la información en tres lugares, luego Lapso la reúne
      preparar: () => faseGancho(0),
      golpes: [
        async c => {
          await esperar(c, 1100);
          await clic(c, btnBuscar, { despues: 120, accion: () => faseGancho(1, { controlado: true }) });
          try {
            await interpolar(c, 3200, busquedaGancho, true);
          } finally {
            if (gancho.fase === 1) finBusqueda();
          }
          await esperar(c, 900);
        },
        async c => { await clic(c, btnReunir, { despues: 600 }); destacar(reloj); }
      ]
    },
    { // 2 · José · La encuesta: se marca una respuesta de ejemplo
      preparar: () => reiniciarEncuesta(),
      golpes: [async c => {
        await esperar(c, 900);
        await clic(c, $('[data-enc="sesiones"]'), { despues: 500 });
        await clic(c, $('[data-enc="evaluaciones"]'), { despues: 700 });
        await clic(c, $('[data-enc="plan"]'), { despues: 600 });
        await llevarCursor(c, encResultado, .5, .5);
        destacar(encResultado);
      }],
      completar: () => { ['sesiones', 'evaluaciones', 'plan'].forEach(k => { $(`[data-enc="${k}"]`).checked = true; }); pintarEncuesta(); }
    },
    { // 3 · José · Sector cuaternario
      preparar: () => ocultarPiezas('#cuaternario .tres-col, #cuaternario .seccion-frase, #cuaternario .partida'),
      golpes: [async c => {
        await esperar(c, 700);
        await revelarEnOrden(c, '#cuaternario .tres-col', 650);
        destacar($('#cuaternario .tres-vacia'));
        await esperar(c, 900);
        await revelarEnOrden(c, '#cuaternario .seccion-frase', 700);
        await revelarEnOrden(c, '#cuaternario .partida');
        destacar($('#cuaternario .partida'));
      }]
    },
    { // 4 · Alana · Identidad visual
      preparar: () => ocultarPiezas('#marcaTablero .mt, #identidad .valor'),
      golpes: [async c => {
        await esperar(c, 700);
        await revelarEnOrden(c, '#marcaTablero .mt', 600);
        await esperar(c, 300);
        for (const v of $$('#identidad .valor')) {
          if (!v.classList.contains('mo-oculto')) continue;
          await hastaQue(c, () => !porLlegar(v));
          revelar(c, v);
          destacar(v);
          await esperar(c, 550);
        }
      }]
    },
    { // 5 · Alana · Lean Canvas: se llena el lienzo y se unen problema y solución
      preparar: () => { $('#lienzoTablero').classList.toggle('enlazado', false); ocultarPiezas('#lienzoTablero .celda'); },
      golpes: [async c => {
        await esperar(c, 700);
        await revelarEnOrden(c, '#lienzoTablero .celda', 650);
        await esperar(c, 500);
        await llevarCursor(c, $('[data-celda="problema"]'), .5, .6);
        destacar($('[data-celda="problema"]'));
        await esperar(c, 600);
        await llevarCursor(c, $('[data-celda="solucion"]'), .5, .6);
        $('#lienzoTablero').classList.toggle('enlazado', true);
        destacar($('[data-celda="solucion"]'));
      }],
      completar: () => $('#lienzoTablero').classList.toggle('enlazado', true)
    },
    { // 6 · Alana · Ethos, pathos, logos y vocabulario
      preparar: () => ocultarPiezas('#comunicarCuerpo .ret, #comunicarCuerpo .palabras li'),
      golpes: [async c => {
        await esperar(c, 700);
        await revelarEnOrden(c, '#comunicarCuerpo .ret', 750);
        await esperar(c, 300);
        await revelarEnOrden(c, '#comunicarCuerpo .palabras li', 260);
      }]
    },
    { // 7 · Clover · App: la evaluación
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
    { // 8 · Clover · App: el planificador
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
        await llevarCursor(c, $('.bloque[data-id="ejercicios"] .bloque-hora'), .8, .5);
        await esperar(c, 700);
        await llevarCursor(c, $('.bloque[data-id="guia"] .bloque-hora'), .8, .5);
      }],
      completar: () => { if (estado.orden[0] !== 'ejercicios') { asegurarEjerciciosPrimero(); destellar(); } }
    },
    { // 9 · Clover · App: pendientes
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
    { // 10 · Clover · App: calificaciones y simulador de notas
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
    { // 11 · Clover · App: Focus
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
    { // 12 · Clover · Crear, evaluar, mejorar
      preparar: () => { $$('#ciclo .ciclo-nodo').forEach(n => n.classList.toggle('activo', false)); $('#ciclo').classList.toggle('gira', false); },
      golpes: [async c => {
        await esperar(c, 800);
        for (const n of $$('#ciclo .ciclo-nodo')) {
          await hastaQue(c, () => seVe(n));
          n.classList.toggle('activo', true);
          destacar(n);
          await esperar(c, 750);
        }
        $('#ciclo').classList.toggle('gira', true);
        await esperar(c, 1300);
        destacar($('#ciclo .ciclo-centro'));
      }],
      completar: () => { $$('#ciclo .ciclo-nodo').forEach(n => n.classList.toggle('activo', true)); $('#ciclo').classList.toggle('gira', true); }
    },
    { // 13 · Samuel · Integración con Quanta
      preparar: () => ocultarPiezas('#integracionCuerpo .flujo-paso, #integracionCuerpo .importa-fila'),
      golpes: [async c => {
        await esperar(c, 700);
        await revelarEnOrden(c, '#integracionCuerpo .flujo-paso', 520);
        await esperar(c, 400);
        await revelarEnOrden(c, '#integracionCuerpo .importa-fila', 700);
        await llevarCursor(c, $('.importa-revisar .importa-ok'), .5, .5);
        destacar($('.importa-revisar'));
      }]
    },
    { // 14 · Samuel · Reglas o IA: el promedio sin IA, y luego Frank
      preparar: () => { reiniciarPromedio(); reiniciarFrank(); },
      golpes: [
        async c => {
          await esperar(c, 900);
          await clic(c, btnPromedio, { despues: 600 });
          await llevarCursor(c, promedioRes, .5, .5);
          destacar(promedioRes);
        },
        async c => { await preguntarAFrank(c); }
      ],
      completar: golpe => { if (golpe === 0 && !promedioHecho) calcularPromedio(); }
    },
    { // 15 · Samuel · Cuando algo falla
      preparar: () => ocultarPiezas('#pasosError .tp'),
      golpes: [async c => {
        await esperar(c, 700);
        await revelarEnOrden(c, '#pasosError .tp', 850);
      }]
    },
    { // 16 · Susana · Modelo financiero: de 14 a 15 suscriptores, y luego 100
      preparar: () => fijarSim(N_INICIAL, false),
      golpes: [
        async c => {
          await esperar(c, 1000);
          await clic(c, $('[data-sim="14"]'), { despues: 500 });
          await llevarCursor(c, $('#simNeto'), .4, .5);
          destacar($('#simNetoCaja'));
          await esperar(c, 1600);
          await clic(c, $('[data-sim="15"]'), { despues: 500 });
          await llevarCursor(c, $('#simNeto'), .4, .5);
          destacar($('#simNetoCaja'));
          await esperar(c, 600);
        },
        async c => {
          await deslizarSim(c, 100);
          await llevarCursor(c, $('#simNeto'), .4, .5);
          destacar($('#simNetoCaja'));
        }
      ],
      completar: golpe => fijarSim(golpe === 0 ? 15 : 100, false)
    },
    { // 17 · Susana · Responsabilidad
      preparar: () => ocultarPiezas('#fsn .tp, #responsabilidad .privacidad'),
      golpes: [async c => {
        await esperar(c, 700);
        await revelarEnOrden(c, '#fsn .tp', 650);
        await esperar(c, 300);
        await revelarEnOrden(c, '#responsabilidad .privacidad');
        destacar($('#responsabilidad .privacidad'));
      }]
    },
    { // 18 · Susana · Varias materias
      preparar: () => ocultarPiezas('#materiasMapa .mm:not(.mm-centro), #materias .seccion-frase'),
      golpes: [async c => {
        await esperar(c, 700);
        await revelarEnOrden(c, '#materiasMapa .mm:not(.mm-centro)', 550);
        await esperar(c, 500);
        await revelarEnOrden(c, '#materias .seccion-frase');
      }]
    },
    { // 19 · Reflexión en inglés
      preparar: () => ocultarPiezas('#reflexiones .rf, #gracias'),
      golpes: [async c => {
        await esperar(c, 700);
        await revelarEnOrden(c, '#reflexiones .rf', 900);
        await esperar(c, 500);
        await revelarEnOrden(c, '#gracias');
      }]
    }
  ];

  /* ---- Ejecuciones: una secuencia de partes con su reloj ---- */
  function nuevaEjecucion(paradas, extra = {}) { return { paradas, c: null, estado: 'nueva', ...extra }; }

  async function secuencia(ej, c) {
    for (let k = 0; k < ej.paradas.length; k++) {
      const i = ej.paradas[k], p = PARADAS[i], co = COREOGRAFIA[i];
      c.parada = i; c.hechos = 0;
      if (p.paso && estado.paso !== p.paso) { irPaso(p.paso, { quieto: true }); await esperar(c, 650); }
      preparando = c;
      try { if (co.preparar) co.preparar(); } finally { preparando = null; }
      pintarGolpes();
      for (let g = 0; g < co.golpes.length; g++) {
        if (g > 0) await esperar(c, PAUSA_GOLPE);
        c.rapido = false;
        c.enGolpe = true;
        pintarGolpes();
        try { await co.golpes[g](c); } finally { c.enGolpe = false; }
        if (c.rapido && co.completar) co.completar(g);
        c.rapido = false;
        c.hechos = g + 1;
        c.ancla = null;
        if (enCurso === ej) ocultarCursor(1100);
        pintarGolpes();
      }
      if (k < ej.paradas.length - 1) await esperar(c, PAUSA_ESCENA);
    }
  }

  function tomarCursor(ej) {
    if (enCurso && enCurso !== ej && enCurso.estado === 'corriendo') pausar(enCurso);
    enCurso = ej;
  }

  function iniciar(ej) {
    if (ej.video) return iniciarVideo(ej);
    if (ej.c) { cancelarControl(ej.c); revelarOcultos(ej.c); }
    tomarCursor(ej);
    $$('.mo-revela').forEach(el => el.classList.remove('mo-revela'));
    const c = ej.c = nuevoControl();
    ej.estado = 'corriendo';
    reanudarControl(c);
    secuencia(ej, c).then(() => {
      if (ej.c !== c) return;
      pausarControl(c);
      ej.estado = 'terminada';
      if (enCurso === ej) ocultarCursor(1100);
      alCambiar(ej);
    }, e => { if (e !== ABORTO) console.error(e); });
    alCambiar(ej);
  }

  function pausar(ej) {
    if (ej.estado !== 'corriendo') return;
    if (ej.video) { ej.video.pause(); ej.estado = 'pausada'; alCambiar(ej); return; }
    pausarControl(ej.c);
    revelarOcultos(ej.c);            // lo que no apareció aún queda legible
    ej.estado = 'pausada';
    if (enCurso === ej) { cursorF.classList.remove('presionado'); ocultarCursor(0); }
    alCambiar(ej);
  }

  function reanudar(ej) {
    if (ej.estado !== 'pausada') return;
    tomarCursor(ej);
    if (ej.video) { reproducirVideo(ej); return; }
    ej.estado = 'corriendo';
    const c = ej.c;
    if (c.enGolpe && c.ancla) { const q = puntoDe(c.ancla.el, c.ancla.fx, c.ancla.fy); colocar(q.x, q.y); mostrarCursor(); }
    reanudarControl(c);
    alCambiar(ej);
  }

  // Alguien interviene: la animación se detiene y el resultado queda a la vista
  function ceder(ej) {
    if (ej.estado === 'cedida' || ej.estado === 'terminada') return;
    if (ej.video) { if (ej.estado === 'corriendo') ej.video.pause(); }
    else if (ej.c) {
      cancelarControl(ej.c);
      revelarOcultos(ej.c);
      ej.c.hechos = (COREOGRAFIA[ej.c.parada] || { golpes: [] }).golpes.length;
    }
    ej.estado = 'cedida';
    if (enCurso === ej) { cursorF.classList.remove('presionado'); ocultarCursor(0); enCurso = null; }
    alCambiar(ej);
  }

  // Vuelve al estado inicial sin animar (al entrar o salir de la presentación)
  function olvidar(ej) {
    if (ej.video) ej.video.pause();
    else if (ej.c) { cancelarControl(ej.c); revelarOcultos(ej.c); }
    ej.c = null;
    ej.estado = 'nueva';
    if (enCurso === ej) { ocultarCursor(0); enCurso = null; }
    alCambiar(ej);
  }

  /* ---- Videos de demostración (si el proyecto los incluye) ----
     <video data-demo> se reproduce en silencio y dentro de la página
     (también en iPhone) cuando llega a la zona central. */
  function reproducirVideo(ej) {
    const v = ej.video;
    v.muted = true;
    v.playsInline = true;
    ej.estado = 'corriendo';
    alCambiar(ej);
    const p = v.play();
    if (p && p.catch) p.catch(() => { if (ej.estado === 'corriendo') { ej.estado = 'bloqueada'; alCambiar(ej); } });
  }
  function iniciarVideo(ej) {
    tomarCursor(ej);
    try { ej.video.currentTime = 0; } catch (_) { /* sin metadatos aún */ }
    reproducirVideo(ej);
  }

  /* ---------------------------------------------------------
     En la página: una demostración por panel
     --------------------------------------------------------- */
  const DEMOS = [
    { id: 'portada', paradas: [0], focal: ['#carrusel'], anfitrion: '#carrusel', esquina: 'arriba-der', umbral: .4 },  // al abrir, el carrusel queda bajo el texto de la portada
    { id: 'gancho', paradas: [1], focal: ['#reloj', '#mesa'], anfitrion: '#mesa', esquina: null },   // usa su propio «Repetir la escena»
    { id: 'encuesta', paradas: [2], focal: ['#encuestaFicha'], anfitrion: '#encuestaFicha', esquina: 'fuera-der' },
    { id: 'cuaternario', paradas: [3], focal: ['#cuaternario .tres'], anfitrion: '#cuaternario .tres', esquina: 'fuera-der' },
    { id: 'identidad', paradas: [4], focal: ['#marcaTablero'], anfitrion: '#marcaTablero', esquina: 'fuera-der' },
    { id: 'lienzo', paradas: [5], focal: ['#lienzoTablero'], anfitrion: '#lienzoTablero', esquina: 'fuera-der' },
    { id: 'comunicar', paradas: [6], focal: ['#comunicarCuerpo'], anfitrion: '#comunicarCuerpo', esquina: 'fuera-der' },
    { id: 'demo', paradas: [7, 8, 9, 10, 11], focal: ['#app'], anfitrion: '#app', esquina: 'fuera-der' },
    { id: 'proceso', paradas: [12], focal: ['#ciclo'], anfitrion: '#ciclo', esquina: 'fuera-der' },
    { id: 'integracion', paradas: [13], focal: ['#integracionCuerpo'], anfitrion: '#integracionCuerpo', esquina: 'fuera-der' },
    { id: 'reglas', paradas: [14], focal: ['#reglasCuerpo'], anfitrion: '#reglasCuerpo', esquina: 'fuera-der' },
    { id: 'errores', paradas: [15], focal: ['#pasosError'], anfitrion: '#pasosError', esquina: 'fuera-der' },
    { id: 'simulador', paradas: [16], focal: ['#modelo .simulador'], anfitrion: '#modelo .simulador', esquina: 'fuera-der' },
    { id: 'responsabilidad', paradas: [17], focal: ['#fsn'], anfitrion: '#fsn', esquina: 'fuera-der' },
    { id: 'materias', paradas: [18], focal: ['#materiasMapa'], anfitrion: '#materiasMapa', esquina: 'fuera-der' },
    { id: 'reflexion', paradas: [19], focal: ['#reflexiones'], anfitrion: '#reflexiones', esquina: 'fuera-der' }
  ];
  $$('video[data-demo]').forEach(v => {
    v.muted = true;
    v.defaultMuted = true;
    v.playsInline = true;
    v.setAttribute('muted', '');
    v.setAttribute('playsinline', '');
    v.removeAttribute('autoplay');
    v.loop = false;
    DEMOS.push({ id: v.dataset.demo || 'video', video: v, focal: [v], anfitrion: v.parentElement, esquina: 'arriba-der' });
  });

  DEMOS.forEach(d => {
    d.els = d.focal.map(s => (typeof s === 'string' ? $(s) : s)).filter(Boolean);
    d.host = typeof d.anfitrion === 'string' ? $(d.anfitrion) : d.anfitrion;
    d.zona = d.host.closest('.parte') || d.host.closest('section') || d.host;
    d.ej = nuevaEjecucion(d.paradas || [], { demo: d, video: d.video || null });
    if (!d.esquina) return;
    d.host.classList.add('demo-anfitrion');
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `demo-boton demo-${d.esquina}`;
    b.hidden = true;
    b.addEventListener('click', e => {
      e.stopPropagation();
      if (d.ej.estado === 'bloqueada') { reproducirVideo(d.ej); return; }
      pausarPaginaSalvo(d);
      demoActiva = d;
      iniciar(d.ej);
      // Si el panel no está a la vista (p. ej. el botón quedó debajo), espera a que llegue
      pedirEvaluacion();
    });
    d.host.append(b);
    d.boton = b;
    if (d.video) {
      d.video.addEventListener('ended', () => { if (d.ej.estado === 'corriendo') { d.ej.estado = 'terminada'; alCambiar(d.ej); } });
    }
  });

  // Botón discreto: «Repetir» al terminar; «Ver demostración» si no arranca sola
  function pintarBoton(d) {
    if (!d.boton) return;
    const e = d.ej.estado;
    const b = d.boton;
    let txt = null, icono = 'i-reiniciar';
    if (e === 'terminada' || e === 'cedida') txt = 'Repetir';
    else if (e === 'bloqueada') { txt = 'Reproducir'; icono = 'i-play'; }
    else if (e === 'nueva' && (sinMov() || !autoActivo) && expo === null) { txt = d.video ? 'Reproducir' : 'Ver demostración'; icono = 'i-play'; }
    b.hidden = !txt;
    if (txt && b.dataset.txt !== txt) {
      b.dataset.txt = txt;
      b.innerHTML = `<svg class="ic" aria-hidden="true"><use href="#${icono}"/></svg><span>${txt}</span>`;
    }
  }

  function alCambiar(ej) {
    if (ej.demo) pintarBoton(ej.demo);
    if (ej === sesionExpo) pintarGolpes();
  }

  /* ---- Qué panel está en la zona central ---- */
  let demoActiva = null;
  let candidata = null, candidataDesde = 0, evaluacionPendiente = false, evaluarT = 0;

  function rectDe(d) {
    let top = Infinity, bottom = -Infinity;
    d.els.forEach(el => {
      const r = el.getBoundingClientRect();
      if (!r.height) return;
      top = Math.min(top, r.top); bottom = Math.max(bottom, r.bottom);
    });
    return top === Infinity ? null : { top, bottom, height: bottom - top };
  }
  // Fracción del panel (o de la franja, si el panel es más alto) que ocupa la franja [a, b]
  function ocupa(r, a, b) {
    const h = Math.min(r.height, b - a);
    if (h <= 0) return 0;
    return Math.max(0, Math.min(r.bottom, b) - Math.max(r.top, a)) / h;
  }

  function evaluar() {
    evaluacionPendiente = false;
    if (expo !== null || document.hidden) return;
    const H = innerHeight;
    const medidas = DEMOS.map(d => {
      const r = rectDe(d);
      return r ? { d, central: ocupa(r, H * .25, H * .75), amplia: ocupa(r, H * .08, H * .92), dist: Math.abs((r.top + r.bottom) / 2 - H / 2) }
        : { d, central: 0, amplia: 0, dist: Infinity };
    });
    const actual = demoActiva && medidas.find(m => m.d === demoActiva);
    const enZona = medidas.filter(m => m.central >= (m.d.umbral || .6)).sort((a, b) => a.dist - b.dist);
    let elegida = null;
    // Un pequeño movimiento no cambia de escena: la activa sigue mientras siga a la vista
    if (actual && actual.amplia >= .35 && (actual.central >= (actual.d.umbral || .6) || !enZona.length)) elegida = demoActiva;
    else if (enZona.length) elegida = enZona[0].d;

    if (elegida && elegida === demoActiva) {
      candidata = null;
      if (elegida.ej.estado === 'pausada') reanudar(elegida.ej);
      return;
    }
    if (demoActiva) { pausar(demoActiva.ej); demoActiva = null; }
    if (!elegida) { candidata = null; return; }
    const ahora = performance.now();
    if (candidata !== elegida) { candidata = elegida; candidataDesde = ahora; }
    const falta = ESPERA_ZONA - (ahora - candidataDesde);
    if (falta > 0) { clearTimeout(evaluarT); evaluarT = setTimeout(pedirEvaluacion, falta + 16); return; }
    candidata = null;
    activar(elegida);
  }

  function activar(d) {
    demoActiva = d;
    d.els.forEach(el => { const rv = el.closest('.revela'); if (rv) rv.classList.add('visible'); });
    const e = d.ej.estado;
    if (e === 'pausada') reanudar(d.ej);
    else if (e === 'nueva' && autoActivo && !sinMov()) iniciar(d.ej);
    else if (e === 'bloqueada') pintarBoton(d);
  }

  function pedirEvaluacion() {
    if (evaluacionPendiente) return;
    evaluacionPendiente = true;
    requestAnimationFrame(evaluar);
  }
  addEventListener('scroll', pedirEvaluacion, { passive: true });
  addEventListener('resize', pedirEvaluacion);
  // Si un panel cambia de alto (p. ej. al cambiar de paso) sin que haya scroll, se vuelve a medir
  if ('ResizeObserver' in window) {
    const ro = new ResizeObserver(() => pedirEvaluacion());
    ro.observe(document.body);
    DEMOS.forEach(d => d.els.forEach(el => ro.observe(el)));
  }

  // Vuelve a reproducir una demostración de la página desde el principio
  function repetirDemo(id) {
    const d = DEMOS.find(x => x.id === id);
    if (!d || expo !== null || !autoActivo) return false;
    pausarPaginaSalvo(d);
    demoActiva = d;
    iniciar(d.ej);
    pedirEvaluacion();
    return true;
  }

  function pausarPaginaSalvo(d) {
    DEMOS.forEach(x => { if (x !== d) pausar(x.ej); });
  }
  // Al entrar o salir de la presentación, las demostraciones de la página vuelven a empezar
  function reiniciarDemosPagina() {
    DEMOS.forEach(d => olvidar(d.ej));
    demoActiva = null;
    candidata = null;
  }

  // El cursor acompaña a su objetivo cuando la página se desplaza
  addEventListener('scroll', () => {
    const c = enCurso && enCurso.c;
    if (c && c.ancla && !c.anims.size && cursorVisible()) {
      const q = puntoDe(c.ancla.el, c.ancla.fx, c.ancla.fy);
      colocar(q.x, q.y);
    }
  }, { passive: true });

  /* ---- Intervenciones: quien presenta toma el control ---- */
  function demoDe(el) { return DEMOS.find(d => d.zona.contains(el)); }
  function intervenir(el) {
    if (propio) return;
    if (expo !== null) { if (sesionExpo) ceder(sesionExpo); return; }
    const d = demoDe(el);
    if (!d) return;
    if (d.ej.estado === 'nueva') { d.ej.estado = 'cedida'; alCambiar(d.ej); }
    else ceder(d.ej);
  }
  document.addEventListener('click', e => {
    if (!e.isTrusted || expo !== null) return;
    if (e.target.closest('.demo-boton')) return;
    if (!e.target.closest('button, a, label, input, select, summary, .tarjeta, [role="button"]')) return;
    intervenir(e.target);
  }, true);
  document.addEventListener('input', e => { if (e.isTrusted && expo === null) intervenir(e.target); }, true);
  document.addEventListener('keydown', e => {
    if (expo !== null || e.key === 'Tab' || e.key === 'Shift' || e.target === document.body) return;
    if (e.target.closest && e.target.closest('.demo-boton')) return;
    intervenir(e.target);
  }, true);
  // En la presentación, cualquier toque en la parada le devuelve el control
  document.addEventListener('pointerdown', e => {
    if (!e.isTrusted || expo === null || !sesionExpo || sesionExpo.estado !== 'corriendo') return;
    if (e.target.closest('#expo, #notas')) return;
    ceder(sesionExpo);
  }, true);

  // Al cambiar de pestaña, todo se pausa; al volver, sigue la que está a la vista
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (sesionExpo && sesionExpo.estado === 'corriendo') { pausar(sesionExpo); sesionExpo.porPestana = true; }
      DEMOS.forEach(d => pausar(d.ej));
    } else if (expo !== null) {
      if (sesionExpo && sesionExpo.porPestana) { sesionExpo.porPestana = false; reanudar(sesionExpo); }
    } else {
      pedirEvaluacion();
    }
  });

  /* ---------------------------------------------------------
     En «Ver presentación»: una ejecución por parada
     --------------------------------------------------------- */
  let sesionExpo = null;

  function pintarGolpes() {
    const caja = $('#expoGolpes');
    const co = expo === null ? null : COREOGRAFIA[expo];
    const n = autoActivo && co ? co.golpes.length : 0;
    const c = sesionExpo && sesionExpo.c;
    const hechos = !sesionExpo ? 0 : (sesionExpo.estado === 'terminada' || sesionExpo.estado === 'cedida') ? n : c ? c.hechos : 0;
    const activo = c && c.enGolpe && sesionExpo.estado === 'corriendo';
    caja.innerHTML = n > 1 ? Array.from({ length: n }, (_, i) => `<i class="${i < hechos ? 'hecho' : ''}${i === hechos && activo ? ' activo' : ''}"></i>`).join('') : '';
    caja.hidden = n < 2;
    $('#expoAuto').setAttribute('aria-pressed', String(autoActivo));
  }

  function terminarSesionExpo() {
    if (!sesionExpo) return;
    olvidar(sesionExpo);
    sesionExpo = null;
  }

  function iniciarParada() {
    terminarSesionExpo();
    sesionExpo = nuevaEjecucion([expo]);
    if (autoActivo && !sinMov()) iniciar(sesionExpo);
    pintarGolpes();
  }

  function avanzar() {
    if (expo === null) return;
    if (sesionExpo && sesionExpo.estado === 'corriendo') { completarGolpe(sesionExpo.c); return; }
    if (expo < PARADAS.length - 1) mostrarParada(expo + 1);
  }

  function repetirAnimacion() {
    if (expo === null) return;
    autoActivo = true;
    terminarSesionExpo();
    sesionExpo = nuevaEjecucion([expo]);
    iniciar(sesionExpo);
    pintarGolpes();
    avisar('Animación desde el inicio');
  }

  function alternarAuto() {
    autoActivo = !autoActivo;
    if (!autoActivo) {
      if (sesionExpo) ceder(sesionExpo);
      DEMOS.forEach(d => { if (d.ej.estado === 'corriendo' || d.ej.estado === 'pausada') ceder(d.ej); });
    } else if (expo === null) {
      pedirEvaluacion();
    }
    DEMOS.forEach(pintarBoton);
    pintarGolpes();
    avisar(autoActivo ? 'Animación automática activada' : 'Animación automática desactivada');
  }
  DEMOS.forEach(pintarBoton);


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
  pintarEncuesta();
  pintarPromedio();
  faseGancho(0);
  reiniciarFrank();
  pintarTodo();
  pintarControles();
  entrada();
  setTimeout(pedirEvaluacion, 900);   // la parte que se ve al abrir también se anima

  // Acceso para pruebas y para el presentador desde la consola
  window.LAPSO = {
    estado: () => JSON.parse(JSON.stringify(estado)),
    horario: () => horario().map(b => ({ id: b.id, rango: rango(b) })),
    paradas: () => PARADAS.map(p => p.nombre),
    parada: () => expo,
    escala: () => escala,
    animando: () => { const ej = expo !== null ? sesionExpo : demoActiva && demoActiva.ej; return !!(ej && ej.estado === 'corriendo' && ej.c && ej.c.enGolpe); },
    golpe: () => { const ej = expo !== null ? sesionExpo : demoActiva && demoActiva.ej; return ej && ej.c ? ej.c.hechos : 0; },
    auto: () => autoActivo,
    escenario: () => (demoActiva ? DEMOS.indexOf(demoActiva) : -1),
    demos: () => DEMOS.map(d => ({ id: d.id, estado: d.ej.estado, parada: d.ej.c ? d.ej.c.parada : null, hechos: d.ej.c ? d.ej.c.hechos : 0, enGolpe: !!(d.ej.c && d.ej.c.enGolpe), rect: rectDe(d), boton: d.boton && !d.boton.hidden ? d.boton.textContent.trim() : null })),
    irPaso, irA, abrirVista, reiniciar, entrarExpo, salirExpo, mostrarParada, fijarSim, avanzar, alternarAuto
  };
})();
