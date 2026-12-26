/* Genera las páginas de cada día a partir de assets/plan.js y dia-XX/datos.json.
   Uso:  node herramientas/construir.js   (desde la carpeta curso) */
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const raiz = path.resolve(__dirname, "..");
const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(raiz, "assets", "plan.js"), "utf8"), ctx);
const PLAN = ctx.window.PLAN;
const pad = (n) => String(n).padStart(2, "0");
const lectura = PLAN.filter((d) => d.tipo === "lectura").map((d) => d.dia);
const avisos = [];
let totalPreguntas = 0;

function pagina({ titulo, vista, dia, base, datos, modo }) {
  const scripts = datos.map((n) => `<script src="${base}/dia-${pad(n)}/datos.js"></script>`).join("\n");
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#22252A">
<title>${titulo}</title>
<link rel="stylesheet" href="${base}/assets/app.css">
</head>
<body data-vista="${vista}"${dia ? ` data-dia="${dia}"` : ""}${modo ? ` data-modo="${modo}"` : ""} data-base="${base}">
<a class="salto" href="#contenido">Saltar al contenido</a>
<header class="barra"><div class="ancho">
<a class="marca" href="${base}/index.html">Licencia de moto, ruta de estudio</a>
${base !== "." ? `<a href="${base}/index.html">Ver los 24 días</a>` : ""}
</div></header>
<main id="contenido"></main>
<noscript><p>Este curso necesita JavaScript activado en el navegador para mostrar las guías y los tests.</p></noscript>
<script src="${base}/assets/plan.js"></script>
${scripts}
<script src="${base}/assets/app.js"></script>
</body>
</html>
`;
}

for (const p of PLAN) {
  const dir = path.join(raiz, `dia-${pad(p.dia)}`);
  fs.mkdirSync(dir, { recursive: true });
  let datos;
  if (p.tipo === "lectura") {
    datos = [p.dia];
    const json = path.join(dir, "datos.json");
    if (!fs.existsSync(json)) { avisos.push(`Día ${p.dia}: falta datos.json`); }
    else {
      const d = JSON.parse(fs.readFileSync(json, "utf8"));
      d.dia = p.dia; d.capitulo = p.cap; d.paginas = p.pags;
      const dentro = (n) => Number.isInteger(n) && n >= p.pags[0] && n <= p.pags[1];
      (d.preguntas || []).forEach((q, i) => {
        if (!Array.isArray(q.opciones) || q.opciones.length !== 4) avisos.push(`Día ${p.dia} pregunta ${i + 1}: no tiene 4 opciones`);
        if (!(q.correcta >= 0 && q.correcta < (q.opciones || []).length)) avisos.push(`Día ${p.dia} pregunta ${i + 1}: "correcta" fuera de rango`);
        if (new Set(q.opciones).size !== q.opciones.length) avisos.push(`Día ${p.dia} pregunta ${i + 1}: opciones repetidas`);
        if (!dentro(q.pagina)) { avisos.push(`Día ${p.dia} pregunta ${i + 1}: página ${q.pagina} fuera del bloque`); delete q.pagina; }
      });
      [...(d.resumen || []), ...(d.datosClave || [])].forEach((x) => { if (x.pagina != null && !dentro(x.pagina)) delete x.pagina; });
      totalPreguntas += (d.preguntas || []).length;
      fs.writeFileSync(path.join(dir, "datos.js"),
        `window.CURSO = window.CURSO || { dias: {} };\nwindow.CURSO.dias[${p.dia}] = ${JSON.stringify(d, null, 1)};\n`);
    }
  } else if (p.tipo === "repaso") datos = p.fuentes;
  else datos = lectura;

  fs.writeFileSync(path.join(dir, "index.html"), pagina({ titulo: `Día ${p.dia}: guía`, vista: "guia", dia: p.dia, base: "..", datos }));
  fs.writeFileSync(path.join(dir, "test.html"), pagina({ titulo: `Día ${p.dia}: test`, vista: "test", dia: p.dia, base: "..", datos }));
}
fs.mkdirSync(path.join(raiz, "practicar"), { recursive: true });
fs.writeFileSync(path.join(raiz, "practicar", "errores.html"), pagina({ titulo: "Practicar mis errores", vista: "test", dia: 0, base: "..", datos: lectura, modo: "errores" }));
fs.writeFileSync(path.join(raiz, "practicar", "prueba.html"), pagina({ titulo: "Prueba de práctica", vista: "test", dia: 0, base: "..", datos: lectura, modo: "prueba" }));
fs.writeFileSync(path.join(raiz, "practicar", "completo.html"), pagina({ titulo: "Test completo por capítulos", vista: "test", dia: 0, base: "..", datos: lectura, modo: "completo" }));
fs.writeFileSync(path.join(raiz, "index.html"), pagina({ titulo: "Licencia de moto: ruta de estudio de 24 días", vista: "ruta", dia: 0, base: ".", datos: lectura }));

console.log(`Días generados: ${PLAN.length}. Preguntas en total: ${totalPreguntas}.`);
console.log(avisos.length ? "Avisos:\n" + avisos.join("\n") : "Sin avisos de validación.");
