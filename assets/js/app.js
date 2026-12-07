/* =========================================================
   LAPSO · Presentación interactiva
   Navegación por capítulos, modo exposición, demostración,
   Lean Canvas y simulador. Sin dependencias externas.
   ========================================================= */
(function () {
  "use strict";

  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var html = document.documentElement;
  var slides = $$(".slide");
  var N = slides.length;
  var reducido = window.matchMedia("(prefers-reduced-motion: reduce)");
  var idx = 0;
  var modo = "recorrido";
  var pantallaCompleta = false;
  var pad = function (n) { return (n < 10 ? "0" : "") + n; };
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };

  /* ---------------- Utilidades de almacenamiento ---------------- */
  var almacen = {
    leer: function (k) { try { return JSON.parse(localStorage.getItem(k) || "{}"); } catch (e) { return {}; } },
    guardar: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sin almacenamiento */ } }
  };

  /* =========================================================
     NAVEGACIÓN
     ========================================================= */
  var indice = $("#indice");
  var btnIndice = $("#btnIndice");
  var panelNotas = $("#panelNotas");
  var expoCtrl = $("#expoCtrl");

  function actualizarUI() {
    $$(".c-actual").forEach(function (e) { e.textContent = pad(idx + 1); });
    $$(".c-total").forEach(function (e) { e.textContent = pad(N); });
    var barra = $("#progresoBarra");
    if (barra) barra.style.width = ((idx + 1) / N * 100) + "%";
    $$("#indice a").forEach(function (a, i) {
      if (i === idx) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
    });
    $$('[data-nav="prev"]').forEach(function (b) { b.disabled = idx === 0; });
    $$('[data-nav="next"]').forEach(function (b) { b.disabled = idx === N - 1; });
    if (!panelNotas.hidden) llenarNotas();
  }

  function ir(i, opciones) {
    opciones = opciones || {};
    i = clamp(i, 0, N - 1);
    var anterior = idx;
    idx = i;
    var s = slides[i];
    if (modo === "expo") {
      slides[anterior].classList.remove("activa");
      s.classList.add("activa", "vista");
      if (anterior !== i) pausarDemo();
    } else {
      s.scrollIntoView({ behavior: reducido.matches || opciones.instantaneo ? "auto" : "smooth", block: "start" });
    }
    try { history.replaceState(null, "", "#" + s.id); } catch (e) { /* file:// en algunos navegadores */ }
    if (opciones.foco !== false) s.focus({ preventScroll: true });
    actualizarUI();
  }

  /* Seguimiento de la lámina visible en el recorrido vertical */
  if ("IntersectionObserver" in window) {
    var obsActual = new IntersectionObserver(function (entradas) {
      if (modo !== "recorrido") return;
      entradas.forEach(function (en) {
        if (en.isIntersecting) {
          var i = slides.indexOf(en.target);
          if (i !== idx) {
            idx = i;
            try { history.replaceState(null, "", "#" + en.target.id); } catch (e) {}
            actualizarUI();
          }
        }
      });
    }, { rootMargin: "-45% 0px -54% 0px" });
    var obsVista = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (en) { if (en.isIntersecting) en.target.classList.add("vista"); });
    }, { threshold: 0.12 });
    slides.forEach(function (s) { obsActual.observe(s); obsVista.observe(s); });
  } else {
    slides.forEach(function (s) { s.classList.add("vista"); });
  }

  /* Botones anterior/siguiente y enlaces internos */
  document.addEventListener("click", function (e) {
    var nav = e.target.closest("[data-nav]");
    if (nav) { ir(idx + (nav.getAttribute("data-nav") === "next" ? 1 : -1)); return; }
    var irA = e.target.closest("[data-ir]");
    if (irA) {
      e.preventDefault();
      if (!indice.hidden) cerrarIndice(false);
      ir(parseInt(irA.getAttribute("data-ir"), 10));
      return;
    }
    var acc = e.target.closest("[data-accion]");
    if (acc) {
      var a = acc.getAttribute("data-accion");
      if (a === "indice") abrirIndice();
      if (a === "notas") alternarNotas();
      if (a === "salir") salirExpo();
      return;
    }
    if (!indice.hidden && !indice.contains(e.target) && !e.target.closest("#btnIndice")) cerrarIndice(false);
  });

  /* ---------------- Índice ---------------- */
  function abrirIndice() {
    indice.hidden = false;
    btnIndice.setAttribute("aria-expanded", "true");
    var actual = $$("#indice a")[idx];
    if (actual) actual.focus();
  }
  function cerrarIndice(devolverFoco) {
    indice.hidden = true;
    btnIndice.setAttribute("aria-expanded", "false");
    if (devolverFoco !== false) (modo === "expo" ? $('[data-accion="indice"]') : btnIndice).focus();
  }
  btnIndice.addEventListener("click", function () { indice.hidden ? abrirIndice() : cerrarIndice(); });
  $("#btnCerrarIndice").addEventListener("click", function () { cerrarIndice(); });

  /* ---------------- Notas del expositor (modo exposición) ---------------- */
  function llenarNotas() {
    var fuente = $(".notas-txt", slides[idx]);
    $("#panelNotasTit").textContent = pad(idx + 1) + " · " + slides[idx].getAttribute("data-titulo");
    $("#panelNotasTxt").innerHTML = fuente ? fuente.innerHTML : "";
  }
  function alternarNotas() {
    if (modo !== "expo") {
      var d = $(".notas", slides[idx]);
      if (d) { d.open = !d.open; }
      return;
    }
    panelNotas.hidden = !panelNotas.hidden;
    $('[data-accion="notas"]').setAttribute("aria-pressed", String(!panelNotas.hidden));
    if (!panelNotas.hidden) llenarNotas();
  }

  /* ---------------- Modo exposición ---------------- */
  var btnExpo = $("#btnExpo");
  function entrarExpo(sinPantallaCompleta) {
    modo = "expo";
    html.classList.add("expo");
    slides.forEach(function (s) { s.classList.remove("activa"); });
    slides[idx].classList.add("activa", "vista");
    if (!sinPantallaCompleta && document.fullscreenEnabled && !document.fullscreenElement) {
      html.requestFullscreen().then(function () { pantallaCompleta = true; }).catch(function () {});
    }
    actualizarUI();
    slides[idx].focus({ preventScroll: true });
    mostrarCtrl();
  }
  function salirExpo() {
    if (modo !== "expo") return;
    modo = "recorrido";
    html.classList.remove("expo");
    panelNotas.hidden = true;
    $('[data-accion="notas"]').setAttribute("aria-pressed", "false");
    slides.forEach(function (s) { s.classList.remove("activa"); });
    if (document.fullscreenElement) document.exitFullscreen().catch(function () {});
    pantallaCompleta = false;
    var s = slides[idx];
    requestAnimationFrame(function () {
      s.scrollIntoView({ block: "start" });
      s.focus({ preventScroll: true });
      actualizarUI();
    });
  }
  btnExpo.addEventListener("click", function () { entrarExpo(false); });
  document.addEventListener("fullscreenchange", function () {
    if (!document.fullscreenElement && pantallaCompleta && modo === "expo") { pantallaCompleta = false; salirExpo(); }
  });

  /* Los controles se ocultan tras unos segundos sin actividad */
  var tCtrl = null;
  function mostrarCtrl() {
    expoCtrl.classList.remove("oculto");
    clearTimeout(tCtrl);
    tCtrl = setTimeout(function () {
      if (modo === "expo" && !expoCtrl.matches(":hover") && !expoCtrl.contains(document.activeElement) && panelNotas.hidden) {
        expoCtrl.classList.add("oculto");
      }
    }, 2800);
  }
  ["mousemove", "touchstart", "keydown"].forEach(function (ev) {
    document.addEventListener(ev, function () { if (modo === "expo") mostrarCtrl(); }, { passive: true });
  });

  /* ---------------- Teclado ---------------- */
  document.addEventListener("keydown", function (e) {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    var t = e.target;
    var k = e.key;
    if (k === "Escape") {
      if (!indice.hidden) { cerrarIndice(); return; }
      if (modo === "expo" && !panelNotas.hidden) { alternarNotas(); return; }
      if (modo === "expo") { salirExpo(); return; }
      return;
    }
    if (t.closest && t.closest('input, textarea, select, [contenteditable="true"]')) return;
    if (!indice.hidden) return;
    var esControl = t.closest && t.closest("button, a, summary");
    var siguiente = k === "ArrowRight" || k === "PageDown" || (modo === "expo" && (k === "ArrowDown" || (k === " " && !esControl)));
    var anterior = k === "ArrowLeft" || k === "PageUp" || (modo === "expo" && k === "ArrowUp");
    if (siguiente) { e.preventDefault(); ir(idx + 1); }
    else if (anterior) { e.preventDefault(); ir(idx - 1); }
    else if (k === "Home") { e.preventDefault(); ir(0); }
    else if (k === "End") { e.preventDefault(); ir(N - 1); }
    else if (k === "p" || k === "P") { modo === "expo" ? salirExpo() : entrarExpo(false); }
    else if (k === "n" || k === "N") { alternarNotas(); }
    else if (k === "i" || k === "I") { abrirIndice(); }
  });

  /* ---------------- Gestos táctiles (modo exposición) ---------------- */
  var toque = null;
  document.addEventListener("touchstart", function (e) {
    if (modo !== "expo" || e.touches.length !== 1) return;
    toque = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  }, { passive: true });
  document.addEventListener("touchend", function (e) {
    if (!toque || modo !== "expo") return;
    var dx = e.changedTouches[0].clientX - toque.x;
    var dy = e.changedTouches[0].clientY - toque.y;
    toque = null;
    if (e.target.closest && e.target.closest('input[type="range"]')) return;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.4) ir(idx + (dx < 0 ? 1 : -1));
  }, { passive: true });

  /* =========================================================
     DATOS EDITABLES: equipo, sección y encuesta
     ========================================================= */
  var D = window.LAPSO_DATOS || {};
  var CLAVE = "lapso-campos";

  function prepararEquipo() {
    var lista = $("#equipoLista");
    var equipo = Array.isArray(D.equipo) && D.equipo.length ? D.equipo : [{}, {}, {}, {}];
    lista.innerHTML = "";
    equipo.forEach(function (p, i) {
      var li = document.createElement("li");
      li.innerHTML = '<span class="campo" data-campo="nombre-' + i + '"></span> · <span class="campo" data-campo="rol-' + i + '"></span>';
      lista.appendChild(li);
    });
    var guardado = almacen.leer(CLAVE);
    $$(".campo").forEach(function (c) {
      var clave = c.getAttribute("data-campo");
      var partes = clave.split("-");
      var valor = "";
      var marcador = "";
      if (clave === "seccion") { valor = D.seccion || ""; marcador = "[sección]"; }
      else {
        var p = equipo[+partes[1]] || {};
        valor = p[partes[0]] || "";
        marcador = partes[0] === "nombre" ? "[Integrante " + (+partes[1] + 1) + "]" : "[Rol]";
      }
      if (valor) { c.textContent = valor; c.classList.remove("vacio"); return; }
      // Campo pendiente: editable en el navegador
      c.textContent = guardado[clave] || marcador;
      c.classList.toggle("vacio", !guardado[clave]);
      c.classList.add("editable");
      c.setAttribute("contenteditable", "true");
      c.setAttribute("role", "textbox");
      c.setAttribute("spellcheck", "false");
      c.setAttribute("aria-label", clave === "seccion" ? "Escribe la sección" : (partes[0] === "nombre" ? "Escribe el nombre del integrante " + (+partes[1] + 1) : "Escribe el rol del integrante " + (+partes[1] + 1)));
      c.addEventListener("focus", function () { if (c.classList.contains("vacio")) c.textContent = ""; });
      c.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); c.blur(); } });
      c.addEventListener("blur", function () {
        var texto = c.textContent.replace(/\s+/g, " ").trim();
        var g = almacen.leer(CLAVE);
        if (texto) { g[clave] = texto; c.textContent = texto; c.classList.remove("vacio"); }
        else { delete g[clave]; c.textContent = marcador; c.classList.add("vacio"); }
        almacen.guardar(CLAVE, g);
      });
    });
  }

  function prepararEncuesta() {
    var E = D.encuesta;
    var caja = $("#encuesta");
    if (!E || !caja) return;
    var esc = function (s) { var d = document.createElement("div"); d.textContent = s == null ? "" : String(s); return d.innerHTML; };
    var filas = (E.resultados || []).map(function (r) {
      var v = clamp(Number(r.porcentaje) || 0, 0, 100);
      return '<div class="eb"><span>' + esc(r.opcion) + '</span><span class="eb-pista"><span style="width:' + v + '%"></span></span><b>' + esc(String(v).replace(".", ",")) + ' %</b></div>';
    }).join("");
    caja.innerHTML =
      '<p class="actor-rol">Encuesta del equipo</p>' +
      '<p class="encuesta-preg"><b>' + esc(E.pregunta) + "</b></p>" +
      '<div class="encuesta-datos">' + filas + "</div>" +
      '<p class="encuesta-meta">Muestra: ' + esc(E.muestra) + " · Fecha: " + esc(E.fecha) + " · Fuente: " + esc(E.fuente) + "</p>";
  }

  /* =========================================================
     03 · DEMOSTRACIÓN POR ETAPAS
     ========================================================= */
  var demo = $("#demo");
  var paso = 0;
  var reproduciendo = false;
  var tDemo = null;
  var btnPausa = $("#demoPausa");
  var TEXTOS = [
    "Demostración lista. Pulsa «Probar con una guía de Física».",
    "Paso 1 de 4: aparece una publicación académica de ejemplo de Física.",
    "Paso 2 de 4: Lapso identifica la materia (Física), la fecha (martes) y la guía adjunta.",
    "Paso 3 de 4: la evaluación aparece el martes en la agenda semanal, en estado Pendiente.",
    "Paso 4 de 4: el estudiante abre la guía y elige «Repasar». El estado cambia a En curso."
  ];

  function ponerPaso(p, animar) {
    var previo = paso;
    paso = clamp(p, 0, 4);
    var desde = null;
    if (animar !== false && paso === 3 && previo === 2 && !reducido.matches) {
      desde = $("#extraccion").getBoundingClientRect();
    }
    demo.setAttribute("data-paso", String(paso));
    $$("#pasos li").forEach(function (li) {
      var n = +li.getAttribute("data-p");
      li.classList.toggle("hecho", n < paso);
      li.classList.toggle("actual", n === paso);
      if (n === paso) li.setAttribute("aria-current", "step"); else li.removeAttribute("aria-current");
    });
    $("#demoEstado").textContent = TEXTOS[paso];
    $("#demoPrev").disabled = paso === 0;
    $("#demoNext").disabled = paso === 4;
    actualizarPausa();
    // La publicación se transforma en evento: el evento nace desde los datos extraídos
    if (desde) {
      var ev = $("#evento");
      var hasta = ev.getBoundingClientRect();
      if (hasta.width && ev.animate) {
        ev.animate([
          { transformOrigin: "top left", transform: "translate(" + (desde.left - hasta.left) + "px," + (desde.top - hasta.top) + "px) scale(" + (desde.width / hasta.width) + "," + (desde.height / hasta.height) + ")", opacity: 0.35 },
          { transformOrigin: "top left", transform: "none", opacity: 1 }
        ], { duration: 700, easing: "cubic-bezier(.2,.7,.2,1)" });
      }
    }
  }
  function actualizarPausa() {
    var etiqueta = reproduciendo ? "Pausar" : (paso > 0 && paso < 4 ? "Reanudar" : "Reproducir");
    $("span", btnPausa).textContent = etiqueta;
    btnPausa.setAttribute("aria-pressed", String(!reproduciendo && paso > 0 && paso < 4));
    $("svg path", btnPausa).setAttribute("d", reproduciendo ? "M8 5v14M16 5v14" : "M7 4l13 8-13 8z");
  }
  function programar() {
    clearTimeout(tDemo);
    if (!reproduciendo) return;
    if (paso >= 4) { reproduciendo = false; actualizarPausa(); return; }
    tDemo = setTimeout(function () { ponerPaso(paso + 1); programar(); }, 2600);
  }
  function reproducir() { reproduciendo = true; actualizarPausa(); programar(); }
  function pausarDemo() { reproduciendo = false; clearTimeout(tDemo); actualizarPausa(); }

  $("#btnProbar").addEventListener("click", function () { pausarDemo(); ponerPaso(1); reproducir(); });
  btnPausa.addEventListener("click", function () {
    if (reproduciendo) { pausarDemo(); return; }
    if (paso >= 4 || paso === 0) ponerPaso(1);
    reproducir();
  });
  $("#demoNext").addEventListener("click", function () { pausarDemo(); ponerPaso(paso + 1); });
  $("#demoPrev").addEventListener("click", function () { pausarDemo(); ponerPaso(paso - 1, false); });
  $("#demoReset").addEventListener("click", function () { pausarDemo(); ponerPaso(0, false); });

  /* =========================================================
     05 · LEAN CANVAS I: panel común
     ========================================================= */
  var bloques = $$("#canvas1 [data-bloque]");
  bloques.forEach(function (b) {
    b.addEventListener("click", function () {
      bloques.forEach(function (o) { o.setAttribute("aria-pressed", String(o === b)); });
      $("#panelCanvas .panel-canvas-tit").textContent = $(".bloque-tit", b).textContent;
      $("#panelCanvas .panel-canvas-txt").textContent = $(".bloque-det", b).textContent;
    });
  });

  /* =========================================================
     06 · SIMULADOR DE SOSTENIBILIDAD
     Ingresos = n × 5,99 · Costos = 75 + n × 0,75
     ========================================================= */
  var PRECIO = 5.99, FIJO = 75, VARIABLE = 0.75;
  var rango = $("#estudiantes");
  var r2 = function (v) { return Math.round(v * 100) / 100; };
  function usd(v) {
    var a = Math.abs(r2(v));
    var entero = Math.abs(a - Math.round(a)) < 1e-9;
    var txt;
    try { txt = a.toLocaleString("es-VE", { minimumFractionDigits: entero ? 0 : 2, maximumFractionDigits: 2 }); }
    catch (e) { txt = (entero ? String(a) : a.toFixed(2)).replace(".", ","); }
    return "USD " + txt;
  }
  function calcular(n) {
    var ing = r2(n * PRECIO);
    var cos = r2(FIJO + n * VARIABLE);
    return { ing: ing, cos: cos, ex: r2(ing - cos) };
  }
  function actualizarSim() {
    var n = parseInt(rango.value, 10) || 0;
    var r = calcular(n);
    $("#simN").textContent = n;
    $("#simIng").textContent = usd(r.ing);
    $("#simCos").textContent = usd(r.cos);
    var deficit = r.ex < 0;
    $("#simExTit").textContent = deficit ? "Déficit" : "Excedente";
    $("#simEx").textContent = usd(r.ex);
    $("#simExCaja").classList.toggle("deficit", deficit);
    var max = Math.max(r.ing, r.cos) || 1;
    $("#barIng").style.width = (r.ing / max * 100) + "%";
    $("#barFijo").style.width = (FIJO / max * 100) + "%";
    $("#barVar").style.width = (n * VARIABLE / max * 100) + "%";
    rango.style.setProperty("--pct", (n / +rango.max * 100) + "%");
    rango.setAttribute("aria-valuetext", n + " estudiantes: ingresos " + usd(r.ing) + ", costos " + usd(r.cos) + ", " + (deficit ? "déficit " : "excedente ") + usd(r.ex));
    $$(".escenarios tbody tr").forEach(function (tr) { tr.classList.toggle("activa", +tr.cells[0].textContent === n); });
  }
  rango.addEventListener("input", actualizarSim);
  $("#simMenos").addEventListener("click", function () { rango.value = clamp(+rango.value - 1, 0, +rango.max); actualizarSim(); });
  $("#simMas").addEventListener("click", function () { rango.value = clamp(+rango.value + 1, 0, +rango.max); actualizarSim(); });

  var animEq = null;
  $("#btnEquilibrio").addEventListener("click", function () {
    // Punto de equilibrio: primer número entero de estudiantes con excedente ≥ 0
    var meta = Math.ceil(FIJO / (PRECIO - VARIABLE));
    cancelAnimationFrame(animEq);
    var inicio = +rango.value;
    if (reducido.matches || inicio === meta) { rango.value = meta; actualizarSim(); return; }
    var t0 = null, dur = 700;
    function cuadro(t) {
      if (t0 === null) t0 = t;
      var k = Math.min(1, (t - t0) / dur);
      var e = 1 - Math.pow(1 - k, 3);
      rango.value = Math.round(inicio + (meta - inicio) * e);
      actualizarSim();
      if (k < 1) animEq = requestAnimationFrame(cuadro);
    }
    animEq = requestAnimationFrame(cuadro);
  });

  /* =========================================================
     INICIO
     ========================================================= */
  prepararEquipo();
  prepararEncuesta();
  ponerPaso(0, false);
  actualizarSim();

  var desdeHash = slides.findIndex(function (s) { return "#" + s.id === location.hash; });
  if (desdeHash > 0) idx = desdeHash;
  actualizarUI();
  if (/[?&]modo=exposicion\b/.test(location.search)) entrarExpo(true);

  // Exponer funciones para pruebas automatizadas
  window.LAPSO = { ir: ir, entrarExpo: entrarExpo, salirExpo: salirExpo, calcular: calcular, usd: usd, estado: function () { return { idx: idx, modo: modo, paso: paso }; } };
})();
