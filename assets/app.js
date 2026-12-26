(function () {
  "use strict";

  var PLAN = window.PLAN || [];
  var DATOS = (window.CURSO && window.CURSO.dias) || {};
  var body = document.body;
  var VISTA = body.dataset.vista;
  var DIA = Number(body.dataset.dia || 0);
  var BASE = body.dataset.base || ".";
  var main = document.getElementById("contenido");
  var CLAVE = "cursoMoto.v1";
  var APROBADO = 80;
  var DIAS_LECTURA = PLAN.filter(function (d) { return d.tipo === "lectura"; }).map(function (d) { return d.dia; });

  /* ---------- utilidades ---------- */
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function pad(n, l) { return String(n).padStart(l || 2, "0"); }
  function plan(n) { return PLAN.filter(function (d) { return d.dia === n; })[0]; }
  function rutaDia(n, archivo) { return BASE + "/dia-" + pad(n) + "/" + (archivo || "index.html"); }
  function rutaPagina(cap, p) { return BASE + "/paginas/cap" + cap + "/p" + pad(p, 3) + ".jpg"; }
  function titulo(n) {
    var p = plan(n);
    if (!p) return "";
    if (p.titulo) return p.titulo;
    return (DATOS[n] && DATOS[n].titulo) || "Capítulo " + p.cap + ", páginas " + p.pags[0] + " a " + p.pags[1];
  }
  function mezclar(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function hoy() { var d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function aFecha(s) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ""); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; }
  function sumarDias(f, n) { var d = new Date(f.getTime()); d.setDate(d.getDate() + n); return d; }
  function diasEntre(a, b) { return Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 864e5); }
  var FMT_CORTO = new Intl.DateTimeFormat("es-CR", { weekday: "short", day: "numeric", month: "short" });
  var FMT_LARGO = new Intl.DateTimeFormat("es-CR", { weekday: "long", day: "numeric", month: "long" });
  function actividad(e) { (e.actividad || (e.actividad = {}))[hoy()] = 1; }
  function pct(a, t) { return t ? Math.round((a / t) * 100) : 0; }

  /* ---------- progreso guardado en este navegador ---------- */
  function leer() {
    try { return JSON.parse(localStorage.getItem(CLAVE)) || { dias: {} }; }
    catch (e) { return { dias: {} }; }
  }
  function guardar(e) {
    try { localStorage.setItem(CLAVE, JSON.stringify(e)); } catch (err) { /* sin almacenamiento */ }
  }
  function estadoDia(e, n) {
    if (!e.dias[n]) e.dias[n] = { leidas: [], intentos: [], mejor: null };
    return e.dias[n];
  }
  function falladasGuardadas(e) { return e.falladas || (e.falladas = {}); }

  /* ---------- banco de preguntas ---------- */
  function preguntasDe(dias) {
    var out = [];
    dias.forEach(function (n) {
      var d = DATOS[n];
      if (!d || !d.preguntas) return;
      d.preguntas.forEach(function (q, i) {
        out.push({ id: n + "-" + i, dia: n, cap: d.capitulo, q: q });
      });
    });
    return out;
  }
  function elegir(pool, cuantas, e) {
    var f = falladasGuardadas(e);
    var antes = mezclar(pool.filter(function (x) { return f[x.id]; }));
    var resto = mezclar(pool.filter(function (x) { return !f[x.id]; }));
    var tope = Math.ceil(cuantas / 2);
    var sel = antes.slice(0, tope).concat(resto).slice(0, cuantas);
    return mezclar(sel);
  }

  /* ---------- señales de la ruta ---------- */
  var NOMBRE_TIPO = { lectura: "Lectura", repaso: "Repaso", simulacro: "Simulacro" };
  function senal(p, hecho) {
    return '<span class="senal senal-' + p.tipo + (hecho ? " senal-hecha" : "") + '" aria-hidden="true"><span>' + p.dia + "</span></span>";
  }

  /* =====================================================
     RUTA (portada)
     ===================================================== */
  function pendientesPorDia(e) {
    var f = falladasGuardadas(e), m = {};
    Object.keys(f).forEach(function (id) { var d = Number(id.split("-")[0]); m[d] = (m[d] || 0) + 1; });
    return Object.keys(m).map(function (d) { return { dia: Number(d), n: m[d] }; })
      .sort(function (a, b) { return b.n - a.n || a.dia - b.dia; });
  }
  function listaPlan(items) {
    var h = '<ol class="plan">';
    items.forEach(function (x) {
      var pl = plan(x.dia);
      h += '<li><a href="' + rutaDia(x.dia) + '#repaso">Día ' + x.dia + ": " + esc(titulo(x.dia)) + "</a><span>" + x.n + (x.n === 1 ? " pregunta fallada" : " preguntas falladas") + (pl && pl.cap ? ", capítulo " + pl.cap : "") + "</span></li>";
    });
    return h + "</ol>";
  }
  function bloqueRefuerzo(e, tag) {
    var porDia = pendientesPorDia(e), pendientes = 0;
    porDia.forEach(function (x) { pendientes += x.n; });
    var g = e.completo, hechasG = g && Array.isArray(g.resp) ? g.resp.filter(function (r) { return r != null; }).length : 0;
    var ultC = e.completos && e.completos.length ? e.completos[e.completos.length - 1] : null;
    var ultP = e.pruebas && e.pruebas.length ? e.pruebas[e.pruebas.length - 1] : null;
    function linea(nombre, u) { return '<p class="historial">' + nombre + ": " + u.aciertos + " de " + u.total + " (" + pct(u.aciertos, u.total) + " %)" + (aFecha(u.fecha) ? ", " + FMT_LARGO.format(aFecha(u.fecha)) : "") + ".</p>"; }
    var h = "<" + tag + ">Refuerzo</" + tag + '><div class="refuerzo">';
    h += '<a class="boton' + (pendientes ? " boton-principal" : "") + '" href="' + BASE + '/practicar/errores.html">Practicar mis errores (' + pendientes + ")</a>";
    h += '<a class="boton" href="' + BASE + '/practicar/prueba.html">Hacer una prueba de práctica</a>';
    h += '<a class="boton" href="' + BASE + '/practicar/completo.html">' + (hechasG ? "Continuar el test completo (" + hechasG + " de " + g.resp.length + ")" : "Hacer el test completo por capítulos") + "</a></div>";
    if (ultP) h += linea("Última prueba de práctica", ultP);
    if (ultC) h += linea("Último test completo", ultC);
    if (porDia.length) {
      h += "<" + tag + ' class="sub">Guías por repasar</' + tag + '><p class="suave">Cada guía te muestra las preguntas que fallaste de ese día y la página del manual que las explica.</p>';
      h += listaPlan(porDia.slice(0, 5));
      if (porDia.length > 5) h += '<p class="suave">Y ' + (porDia.length - 5) + (porDia.length - 5 === 1 ? " guía más" : " guías más") + ". Al repasar estas, aparecen las siguientes.</p>";
    }
    return h;
  }

  function finPrevisto(e) {
    var ini = aFecha(e.inicio);
    if (!ini) return null;
    var hechos = PLAN.filter(function (p) { return (estadoDia(e, p.dia).mejor || 0) >= APROBADO; }).length;
    var plan24 = sumarDias(ini, PLAN.length - 1);
    if (hechos >= PLAN.length) return plan24;
    var ritmo = sumarDias(new Date(), PLAN.length - hechos - 1);
    return ritmo > plan24 ? ritmo : plan24;
  }

  function seguimiento(e, siguiente) {
    var totalPag = 0, vistas = 0, suma = 0, conNota = 0, intentos = [];
    PLAN.forEach(function (p) {
      var st = estadoDia(e, p.dia);
      if (p.tipo === "lectura") { var n = p.pags[1] - p.pags[0] + 1; totalPag += n; vistas += Math.min(st.leidas.length, n); }
      if (st.mejor != null) { suma += st.mejor; conNota++; }
      st.intentos.forEach(function (x, k) { intentos.push({ dia: p.dia, fecha: x.fecha, a: x.aciertos, t: x.total, k: k }); });
    });
    var act = e.actividad || {}, racha = 0, d = new Date();
    if (!act[hoy()]) d = sumarDias(d, -1);
    while (act[d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate())]) { racha++; d = sumarDias(d, -1); }
    var hechos = PLAN.filter(function (p) { return (estadoDia(e, p.dia).mejor || 0) >= APROBADO; }).length;
    var pendientes = Object.keys(falladasGuardadas(e)).length;

    var h = '<section class="seguimiento" aria-labelledby="seg-t"><h2 id="seg-t">Tu seguimiento</h2>';
    h += '<dl class="cifras">';
    h += "<div><dt>Días aprobados</dt><dd>" + hechos + " de 24</dd></div>";
    h += "<div><dt>Racha de estudio</dt><dd>" + racha + (racha === 1 ? " día" : " días") + "</dd></div>";
    h += "<div><dt>Promedio de notas</dt><dd>" + (conNota ? Math.round(suma / conNota) + " %" : "Sin notas") + "</dd></div>";
    h += "<div><dt>Páginas vistas</dt><dd>" + vistas + " de " + totalPag + "</dd></div>";
    h += "<div><dt>Preguntas por repasar</dt><dd>" + pendientes + "</dd></div>";
    h += "</dl>";

    var ini = aFecha(e.inicio);
    h += '<div class="calendario">';
    if (ini) {
      var dif = diasEntre(ini, new Date());
      var msg;
      if (dif < 0) msg = "Empiezas el " + FMT_LARGO.format(ini) + ".";
      else if (!siguiente) msg = "Completaste los 24 días.";
      else {
        var toca = Math.min(24, dif + 1);
        if (siguiente.dia > toca) msg = "Vas adelantado: según el calendario hoy toca el día " + toca + " y ya vas por el " + siguiente.dia + ".";
        else if (siguiente.dia === toca) msg = "Vas al día: hoy toca el día " + toca + ".";
        else msg = "Vas " + (toca - siguiente.dia) + (toca - siguiente.dia === 1 ? " día" : " días") + " por detrás: hoy tocaría el día " + toca + " y vas por el " + siguiente.dia + ".";
      }
      h += '<p class="cal-estado"><strong>' + msg + "</strong> Fecha de finalización prevista: " + FMT_LARGO.format(finPrevisto(e)) + ".</p>";
    } else {
      h += '<p class="cal-estado suave">Empieza el curso para ver tu calendario.</p>';
    }
    h += "</div>";

    h += bloqueRefuerzo(e, "h3");

    if (intentos.length) {
      intentos.sort(function (a, b) { return a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : b.dia - a.dia || b.k - a.k; });
      h += '<h3>Últimos tests</h3><div class="tabla-caja"><table class="datos"><thead><tr><th scope="col">Fecha</th><th scope="col">Día</th><th scope="col">Resultado</th><th scope="col">Nota</th></tr></thead><tbody>';
      intentos.slice(0, 8).forEach(function (x) {
        var f = aFecha(x.fecha), n = pct(x.a, x.t);
        h += "<tr><td>" + (f ? FMT_CORTO.format(f) : esc(x.fecha)) + '</td><td><a href="' + rutaDia(x.dia) + '">Día ' + x.dia + ", " + esc(titulo(x.dia)) + "</a></td><td>" + x.a + " de " + x.t + '</td><td class="' + (n >= APROBADO ? "nota-ok" : "") + '">' + n + " %</td></tr>";
      });
      h += "</tbody></table></div>";
    }
    h += "</section>";
    return h;
  }

  function vistaRuta() {
    var e = leer();
    if (!aFecha(e.inicio)) {
      var previas = [];
      PLAN.forEach(function (p) { estadoDia(e, p.dia).intentos.forEach(function (x) { previas.push(x.fecha); }); });
      previas = previas.filter(aFecha).sort();
      if (previas.length) { e.inicio = previas[0]; guardar(e); }
    }
    var iniciado = !!aFecha(e.inicio);
    var hechos = PLAN.filter(function (p) { return (estadoDia(e, p.dia).mejor || 0) >= APROBADO; }).length;
    var siguiente = PLAN.filter(function (p) { return (estadoDia(e, p.dia).mejor || 0) < APROBADO; })[0];

    var h = "";
    h += '<section class="portada"><div class="ancho">';
    h += "<h1>Ruta de estudio para la licencia de moto</h1>";
    h += '<p class="entrada">24 días de una hora. Cada día trae la guía de lo que toca leer del manual del COSEVI y un test sobre esas páginas.</p>';
    if (iniciado) {
    h += '<p class="fechas">Empezaste el ' + FMT_LARGO.format(aFecha(e.inicio)) + ". A un día por día, terminas el <strong>" + FMT_LARGO.format(finPrevisto(e)) + "</strong>.</p>";
    h += '<div class="avance" role="img" aria-label="' + hechos + ' de 24 días aprobados">';
    PLAN.forEach(function (p) {
      h += '<i class="' + ((estadoDia(e, p.dia).mejor || 0) >= APROBADO ? "on" : "") + '"></i>';
    });
    h += "</div>";
    h += '<p class="avance-texto"><strong>' + hechos + " de 24</strong> días aprobados con " + APROBADO + " % o más.</p>";
    if (siguiente) {
      h += '<a class="boton boton-principal" href="' + rutaDia(siguiente.dia) + '">' + (hechos ? "Seguir con el día " : "Empezar el día ") + siguiente.dia + "</a>";
    } else {
      h += '<p class="logro">Ruta completa. Repite los simulacros hasta el día del examen.</p>';
    }
    } else {
      h += '<ul class="incluye"><li>17 días de lectura, cada uno con su guía y su test</li><li>3 días de repaso y 4 simulacros con tiempo</li><li>255 preguntas con explicación y la página del manual que las respalda</li></ul>';
      h += '<div class="inicio-opciones"><button type="button" class="boton boton-principal" id="empezar-curso">Empezar el curso</button>';
      h += '<a class="boton boton-oscuro" href="' + BASE + '/practicar/prueba.html">Solo quiero hacer la prueba</a></div>';
      h += '<p class="avance-texto">Con el curso, hoy cuenta como tu día 1. Con la prueba respondes 40 preguntas y recibes un plan de repaso con lo que falles.</p>';
    }
    h += "</div></section>";

    h += '<div class="ancho">';
    if (iniciado) h += seguimiento(e, siguiente);
    else if (Object.keys(falladasGuardadas(e)).length || (e.pruebas && e.pruebas.length) || (e.completos && e.completos.length) || e.completo) {
      h += '<section class="seguimiento">' + bloqueRefuerzo(e, "h2") + "</section>";
    }
    h += '<h2 class="ruta-titulo">Los 24 días</h2>';
    h += '<ul class="leyenda">';
    h += "<li>" + senal({ tipo: "lectura", dia: "" }) + " Lectura y test del día</li>";
    h += "<li>" + senal({ tipo: "repaso", dia: "" }) + " Repaso acumulado</li>";
    h += "<li>" + senal({ tipo: "simulacro", dia: "" }) + " Simulacro con tiempo</li>";
    h += "</ul>";

    h += '<ol class="ruta">';
    var capActual = null;
    PLAN.forEach(function (p) {
      var st = estadoDia(e, p.dia);
      var ok = (st.mejor || 0) >= APROBADO;
      if (p.tipo === "lectura" && p.cap !== capActual) {
        capActual = p.cap;
        h += '<li class="hito"><h2>Capítulo ' + p.cap + "</h2></li>";
      }
      if (p.tipo === "simulacro" && capActual !== "sim") {
        capActual = "sim";
        h += '<li class="hito"><h2>Simulacros finales</h2></li>';
      }
      var meta;
      if (p.tipo === "lectura") {
        var n = p.pags[1] - p.pags[0] + 1;
        var leidas = st.leidas.length;
        meta = "Páginas " + p.pags[0] + " a " + p.pags[1] + " (" + n + ")" + (leidas ? ", " + Math.min(leidas, n) + " vistas" : "");
      } else if (p.tipo === "repaso") {
        meta = "20 preguntas de los días " + p.fuentes[0] + " a " + p.fuentes[p.fuentes.length - 1];
      } else {
        meta = "40 preguntas de todo el manual, 40 minutos";
      }
      var nota = st.mejor == null ? "Sin hacer" : "Mejor nota: " + st.mejor + " %";
      h += '<li class="parada' + (ok ? " parada-ok" : "") + (siguiente && siguiente.dia === p.dia ? " parada-actual" : "") + '">';
      h += senal(p, ok);
      h += '<div class="parada-cuerpo">';
      h += '<p class="parada-dia">Día ' + p.dia + ", " + NOMBRE_TIPO[p.tipo].toLowerCase() + (aFecha(e.inicio) ? ", " + FMT_CORTO.format(sumarDias(aFecha(e.inicio), p.dia - 1)) : "") + "</p>";
      h += '<h3><a href="' + rutaDia(p.dia) + '">' + esc(titulo(p.dia)) + "</a></h3>";
      h += '<p class="parada-meta">' + esc(meta) + "</p>";
      h += '<p class="parada-pie"><span class="nota' + (ok ? " nota-ok" : "") + '">' + nota + "</span>";
      h += '<a href="' + rutaDia(p.dia) + '">Guía</a><a href="' + rutaDia(p.dia, "test.html") + '">Test</a></p>';
      h += "</div></li>";
    });
    h += "</ol>";

    h += '<section class="pie-ruta">';
    h += "<h2>Tu progreso</h2>";
    h += "<p>Las notas, las páginas vistas y la fecha de inicio se guardan solo en este navegador. Para pasarlos a otro equipo o navegador, guarda una copia aquí y cárgala allá.</p>";
    h += '<p class="falta" id="imp-error" role="alert" hidden></p>';
    h += '<div class="test-acciones"><button class="boton" type="button" id="exportar">Guardar copia del progreso</button>';
    h += '<button class="boton" type="button" id="importar">Cargar una copia</button>';
    h += '<input type="file" id="archivo" accept="application/json,.json" hidden aria-label="Archivo de copia del progreso">';
    h += '<button class="boton boton-peligro" type="button" id="borrar">Borrar todo mi progreso</button></div>';
    h += "</section></div>";
    main.innerHTML = h;

    var arranque = document.getElementById("empezar-curso");
    if (arranque) arranque.addEventListener("click", function () {
      var e2 = leer();
      e2.inicio = hoy();
      guardar(e2); vistaRuta();
      var cta = main.querySelector(".portada .boton-principal");
      if (cta) cta.focus();
      window.scrollTo(0, 0);
    });
    document.getElementById("exportar").addEventListener("click", function () {
      var a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([JSON.stringify(leer(), null, 1)], { type: "application/json" }));
      a.download = "progreso-licencia-moto-" + hoy() + ".json";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    });
    var archivo = document.getElementById("archivo");
    document.getElementById("importar").addEventListener("click", function () { archivo.click(); });
    archivo.addEventListener("change", function () {
      var f = archivo.files[0];
      if (!f) return;
      var lector = new FileReader();
      lector.onload = function () {
        var err = document.getElementById("imp-error");
        try {
          var datos = JSON.parse(lector.result);
          if (!datos || typeof datos.dias !== "object" || Array.isArray(datos.dias)) throw new Error("formato");
          if (!window.confirm("Se reemplazará el progreso de este navegador por el de la copia. ¿Cargar?")) return;
          guardar(datos); vistaRuta();
        } catch (x) {
          err.textContent = "Ese archivo no es una copia de progreso válida. Elige el archivo .json que guardaste con «Guardar copia del progreso».";
          err.hidden = false;
        }
      };
      lector.readAsText(f);
    });
    document.getElementById("borrar").addEventListener("click", function () {
      if (window.confirm("Se borrarán las notas, las páginas vistas y la fecha de inicio. El curso volverá a empezar desde cero. ¿Borrar?")) {
        try { localStorage.removeItem(CLAVE); } catch (err) { /* nada */ }
        vistaRuta();
      }
    });
  }

  /* =====================================================
     GUÍA DEL DÍA
     ===================================================== */
  function navDias(n, enTest) {
    if (!n) return '<nav class="nav-dias" aria-label="Días"><span></span><a href="' + BASE + '/index.html">Ruta completa</a><span></span></nav>';
    var a = plan(n - 1), s = plan(n + 1);
    var h = '<nav class="nav-dias" aria-label="Días">';
    h += a ? '<a href="' + rutaDia(a.dia) + '">Día ' + a.dia + " (anterior)</a>" : "<span></span>";
    h += '<a href="' + BASE + '/index.html">Ruta completa</a>';
    h += s ? '<a href="' + rutaDia(s.dia) + '">Día ' + s.dia + " (siguiente)</a>" : "<span></span>";
    h += "</nav>";
    return h;
  }
  function cabecera(p, sub) {
    var h = '<header class="cab-dia"><div class="ancho">';
    h += senal(p, false);
    h += "<div><p class=\"cab-pos\">Día " + p.dia + " de 24, " + NOMBRE_TIPO[p.tipo].toLowerCase() + "</p>";
    h += "<h1>" + esc(titulo(p.dia)) + "</h1>";
    if (sub) h += '<p class="cab-sub">' + sub + "</p>";
    h += "</div></div></header>";
    return h;
  }
  function historial(st) {
    if (!st.intentos.length) return "";
    var u = st.intentos[st.intentos.length - 1];
    return '<p class="historial">Último intento: ' + u.aciertos + " de " + u.total + " (" + pct(u.aciertos, u.total) + " %). Mejor nota: " + st.mejor + " %. Intentos: " + st.intentos.length + ".</p>";
  }

  function vistaGuia() {
    var p = plan(DIA);
    if (!p) { main.innerHTML = '<div class="ancho"><p>Este día no existe en el plan.</p></div>'; return; }
    if (p.tipo === "lectura") return guiaLectura(p);
    if (p.tipo === "repaso") return guiaRepaso(p);
    return guiaSimulacro(p);
  }

  function guiaLectura(p) {
    var d = DATOS[p.dia];
    var e = leer(), st = estadoDia(e, p.dia);
    var total = p.pags[1] - p.pags[0] + 1;
    var sub = "Capítulo " + p.cap + ", páginas " + p.pags[0] + " a " + p.pags[1] + " del archivo (" + total + " páginas)";
    if (d && d.paginasImpresas) sub += ". Numeración impresa: " + esc(d.paginasImpresas);

    var h = cabecera(p, sub) + '<div class="ancho">';
    if (!d) {
      h += '<p class="aviso">Falta el archivo de contenido de este día (datos.js). El lector de páginas sí funciona.</p>';
    }
    if (d && d.nota) h += '<p class="aviso">' + esc(d.nota) + "</p>";

    var fGuia = falladasGuardadas(e), mias = [];
    ((d && d.preguntas) || []).forEach(function (q, k) { if (fGuia[p.dia + "-" + k]) mias.push(q); });
    if (mias.length) {
      h += '<section id="repaso" class="repaso-guia"><h2 tabindex="-1">Para repasar: ' + (mias.length === 1 ? "1 pregunta que fallaste" : mias.length + " preguntas que fallaste") + "</h2>";
      h += "<p>Lee la página indicada en cada una y después vuelve a intentarlas. Las que aciertes salen de esta lista.</p><ol class=\"lista\">";
      mias.forEach(function (q) {
        h += "<li>" + esc(q.p) + (q.pagina ? ' <a class="ir-pagina" href="#p=' + q.pagina + '">Leer la página ' + q.pagina + "</a>" : "") + "</li>";
      });
      h += '</ol><a class="boton boton-principal" href="' + BASE + "/practicar/errores.html?dia=" + p.dia + '">Volver a intentar ' + (mias.length === 1 ? "esta pregunta" : "estas " + mias.length + " preguntas") + "</a></section>";
    }

    h += '<section><h2>Cómo usar la hora</h2><ol class="hora">';
    h += "<li><strong>5 min.</strong> Repasa los errores del test de ayer.</li>";
    h += "<li><strong>35 min.</strong> Lee las páginas de hoy en el lector de abajo.</li>";
    h += "<li><strong>10 min.</strong> Cierra el manual y anota de memoria los datos clave.</li>";
    h += "<li><strong>10 min.</strong> Haz el test del día.</li></ol></section>";

    if (d && d.objetivos && d.objetivos.length) {
      h += "<section><h2>Al terminar deberías poder explicar</h2><ul class=\"lista\">";
      d.objetivos.forEach(function (o) { h += "<li>" + esc(o) + "</li>"; });
      h += "</ul></section>";
    }
    if (d && d.temas && d.temas.length) {
      h += '<section><h2>Temas de hoy</h2><ul class="temas">';
      d.temas.forEach(function (t) { h += "<li>" + esc(t) + "</li>"; });
      h += "</ul></section>";
    }

    h += '<section id="lector" class="lector"><h2>Páginas de hoy</h2>';
    h += '<div class="lector-barra">';
    h += '<button type="button" class="boton" id="pag-ant">Página anterior</button>';
    h += '<p id="pag-estado" aria-live="polite"></p>';
    h += '<button type="button" class="boton" id="pag-sig">Página siguiente</button>';
    h += "</div>";
    h += '<div class="lector-tira" id="pag-tira"></div>';
    h += '<a id="pag-enlace" target="_blank" rel="noopener" title="Abrir la página en tamaño completo"><img id="pag-img" alt="" width="1700" height="2100"></a>';
    h += '<div class="aviso" id="pag-falta" hidden><p><strong>Esta versión no incluye las imágenes del manual.</strong> Lee estas páginas en tu copia del manual' + (d && d.paginasImpresas ? " (numeración impresa " + esc(d.paginasImpresas) + ")" : "") + ' o en el <a href="https://practicatest.cr/manual-del-conductor-moto" target="_blank" rel="noopener">manual web</a>, y usa los números de arriba para marcar por dónde vas.</p></div>';
    h += '<p class="lector-pie">Usa las flechas izquierda y derecha del teclado para pasar de página. Toca la imagen para abrirla en grande.</p>';
    h += "</section>";

    if (d && d.resumen && d.resumen.length) {
      h += '<section><h2>Resumen para repasar</h2><p class="suave">Ábrelo después de leer, no antes: sirve para comprobar qué recuerdas.</p>';
      d.resumen.forEach(function (r) {
        h += '<details class="bloque"><summary>' + esc(r.titulo) + "</summary><ul class=\"lista\">";
        (r.puntos || []).forEach(function (x) { h += "<li>" + esc(x) + "</li>"; });
        h += "</ul>";
        if (r.pagina) h += '<p><a class="ir-pagina" href="#p=' + r.pagina + '">Ver la página ' + r.pagina + "</a></p>";
        h += "</details>";
      });
      h += "</section>";
    }
    if (d && d.datosClave && d.datosClave.length) {
      h += '<section><h2>Datos para memorizar</h2><div class="tabla-caja"><table class="datos"><thead><tr><th scope="col">Dato</th><th scope="col">Qué significa</th><th scope="col">Página</th></tr></thead><tbody>';
      d.datosClave.forEach(function (k) {
        h += "<tr><th scope=\"row\">" + esc(k.dato) + "</th><td>" + esc(k.significado) + "</td><td>" + (k.pagina ? '<a class="ir-pagina" href="#p=' + k.pagina + '">' + k.pagina + "</a>" : "") + "</td></tr>";
      });
      h += "</tbody></table></div></section>";
    }

    h += '<section class="cierre"><h2>Test del día</h2>';
    h += "<p>" + (d && d.preguntas ? d.preguntas.length : 0) + " preguntas sobre estas páginas. El día queda aprobado con " + APROBADO + " % o más.</p>";
    h += historial(st);
    h += '<a class="boton boton-principal" href="' + rutaDia(p.dia, "test.html") + '">Hacer el test del día ' + p.dia + "</a></section>";
    h += navDias(p.dia) + "</div>";
    main.innerHTML = h;

    /* lector */
    var actual = p.pags[0];
    var img = document.getElementById("pag-img");
    var enlace = document.getElementById("pag-enlace");
    var estado = document.getElementById("pag-estado");
    var tira = document.getElementById("pag-tira");
    var ant = document.getElementById("pag-ant"), sig = document.getElementById("pag-sig");

    var falta = document.getElementById("pag-falta");
    img.addEventListener("error", function () { enlace.hidden = true; falta.hidden = false; });
    img.addEventListener("load", function () { enlace.hidden = false; falta.hidden = true; });
    function pintarTira() {
      var t = "";
      for (var i = p.pags[0]; i <= p.pags[1]; i++) {
        var vista = st.leidas.indexOf(i) >= 0;
        t += '<button type="button" data-p="' + i + '" class="' + (vista ? "vista" : "") + (i === actual ? " actual" : "") + '" aria-label="Página ' + i + (vista ? ", vista" : "") + '"' + (i === actual ? ' aria-current="true"' : "") + ">" + i + "</button>";
      }
      tira.innerHTML = t;
    }
    function ir(n, mover) {
      actual = Math.max(p.pags[0], Math.min(p.pags[1], n));
      var src = rutaPagina(p.cap, actual);
      img.src = src;
      img.alt = "Página " + actual + " del capítulo " + p.cap + " del manual";
      enlace.href = src;
      if (st.leidas.indexOf(actual) < 0) { st.leidas.push(actual); actividad(e); guardar(e); }
      estado.textContent = "Página " + actual + " (" + (actual - p.pags[0] + 1) + " de " + total + "). Vistas: " + st.leidas.length + " de " + total + ".";
      ant.disabled = actual === p.pags[0];
      sig.disabled = actual === p.pags[1];
      pintarTira();
      if (mover) document.getElementById("lector").scrollIntoView({ block: "start" });
    }
    function desdeHash(mover) {
      var m = /p=(\d+)/.exec(location.hash);
      if (m) ir(Number(m[1]), mover); else ir(actual, false);
    }
    ant.addEventListener("click", function () { ir(actual - 1); });
    sig.addEventListener("click", function () { ir(actual + 1); });
    tira.addEventListener("click", function (ev) {
      var b = ev.target.closest("button");
      if (b) ir(Number(b.dataset.p));
    });
    document.addEventListener("keydown", function (ev) {
      if (/^(INPUT|TEXTAREA|SELECT|SUMMARY)$/.test(ev.target.tagName)) return;
      if (ev.key === "ArrowLeft") ir(actual - 1);
      if (ev.key === "ArrowRight") ir(actual + 1);
    });
    window.addEventListener("hashchange", function () { desdeHash(true); });
    desdeHash(/p=\d+/.test(location.hash));
    var panel = document.getElementById("repaso");
    if (panel && location.hash === "#repaso") { panel.scrollIntoView({ block: "start" }); panel.querySelector("h2").focus({ preventScroll: true }); }
  }

  function guiaRepaso(p) {
    var e = leer(), st = estadoDia(e, p.dia);
    var f = falladasGuardadas(e);
    var h = cabecera(p, "Sin páginas nuevas. Hoy toca consolidar lo leído en los días " + p.fuentes[0] + " a " + p.fuentes[p.fuentes.length - 1] + ".") + '<div class="ancho">';
    h += '<section><h2>Cómo usar la hora</h2><ol class="hora">';
    h += "<li><strong>20 min.</strong> Repasa los datos para memorizar de los días que tengan la nota más baja.</li>";
    h += "<li><strong>15 min.</strong> Vuelve a las páginas de las preguntas que fallaste.</li>";
    h += "<li><strong>25 min.</strong> Haz el test de repaso y revisa cada error.</li></ol></section>";

    h += '<section><h2>Días que entran en este repaso</h2><div class="tabla-caja"><table class="datos"><thead><tr><th scope="col">Día</th><th scope="col">Tema</th><th scope="col">Mejor nota</th><th scope="col">Fallos pendientes</th></tr></thead><tbody>';
    p.fuentes.forEach(function (n) {
      var s = estadoDia(e, n);
      var pend = Object.keys(f).filter(function (id) { return id.split("-")[0] === String(n); }).length;
      h += '<tr><th scope="row">' + n + '</th><td><a href="' + rutaDia(n) + '">' + esc(titulo(n)) + "</a></td><td>" + (s.mejor == null ? "Sin hacer" : s.mejor + " %") + "</td><td>" + pend + "</td></tr>";
    });
    h += "</tbody></table></div></section>";

    h += '<section class="cierre"><h2>Test de repaso</h2><p>20 preguntas tomadas de esos días. Las que fallaste antes aparecen primero. Aprobado con ' + APROBADO + " % o más.</p>";
    h += historial(st);
    h += '<a class="boton boton-principal" href="' + rutaDia(p.dia, "test.html") + '">Hacer el test de repaso</a></section>';
    h += navDias(p.dia) + "</div>";
    main.innerHTML = h;
  }

  function guiaSimulacro(p) {
    var e = leer(), st = estadoDia(e, p.dia);
    var h = cabecera(p, "40 preguntas al azar de los 6 capítulos, con 40 minutos de tiempo.") + '<div class="ancho">';
    h += '<section><h2>Cómo usar la hora</h2><ol class="hora">';
    h += "<li><strong>40 min.</strong> Haz el simulacro de corrido, sin consultar el manual.</li>";
    h += "<li><strong>20 min.</strong> Revisa cada error y abre la página del manual que lo explica.</li></ol></section>";
    h += '<section><h2>Reglas del simulacro</h2><ul class="lista">';
    h += "<li>No verás si acertaste hasta entregar.</li>";
    h += "<li>Puedes volver a preguntas anteriores y cambiar la respuesta.</li>";
    h += "<li>Al llegar a cero el tiempo, se entrega con lo que tengas marcado.</li>";
    h += "</ul><p class=\"aviso\">La cantidad de preguntas y el tiempo son un formato de práctica. Confirma el formato oficial del examen con el COSEVI.</p></section>";
    h += '<section class="cierre"><h2>Simulacro</h2>' + historial(st);
    h += '<a class="boton boton-principal" href="' + rutaDia(p.dia, "test.html") + '">Empezar el simulacro</a></section>';
    h += navDias(p.dia) + "</div>";
    main.innerHTML = h;
  }

  /* =====================================================
     TEST (del día, repaso, simulacro, errores y completo)
     ===================================================== */
  var CAPS = [];
  PLAN.forEach(function (p) { if (p.tipo === "lectura" && CAPS.indexOf(p.cap) < 0) CAPS.push(p.cap); });
  function diasDeCap(c) { return PLAN.filter(function (p) { return p.tipo === "lectura" && p.cap === c; }).map(function (p) { return p.dia; }); }
  function muestraPorCapitulo(pool, n) {
    var grupos = CAPS.map(function (c) { return mezclar(pool.filter(function (x) { return x.cap === c; })); });
    var exactas = grupos.map(function (g) { return (g.length / pool.length) * n; });
    var cuotas = exactas.map(function (x, k) { return Math.min(grupos[k].length, Math.max(1, Math.floor(x))); });
    var orden = exactas.map(function (x, k) { return { k: k, r: x - Math.floor(x) }; }).sort(function (a, b) { return b.r - a.r; });
    var total = cuotas.reduce(function (a, b) { return a + b; }, 0), v = 0;
    while (total < n && v < 1000) { var k = orden[v % orden.length].k; if (cuotas[k] < grupos[k].length) { cuotas[k]++; total++; } v++; }
    while (total > n) { var m = cuotas.indexOf(Math.max.apply(null, cuotas)); cuotas[m]--; total--; }
    var sel = [];
    grupos.forEach(function (g, k) { sel = sel.concat(g.slice(0, cuotas[k])); });
    return mezclar(sel);
  }
  function cabeceraLibre(t, sub) {
    return '<header class="cab-dia"><div class="ancho"><div><h1>' + esc(t) + "</h1>" + (sub ? '<p class="cab-sub">' + sub + "</p>" : "") + "</div></div></header>";
  }

  function vistaTest() {
    var MODO = body.dataset.modo || "";
    var p = MODO ? { dia: 0, tipo: MODO } : plan(DIA);
    if (!p) { main.innerHTML = '<div class="ancho"><p>Este día no existe en el plan.</p></div>'; return; }
    var e = leer();
    var prueba = p.tipo === "prueba", examen = p.tipo === "simulacro" || prueba, completo = p.tipo === "completo", errores = p.tipo === "errores";
    var soloDia = errores ? Number(new URLSearchParams(location.search).get("dia")) || 0 : 0;
    if (soloDia && !plan(soloDia)) soloDia = 0;
    var TITULOS = { errores: soloDia ? "Practicar mis errores del día " + soloDia : "Practicar mis errores", completo: "Test completo por capítulos", prueba: "Prueba de práctica" };
    function botonSiguienteRepaso(principal) {
      var sig = pendientesPorDia(e).filter(function (x) { return x.dia !== soloDia; })[0];
      return sig ? '<a class="boton' + (principal ? " boton-principal" : "") + '" href="' + rutaDia(sig.dia) + '#repaso">Repasar la guía del día ' + sig.dia + " (" + sig.n + (sig.n === 1 ? " fallo" : " fallos") + ")</a>" : "";
    }
    var pool, cuantas, lista, resp, i, reloj, restante;

    function armarPool() {
      if (p.tipo === "lectura") { pool = preguntasDe([p.dia]); cuantas = pool.length; }
      else if (p.tipo === "repaso") { pool = preguntasDe(p.fuentes); cuantas = 20; }
      else if (examen) { pool = preguntasDe(DIAS_LECTURA); cuantas = 40; }
      else if (errores) {
        var f = falladasGuardadas(e);
        pool = preguntasDe(DIAS_LECTURA).filter(function (x) { return f[x.id] && (!soloDia || x.dia === soloDia); });
        cuantas = pool.length;
      } else { pool = preguntasDe(DIAS_LECTURA); cuantas = pool.length; }
    }
    function cab(sub) { return MODO ? cabeceraLibre(TITULOS[MODO], sub) : cabecera(p, sub); }
    function marco(interior, sub) { main.innerHTML = cab(sub) + '<div class="ancho test">' + interior + "</div>"; }
    function porCapitulo(items) {
      var m = {};
      items.forEach(function (x) { m[x.cap] = (m[x.cap] || 0) + 1; });
      return m;
    }

    window.addEventListener("beforeunload", function (ev) {
      if (examen && reloj) { ev.preventDefault(); ev.returnValue = ""; }
    });

    armarPool();
    if (!preguntasDe(DIAS_LECTURA).length || (!pool.length && !errores)) {
      marco('<p class="aviso">No hay preguntas cargadas para este test. Revisa que existan los archivos datos.js de los días de lectura.</p>' + navDias(p.dia), "");
      return;
    }

    /* ----- pantallas de entrada de los modos de refuerzo ----- */
    function sinErrores() {
      var sig = botonSiguienteRepaso(true);
      var h = '<section class="resultado resultado-ok"><h2>' + (soloDia ? "No te quedan preguntas por repasar del día " + soloDia : "No tienes preguntas por repasar") + "</h2>";
      h += "<p>Cada pregunta que falles en cualquier test aparecerá aquí y en la guía de su día hasta que la aciertes.</p>";
      h += '<div class="test-acciones">' + sig + '<a class="boton' + (sig ? "" : " boton-principal") + '" href="' + BASE + '/index.html">Volver al inicio</a></div></section>';
      marco(h, "");
    }
    function entradaPrueba() {
      var ult = e.pruebas && e.pruebas.length ? e.pruebas[e.pruebas.length - 1] : null;
      var h = "<section><h2>40 preguntas, 40 minutos</h2>";
      h += "<p>Para medir cuánto sabes sin seguir el curso. Las preguntas salen de los " + CAPS.length + " capítulos del manual, en proporción a su extensión.</p>";
      h += '<ul class="lista"><li>No verás si acertaste hasta entregar.</li><li>Puedes volver a preguntas anteriores y cambiar la respuesta.</li><li>Al terminar recibes tu nota por capítulo y un plan de repaso: las guías que explican lo que fallaste.</li></ul>';
      h += '<p class="aviso">La cantidad de preguntas y el tiempo son un formato de práctica. Confirma el formato oficial del examen con el COSEVI.</p>';
      if (ult) h += '<p class="historial">Última prueba: ' + ult.aciertos + " de " + ult.total + " (" + pct(ult.aciertos, ult.total) + " %)" + (aFecha(ult.fecha) ? ", " + FMT_LARGO.format(aFecha(ult.fecha)) : "") + ". Pruebas hechas: " + e.pruebas.length + ".</p>";
      h += '<div class="test-acciones"><button type="button" class="boton boton-principal" id="empezar">Empezar la prueba</button>';
      h += '<a class="boton" href="' + BASE + '/index.html">Volver al inicio</a></div></section>';
      marco(h, "Sin lecturas ni días: solo el examen de práctica.");
      document.getElementById("empezar").addEventListener("click", function () { iniciar(false); });
    }
    function entradaErrores() {
      if (!pool.length) return sinErrores();
      var m = porCapitulo(pool);
      var h = "<section><h2>Tienes " + pool.length + (pool.length === 1 ? " pregunta" : " preguntas") + " por repasar</h2>";
      h += "<p>Son las que fallaste la última vez que te salieron. Cada una que aciertes aquí sale de la lista.</p>";
      h += '<div class="tabla-caja"><table class="datos"><thead><tr><th scope="col">Capítulo</th><th scope="col">Preguntas falladas</th></tr></thead><tbody>';
      CAPS.forEach(function (c) { if (m[c]) h += '<tr><th scope="row">Capítulo ' + c + "</th><td>" + m[c] + "</td></tr>"; });
      h += "</tbody></table></div>";
      h += '<div class="test-acciones"><button type="button" class="boton boton-principal" id="empezar">Practicar ' + (pool.length === 1 ? "mi error" : "mis " + pool.length + " errores") + "</button>";
      h += (soloDia ? '<a class="boton" href="' + rutaDia(soloDia) + '#repaso">Volver a la guía del día ' + soloDia + "</a>" : "") + '<a class="boton" href="' + BASE + '/index.html">Volver al inicio</a></div></section>';
      marco(h, "Test con corrección inmediata, solo con tus preguntas falladas.");
      document.getElementById("empezar").addEventListener("click", function () { iniciar(false); });
    }
    function entradaCompleto() {
      var m = porCapitulo(pool);
      var g = e.completo, hechas = g && g.resp ? g.resp.filter(function (r) { return r != null; }).length : 0;
      var ult = e.completos && e.completos.length ? e.completos[e.completos.length - 1] : null;
      var h = "<section><h2>" + pool.length + " preguntas, todo el manual</h2>";
      h += "<p>Recorre las preguntas de los " + CAPS.length + " capítulos, en orden de capítulo, con corrección inmediata. Tu avance se guarda en cada respuesta: puedes salir y continuar otro día.</p>";
      h += '<div class="tabla-caja"><table class="datos"><thead><tr><th scope="col">Capítulo</th><th scope="col">Días</th><th scope="col">Preguntas</th>' + (ult ? '<th scope="col">Último resultado</th>' : "") + "</tr></thead><tbody>";
      CAPS.forEach(function (c) {
        var d = diasDeCap(c);
        h += '<tr><th scope="row">Capítulo ' + c + "</th><td>" + (d.length > 1 ? d[0] + " a " + d[d.length - 1] : d[0]) + "</td><td>" + (m[c] || 0) + "</td>";
        if (ult) h += "<td>" + (ult.caps[c] ? ult.caps[c][0] + " de " + ult.caps[c][1] + " (" + pct(ult.caps[c][0], ult.caps[c][1]) + " %)" : "") + "</td>";
        h += "</tr>";
      });
      h += "</tbody></table></div>";
      if (ult) {
        var fu = aFecha(ult.fecha);
        h += '<p class="historial">Último test completo: ' + ult.aciertos + " de " + ult.total + " (" + pct(ult.aciertos, ult.total) + " %), " + (fu ? FMT_LARGO.format(fu) : esc(ult.fecha)) + ". Tests completos hechos: " + e.completos.length + ".</p>";
      }
      h += '<div class="test-acciones">';
      if (hechas) {
        h += '<button type="button" class="boton boton-principal" id="continuar">Continuar en la pregunta ' + (hechas + 1) + " de " + g.resp.length + "</button>";
        h += '<button type="button" class="boton" id="empezar">Empezar de nuevo</button>';
      } else {
        h += '<button type="button" class="boton boton-principal" id="empezar">Empezar el test completo</button>';
      }
      h += '<a class="boton" href="' + BASE + '/index.html">Volver a la ruta</a></div></section>';
      marco(h, "Para validar todo lo estudiado, agrupado por capítulos.");
      var b = document.getElementById("continuar");
      if (b) b.addEventListener("click", function () { iniciar(true); });
      document.getElementById("empezar").addEventListener("click", function () {
        if (!hechas || window.confirm("Se descartarán las " + hechas + " respuestas del test completo que tienes a medias. ¿Empezar de nuevo?")) iniciar(false);
      });
    }

    /* ----- armado y guardado ----- */
    function preparar() {
      var sel;
      if (p.tipo === "lectura" || errores) sel = mezclar(pool);
      else if (completo) {
        sel = [];
        CAPS.forEach(function (c) { sel = sel.concat(mezclar(pool.filter(function (x) { return x.cap === c; }))); });
      }
      else if (examen) sel = muestraPorCapitulo(pool, cuantas);
      else sel = elegir(pool, cuantas, e);
      lista = sel.map(function (x) {
        return { ref: x, orden: mezclar(x.q.opciones.map(function (_, k) { return k; })) };
      });
      resp = lista.map(function () { return null; });
      i = 0;
    }
    function guardarAvance() {
      e.completo = {
        ids: lista.map(function (it) { return it.ref.id; }),
        orden: lista.map(function (it) { return it.orden; }),
        resp: resp
      };
      guardar(e);
    }
    function restaurar() {
      var g = e.completo, mapa = {};
      if (!g || !Array.isArray(g.ids) || !Array.isArray(g.resp) || !Array.isArray(g.orden)) return false;
      pool.forEach(function (x) { mapa[x.id] = x; });
      if (g.ids.length !== pool.length || g.resp.length !== pool.length || g.ids.some(function (id) { return !mapa[id]; })) return false;
      lista = g.ids.map(function (id, k) { return { ref: mapa[id], orden: g.orden[k] }; });
      resp = g.resp.slice();
      i = resp.indexOf(null);
      if (i < 0) { i = lista.length - 1; terminar(); return "fin"; }
      return true;
    }

    /* ----- pregunta ----- */
    function pintar(corregida) {
      var it = lista[i], q = it.ref.q;
      var etiqueta = "Pregunta " + (i + 1) + " de " + lista.length;
      if (completo) {
        var delCap = lista.filter(function (x) { return x.ref.cap === it.ref.cap; });
        etiqueta = "Capítulo " + it.ref.cap + ", pregunta " + (delCap.indexOf(it) + 1) + " de " + delCap.length + " (" + (i + 1) + " de " + lista.length + " en total)";
      }
      if (errores) etiqueta += ", del día " + it.ref.dia;
      var h = "";
      h += '<div class="test-estado"><p>' + etiqueta + "</p>";
      if (examen) h += '<p class="reloj" id="reloj" role="timer"></p>';
      h += "</div>";
      h += '<div class="progreso" aria-hidden="true"><i style="width:' + ((i + (corregida ? 1 : 0)) / lista.length) * 100 + '%"></i></div>';
      h += '<form id="f" novalidate><fieldset' + (corregida ? " disabled" : "") + '><legend tabindex="-1" id="enunciado">' + esc(q.p) + "</legend>";
      it.orden.forEach(function (k, pos) {
        var cls = "opcion";
        if (corregida) {
          if (k === q.correcta) cls += " opcion-bien";
          else if (resp[i] === k) cls += " opcion-mal";
        }
        h += '<label class="' + cls + '"><input type="radio" name="r" value="' + k + '"' + (resp[i] === k ? " checked" : "") + "><span class=\"letra\">" + "ABCD".charAt(pos) + "</span><span>" + esc(q.opciones[k]) + "</span>";
        if (corregida && k === q.correcta) h += '<em class="marca-op">Correcta</em>';
        if (corregida && resp[i] === k && k !== q.correcta) h += '<em class="marca-op">Tu respuesta</em>';
        h += "</label>";
      });
      h += "</fieldset>";
      h += '<p class="falta" id="falta" role="alert" hidden>Elige una opción para comprobar.</p>';
      if (corregida) {
        var bien = resp[i] === q.correcta;
        h += '<div class="explica ' + (bien ? "explica-bien" : "explica-mal") + '" role="status"><p><strong>' + (bien ? "Correcto." : "Incorrecto.") + "</strong> " + esc(q.explicacion || "") + "</p>";
        if (q.pagina) h += '<p><a href="' + rutaDia(it.ref.dia) + "#p=" + q.pagina + '" target="_blank" rel="noopener">Ver la página ' + q.pagina + " del capítulo " + it.ref.cap + "</a></p>";
        h += "</div>";
      }
      h += '<div class="test-acciones">';
      if (examen) {
        h += '<button type="button" class="boton" id="atras"' + (i === 0 ? " disabled" : "") + ">Pregunta anterior</button>";
        if (i < lista.length - 1) h += '<button type="submit" class="boton boton-principal">Pregunta siguiente</button>';
        h += '<button type="button" class="boton' + (i === lista.length - 1 ? " boton-principal" : "") + '" id="entregar">Entregar simulacro</button>';
      } else if (!corregida) {
        h += '<button type="submit" class="boton boton-principal">Comprobar respuesta</button>';
      } else {
        h += '<button type="button" class="boton boton-principal" id="seguir">' + (i < lista.length - 1 ? "Pregunta siguiente" : "Ver resultado") + "</button>";
      }
      if (completo) h += '<a class="boton" href="' + BASE + '/index.html">Salir y continuar después</a>';
      h += "</div></form>";
      marco(h, examen ? "Simulacro con tiempo" : "Test con corrección inmediata");

      var f = document.getElementById("f");
      f.addEventListener("change", function () {
        var c = f.querySelector("input:checked");
        if (c) { resp[i] = Number(c.value); document.getElementById("falta").hidden = true; }
      });
      f.addEventListener("submit", function (ev) {
        ev.preventDefault();
        if (examen) { i++; pintar(false); return; }
        if (resp[i] == null) { document.getElementById("falta").hidden = false; return; }
        if (completo) guardarAvance();
        pintar(true);
      });
      var b;
      if ((b = document.getElementById("seguir"))) {
        b.addEventListener("click", function () { if (i < lista.length - 1) { i++; pintar(false); } else terminar(); });
        b.focus();
      } else {
        document.getElementById("enunciado").focus({ preventScroll: true });
      }
      if ((b = document.getElementById("atras"))) b.addEventListener("click", function () { i--; pintar(false); });
      if ((b = document.getElementById("entregar"))) b.addEventListener("click", function () {
        var vacias = resp.filter(function (r) { return r == null; }).length;
        if (!vacias || window.confirm("Quedan " + vacias + " preguntas sin responder. ¿Entregar de todos modos?")) terminar();
      });
      if (examen) pintarReloj();
      window.scrollTo(0, 0);
    }

    function pintarReloj() {
      var el = document.getElementById("reloj");
      if (!el) return;
      var m = Math.floor(restante / 60), s = restante % 60;
      el.textContent = "Tiempo: " + pad(m) + ":" + pad(s);
      el.classList.toggle("reloj-poco", restante <= 300);
    }

    /* ----- resultado ----- */
    function terminar() {
      if (reloj) { clearInterval(reloj); reloj = null; }
      var aciertos = 0, f = falladasGuardadas(e), fallos = [], caps = {};
      lista.forEach(function (it, k) {
        var c = it.ref.cap;
        if (!caps[c]) caps[c] = [0, 0];
        caps[c][1]++;
        if (resp[k] === it.ref.q.correcta) { aciertos++; caps[c][0]++; delete f[it.ref.id]; }
        else { f[it.ref.id] = 1; fallos.push({ it: it, r: resp[k] }); }
      });
      var nota = pct(aciertos, lista.length);
      actividad(e);
      if (prueba) {
        (e.pruebas || (e.pruebas = [])).push({ fecha: hoy(), aciertos: aciertos, total: lista.length, caps: caps });
      } else if (completo) {
        (e.completos || (e.completos = [])).push({ fecha: hoy(), aciertos: aciertos, total: lista.length, caps: caps });
        delete e.completo;
      } else if (!errores) {
        var st = estadoDia(e, p.dia);
        st.intentos.push({ fecha: hoy(), aciertos: aciertos, total: lista.length });
        st.mejor = Math.max(st.mejor || 0, nota);
      }
      guardar(e);

      var ok = errores ? !fallos.length : nota >= APROBADO, s = MODO ? null : plan(p.dia + 1);
      var msg;
      if (errores) {
        msg = fallos.length
          ? "Corregiste " + aciertos + ". Te " + (fallos.length === 1 ? "queda 1 pregunta" : "quedan " + fallos.length + " preguntas") + " por repasar."
          : "Corregiste todas. No te quedan preguntas por repasar.";
      } else if (completo || prueba) {
        var flojos = CAPS.filter(function (c) { return caps[c] && pct(caps[c][0], caps[c][1]) < APROBADO; })
          .map(function (c) { return "capítulo " + c + " (" + pct(caps[c][0], caps[c][1]) + " %)"; });
        msg = (ok ? "Llegas a la meta de " + APROBADO + " %." : "Aún no llegas a la meta de " + APROBADO + " %.") +
          (flojos.length ? " Conviene reforzar: " + flojos.join(", ") + "." : " Todos los capítulos están en " + APROBADO + " % o más.");
      } else {
        msg = ok
          ? "Día aprobado. " + (fallos.length ? "Revisa los errores de abajo antes de seguir." : "Sin errores.")
          : "Aún no llega a " + APROBADO + " %. Revisa los errores, vuelve a las páginas indicadas y repite el test.";
      }
      var h = '<section class="resultado ' + (ok ? "resultado-ok" : "resultado-no") + '">';
      h += '<h2 tabindex="-1" id="res">' + aciertos + " de " + lista.length + " correctas (" + nota + " %)</h2>";
      h += "<p>" + msg + "</p>";
      h += '<div class="test-acciones">';
      if (errores) {
        if (fallos.length) h += '<button type="button" class="boton boton-principal" id="repetir">Practicar ' + (fallos.length === 1 ? "la que queda" : "las " + fallos.length + " que quedan") + "</button>";
        if (soloDia) h += '<a class="boton" href="' + rutaDia(soloDia) + (fallos.length ? "#repaso" : "") + '">Volver a la guía del día ' + soloDia + "</a>";
        var sigR = fallos.length && soloDia ? "" : botonSiguienteRepaso(!fallos.length);
        h += sigR;
        h += '<a class="boton' + (fallos.length || sigR ? "" : " boton-principal") + '" href="' + BASE + '/index.html">Volver al inicio</a>';
      } else if (prueba) {
        if (fallos.length) h += '<a class="boton boton-principal" href="#plan">Ver mi plan de repaso</a>';
        h += '<button type="button" class="boton' + (fallos.length ? "" : " boton-principal") + '" id="repetir">Hacer otra prueba</button>';
        h += '<a class="boton" href="' + BASE + '/index.html">Volver al inicio</a>';
      } else if (completo) {
        if (fallos.length) h += '<a class="boton boton-principal" href="' + BASE + '/practicar/errores.html">Practicar mis errores</a>';
        h += '<button type="button" class="boton" id="repetir">Repetir el test completo</button>';
        h += '<a class="boton" href="' + BASE + '/index.html">Volver a la ruta</a>';
      } else {
        if (ok && s) h += '<a class="boton boton-principal" href="' + rutaDia(s.dia) + '">Seguir con el día ' + s.dia + "</a>";
        h += '<button type="button" class="boton' + (ok ? "" : " boton-principal") + '" id="repetir">Repetir el test</button>';
        h += p.tipo === "lectura" && fallos.length
          ? '<a class="boton" href="' + rutaDia(p.dia) + '#repaso">Repasar los errores en la guía</a>'
          : '<a class="boton" href="' + rutaDia(p.dia) + '">Volver a la guía</a>';
        h += '<a class="boton" href="' + BASE + '/index.html">Ruta completa</a>';
      }
      h += "</div></section>";

      if (completo || prueba) {
        h += '<section><h2>Resultado por capítulo</h2><div class="tabla-caja"><table class="datos"><thead><tr><th scope="col">Capítulo</th><th scope="col">Correctas</th><th scope="col">Nota</th><th scope="col">Estado</th></tr></thead><tbody>';
        CAPS.forEach(function (c) {
          if (!caps[c]) return;
          var n = pct(caps[c][0], caps[c][1]);
          h += '<tr><th scope="row">Capítulo ' + c + "</th><td>" + caps[c][0] + " de " + caps[c][1] + "</td><td>" + n + ' %</td><td class="' + (n >= APROBADO ? "nota-ok" : "nota-no") + '">' + (n >= APROBADO ? "Aprobado" : "Por reforzar") + "</td></tr>";
        });
        h += "</tbody></table></div></section>";
      }

      if (fallos.length) {
        var tag = completo ? "h4" : "h3", capActual = null;
        if (p.tipo !== "lectura" && !soloDia) {
          var m = {};
          fallos.forEach(function (x) { m[x.it.ref.dia] = (m[x.it.ref.dia] || 0) + 1; });
          var items = Object.keys(m).map(function (d) { return { dia: Number(d), n: m[d] }; }).sort(function (a, b) { return b.n - a.n || a.dia - b.dia; });
          h += '<section id="plan" class="plan-caja"><h2>Tu plan de repaso</h2><p>Estas guías cubren lo que fallaste, de más a menos fallos. Cada una te muestra tus preguntas falladas, la página del manual que las explica y un botón para volver a intentarlas.</p>' + listaPlan(items) + "</section>";
        }
        h += "<section><h2>Errores para revisar (" + fallos.length + ')</h2><details class="detalle-errores"' + (fallos.length <= 10 ? " open" : "") + "><summary>Ver cada pregunta con su explicación</summary>";
        fallos.forEach(function (x) {
          var q = x.it.ref.q;
          if (completo && x.it.ref.cap !== capActual) { capActual = x.it.ref.cap; h += '<h3 class="grupo-cap">Capítulo ' + capActual + "</h3>"; }
          h += '<article class="error"><' + tag + ">" + esc(q.p) + "</" + tag + ">";
          h += '<p class="tu">Tu respuesta: ' + (x.r == null ? "sin responder" : esc(q.opciones[x.r])) + "</p>";
          h += '<p class="ok">Respuesta correcta: ' + esc(q.opciones[q.correcta]) + "</p>";
          if (q.explicacion) h += "<p>" + esc(q.explicacion) + "</p>";
          if (q.pagina) h += '<p><a href="' + rutaDia(x.it.ref.dia) + "#p=" + q.pagina + '" target="_blank" rel="noopener">Ver la página ' + q.pagina + " del capítulo " + x.it.ref.cap + " (día " + x.it.ref.dia + ")</a></p>";
          h += "</article>";
        });
        h += "</details></section>";
      }
      h += navDias(p.dia);
      marco(h, MODO ? "Resultado" : (examen ? "Simulacro con tiempo" : "Test con corrección inmediata"));
      var rb = document.getElementById("repetir");
      if (rb) rb.addEventListener("click", function () { iniciar(false); });
      document.getElementById("res").focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }

    function iniciar(reanudar) {
      if (errores) { armarPool(); if (!pool.length) return sinErrores(); }
      var r = completo && reanudar ? restaurar() : false;
      if (r === "fin") return;
      if (!r) {
        preparar();
        if (completo && e.completo) { delete e.completo; guardar(e); }
      }
      if (examen) {
        restante = 40 * 60;
        if (reloj) clearInterval(reloj);
        reloj = setInterval(function () {
          restante--;
          if (restante <= 0) { restante = 0; terminar(); return; }
          pintarReloj();
        }, 1000);
      }
      pintar(false);
    }

    if (errores) entradaErrores();
    else if (prueba) entradaPrueba();
    else if (completo) entradaCompleto();
    else iniciar(false);
  }

  if (!main) return;
  if (VISTA === "ruta") vistaRuta();
  else if (VISTA === "guia") vistaGuia();
  else if (VISTA === "test") vistaTest();
})();
